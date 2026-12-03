import { state, els } from '../state/store.js';
import {
  SLOT_CLASSES,
  captureCurrentSlotMap,
  disperseUnits,
  solveBoardLayout
} from '../layout/bentoGrid.js';
import { createCardElement } from './cardRenderer.js';

// Column count the board was last solved for; used to detect breakpoint changes.
let renderedColumns = null;

// Incremented on every render. If a render starts while another is still
// building (see hydratePhotoSwatches), the older one must not draw its stale result.
let renderSeq = 0;

function getActiveGridColumns() {
  if (typeof window === 'undefined') return 3;
  if (window.innerWidth <= 640) return 1;
  if (window.innerWidth <= 960) return 2;
  return 3;
}

export function renderBoard({ preserveLayout = false, lockedSlots = new Map() } = {}) {
  if (!els.moodboard) return;
  const renderId = ++renderSeq;
  const columns = getActiveGridColumns();
  renderedColumns = columns;
  const previousSlots = preserveLayout ? captureCurrentSlotMap().slotById : null;

  const filtered = state.cards.filter(
    (card) => card.type === 'swatch' || state.activeTypes.includes(card.type)
  );
  els.moodboard.innerHTML = '';

  if (!filtered.length) {
    els.moodboard.innerHTML = `
      <div class="bento-card span-col-2" role="status">
        <p>No cards matched your current filters. Try another topic or click <strong>Inspire Me</strong>.</p>
      </div>
    `;
    return;
  }

  const swatches = filtered.filter((c) => c.type === 'swatch');
  const standardCards = filtered.filter((c) => c.type !== 'swatch');

  const swatchUnits = [];
  for (let i = 0; i < swatches.length; i += 2) {
    const pair = swatches.slice(i, i + 2);
    if (pair.length === 2) {
      swatchUnits.push({
        type: 'swatch-pair',
        id: `pair-${pair[0].id}-${pair[1].id}`,
        slot: 'compact',
        items: pair
      });
    } else {
      swatchUnits.push({ ...pair[0], slot: 'compact' });
    }
  }

  const slotUnits = disperseUnits(standardCards, swatchUnits);

  // Both paths go through the solver so the finished board is always gapless.
  // When preserving, each unit's remembered slot is a preference the solver
  // keeps unless it has to change it (new swatches, a new column count, ...).
  const seededUnits = preserveLayout
    ? slotUnits.map((unit) => {
        if (unit.type === 'swatch-pair') {
          const matchedSlot =
            unit.items
              .map((item) => lockedSlots.get(item.id) || previousSlots?.get(item.id))
              .find(Boolean) ||
            unit.items[0]?.slot ||
            'compact';
          return { ...unit, slot: matchedSlot };
        }
        return {
          ...unit,
          slot:
            lockedSlots.get(unit.id) ||
            previousSlots?.get(unit.id) ||
            unit.slot ||
            'compact'
        };
      })
    : slotUnits;

  const assignedUnits = solveBoardLayout(seededUnits, {
    columns,
    sticky: preserveLayout
  });

  const renderCard = (card) =>
    createCardElement(card, {
      onSwatchesUpdated: () => renderBoard({ preserveLayout: true })
    });

  const fragment = document.createDocumentFragment();

  assignedUnits.forEach((unit) => {
    if (unit.type === 'swatch-pair') {
      const wrapper = document.createElement('div');
      wrapper.className = `bento-split-cell ${SLOT_CLASSES[unit.slot] || ''}`.trim();
      wrapper.dataset.slot = unit.slot || 'compact';
      unit.items.forEach((swatchCard) => wrapper.appendChild(renderCard(swatchCard)));
      fragment.appendChild(wrapper);
    } else {
      fragment.appendChild(renderCard(unit));
    }
  });

  // A newer render ran while this one was building and already drew the board.
  if (renderId !== renderSeq) return;
  els.moodboard.appendChild(fragment);
}

/**
 * Re-solves the board when the CSS grid switches between 3, 2 and 1 columns.
 * The layout is solved for a specific column count, so it has to be redone
 * when the breakpoint changes or the last row ends up ragged.
 */
export function watchGridColumns() {
  if (typeof window === 'undefined') return;
  let timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (renderedColumns === null || getActiveGridColumns() === renderedColumns) return;
      if (state.cards.length) renderBoard({ preserveLayout: true });
    }, 150);
  });
}
