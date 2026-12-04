import { getRandomSeed } from '../data/moods.js';

export const STORAGE_KEYS = {
  pinned: 'bento-muse-pinned-v1',
  saved: 'bento-muse-saved-v1',
  filters: 'bento-muse-filters-v1',
  theme: 'inspo-theme'
};

export const API_KEYS = {
  giphy: 'zxC5FLy9OwRrmYozu7IA2D17MI3TD8qi',
  youtube: ''
};

export const ALL_TYPES = ['photo', 'gif', 'quote', 'article', 'video'];

function readJSONStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function loadActiveTypes() {
  const parsed = readJSONStorage(STORAGE_KEYS.filters, null);
  if (Array.isArray(parsed) && parsed.length > 0) {
    const valid = parsed.filter((t) => ALL_TYPES.includes(t));
    if (valid.length > 0) return valid;
  }
  return [...ALL_TYPES];
}

export function loadPinnedCards() {
  const parsed = readJSONStorage(STORAGE_KEYS.pinned, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

export function loadSavedCards() {
  const parsed = readJSONStorage(STORAGE_KEYS.saved, {});
  return parsed && typeof parsed === 'object' ? parsed : {};
}

const initialSeed = getRandomSeed();

export const state = {
  topic: initialSeed.topic,
  feeling: initialSeed.feeling,
  activeTypes: loadActiveTypes(),
  pinnedCards: loadPinnedCards(),
  savedCards: loadSavedCards(),
  savedFilter: 'all',
  activeMoodAccent: null,
  cards: []
};

export const els = {
  form: document.getElementById('generatorForm'),
  topicInput: document.getElementById('topicInput'),
  feelingSelect: document.getElementById('feelingSelect'),
  submitBtn: document.querySelector('#generatorForm button[type="submit"]'),
  shuffleBtn: document.getElementById('shuffleBtn'),
  randomSeedBtn: document.getElementById('randomSeedBtn'),
  exportPngBtn: document.getElementById('exportPngBtn'),
  filterBar: document.querySelector('.filter-bar'),
  pills: Array.from(document.querySelectorAll('.filter-bar .pill')),
  moodboard: document.getElementById('moodboard'),
  helpBtn: document.getElementById('helpBtn'),
  helpModal: document.getElementById('helpModal'),
  closeHelpBtn: document.getElementById('closeHelpBtn'),
  themeToggle: document.getElementById('themeToggle'),
  savedBtn: document.getElementById('savedBtn'),
  savedCount: document.getElementById('savedCount'),
  savedDrawer: document.getElementById('savedDrawer'),
  closeSavedBtn: document.getElementById('closeSavedBtn'),
  savedFilterTabs: document.getElementById('savedFilterTabs'),
  savedDrawerList: document.getElementById('savedDrawerList'),
  boardLoadingPlaceholder: document.getElementById('boardLoadingPlaceholder'),
  boardLoadingStageText: document.getElementById('boardLoadingStageText')
};

export function saveActiveTypes() {
  localStorage.setItem(STORAGE_KEYS.filters, JSON.stringify(state.activeTypes));
}

export function savePinnedCards() {
  localStorage.setItem(STORAGE_KEYS.pinned, JSON.stringify(state.pinnedCards));
}

export function saveSavedCards() {
  localStorage.setItem(STORAGE_KEYS.saved, JSON.stringify(state.savedCards));
}
