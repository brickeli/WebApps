// js/main.js
import { generatePersona } from './engine/generator.js';
import { buildNarrative } from './data/narratives.js';
import { renderPersonaDossier } from './ui/renderer.js';
import { initTheme, applyTheme } from './ui/theme.js';
import { loadSavedPersonas, persistSavedPersonas, renderPersonaTabs } from './ui/tabs.js';
import { loadLocks, persistLocks } from './data/lockStore.js';

const state = {
  outlierFactor: 1.0,
  locks: loadLocks(),
  livePersona: null,
  savedPersonas: loadSavedPersonas(),
  activeTabId: 'live'
};

function getDisplayedPersona() {
  if (state.activeTabId === 'live') return state.livePersona;
  return state.savedPersonas.find((p) => p.id === state.activeTabId) || state.livePersona;
}

function handleToggleLock(lockKey) {
  const displayed = getDisplayedPersona();
  if (!lockKey || !displayed) return;

  // Locking an exact age also locks its age group, because occupation, education and
  // salary are sampled conditionally on the group and would otherwise disagree with the age.
  const lockKeys = lockKey === 'demographics.age' ? ['demographics.ageGroup', 'demographics.age'] : [lockKey];

  const isCurrentlyLocked =
    Object.hasOwn(state.locks, lockKey) &&
    state.locks[lockKey] !== null &&
    state.locks[lockKey] !== undefined;

  if (isCurrentlyLocked) {
    lockKeys.forEach((k) => delete state.locks[k]);
  } else {
    lockKeys.forEach((k) => {
      const value = k.split('.').reduce((acc, key) => acc?.[key], displayed);
      if (value !== undefined) {
        state.locks[k] = value;
      }
    });
  }

  persistLocks(state.locks); // lets the Monte Carlo Lab apply the same locks
  syncUI();
}

function syncUI() {
  const persona = getDisplayedPersona();
  if (persona) {
    renderPersonaDossier(persona, {
      locks: state.locks,
      onToggleLock: handleToggleLock
    });
  }

  const isViewingSaved = state.activeTabId !== 'live';
  const saveBtn = document.getElementById('save-persona-btn');
  if (saveBtn) {
    const alreadySaved = persona && state.savedPersonas.some((p) => p.id === persona.id);
    saveBtn.disabled = Boolean(isViewingSaved || alreadySaved);
    saveBtn.textContent = alreadySaved ? 'Saved' : 'Save Persona';
  }

  renderPersonaTabs({
    savedPersonas: state.savedPersonas,
    activeTabId: state.activeTabId,
    onSelectTab: (tabId) => {
      state.activeTabId = tabId;
      syncUI();
    },
    onGenerateLive: () => {
      createNewLivePersona();
    },
    onDeleteTab: (personaId) => {
      state.savedPersonas = state.savedPersonas.filter((p) => p.id !== personaId);
      persistSavedPersonas(state.savedPersonas);
      if (state.activeTabId === personaId) {
        state.activeTabId = 'live';
      }
      syncUI();
    }
  });
}

const INSPECT_STORAGE_KEY = 'ux_persona_inspect_candidate';

function consumeInspectedPersonaFromSimulation() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('inspect') !== '1') return null;

  let raw = null;
  try {
    raw = sessionStorage.getItem(INSPECT_STORAGE_KEY);
    sessionStorage.removeItem(INSPECT_STORAGE_KEY);
  } catch (_) {
    return null;
  }

  // Clean ?inspect=1 out of the address bar so a reload generates normally
  window.history.replaceState({}, '', window.location.pathname);

  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

function createNewLivePersona() {
  const persona = generatePersona({
    outlierFactor: state.outlierFactor,
    locks: state.locks
  });
  persona.narrative = buildNarrative(persona);
  state.livePersona = persona;
  state.activeTabId = 'live';
  syncUI();
}

function saveCurrentPersona() {
  const current = state.livePersona;
  if (!current) return;
  if (state.savedPersonas.some((p) => p.id === current.id)) return;

  const snapshot = structuredClone(current);
  state.savedPersonas.push(snapshot);
  persistSavedPersonas(state.savedPersonas);
  state.activeTabId = snapshot.id;

  const announcer = document.getElementById('status-announcer');
  if (announcer) {
    announcer.textContent = `Saved ${snapshot.demographics.fullName} to a new tab.`;
  }
  syncUI();
}

function bindControls() {
  const saveBtn = document.getElementById('save-persona-btn');
  const slider = document.getElementById('outlier-slider');
  const sliderValue = document.getElementById('outlier-value');
  const themeSelect = document.getElementById('theme-select');

  saveBtn?.addEventListener('click', saveCurrentPersona);

  slider?.addEventListener('input', (event) => {
    const val = parseFloat(event.target.value);
    state.outlierFactor = Number.isNaN(val) ? 1.0 : val;
    if (sliderValue) {
      sliderValue.textContent = state.outlierFactor.toFixed(1);
    }
  });

  slider?.addEventListener('change', createNewLivePersona);

  themeSelect?.addEventListener('change', (event) => {
    applyTheme(event.target.value);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const activeTheme = initTheme();
  const themeSelect = document.getElementById('theme-select');
  if (themeSelect) {
    themeSelect.value = activeTheme;
  }

  bindControls();

  // Always generate a live persona so the 'live' tab is ready
  const livePersona = generatePersona({
    outlierFactor: state.outlierFactor,
    locks: state.locks
  });
  livePersona.narrative = buildNarrative(livePersona);
  state.livePersona = livePersona;

  const inspectedPersona = consumeInspectedPersonaFromSimulation();
  if (inspectedPersona) {
    if (!inspectedPersona.narrative) {
      inspectedPersona.narrative = buildNarrative(inspectedPersona);
    }
    if (!state.savedPersonas.some((p) => p.id === inspectedPersona.id)) {
      state.savedPersonas.push(inspectedPersona);
      persistSavedPersonas(state.savedPersonas);
    }
    state.activeTabId = inspectedPersona.id;
    syncUI();
  } else {
    state.activeTabId = 'live';
    syncUI();
  }
});
