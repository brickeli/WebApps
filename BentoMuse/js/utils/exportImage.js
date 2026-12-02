function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 6) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return y;

  let line = '';
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      y += lineHeight;
      line = words[i];
      lineCount++;
      if (lineCount >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        let clipped = rest;
        while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        ctx.fillText(`${clipped}…`, x, y);
        return y + lineHeight;
      }
    } else {
      line = testLine;
    }
  }

  ctx.fillText(line, x, y);
  return y + lineHeight;
}

function loadCorsImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

// Probe image pixel readability on a tiny 1x1 canvas so tainted images never poison the main export canvas
function isImageExportSafe(img) {
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    const pCtx = probe.getContext('2d');
    if (!pCtx) return false;
    pCtx.drawImage(img, 0, 0, 1, 1);
    pCtx.getImageData(0, 0, 1, 1);
    return true;
  } catch {
    return false;
  }
}

function drawCoverImage(ctx, img, dx, dy, dw, dh) {
  const natRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (natRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawCardToCanvas(ctx, cardEl, ox, oy, preloadedVideoThumbs = new Map()) {
  const rect = cardEl.getBoundingClientRect();
  const x = rect.left - ox;
  const y = rect.top - oy;
  const w = rect.width;
  const h = rect.height;
  if (w <= 0 || h <= 0) return;

  const computed = getComputedStyle(cardEl);
  const radius = parseFloat(computed.borderTopLeftRadius) || 16;

  // 1. Half-compact textured swatch tile
  if (cardEl.classList.contains('card-swatch')) {
    const swatchRgb =
      cardEl.style.getPropertyValue('--swatch-rgb').trim() || '71, 105, 148';
    const fgRgb =
      cardEl.style.getPropertyValue('--swatch-fg').trim() || '255, 255, 255';
    const label =
      cardEl.querySelector('.swatch-label')?.textContent?.trim() || 'SWATCH';
    const code =
      cardEl.querySelector('.swatch-code')?.textContent?.trim() ||
      `rgb(${swatchRgb})`;

    ctx.save();
    roundRectPath(ctx, x, y, w, h, radius);
    ctx.fillStyle = `rgb(${swatchRgb})`;
    ctx.fill();
    ctx.clip();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let gx = x; gx < x + w; gx += 14) {
      for (let gy = y; gy < y + h; gy += 14) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    ctx.fillStyle = `rgb(${fgRgb})`;
    ctx.font = '700 11px system-ui, -apple-system, sans-serif';
    ctx.fillText(label.toUpperCase(), x + 14, y + 22);

    ctx.font = '600 13px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(code, x + 14, y + h - 14);
    ctx.restore();
    return;
  }

  // 2. Standard card surface
  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.fillStyle = computed.backgroundColor || '#18181b';
  ctx.fill();
  ctx.clip();

  const img = cardEl.querySelector('img');
  if (img && img.complete && img.naturalWidth > 0 && isImageExportSafe(img)) {
    const imgRect = img.getBoundingClientRect();
    drawCoverImage(
      ctx,
      img,
      imgRect.left - ox,
      imgRect.top - oy,
      imgRect.width,
      imgRect.height
    );
  } else if (img) {
    ctx.fillStyle = 'rgba(120, 120, 135, 0.22)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = computed.color || '#f4f4f5';
    ctx.font = '600 12px system-ui, -apple-system, sans-serif';
    const label = cardEl.classList.contains('card-gif') ? 'GIF Media' : 'Image Media';
    ctx.fillText(label, x + 16, y + 28);
  }

  const textColor = computed.color || '#f4f4f5';
  ctx.fillStyle = textColor;

  if (cardEl.classList.contains('card-quote')) {
    const quoteText = cardEl.querySelector('blockquote')?.textContent?.trim() || '';
    const citeText = cardEl.querySelector('cite')?.textContent?.trim() || '';
    ctx.font = '600 16px Georgia, serif';
    const nextY = wrapCanvasText(ctx, quoteText, x + 18, y + 48, w - 36, 24, 6);
    if (citeText) {
      ctx.font = '500 13px system-ui, -apple-system, sans-serif';
      ctx.globalAlpha = 0.8;
      ctx.fillText(citeText, x + 18, Math.min(nextY + 8, y + h - 18));
    }
  } else if (cardEl.classList.contains('card-article')) {
    const title = cardEl.querySelector('h3')?.textContent?.trim() || '';
    const excerpt =
      cardEl.querySelector('.card-article-body p')?.textContent?.trim() || '';
    ctx.font = '700 16px system-ui, -apple-system, sans-serif';
    const afterTitle = wrapCanvasText(ctx, title, x + 18, y + 48, w - 36, 22, 2);
    ctx.font = '400 13px system-ui, -apple-system, sans-serif';
    ctx.globalAlpha = 0.85;
    wrapCanvasText(ctx, excerpt, x + 18, afterTitle + 6, w - 36, 19, 5);
  } else if (cardEl.classList.contains('card-photo')) {
    const title = cardEl.querySelector('h2')?.textContent?.trim() || '';
    const attr = cardEl.querySelector('.attribution')?.textContent?.trim() || '';
    if (title || attr) {
      const grad = ctx.createLinearGradient(0, y + h - 105, 0, y + h);
      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y + h - 105, w, 105);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 14px system-ui, -apple-system, sans-serif';
      const titleEndY = wrapCanvasText(ctx, title, x + 16, y + h - 46, w - 32, 18, 2);
      ctx.font = '400 12px system-ui, -apple-system, sans-serif';
      ctx.globalAlpha = 0.85;
      wrapCanvasText(ctx, attr, x + 16, Math.min(titleEndY, y + h - 14), w - 32, 16, 1);
    }
  } else if (cardEl.classList.contains('card-video')) {
    const frameEl = cardEl.querySelector('.video-frame');
    const frameRect = frameEl ? frameEl.getBoundingClientRect() : rect;
    const vx = frameRect.left - ox;
    const vy = frameRect.top - oy;
    const vw = frameRect.width;
    const vh = frameRect.height;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(vx, vy, vw, vh);

    const thumbImg = preloadedVideoThumbs.get(cardEl);
    if (
      thumbImg &&
      thumbImg.complete &&
      thumbImg.naturalWidth > 0 &&
      isImageExportSafe(thumbImg)
    ) {
      drawCoverImage(ctx, thumbImg, vx, vy, vw, vh);

      // Centered play badge so exported video cards stay recognizable
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.beginPath();
      ctx.arc(vx + vw / 2, vy + vh / 2, 20, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(vx + vw / 2 - 6, vy + vh / 2 - 8);
      ctx.lineTo(vx + vw / 2 - 6, vy + vh / 2 + 8);
      ctx.lineTo(vx + vw / 2 + 9, vy + vh / 2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 13px system-ui, -apple-system, sans-serif';
      ctx.fillText('Video Media', vx + 16, vy + vh / 2 + 4);
    }
  }

  ctx.restore();
}

export async function exportBoardAsPNG({
  boardEl,
  topic = 'board',
  feeling = '',
  moodLabel = ''
} = {}) {
  if (!boardEl) return null;
  const boardRect = boardEl.getBoundingClientRect();
  if (boardRect.width <= 0 || boardRect.height <= 0) return null;

  // Preload CORS-safe video thumbnails before painting the canvas
  const videoCards = Array.from(boardEl.querySelectorAll('.card-video'));
  const preloadedVideoThumbs = new Map();
  await Promise.all(
    videoCards.map(async (vCard) => {
      const videoEl = vCard.querySelector('video');
      const url = videoEl?.getAttribute('poster') || vCard.dataset.thumb || '';
      const loaded = await loadCorsImage(url);
      if (loaded) preloadedVideoThumbs.set(vCard, loaded);
    })
  );

  const pad = 24;
  const headerHeight = 44;
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const totalW = boardRect.width + pad * 2;
  const totalH = boardRect.height + pad * 2 + headerHeight;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(totalW * scale);
  canvas.height = Math.round(totalH * scale);

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  const bodyBg = getComputedStyle(document.body).backgroundColor || '#f8fafc';
  const textFg = getComputedStyle(document.body).color || '#0f172a';
  const accentRgb =
    getComputedStyle(document.documentElement)
      .getPropertyValue('--accent')
      .trim() || '71, 105, 148';

  ctx.fillStyle = bodyBg;
  ctx.fillRect(0, 0, totalW, totalH);

  ctx.fillStyle = `rgb(${accentRgb})`;
  ctx.beginPath();
  ctx.arc(pad + 6, pad + 14, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = textFg;
  ctx.font = '700 15px system-ui, -apple-system, sans-serif';
  const suffix = moodLabel || feeling ? ` (${moodLabel || feeling})` : '';
  ctx.fillText(`Bento Muse — ${topic}${suffix}`, pad + 20, pad + 19);

  const originX = boardRect.left;
  const originY = boardRect.top - headerHeight;

  const children = Array.from(boardEl.children);
  for (const child of children) {
    if (child.classList.contains('bento-split-cell')) {
      Array.from(child.children).forEach((swatchEl) =>
        drawCardToCanvas(ctx, swatchEl, originX, originY, preloadedVideoThumbs)
      );
    } else {
      drawCardToCanvas(ctx, child, originX, originY, preloadedVideoThumbs);
    }
  }

  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }

      const url = URL.createObjectURL(blob);
      const slug = `${topic}-${feeling}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');

      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug || 'bento-muse-board'}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve(true);
    }, 'image/png');
  });
}
