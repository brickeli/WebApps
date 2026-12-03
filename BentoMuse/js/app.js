import { MOOD_MAP, buildQueries, getRandomSeed } from './data/moods.js';
import { fetchInspirationBatch } from './api/index.js';
import { exportBoardAsPNG } from './utils/exportImage.js';
import {
  API_KEYS,
  state,
  els,
  saveActiveTypes
} from './state/store.js';
import { setLoading } from './utils/dom.js';
import { applyMoodBaseline, buildSwatchCard } from './utils/color.js';
import { remixBoard, assignAdaptiveSlots } from './layout/bentoGrid.js';
import { renderBoard, watchGridColumns } from './render/boardRenderer.js';
import { initBoardInteractions } from './ui/boardEvents.js';
import { initSavedDrawer } from './ui/savedDrawer.js';
import { initTheme, initHelpModal } from './ui/modals.js';

function populateFeelingsSelect() {
  if (!els.feelingSelect) return;

  const fragment = document.createDocumentFragment();
  Object.entries(MOOD_MAP).forEach(([key, { label }]) => {
    const isSelected = key === state.feeling;
    fragment.appendChild(new Option(label, key, isSelected, isSelected));
  });

  els.feelingSelect.replaceChildren(fragment);
}

function syncFilterPills() {
  els.pills.forEach((pill) => {
    const isActive = state.activeTypes.includes(pill.dataset.type);
    pill.setAttribute('aria-pressed', String(isActive));
  });
}

function initFilters() {
  syncFilterPills();

  els.filterBar?.addEventListener('click', (event) => {
    const pill = event.target.closest('.pill[data-type]');
    if (!pill) return;

    const type = pill.dataset.type;
    const exists = state.activeTypes.includes(type);

    if (exists) {
      if (state.activeTypes.length === 1) return;
      state.activeTypes = state.activeTypes.filter((t) => t !== type);
    } else {
      state.activeTypes = [...state.activeTypes, type];
    }

    saveActiveTypes();
    syncFilterPills();
    renderBoard();
  });
}

async function generateInspiration() {
  const topic = els.topicInput.value.trim();
  const feeling = els.feelingSelect.value;
  if (!topic) return;

  state.topic = topic;
  state.feeling = feeling;
  applyMoodBaseline(feeling);

  const keptPinned = Object.values(state.pinnedCards).filter((card) =>
    state.activeTypes.includes(card.type)
  );
  const pinnedTypes = new Set(keptPinned.map((c) => c.type));
  const typesToFetch = state.activeTypes.filter((type) => !pinnedTypes.has(type));

  const mood = MOOD_MAP[feeling];
  const initialSwatches = mood?.accent
    ? [
        buildSwatchCard({
          id: `swatch-mood-${feeling}`,
          label: `${mood.label} Mood`,
          rgb: mood.accent,
          sourceTitle: mood.label
        })
      ]
    : [];

  setLoading(true);
  try {
    const { visualQuery, textualQuery } = buildQueries(topic, feeling);
    const freshCards = typesToFetch.length
      ? await fetchInspirationBatch({
          topic,
          visualQuery,
          textualQuery,
          activeTypes: typesToFetch,
          keys: API_KEYS
        })
      : [];

    const existingIds = new Set(keptPinned.map((c) => c.id));
    const uniqueFresh = freshCards.filter((c) => c && !existingIds.has(c.id));

    state.cards = remixBoard(
      [...keptPinned, ...uniqueFresh, ...initialSwatches],
      { reshuffleOrder: true }
    );
    renderBoard();
  } finally {
    setLoading(false);
  }
}

function init() {
  els.topicInput.value = state.topic;
  populateFeelingsSelect();
  applyMoodBaseline(state.feeling);
  initTheme();
  initFilters();
  initBoardInteractions();
  watchGridColumns();
  initHelpModal();
  initSavedDrawer();

  els.form?.addEventListener('submit', (event) => {
    event.preventDefault();
    generateInspiration();
  });

  els.shuffleBtn?.addEventListener('click', () => {
    if (state.cards.length < 2) return;
    state.cards = remixBoard(state.cards, { reshuffleOrder: true });
    renderBoard();
  });

  els.randomSeedBtn?.addEventListener('click', () => {
    let next = getRandomSeed();
    while (next.topic === state.topic && Object.keys(MOOD_MAP).length > 1) {
      next = getRandomSeed();
    }
    els.topicInput.value = next.topic;
    els.feelingSelect.value = next.feeling;
    generateInspiration();
  });

  els.feelingSelect?.addEventListener('change', () => {
    state.feeling = els.feelingSelect.value;
    applyMoodBaseline(state.feeling);
  });

  els.exportPngBtn?.addEventListener('click', () => {
    exportBoardAsPNG({
      boardEl: els.moodboard,
      topic: state.topic,
      feeling: state.feeling,
      moodLabel: MOOD_MAP[state.feeling]?.label || ''
    });
  });

  const initialPinned = Object.values(state.pinnedCards).filter((c) =>
    state.activeTypes.includes(c.type)
  );
  if (initialPinned.length) {
    state.cards = assignAdaptiveSlots(initialPinned);
    renderBoard();
  }

  generateInspiration();
}

init();
