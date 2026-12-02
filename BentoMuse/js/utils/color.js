import { MOOD_MAP } from '../data/moods.js';
import { state } from '../state/store.js';

export function parseRGB(rgbString) {
  const parts = String(rgbString || '')
    .split(',')
    .map((n) => Math.max(0, Math.min(255, Number(n.trim()) || 0)));
  return parts.length === 3 ? parts : [37, 99, 235];
}

export function getRelativeLuminance([r, g, b]) {
  const [rs, gs, bs] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

export function getContrastRatio(rgbA, rgbB) {
  const lumA = getRelativeLuminance(rgbA);
  const lumB = getRelativeLuminance(rgbB);
  const brightest = Math.max(lumA, lumB);
  const darkest = Math.min(lumA, lumB);
  return (brightest + 0.05) / (darkest + 0.05);
}

export function getReadableTextRGB(bgRgbString) {
  const rgb = parseRGB(bgRgbString);
  return getContrastRatio(rgb, [255, 255, 255]) >=
    getContrastRatio(rgb, [15, 23, 42])
    ? '255, 255, 255'
    : '15, 23, 42';
}

export function applyAccentRGB(rgbString) {
  if (!rgbString) return;
  const rgb = parseRGB(rgbString);
  const onAccent = getReadableTextRGB(rgb.join(', '));

  state.activeMoodAccent = rgb.join(', ');
  const root = document.documentElement;
  root.style.setProperty('--accent', state.activeMoodAccent);
  root.style.setProperty('--accent-contrast', onAccent);
}

export function applyMoodBaseline(feelingKey) {
  const accent = MOOD_MAP[feelingKey]?.accent;
  if (accent) {
    applyAccentRGB(accent);
  }
}

export function buildSwatchCard({ id, label, rgb, sourceTitle = '' }) {
  return {
    id,
    type: 'swatch',
    slot: 'half-compact',
    title: label,
    content: `rgb(${rgb})`,
    mediaUrl: rgb,
    attribution: sourceTitle || label,
    sourceUrl: ''
  };
}

function colorDistanceSq(rgbA, rgbB) {
  const dr = rgbA[0] - rgbB[0];
  const dg = rgbA[1] - rgbB[1];
  const db = rgbA[2] - rgbB[2];
  return dr * dr + dg * dg + db * db;
}

export function pickTopVibrantSwatches(rgbList, count = 3) {
  const scored = rgbList
    .map((rgbStr) => {
      const rgb = parseRGB(rgbStr);
      const [r, g, b] = rgb;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const avg = (r + g + b) / 3;
      const midBonus = avg > 25 && avg < 235 ? 35 : 0;
      return { rgb, score: chroma + midBonus };
    })
    .sort((a, b) => b.score - a.score);

  const picked = [];
  for (const candidate of scored) {
    const tooClose = picked.some(
      (existing) => colorDistanceSq(existing, candidate.rgb) < 1600
    );
    if (!tooClose) picked.push(candidate.rgb);
    if (picked.length === count) break;
  }

  for (const candidate of scored) {
    if (picked.length === count) break;
    if (!picked.includes(candidate.rgb)) picked.push(candidate.rgb);
  }

  return picked;
}

export function extractDominantRGB(img, swatchCount = 4) {
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    const size = 48;
    canvas.width = size;
    canvas.height = size;
    ctx.drawImage(img, 0, 0, size, size);

    const { data } = ctx.getImageData(0, 0, size, size);
    const buckets = new Map();

    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 128) continue;

      const r = Math.min(255, Math.round(data[i] / 24) * 24);
      const g = Math.min(255, Math.round(data[i + 1] / 24) * 24);
      const b = Math.min(255, Math.round(data[i + 2] / 24) * 24);
      const key = `${r}, ${g}, ${b}`;
      buckets.set(key, (buckets.get(key) || 0) + 1);
    }

    return Array.from(buckets.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, swatchCount)
      .map(([rgb]) => rgb);
  } catch {
    return [];
  }
}

export function syncExtractedPhotoSwatches(colors, sourceTitle = 'Photo Palette') {
  const nonPhotoSwatches = state.cards.filter(
    (c) => !(c.type === 'swatch' && c.id.startsWith('swatch-img-'))
  );

  if (!colors || !colors.length) {
    state.cards = nonPhotoSwatches;
    return;
  }

  const topTones = pickTopVibrantSwatches(colors, 3);
  const nextImageSwatches = topTones.map((rgbTuple, idx) => {
    const rgbStr = rgbTuple.join(', ');
    return buildSwatchCard({
      id: `swatch-img-${idx}-${rgbStr.replace(/\s+/g, '')}`,
      label: `Image Tone ${idx + 1}`,
      rgb: rgbStr,
      sourceTitle
    });
  });

  nextImageSwatches.forEach((swatch) => {
    if (state.pinnedCards[swatch.id]) {
      state.pinnedCards[swatch.id] = swatch;
    }
    if (state.savedCards[swatch.id]) {
      state.savedCards[swatch.id] = swatch;
    }
  });

  state.cards = [...nonPhotoSwatches, ...nextImageSwatches];
}
