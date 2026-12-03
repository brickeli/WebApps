import { els } from '../state/store.js';

export const SLOT_CLASSES = {
  hero: 'span-col-2 span-row-2',
  full: 'span-col-3',
  wide: 'span-col-2',
  tall: 'span-row-2',
  compact: ''
};

export const ALLOWED_SLOTS = {
  photo: ['hero', 'wide', 'tall', 'compact'],
  gif: ['wide', 'tall', 'compact'],
  video: ['hero', 'tall', 'compact'],
  quote: ['wide', 'compact'],
  article: ['wide', 'tall', 'compact'],
  swatch: ['compact'],
  'swatch-pair': ['compact', 'wide']
};

export const SLOT_FOOTPRINT = {
  compact: { cols: 1, rows: 1 },
  wide: { cols: 2, rows: 1 },
  tall: { cols: 1, rows: 2 },
  hero: { cols: 2, rows: 2 },
  full: { cols: 3, rows: 1 },
  swatch: { cols: 1, rows: 1 },
  'swatch-pair': { cols: 1, rows: 1 }
};

export const WIDE_TWO_THIRD_TYPES = new Set(['article', 'gif', 'photo', 'video']);

const ZERO_GAP_TEMPLATES = {
  1: [['compact'], ['wide']],
  2: [
    ['wide', 'compact'],
    ['compact', 'wide']
  ],
  3: [
    ['compact', 'compact', 'compact'],
    ['wide', 'compact', 'compact']
  ],
  4: [
    ['wide', 'compact', 'wide', 'compact'],
    ['compact', 'wide', 'compact', 'compact']
  ],
  5: [
    ['wide', 'compact', 'compact', 'wide', 'compact'],
    ['compact', 'compact', 'wide', 'compact', 'compact']
  ],
  6: [
    ['hero', 'tall', 'compact', 'compact', 'compact', 'compact'],
    ['wide', 'compact', 'wide', 'compact', 'compact', 'compact']
  ],
  7: [
    ['hero', 'tall', 'wide', 'compact', 'compact', 'compact', 'compact'],
    ['wide', 'compact', 'compact', 'wide', 'compact', 'compact', 'compact']
  ]
};

export function captureCurrentSlotMap() {
  const slotById = new Map();
  const orderedIds = [];

  if (!els.moodboard) return { slotById, orderedIds };

  els.moodboard
    .querySelectorAll('.bento-card[data-id], .bento-tall-split[data-slot], .bento-wide-split[data-slot]')
    .forEach((node) => {
      if (node.matches('.bento-card[data-id]')) {
        const id = node.dataset.id;
        slotById.set(id, node.dataset.slot || 'compact');
        orderedIds.push(id);
      } else {
        const containerSlot = node.dataset.slot || 'compact';
        node.querySelectorAll('.bento-card[data-id]').forEach((childCard) => {
          const id = childCard.dataset.id;
          slotById.set(id, containerSlot);
          orderedIds.push(id);
        });
      }
    });

  return { slotById, orderedIds };
}

export function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function remixBoard(cards, { reshuffleOrder = true } = {}) {
  return reshuffleOrder ? shuffleArray(cards) : [...cards];
}

export function disperseUnits(standardCards, swatches) {
  if (!swatches.length) return [...standardCards];
  if (!standardCards.length) return [...swatches];

  const result = [...standardCards];
  const slotsCount = result.length + 1;

  swatches.forEach((swatch, idx) => {
    const ratio = (idx + 1) / (swatches.length + 1);
    const insertAt = Math.max(1, Math.min(result.length, Math.round(ratio * slotsCount) + idx));
    result.splice(insertAt, 0, swatch);
  });

  return result;
}

function canUnitFillSlot(unit, slot) {
  if (unit.type === 'wide-split') return slot === 'wide-split' || slot === 'wide';
  if (unit.type === 'tall-split') return slot === 'tall-split' || slot === 'tall';
  return (ALLOWED_SLOTS[unit.type] || ['compact']).includes(slot);
}

function inferTopicSlot(unit, totalUnits, index) {
  if (unit.type === 'swatch' || unit.type === 'swatch-pair') return 'compact';
  if (totalUnits <= 2) return 'compact';

  // Give visual/feature cards occasional variety without starving compact row fillers
  if (index === 0 && totalUnits >= 5 && (unit.type === 'photo' || unit.type === 'video')) {
    return 'hero';
  }
  if (unit.type === 'article' || unit.type === 'quote') {
    return index % 3 === 1 ? 'wide' : 'compact';
  }
  if (unit.type === 'gif' || unit.type === 'photo') {
    return index % 4 === 2 ? 'tall' : 'compact';
  }
  return 'compact';
}

