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

/**
 * Renders the New Persona button plus one tab per saved persona.
 */
export function renderPersonaTabs({
  savedPersonas,
  activeTabId,
  onSelectTab,
  onGenerateLive,
  onOpenBuilder,
  onDeleteTab
}) {
  const tablist = document.getElementById('persona-tablist');
  if (!tablist) return;

  tablist.replaceChildren();

  // 1. New Persona button — opens automatic / manual persona builder
  const newWrapper = document.createElement('div');
  newWrapper.className = 'persona-tab';
  newWrapper.dataset.active = String(activeTabId === 'builder');

  const newPersonaBtn = document.createElement('button');
  newPersonaBtn.type = 'button';
  newPersonaBtn.className = 'btn btn--primary';
  newPersonaBtn.textContent = '+ New Persona';
  newPersonaBtn.setAttribute('aria-pressed', String(activeTabId === 'builder'));
  newPersonaBtn.addEventListener('click', () => {
    if (typeof onOpenBuilder === 'function') {
      onOpenBuilder();
    } else if (typeof onGenerateLive === 'function') {
      onGenerateLive();
    }
  });

  newWrapper.appendChild(newPersonaBtn);
  tablist.appendChild(newWrapper);

  // 2. Saved Persona tabs
  savedPersonas.forEach((persona) => {
    const isActive = activeTabId === persona.id;
    const wrapper = document.createElement('div');
    wrapper.className = 'persona-tab';
    wrapper.dataset.active = String(isActive);

    const tabBtn = document.createElement('button');
    tabBtn.type = 'button';
    tabBtn.role = 'tab';
    tabBtn.className = 'persona-tab__btn';
    tabBtn.ariaSelected = String(isActive);
    tabBtn.textContent = `${persona.demographics.fullName} (${persona.demographics.age})`;
    tabBtn.addEventListener('click', () => onSelectTab(persona.id));

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'persona-tab__close';
    closeBtn.setAttribute('aria-label', `Remove saved persona ${persona.demographics.fullName}`);
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      onDeleteTab(persona.id);
    });

    wrapper.append(tabBtn, closeBtn);
    tablist.appendChild(wrapper);
  });
}
