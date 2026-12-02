import { state, els } from '../state/store.js';
import {
  SLOT_CLASSES,
  captureCurrentSlotMap,
  disperseUnits,
  solveBoardLayout
} from '../layout/bentoGrid.js';
import { createCardElement } from './cardRenderer.js';

function getActiveGridColumns() {
  if (typeof window === 'undefined') return 3;
  if (window.innerWidth <= 640) return 1;
  if (window.innerWidth <= 960) return 2;
  return 3;
}

export function renderBoard({ preserveLayout = false, lockedSlots = new Map() } = {}) {
  if (!els.moodboard) return;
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

  const assignedUnits = preserveLayout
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
    : solveBoardLayout(slotUnits, { columns: getActiveGridColumns() });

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

  els.moodboard.appendChild(fragment);
}
