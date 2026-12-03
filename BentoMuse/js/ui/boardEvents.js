import { fetchInspirationBatch } from '../api/index.js';
import {
  API_KEYS,
  state,
  els,
  savePinnedCards,
  saveSavedCards
} from '../state/store.js';
import { renderBoard } from '../render/boardRenderer.js';
import { updateSavedCount, renderSavedDrawer } from './savedDrawer.js';

export async function rerollSingleCard(cardId, triggerBtn) {
  const index = state.cards.findIndex((c) => c.id === cardId);
  if (index === -1) return;

  const existing = state.cards[index];
  if (existing.type === 'swatch') return;

  if (triggerBtn) {
    triggerBtn.disabled = true;
    triggerBtn.classList.add('is-spinning');
  }

  try {
    // Exclude everything on the board, including this card, so a reroll changes it.
    // Rerolled cards keep their original id (pins/saves point at it), so the item
    // actually shown is tracked in sourceId.
    const usedIds = new Set(state.cards.map((c) => c.sourceId || c.id));
    const batch = await fetchInspirationBatch({
      topic: state.topic,
      feeling: state.feeling,
      activeTypes: [existing.type],
      keys: API_KEYS,
      excludeIds: [...usedIds]
    });

    usedIds.delete(existing.sourceId || cardId);
    const replacement =
      batch.find((item) => item && item.type === existing.type && !usedIds.has(item.id)) ||
      batch.find((item) => item && item.type === existing.type);

    if (!replacement) return;

    const mergedCard = {
      ...replacement,
      sourceId: replacement.id,
      id: existing.id,
      slot: existing.slot
    };

    state.cards[index] = mergedCard;

    if (state.pinnedCards[cardId]) {
      state.pinnedCards[cardId] = mergedCard;
      savePinnedCards();
    }

    if (state.savedCards[cardId]) {
      state.savedCards[cardId] = mergedCard;
      saveSavedCards();
      updateSavedCount();
    }

    const lockedSlots = new Map([[mergedCard.id, existing.slot]]);

    if (existing.type === 'photo') {
      state.cards = state.cards.filter(
        (c) => !(c.type === 'swatch' && c.id.startsWith('swatch-img-'))
      );
    }

    renderBoard({ preserveLayout: true, lockedSlots });
  } finally {
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.classList.remove('is-spinning');
    }
  }
}

export function initBoardInteractions() {
  els.moodboard?.addEventListener('click', async (event) => {
    const rerollBtn = event.target.closest('.reroll-btn[data-reroll-id]');
    if (rerollBtn) {
      await rerollSingleCard(rerollBtn.dataset.rerollId, rerollBtn);
      return;
    }

    const pinBtn = event.target.closest('.pin-btn[data-pin-id]');
    if (pinBtn) {
      const cardId = pinBtn.dataset.pinId;
      const card = state.cards.find((c) => c.id === cardId) || state.pinnedCards[cardId];
      if (!card) return;

      if (state.pinnedCards[cardId]) {
        delete state.pinnedCards[cardId];
      } else {
        state.pinnedCards[cardId] = card;
      }
      savePinnedCards();

      const nowPinned = Boolean(state.pinnedCards[cardId]);
      pinBtn.setAttribute('aria-pressed', String(nowPinned));
      pinBtn.setAttribute('aria-label', nowPinned ? 'Unpin card' : 'Pin card');
      const path = pinBtn.querySelector('path');
      if (path) path.setAttribute('fill', nowPinned ? 'currentColor' : 'none');
      return;
    }

    const saveBtn = event.target.closest('.save-btn[data-save-id]');
    if (saveBtn) {
      const cardId = saveBtn.dataset.saveId;
      const card =
        state.cards.find((c) => c.id === cardId) ||
        state.pinnedCards[cardId] ||
        state.savedCards[cardId];
      if (!card) return;

      if (state.savedCards[cardId]) {
        delete state.savedCards[cardId];
      } else {
        state.savedCards[cardId] = card;
      }
      saveSavedCards();

      const nowSaved = Boolean(state.savedCards[cardId]);
      saveBtn.setAttribute('aria-pressed', String(nowSaved));
      saveBtn.setAttribute('aria-label', nowSaved ? 'Remove saved card' : 'Save card');
      saveBtn.setAttribute('title', nowSaved ? 'Saved' : 'Save');
      const path = saveBtn.querySelector('path');
      if (path) path.setAttribute('fill', nowSaved ? 'currentColor' : 'none');

      updateSavedCount();
      if (els.savedDrawer && !els.savedDrawer.hidden) {
        renderSavedDrawer();
      }
      return;
    }

    const swatchTarget = event.target.closest('.swatch[data-rgb], .card-swatch[data-rgb]');
    if (swatchTarget) {
      const rgbText = swatchTarget.dataset.rgb;
      const toast = swatchTarget.closest('.swatch-group')?.querySelector('.copied-toast');
      const codeEl = swatchTarget.matches('.card-swatch')
        ? swatchTarget.querySelector('.swatch-code')
        : null;

      try {
        await navigator.clipboard.writeText(rgbText);
        if (toast) {
          toast.textContent = 'Copied';
          toast.hidden = false;
          clearTimeout(toast._hideTimer);
          toast._hideTimer = setTimeout(() => (toast.hidden = true), 1200);
        }
        if (codeEl) {
          const originalText = codeEl.dataset.originalText || codeEl.textContent;
          codeEl.dataset.originalText = originalText;
          codeEl.textContent = 'Copied!';
          clearTimeout(codeEl._copyTimer);
          codeEl._copyTimer = setTimeout(() => (codeEl.textContent = originalText), 1200);
        }
      } catch {
        // Clipboard permission fallback ignored silently
      }
    }
  });
}
