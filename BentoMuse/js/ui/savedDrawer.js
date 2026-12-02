import { state, els, saveSavedCards } from '../state/store.js';
import { escapeHTML, escapeAttr } from '../utils/dom.js';
import { getReadableTextRGB } from '../utils/color.js';

export function updateSavedCount() {
  if (!els.savedCount) return;
  els.savedCount.textContent = String(Object.keys(state.savedCards).length);
}

function renderSavedItemPreview(card) {
  if (card.type === 'swatch') {
    const rgbStr = card.rgb || card.mediaUrl || '71, 105, 148';
    const fgRgb = card.fgRgb || getReadableTextRGB(rgbStr);
    const label = card.label || card.title || 'Swatch';
    const codeText = `rgb(${rgbStr})`;

    return `
      <div
        class="saved-swatch-preview"
        style="--swatch-rgb: ${escapeAttr(rgbStr)}; --swatch-fg: ${escapeAttr(fgRgb)}"
      >
        <span class="saved-swatch-label">${escapeHTML(label)}</span>
        <button
          type="button"
          class="saved-swatch-code"
          data-copy-rgb="${escapeAttr(codeText)}"
          title="Copy ${escapeAttr(codeText)}"
          aria-label="Copy color ${escapeAttr(codeText)}"
        >
          ${escapeHTML(codeText)}
        </button>
      </div>
    `;
  }

  if (card.type === 'photo' || card.type === 'gif') {
    return `
      <img
        class="saved-item-thumb"
        src="${escapeAttr(card.mediaUrl)}"
        alt="${escapeAttr(card.title || card.type)}"
        loading="lazy"
      />
      <p class="saved-item-title">${escapeHTML(card.title || 'Untitled')}</p>
    `;
  }

  if (card.type === 'quote') {
    return `<blockquote class="saved-item-quote">“${escapeHTML(card.content)}”</blockquote>`;
  }

  if (card.type === 'article') {
    return `
      <h3 class="saved-item-title">${escapeHTML(card.title)}</h3>
      <p class="saved-item-excerpt">${escapeHTML(card.content)}</p>
    `;
  }

  if (card.type === 'video') {
    return `
      <p class="saved-item-title">${escapeHTML(card.title || 'Saved Video')}</p>
      ${
        card.sourceUrl
          ? `<a href="${escapeAttr(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Open Video ↗</a>`
          : ''
      }
    `;
  }

  return '';
}

export function renderSavedDrawer() {
  updateSavedCount();
  if (!els.savedDrawerList) return;

  const allSaved = Object.values(state.savedCards);
  const filtered =
    state.savedFilter === 'all'
      ? allSaved
      : allSaved.filter((card) => card.type === state.savedFilter);

  if (!filtered.length) {
    const plural = state.savedFilter === 'swatch' ? 'swatches' : `${state.savedFilter}s`;
    const label =
      state.savedFilter === 'all'
        ? 'No saved items yet. Click the bookmark icon on any card to save it here.'
        : `No saved ${plural} in this view.`;
    els.savedDrawerList.innerHTML = `<p class="drawer-empty">${escapeHTML(label)}</p>`;
    return;
  }

  els.savedDrawerList.innerHTML = filtered
    .map((card) => {
      const attrText = card.attribution || card.sourceUrl || '';
      return `
        <article class="saved-item" data-saved-item-id="${escapeAttr(card.id)}">
          <div class="saved-item-top">
            <span class="badge">${escapeHTML(card.type.toUpperCase())}</span>
            <button
              type="button"
              class="remove-saved-btn"
              data-remove-saved="${escapeAttr(card.id)}"
              aria-label="Remove from saved"
            >
              Remove
            </button>
          </div>
          ${renderSavedItemPreview(card)}
          <footer class="saved-item-footer">
            <span>${escapeHTML(attrText)}</span>
            ${
              card.sourceUrl && card.type !== 'video'
                ? `<a href="${escapeAttr(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`
                : ''
            }
          </footer>
        </article>
      `;
    })
    .join('');
}

export function syncBoardSaveButtonState(cardId) {
  const nowSaved = Boolean(state.savedCards[cardId]);
  const btn = els.moodboard?.querySelector(`.save-btn[data-save-id="${CSS.escape(cardId)}"]`);
  if (!btn) return;
  btn.setAttribute('aria-pressed', String(nowSaved));
  btn.setAttribute('aria-label', nowSaved ? 'Remove saved card' : 'Save card');
  btn.setAttribute('title', nowSaved ? 'Saved' : 'Save');
  const path = btn.querySelector('path');
  if (path) path.setAttribute('fill', nowSaved ? 'currentColor' : 'none');
}

export function initSavedDrawer() {
  updateSavedCount();
  if (!els.savedBtn || !els.savedDrawer || !els.closeSavedBtn) return;

  let lastFocused = null;

  const openDrawer = () => {
    lastFocused = document.activeElement;
    renderSavedDrawer();
    els.savedDrawer.hidden = false;
    els.savedBtn.setAttribute('aria-expanded', 'true');
    els.closeSavedBtn.focus();
  };

  const closeDrawer = () => {
    if (els.savedDrawer.hidden) return;
    els.savedDrawer.hidden = true;
    els.savedBtn.setAttribute('aria-expanded', 'false');
    (lastFocused || els.savedBtn).focus();
  };

  els.savedBtn.addEventListener('click', openDrawer);
  els.closeSavedBtn.addEventListener('click', closeDrawer);

  els.savedDrawer.addEventListener('click', (event) => {
    if (event.target === els.savedDrawer) {
      closeDrawer();
      return;
    }

    const copyBtn = event.target.closest('.saved-swatch-code[data-copy-rgb]');
    if (copyBtn) {
      const rgbText = copyBtn.dataset.copyRgb;
      navigator.clipboard?.writeText(rgbText);
      const original = copyBtn.textContent;
      copyBtn.textContent = 'Copied!';
      setTimeout(() => {
        copyBtn.textContent = original;
      }, 1200);
      return;
    }

    const removeBtn = event.target.closest('.remove-saved-btn[data-remove-saved]');
    if (removeBtn) {
      const id = removeBtn.dataset.removeSaved;
      delete state.savedCards[id];
      saveSavedCards();
      syncBoardSaveButtonState(id);
      renderSavedDrawer();
    }
  });

  els.savedFilterTabs?.addEventListener('click', (event) => {
    const tab = event.target.closest('.drawer-tab[data-saved-filter]');
    if (!tab) return;

    state.savedFilter = tab.dataset.savedFilter;
    els.savedFilterTabs.querySelectorAll('.drawer-tab').forEach((btn) => {
      btn.setAttribute('aria-selected', String(btn === tab));
    });
    renderSavedDrawer();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.savedDrawer.hidden) {
      event.preventDefault();
      closeDrawer();
    }
  });
}
