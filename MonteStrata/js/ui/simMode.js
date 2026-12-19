// js/ui/simMode.js
// "Simulation Mode" selector for the Monte Carlo Lab:
//   standard - a random cohort drawn from the baseline distributions
//   locks    - a random cohort constrained by the attributes locked on the Persona Generator page
//   saved    - a fixed cohort made of the personas saved on the Persona Generator page
import { loadLocks, persistLocks, prettyLockKey } from '../data/lockStore.js';
import { loadSavedPersonas } from './tabs.js';

const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  kids.forEach((k) => n.append(k));
  return n;
};

function renderDetail(mode, box) {
  box.replaceChildren();
  if (mode === 'standard') {
    box.append(el('p', { className: 'muted-note', textContent: 'Random cohort drawn from the baseline distributions. No locks or saved personas are applied.' }));
    return;
  }

  if (mode === 'locks') {
    const locks = loadLocks();
    const entries = Object.entries(locks).filter(([, v]) => v !== null && v !== undefined);
    if (!entries.length) {
      box.append(el('p', { className: 'muted-note' }, 'No attributes are locked, so this runs like a standard simulation. Lock attributes on the ', el('a', { href: 'index.html', textContent: 'Persona Generator' }), ' to constrain the cohort.'));
      return;
    }
    box.append(el('p', { className: 'muted-note', textContent: `Random cohort with ${entries.length} locked attribute${entries.length === 1 ? '' : 's'}. Unlocked attributes are still sampled, and anything that depends on a locked value follows it.` }));
    const list = el('ul', { className: 'sim-mode-list' });
    entries.forEach(([k, v]) => list.append(el('li', {}, el('strong', { textContent: `${prettyLockKey(k)}: ` }), String(v))));
    box.append(list);
    const clear = el('button', { type: 'button', className: 'btn-secondary', textContent: 'Clear all locks' });
    clear.addEventListener('click', () => { persistLocks({}); renderDetail(mode, box); });
    box.append(clear);
    return;
  }

  const saved = loadSavedPersonas();
  if (!saved.length) {
    box.append(el('p', { className: 'muted-note' }, 'No saved personas yet. Save some on the ', el('a', { href: 'index.html', textContent: 'Persona Generator' }), ' to run them here.'));
    return;
  }
  box.append(el('p', { className: 'muted-note', textContent: 'Fixed cohort: the cohort size is split evenly across the selected personas. Variation then comes from the simulated attempts, so each rate is that persona\'s chance of completing.' }));
  const list = el('div', { className: 'sim-mode-checks' });
  saved.forEach((p) => {
    const cb = el('input', { type: 'checkbox', checked: true, value: p.id });
    const label = el('label', { className: 'checkbox-row' }, cb, el('span', { textContent: `${p.demographics?.fullName || 'Persona'} (${p.demographics?.age ?? '?'}) · ${p.demographics?.occupation || ''}` }));
    list.append(label);
  });
  box.append(list);
}

export function initSimMode() {
  const select = document.getElementById('sim-mode');
  const box = document.getElementById('sim-mode-detail');
  if (!select || !box) return;
  select.addEventListener('change', () => renderDetail(select.value, box));
  window.addEventListener('pageshow', () => renderDetail(select.value, box)); // refresh after returning from the generator
  renderDetail(select.value, box);
}

/** Resolves the current selection into inputs for runMonteCarloCohort(). */
export function getSimModeConfig() {
  const mode = document.getElementById('sim-mode')?.value || 'standard';
  if (mode === 'locks') {
    const locks = Object.fromEntries(Object.entries(loadLocks()).filter(([, v]) => v !== null && v !== undefined));
    const n = Object.keys(locks).length;
    return { mode, locks, personas: null, label: n ? `Locked attributes (${n})` : 'Standard (no locks set)' };
  }
  if (mode === 'saved') {
    const ids = new Set([...document.querySelectorAll('#sim-mode-detail input[type="checkbox"]:checked')].map((c) => c.value));
    const personas = loadSavedPersonas().filter((p) => ids.has(p.id));
    if (!personas.length) return { mode, locks: {}, personas: null, error: 'Select at least one saved persona to run this mode.', label: '' };
    return { mode, locks: {}, personas, label: `Saved personas (${personas.length})` };
  }
  return { mode: 'standard', locks: {}, personas: null, label: 'Standard simulation' };
}
