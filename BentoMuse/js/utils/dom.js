import { els } from '../state/store.js';

const LOADING_STAGES = [
  'Generating Mood',
  'Building Grid',
  'Sorting Pieces',
  'Pulling Media',
  'Tuning Palette'
];

let loadingStageTimer = null;
let loadingStageIndex = 0;

export function escapeHTML(value = '') {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeAttr(value = '') {
  return escapeHTML(value);
}

export function startBoardLoadingCycle() {
  stopBoardLoadingCycle();
  loadingStageIndex = 0;

  if (els.boardLoadingStageText) {
    els.boardLoadingStageText.textContent = LOADING_STAGES[0];
  }

  loadingStageTimer = window.setInterval(() => {
    loadingStageIndex = (loadingStageIndex + 1) % LOADING_STAGES.length;
    if (els.boardLoadingStageText) {
      els.boardLoadingStageText.textContent = LOADING_STAGES[loadingStageIndex];
    }
  }, 950);
}

export function stopBoardLoadingCycle() {
  if (loadingStageTimer !== null) {
    window.clearInterval(loadingStageTimer);
    loadingStageTimer = null;
  }
}

export function setLoading(isLoading) {
  if (els.submitBtn) {
    els.submitBtn.disabled = isLoading;
    els.submitBtn.setAttribute('aria-busy', String(isLoading));
    const label = els.submitBtn.querySelector('span');
    if (label) {
      label.textContent = isLoading ? 'Curating…' : 'Inspire Me';
    }
  }

  if (els.moodboard) {
    els.moodboard.hidden = isLoading;
  }

  if (els.boardLoadingPlaceholder) {
    els.boardLoadingPlaceholder.hidden = !isLoading;
    if (isLoading) {
      startBoardLoadingCycle();
    } else {
      stopBoardLoadingCycle();
    }
  }
}