export function assignAdaptiveSlots(units) {
  const count = units.length;
  if (count === 0) return [];

  const templateKey = Math.min(count, 7);
  const options = ZERO_GAP_TEMPLATES[templateKey] || ZERO_GAP_TEMPLATES[7];
  const template = options[Math.floor(Math.random() * options.length)];

  const remaining = [...units];
  const assigned = [];

  for (let i = 0; i < template.length && remaining.length; i++) {
    const slot = template[i];
    const prevUnit = assigned[assigned.length - 1];
    const prevWasSwatch =
      prevUnit && (prevUnit.type === 'swatch' || prevUnit.type === 'swatch-pair');

    let matchIndex = remaining.findIndex((u) => {
      const isSwatch = u.type === 'swatch' || u.type === 'swatch-pair';
      if (prevWasSwatch && isSwatch) return false;
      return canUnitFillSlot(u, slot);
    });

    if (matchIndex === -1) {
      matchIndex = remaining.findIndex((u) => canUnitFillSlot(u, slot));
    }

    const chosenIndex = matchIndex !== -1 ? matchIndex : 0;
    const [unit] = remaining.splice(chosenIndex, 1);
    assigned.push({ ...unit, slot });
  }

  let idx = assigned.length;
  while (remaining.length) {
    const [extra] = remaining.splice(0, 1);
    const preferred = inferTopicSlot(extra, count, idx++);
    const allowed = ALLOWED_SLOTS[extra.type] || ['compact'];
    const slot = allowed.includes(preferred)
      ? preferred
      : allowed.includes('compact')
        ? 'compact'
        : allowed[0];
    assigned.push({ ...extra, slot });
  }

  return assigned;
}

/* ------------------------------------------------------------------ *
 * Gapless layout solver
 *
 * A board is gapless when, after CSS `grid-auto-flow: dense` has placed
 * every card, the occupied cells form a perfect rectangle. Instead of
 * picking slots heuristically and patching the last row afterwards, we
 * search for slot assignments that satisfy that condition outright, using
 * the same placement rule the browser uses.
 * ------------------------------------------------------------------ */

function footprintFor(slot, columns) {
  const { cols, rows } = SLOT_FOOTPRINT[slot] || SLOT_FOOTPRINT.compact;
  return { w: Math.min(cols, columns), h: Math.max(1, rows) };
}

const popcount = (n) => {
  let c = 0;
  for (; n; n &= n - 1) c++;
  return c;
};

/** Mirrors `grid-auto-flow: dense`: first free spot in row-major order. */
function placeDense(rows, w, h, columns) {
  const next = rows.slice();
  const runMask = (1 << w) - 1;
  for (let r = 0; ; r++) {
    for (let c = 0; c <= columns - w; c++) {
      const mask = runMask << c;
      let fits = true;
      for (let dr = 0; dr < h && fits; dr++) {
        if (((next[r + dr] || 0) & mask) !== 0) fits = false;
      }
      if (!fits) continue;
      for (let dr = 0; dr < h; dr++) next[r + dr] = (next[r + dr] || 0) | mask;
      return next;
    }
  }
}

/** True when the placed units leave no empty cell anywhere in the board. */
export function isGapless(units, columns = 3) {
  if (!units.length) return true;
  const full = (1 << columns) - 1;
  let rows = [];
  for (const unit of units) {
    const { w, h } = footprintFor(unit.slot || 'compact', columns);
    rows = placeDense(rows, w, h, columns);
  }
  return rows.every((mask) => mask === full);
}

// Relative odds of trying each slot first; keeps boards mostly compact with variety.
const SLOT_WEIGHT = { compact: 5, wide: 2, tall: 2, hero: 1.2, full: 0.4 };

function strictSlots(unit, columns) {
  if (columns <= 1) return ['compact'];
  return ALLOWED_SLOTS[unit.type] || ['compact'];
}

function slotOptions(unit, columns, relaxed) {
  const strict = strictSlots(unit, columns);
  if (!relaxed) return strict;
  // Relaxed mode lets any card stretch sideways (never taller) so a board
  // that cannot tile with the type rules can still close its last row.
  const extra = columns >= 3 ? ['wide', 'full'] : ['wide'];
  return [...new Set([...strict, ...extra])];
}

/** Weighted shuffle (Efraimidis-Spirakis); `preferred` is tried first when sticky. */
function orderOptions(options, unit, columns, relaxed, sticky) {
  const strict = new Set(strictSlots(unit, columns));
  const keyed = options.map((slot) => {
    let weight = SLOT_WEIGHT[slot] || 1;
    if (!strict.has(slot)) weight *= 0.3;
    return { slot, key: -Math.log(Math.random() || 1e-9) / weight };
  });
  keyed.sort((a, b) => a.key - b.key);
  const ordered = keyed.map((k) => k.slot);
  if (sticky && unit.slot && ordered.includes(unit.slot)) {
    return [unit.slot, ...ordered.filter((s) => s !== unit.slot)];
  }
  return ordered;
}

