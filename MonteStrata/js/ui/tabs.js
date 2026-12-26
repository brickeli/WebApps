// js/ui/tabs.js
import { migratePersona } from '../data/personaSchema.js';

const SAVED_KEY = 'ux_saved_personas_v1';

export function loadSavedPersonas() {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(migratePersona) : [];
  } catch {
    return [];
  }
}

export function persistSavedPersonas(list) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  } catch (err) {
    console.warn('Unable to save personas to localStorage:', err);
  }
}

const ICON_SAVE = `<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/></svg>`;
const ICON_TRASH = `<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>`;

/**
 * Renders one tab per persona: the unsaved (live) persona first, ending in a Save action, then every saved
 * persona, each ending in a Delete action. Styled with the same .tabs / .tabs__tab classes as the Monte Carlo Lab.
 */
export function renderPersonaTabs({ livePersona, savedPersonas, activeTabId, onSelectTab, onSave, onDeleteTab }) {
  const tablist = document.getElementById('persona-tablist');
  if (!tablist) return;
  tablist.replaceChildren();

  const entries = [];
  if (livePersona && !savedPersonas.some((p) => p.id === livePersona.id)) entries.push({ persona: livePersona, tabId: 'live', saved: false });
  savedPersonas.forEach((persona) => entries.push({ persona, tabId: persona.id, saved: true }));

  entries.forEach(({ persona, tabId, saved }) => {
    const name = persona.demographics.fullName;
    const isActive = activeTabId === tabId;

    const item = document.createElement('div');
    item.className = 'tabs__item';
    item.dataset.active = String(isActive);

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.id = `persona-tab-${tabId}`;
    tab.className = 'tabs__tab';
    if (isActive) tab.setAttribute('aria-current', 'true'); // plain buttons in a nav landmark, so no tab roles (the Save/Delete button sits beside each one)
    tab.title = `${name}, age ${persona.demographics.age}${saved ? '' : ' (not saved yet)'}`;
    tab.textContent = name;
    tab.addEventListener('click', () => onSelectTab(tabId));

    const action = document.createElement('button');
    action.type = 'button';
    action.className = `tabs__action${saved ? ' tabs__action--danger' : ''}`;
    action.setAttribute('aria-label', `${saved ? 'Delete' : 'Save'} ${name}`);
    action.innerHTML = `${saved ? ICON_TRASH : ICON_SAVE}<span>${saved ? 'Delete' : 'Save'}</span>`;
    action.addEventListener('click', (e) => {
      e.stopPropagation();
      if (saved) onDeleteTab(persona.id); else onSave();
    });

    item.append(tab, action);
    tablist.appendChild(item);
  });
}
