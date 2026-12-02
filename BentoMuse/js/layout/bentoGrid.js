import { els } from '../state/store.js';

export const SLOT_CLASSES = {
  hero: 'span-col-2 span-row-2',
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

function simulatePlacement(units, columns = 3) {
  const occupied = new Set();
  const key = (r, c) => `${r},${c}`;
  const placements = [];
  let maxRow = 0;

  for (const unit of units) {
    const slot = unit.slot || 'compact';
    const { cols, rows } = SLOT_FOOTPRINT[slot] || SLOT_FOOTPRINT.compact;
    const w = Math.min(cols, columns);
    const h = Math.max(1, rows);

    let placedAt = null;
    for (let r = 0; r < maxRow + h + 4 && !placedAt; r++) {
      for (let c = 0; c <= columns - w; c++) {
        let fits = true;
        for (let dr = 0; dr < h && fits; dr++) {
          for (let dc = 0; dc < w && fits; dc++) {
            if (occupied.has(key(r + dr, c + dc))) fits = false;
          }
        }
        if (fits) {
          for (let dr = 0; dr < h; dr++) {
            for (let dc = 0; dc < w; dc++) {
              occupied.add(key(r + dr, c + dc));
            }
          }
          maxRow = Math.max(maxRow, r + h);
          placedAt = { r, c, w, h };
          break;
        }
      }
    }

    placements.push({ unit, placedAt });
  }

  let wastedCells = 0;
  for (let r = 0; r < maxRow; r++) {
    for (let c = 0; c < columns; c++) {
      if (!occupied.has(key(r, c))) wastedCells++;
    }
  }

  return { placements, maxRow, wastedCells };
}

function downgradeSlot(slot) {
  if (slot === 'hero') return 'wide';
  if (slot === 'wide' || slot === 'tall') return 'compact';
  return 'compact';
}

function repairGridGaps(units, columns = 3) {
  if (columns <= 1) {
    return units.map((u) => ({ ...u, slot: 'compact' }));
  }

  let current = units.map((u) => ({ ...u }));
  for (let pass = 0; pass < current.length * 2; pass++) {
    const { placements, maxRow } = simulatePlacement(current, columns);
    if (countInternalHoles(placements, maxRow, columns) === 0) break;

    let stepped = false;
    for (let i = current.length - 1; i >= 0; i--) {
      const slot = current[i].slot || 'compact';
      if (slot !== 'compact' && placements[i]?.placedAt) {
        current[i] = { ...current[i], slot: downgradeSlot(slot) };
        stepped = true;
        break;
      }
    }
    if (!stepped) break;
  }

  return current;
}

function scoreGridPlacement(units, columns = 3) {
  const { maxRow, wastedCells } = simulatePlacement(units, columns);
  let consecutiveWide = 0;
  let widePenalty = 0;
  let variedSlots = 0;

  for (const unit of units) {
    const slot = unit.slot || 'compact';
    if (slot !== 'compact') variedSlots++;
    const { cols } = SLOT_FOOTPRINT[slot] || SLOT_FOOTPRINT.compact;
    const w = Math.min(cols, columns);

    if (w >= 2) {
      consecutiveWide++;
      if (consecutiveWide >= 2) widePenalty += 2;
    } else {
      consecutiveWide = 0;
    }
  }

  return {
    wastedCells: wastedCells + widePenalty,
    maxRow,
    variedSlots
  };
}

function isBetterPlacement(next, current) {
  if (next.wastedCells !== current.wastedCells) {
    return next.wastedCells < current.wastedCells;
  }
  if (next.variedSlots !== current.variedSlots) {
    return next.variedSlots > current.variedSlots;
  }
  return next.maxRow < current.maxRow;
}

function getLastRowStats(units, columns = 3) {
  const { placements, maxRow } = simulatePlacement(units, columns);
  if (maxRow === 0) {
    return { placements, maxRow: 0, lastRowFilled: 0, lastRowMissing: 0 };
  }

  const occupied = new Set();
  for (const { unit, placedAt } of placements) {
    if (!placedAt) continue;
    for (let dr = 0; dr < placedAt.h; dr++) {
      for (let dc = 0; dc < placedAt.w; dc++) {
        occupied.add(`${placedAt.r + dr},${placedAt.c + dc}`);
      }
    }
  }

  const lastRow = maxRow - 1;
  let lastRowFilled = 0;
  for (let c = 0; c < columns; c++) {
    if (occupied.has(`${lastRow},${c}`)) lastRowFilled++;
  }

  return {
    placements,
    maxRow,
    lastRowFilled,
    lastRowMissing: columns - lastRowFilled
  };
}

function canPromoteTo(unit, targetSlot, columns) {
  if (columns < 2) return false;
  const allowed = ALLOWED_SLOTS[unit.type] || ['compact'];
  if (!allowed.includes(targetSlot)) return false;
  if (targetSlot === 'wide' && columns < 2) return false;
  return true;
}

function countInternalHoles(placements, maxRow, columns) {
  if (maxRow <= 1) return 0;
  const occupied = new Set();
  for (const { placedAt } of placements) {
    if (!placedAt) continue;
    for (let dr = 0; dr < placedAt.h; dr++) {
      for (let dc = 0; dc < placedAt.w; dc++) {
        occupied.add(`${placedAt.r + dr},${placedAt.c + dc}`);
      }
    }
  }
  let holes = 0;
  // Check rows 0 .. maxRow - 2 for mid-grid gaps
  for (let r = 0; r < maxRow - 1; r++) {
    for (let c = 0; c < columns; c++) {
      if (!occupied.has(`${r},${c}`)) holes++;
    }
  }
  return holes;
}

/**
 * Promotes eligible compact cards to 'wide' (2x1) or 'tall' (1x2) until
 * total grid area fills the final row cleanly (wastedCells === 0).
 */
export function balanceLastRow(units, columns = 3) {
  if (units.length < 2 || columns < 2) return units;

  let current = units.map((u) => ({ ...u }));

  // Up to 2 promotion steps (handles both 1-cell and 2-cell bottom-row deficits on a 3-col grid)
  for (let step = 0; step < columns; step++) {
    const sim = simulatePlacement(current, columns);
    if (sim.wastedCells === 0) break;

    let bestCandidate = null;
    let bestSim = sim;

    // Try promoting each compact card (starting from the bottom of the board upward)
    for (let i = current.length - 1; i >= 0; i--) {
      if ((current[i].slot || 'compact') !== 'compact') continue;

      for (const target of ['wide', 'tall']) {
        if (!canPromoteTo(current[i], target, columns)) continue;

        const candidate = current.map((u, idx) =>
          idx === i ? { ...u, slot: target } : u
        );
        const nextSim = simulatePlacement(candidate, columns);
        const nextHoles = countInternalHoles(nextSim.placements, nextSim.maxRow, columns);
        const curHoles = countInternalHoles(bestSim.placements, bestSim.maxRow, columns);

        // Accept if it reduces wastedCells without creating internal mid-grid holes
        if (nextHoles <= curHoles && nextSim.wastedCells < bestSim.wastedCells) {
          bestCandidate = candidate;
          bestSim = nextSim;
        }
      }
    }

    if (!bestCandidate) break;
    current = bestCandidate;
  }

  return current;
}

export function solveBoardLayout(units, { columns = 3, attempts = 30 } = {}) {
  if (!units.length) return [];

  const buildCandidate = (items) =>
    balanceLastRow(repairGridGaps(assignAdaptiveSlots(items), columns), columns);

  let bestUnits = buildCandidate(units);
  let bestScore = scoreGridPlacement(bestUnits, columns);

  for (let i = 1; i < attempts; i++) {
    const candidate = buildCandidate(shuffleArray(units));
    const score = scoreGridPlacement(candidate, columns);

    if (isBetterPlacement(score, bestScore)) {
      bestUnits = candidate;
      bestScore = score;
    }
  }

  return bestUnits;
}
