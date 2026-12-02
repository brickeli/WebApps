import { STORAGE_KEYS, state, els } from '../state/store.js';
import { applyAccentRGB } from '../utils/color.js';

export function initTheme() {
  els.themeToggle?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem(STORAGE_KEYS.theme, next);
    if (state.activeMoodAccent) {
      applyAccentRGB(state.activeMoodAccent);
    }
  });
}

export function initHelpModal() {
  if (!els.helpBtn || !els.helpModal || !els.closeHelpBtn) return;

  let lastFocused = null;

  const openModal = () => {
    lastFocused = document.activeElement;
    els.helpModal.hidden = false;
    els.helpBtn.setAttribute('aria-expanded', 'true');
    els.closeHelpBtn.focus();
  };

  const closeModal = () => {
    if (els.helpModal.hidden) return;
    els.helpModal.hidden = true;
    els.helpBtn.setAttribute('aria-expanded', 'false');
    (lastFocused || els.helpBtn).focus();
  };

  els.helpBtn.addEventListener('click', openModal);
  els.closeHelpBtn.addEventListener('click', closeModal);

  els.helpModal.addEventListener('click', (event) => {
    if (event.target === els.helpModal) closeModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !els.helpModal.hidden) {
      event.preventDefault();
      closeModal();
    }
  });
}