/**
 * Depth-first search over slot choices, in unit order. Failed states are
 * memoised on the occupancy of rows that are not yet completely filled.
 * Returns { slots, complete } where `complete` means the search space was
 * exhausted (so a null result is a proof that no solution exists).
 */
function searchGapless(units, columns, optionLists, budget) {
  const n = units.length;
  const full = (1 << columns) - 1;

  const suffixMaxArea = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const best = Math.max(
      ...optionLists[i].map((slot) => {
        const { w, h } = footprintFor(slot, columns);
        return w * h;
      })
    );
    suffixMaxArea[i] = suffixMaxArea[i + 1] + best;
  }

  const failed = new Set();
  const chosen = new Array(n);
  let nodes = 0;
  let exhausted = false;

  const dfs = (i, rows) => {
    if (i === n) return rows.every((mask) => mask === full);
    if (++nodes > budget) {
      exhausted = true;
      return false;
    }

    // Cells still empty inside the board must be fillable by what is left.
    let free = 0;
    for (const mask of rows) free += columns - popcount(mask);
    if (free > suffixMaxArea[i]) return false;

    let start = 0;
    while (start < rows.length && rows[start] === full) start++;
    const key = `${i}|${rows.slice(start).join(',')}`;
    if (failed.has(key)) return false;

    for (const slot of optionLists[i]) {
      const { w, h } = footprintFor(slot, columns);
      chosen[i] = slot;
      if (dfs(i + 1, placeDense(rows, w, h, columns))) return true;
      if (exhausted) return false;
    }

    failed.add(key);
    return false;
  };

  const ok = dfs(0, []);
  return { slots: ok ? chosen.slice() : null, complete: !exhausted };
}

function scoreLayout(units, slots, columns, sticky) {
  let score = 0;
  let consecutiveWide = 0;
  let nonCompact = 0;
  let heroes = 0;

  slots.forEach((slot, i) => {
    const unit = units[i];
    if (sticky && unit.slot && unit.slot !== slot) score += 100; // keep the board stable
    if (!strictSlots(unit, columns).includes(slot)) score += 10; // bent a type rule
    if (slot !== 'compact') nonCompact++;
    if (slot === 'hero') heroes++;

    if (footprintFor(slot, columns).w >= 2) {
      consecutiveWide++;
      if (consecutiveWide >= 2) score += 3;
    } else {
      consecutiveWide = 0;
    }
  });

  const targetVariety = Math.round(units.length / 3);
  score += Math.abs(nonCompact - targetVariety);
  score += Math.max(0, heroes - 1) * 4;
  return score;
}

/**
 * Guaranteed fallback: every card compact, with the final card stretched
 * sideways to close the last row. Works for any card count and column count.
 */
function forceGapless(units, columns) {
  const slots = units.map(() => 'compact');
  const leftover = units.length % columns;
  if (leftover !== 0) {
    const width = columns - leftover + 1; // cells the last card must cover
    slots[slots.length - 1] = width >= 3 ? 'full' : width === 2 ? 'wide' : 'compact';
  }
  return units.map((u, i) => ({ ...u, slot: slots[i] }));
}

/**
 * Assigns a slot to every unit so the finished board has no empty cells.
 * Unit order is preserved.
 *
 * sticky: treat each unit's current `slot` as a preference and change as few
 *         as possible (used when re-solving an existing board).
 */
export function solveBoardLayout(
  units,
  { columns = 3, attempts = 24, budget = 6000, sticky = false } = {}
) {
  if (!units.length) return [];
  if (columns <= 1) return units.map((u) => ({ ...u, slot: 'compact' }));

  for (const relaxed of [false, true]) {
    let best = null;
    let bestScore = Infinity;

    for (let attempt = 0; attempt < attempts; attempt++) {
      const optionLists = units.map((unit) =>
        orderOptions(slotOptions(unit, columns, relaxed), unit, columns, relaxed, sticky)
      );
      const { slots, complete } = searchGapless(units, columns, optionLists, budget);

      if (!slots) {
        if (complete) break; // proven impossible under these rules
        continue;
      }

      const score = scoreLayout(units, slots, columns, sticky);
      if (score < bestScore) {
        best = slots;
        bestScore = score;
      }
      if (sticky && bestScore === 0) break; // nothing needed to change
    }

    if (best) return units.map((u, i) => ({ ...u, slot: best[i] }));
  }

  return forceGapless(units, columns);
}
