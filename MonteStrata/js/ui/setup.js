// js/ui/setup.js
// Setup screen: pick a preset or a saved custom scenario (or start from scratch), tune every step in the
// step table (conditions open per step), read the run-wide testing parameters and the scenario summary.
import { SCENARIO_PRESETS } from '../data/scenarios.js';
import { ICON } from './icons.js';
import { COMPLEXITY_LEVELS, READABILITY_LEVELS, DEFAULT_TEXT_PX, blankScenario, blankStep, cloneScenario, sanitizeScenario, loadCustomScenarios, saveCustomScenarios } from '../data/customScenarios.js';
import { scenarioModeLabel } from '../engine/responsive.js';
import { h } from './dom.js';
import { MAX_SEED, newSeed } from '../engine/monteCarloV2.js';

const state = {
  customs: loadCustomScenarios(),
  selectedId: null, // id of the card that is selected
  draft: null,      // the editable working copy
  dirty: false,
  openStep: null    // id of the step whose Conditions panel is open
};

const $ = (id) => document.getElementById(id);
const presets = () => Object.values(SCENARIO_PRESETS);
const findSource = (id) => presets().find((p) => p.id === id) || state.customs.find((c) => c.id === id) || null;
const isSavedCustom = (id) => state.customs.some((c) => c.id === id);
const isPreset = (id) => presets().some((p) => p.id === id);
const totalSeconds = (s) => (s.steps || []).reduce((a, st) => a + (Number(st.estimatedSeconds) || 0), 0);
const num = (v, d) => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : d; };
const ensureIds = (s) => { s.steps.forEach((st, i) => { if (!st.id) st.id = `step-${Date.now().toString(36)}-${i}`; }); return s; };

// What each condition toggle means (shown in the info tooltip next to it)
const TOGGLES = [
  { key: 'requiresMemoryRecall', label: 'Requires Memory', tag: 'Requires memory', tip: 'Forces personas to recall details from an earlier screen—like a code, address, or promo—raising drop-off under high cognitive load or interruptions.'},
  { key: 'isHighStakes', label: 'High Stakes', tag: 'High stakes', tip: 'Models irreversible steps like payments or final submissions. Errors carry heavier penalties, and cautious or low-trust personas stall longer.'},
  { key: 'penalizesInterruptions', label: 'Interruption Sensitive', tag: 'Interruption sensitive', tip: 'Wipes current step progress on calls, alerts, or app switches, heavily penalizing distracted or mobile-errand cohorts.'},
  { key: 'hasHardTimeout', label: 'Hard Timeout', tag: 'Hard timeout', tip: 'Adds a strict session or code countdown. Slower readers, assistive-tech users, and high-friction runs risk expiring mid-step.'},
  { key: 'autosave', label: 'Autosave & Offline Resilience', tag: 'Autosave', tip: 'Persists field progress continuously so brief signal drops or context switches do not force a restart on this step.'}
];

// Short names for the step table's narrow columns
const TABLE_INPUTS = [['standard', 'Standard'], ['text-entry', 'Text Entry'], ['precision-pointer', 'Precision Pointer']];
const TABLE_RESPONSIVE = [['responsive', 'Fully Responsive'], ['desktop', 'Desktop Only'], ['mobile', 'Mobile Only']];

// ---------------------------------------------------------------- scenario cards
function selectScenario(id) {
  const src = id === '__new__' ? blankScenario() : findSource(id);
  if (!src) return;
  state.selectedId = id === '__new__' ? src.id : id;
  state.draft = ensureIds(cloneScenario(src));
  state.dirty = id === '__new__';
  state.openStep = null;
  renderCards();
  renderBuilder();
  renderSummary();
}

function card(s, { custom = false } = {}) {
  const checked = state.selectedId === s.id;
  const input = h('input', { type: 'radio', name: 'scenario-card', value: s.id, checked, onchange: () => selectScenario(s.id) });
  return h('label', { class: `scenario-card${checked ? ' is-selected' : ''}` },
    input,
    h('span', { class: 'scenario-card__cat' }, custom ? 'Your scenario' : s.category),
    h('strong', {}, s.name),
    h('span', { class: 'scenario-card__summary' }, s.summary || 'No description'),
    h('small', {}, `${s.steps.length} step${s.steps.length === 1 ? '' : 's'} · about ${Math.round(totalSeconds(s))}s`));
}

function renderCards() {
  const box = $('scenario-cards');
  if (!box) return;
  const kids = presets().map((p) => card(p));
  state.customs.forEach((c) => kids.push(card(c, { custom: true })));
  const unsavedNew = state.draft && !isPreset(state.selectedId) && !isSavedCustom(state.selectedId);
  if (unsavedNew) kids.push(card({ ...state.draft, summary: state.draft.summary || 'Unsaved custom scenario' }, { custom: true }));
  kids.push(h('button', { type: 'button', class: 'scenario-card scenario-card--new', onclick: () => selectScenario('__new__') },
    h('span', { class: 'scenario-card__plus', 'aria-hidden': 'true' }, '+'), h('strong', {}, 'Build a Custom Scenario'), h('span', { class: 'scenario-card__summary' }, 'Start from a blank flow and define each step.')));
  box.replaceChildren(...kids);
}

// ---------------------------------------------------------------- step rows
const DEFAULTS = { minContrastRatio: 4.5, minTapTargetPx: 44, textSizePx: DEFAULT_TEXT_PX };
const val = (st, k) => (st[k] === undefined || st[k] === '' ? DEFAULTS[k] : Number(st[k]));
const activeTags = (st) => TOGGLES.filter((t) => st[t.key]);
const isCustom = (st) => activeTags(st).length > 0 || val(st, 'minContrastRatio') !== DEFAULTS.minContrastRatio || val(st, 'minTapTargetPx') !== DEFAULTS.minTapTargetPx || val(st, 'textSizePx') !== DEFAULTS.textSizePx;

function captionParts(st) {
  const tags = activeTags(st);
  const contrast = val(st, 'minContrastRatio'), tap = val(st, 'minTapTargetPx'), text = val(st, 'textSizePx');
  const secs = `${Math.round(num(st.estimatedSeconds, 30))}s`;
  if (!isCustom(st)) return { tags, text: `Default conditions · Contrast ${contrast}:1 · Tap ${tap}px · ${secs}` };
  const bits = [];
  if (contrast !== DEFAULTS.minContrastRatio) bits.push(`Contrast ${contrast}:1`);
  if (tap !== DEFAULTS.minTapTargetPx) bits.push(`Tap ${tap}px`);
  if (text !== DEFAULTS.textSizePx) bits.push(`Text ${text}px`);
  bits.push(secs);
  return { tags, text: bits.join(' · ') };
}

function selectField(label, id, options, current, onChange) {
  return h('label', { class: 'field field--compact step__field' },
    h('span', { class: 'step__flabel' }, label),
    h('select', { id, onchange: (e) => onChange(e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(current) }, l))));
}

function unitField(label, value, min, max, step, unit, onInput) {
  return h('label', { class: 'field field--compact' },
    h('span', {}, label),
    h('span', { class: 'unit-field' },
      h('input', { type: 'number', value, min, max, step, oninput: (e) => onInput(e.target.value) }),
      h('span', { class: 'unit-field__unit', 'aria-hidden': 'true' }, unit)));
}

let tipSeq = 0;
function toggle(step, def, onChange) {
  const id = `tip-${++tipSeq}`;
  return h('div', { class: 'toggle' },
    h('label', { class: 'toggle__label' },
      h('input', { type: 'checkbox', checked: Boolean(step[def.key]), onchange: (e) => onChange(def.key, e.target.checked) }),
      h('span', {}, def.label)),
    h('button', { type: 'button', class: 'toggle__info', 'aria-label': `About ${def.label}`, 'aria-describedby': id }, ICON.info()),
    h('span', { id, role: 'tooltip', class: 'toggle__tip' }, def.tip));
}

function stepRow(step, i, total) {
  const open = state.openStep === step.id;
  const set = (k, v) => { step[k] = v; refreshCaption(); markDirty(); };
  const setNum = (k, v) => { step[k] = v === '' ? '' : Number(v); refreshCaption(); markDirty(); };
  const n = i + 1;

  const caption = h('div', { class: 'step__caption' });
  const panelId = `step-panel-${step.id}`;
  const toggleBtn = h('button', { type: 'button', class: 'link-btn', 'aria-expanded': String(open), 'aria-controls': panelId, 'aria-label': `Step ${n} conditions`, onclick: () => { state.openStep = state.openStep === step.id ? null : step.id; renderSteps(); } }, 'Conditions', ICON.chevron());

  function refreshCaption() {
    const { tags, text } = captionParts(step);
    const kids = tags.map((t) => h('span', { class: 'tag' }, ICON.check(), t.tag));
    if (tags.length) kids.push(h('span', { 'aria-hidden': 'true' }, '·'));
    kids.push(h('span', {}, text));
    caption.replaceChildren(h('div', { class: 'step__summary' }, ...kids.filter((k) => k !== toggleBtn)), toggleBtn);
  }
  refreshCaption();

  const panel = h('div', { id: panelId, class: 'step__panel', hidden: !open },
    h('div', { class: 'step__panel-grid' },
      unitField('Contrast Ratio', val(step, 'minContrastRatio'), 1, 21, 0.1, ':1', (v) => setNum('minContrastRatio', v)),
      unitField('Text Size', val(step, 'textSizePx'), 8, 32, 1, 'px', (v) => setNum('textSizePx', v)),
      unitField('Tap Target', val(step, 'minTapTargetPx'), 16, 96, 1, 'px', (v) => setNum('minTapTargetPx', v)),
      unitField('Typical Time', num(step.estimatedSeconds, 30), 1, 900, 1, 's', (v) => setNum('estimatedSeconds', v))),
    h('div', { class: 'step__toggles' },
      TOGGLES.map((def) => toggle(step, def, (k, v) => { step[k] = v; refreshCaption(); markDirty(); })),
      h('button', { type: 'button', class: 'link-btn step__copy-all', onclick: () => copyToAll(step) }, 'Copy to All Steps'))
  );

  const menu = rowMenu(i, total);

  return h('div', { class: 'step', dataset: { open: String(open) } },
    h('div', { class: 'step__row' },
      h('span', { class: 'step__num', 'aria-hidden': 'true' }, String(n)),
      h('input', { type: 'text', class: 'step__name', 'aria-label': `Step ${n} name`, value: String(step.label || '').replace(/^\s*\d+\.\s*/, ''), maxLength: 60, oninput: (e) => { step.label = e.target.value; markDirty(); } }),
      h('div', { class: 'step__fields' },
        selectField('Input Type', `s${n}-input`, TABLE_INPUTS, step.inputModality, (v) => set('inputModality', v)),
        selectField('Responsive Design', `s${n}-resp`, TABLE_RESPONSIVE, step.responsive || 'responsive', (v) => set('responsive', v)),
        selectField('Complexity', `s${n}-cx`, COMPLEXITY_LEVELS, step.complexityScore, (v) => set('complexityScore', Number(v))),
        selectField('Readability', `s${n}-read`, READABILITY_LEVELS, step.readability || 'standard', (v) => set('readability', v))),
      menu),
    caption,
    panel);

  function rowMenu(idx, count) {
    const item = (label, fn, disabled = false) => h('button', { type: 'button', role: 'menuitem', class: 'row-menu__item', disabled, onclick: () => { closeMenus(); fn(); } }, label);
    return h('details', { class: 'row-menu' },
      h('summary', { class: 'row-menu__btn', 'aria-label': `Step ${n} actions`, title: 'Step actions' }, ICON.dots()),
      h('div', { class: 'row-menu__panel', role: 'menu' },
        item('Move Up', () => moveStep(idx, -1), idx === 0),
        item('Move Down', () => moveStep(idx, 1), idx === count - 1),
        item('Duplicate Step', () => duplicateStep(idx)),
        item('Delete Step', () => removeStep(idx), count <= 1)));
  }
}

function closeMenus() { document.querySelectorAll('.row-menu[open]').forEach((d) => d.removeAttribute('open')); }

function copyToAll(src) {
  const keys = ['minContrastRatio', 'textSizePx', 'minTapTargetPx', 'estimatedSeconds', ...TOGGLES.map((t) => t.key)];
  state.draft.steps.forEach((st) => { if (st !== src) keys.forEach((k) => { st[k] = src[k]; }); });
  markDirty();
  renderSteps();
  const note = $('status-announcer'); if (note) note.textContent = 'Conditions copied to all steps.';
}

function renderSteps() {
  const box = $('builder-steps');
  if (!box || !state.draft) return;
  const steps = state.draft.steps;
  box.replaceChildren(
    h('div', { class: 'steps__head', 'aria-hidden': 'true' }, h('span', {}, 'Step'), h('span', {}, 'Name'), h('span', {}, 'Input type'), h('span', {}, 'Responsive Design'), h('span', {}, 'Complexity'), h('span', {}, 'Readability'), h('span', {})),
    ...steps.map((s, i) => stepRow(s, i, steps.length)),
    h('div', { class: 'steps__foot' },
      h('button', { type: 'button', class: 'link-btn', onclick: () => { const st = blankStep(`Step ${steps.length + 1}`); steps.push(st); state.openStep = null; markDirty(); renderSteps(); } }, '+ Add a step')));
  renderSummary();
}

function markDirty() {
  state.dirty = true;
  const status = $('builder-status');
  if (status) status.textContent = statusText();
  renderSummary();
}

function statusText() {
  const src = findSource(state.selectedId);
  if (isPreset(state.selectedId)) return state.dirty ? `Based on the “${src.name}” preset · edited (changes apply to this run only unless you save them)` : 'Preset · every value is editable';
  if (isSavedCustom(state.selectedId)) return state.dirty ? 'Saved scenario · unsaved edits' : 'Saved scenario';
  return 'New custom scenario · not saved yet';
}

function moveStep(i, dir) { const s = state.draft.steps, j = i + dir; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; markDirty(); renderSteps(); }
function removeStep(i) { if (state.draft.steps.length > 1) { const [gone] = state.draft.steps.splice(i, 1); if (state.openStep === gone.id) state.openStep = null; markDirty(); renderSteps(); } }
function duplicateStep(i) {
  const src = state.draft.steps[i];
  const copy = { ...src, id: `step-${Date.now().toString(36)}-${i}`, label: `${String(src.label || '').replace(/^\s*\d+\.\s*/, '')} (copy)` };
  state.draft.steps.splice(i + 1, 0, copy);
  state.openStep = copy.id; markDirty(); renderSteps();
}

function saveDraft() {
  const clean = sanitizeScenario(state.draft);
  if (isPreset(state.selectedId)) { clean.id = `custom-${Date.now().toString(36)}`; clean.category = 'Custom'; }
  const idx = state.customs.findIndex((c) => c.id === clean.id);
  if (idx >= 0) state.customs[idx] = clean; else state.customs.push(clean);
  saveCustomScenarios(state.customs);
  state.selectedId = clean.id; state.draft = ensureIds(cloneScenario(clean)); state.dirty = false; state.openStep = null;
  renderCards(); renderBuilder(); renderSummary();
  $('builder-status').textContent = 'Saved. It will appear in the scenario list next time too.';
}

function deleteSaved() {
  state.customs = state.customs.filter((c) => c.id !== state.selectedId);
  saveCustomScenarios(state.customs);
  selectScenario(presets()[0].id);
}

function renderBuilder() {
  const box = $('scenario-builder');
  if (!box || !state.draft) return;
  const d = state.draft, saved = isSavedCustom(state.selectedId), preset = isPreset(state.selectedId);
  box.replaceChildren(
    h('div', { class: 'builder__head' },
      h('div', {},
        h('p', { class: 'note' }, 'Open a step’s Conditions to tune it. Steps can differ completely.'),
        h('p', { id: 'builder-status', class: 'builder__status', role: 'status' }, statusText())),
      h('div', { class: 'builder__head-actions' },
        (preset || saved) && state.dirty ? h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => selectScenario(state.selectedId) }, 'Discard edits') : null,
        h('button', { type: 'button', class: 'btn btn--secondary icon-btn', onclick: saveDraft }, ICON.save(), saved ? 'Save changes' : 'Save Scenario'),
        saved ? h('button', { type: 'button', class: 'btn btn--secondary icon-btn', onclick: deleteSaved }, ICON.trash(), 'Delete') : null)),
    h('div', { class: 'builder__grid builder__grid--top' },
      h('label', { class: 'field field--compact' }, h('span', {}, 'Scenario Name'), h('input', { type: 'text', value: d.name, maxLength: 60, oninput: (e) => { d.name = e.target.value; markDirty(); } })),
      h('label', { class: 'field field--compact' }, h('span', {}, 'Description'), h('input', { type: 'text', value: d.summary || '', maxLength: 140, placeholder: 'What is the user trying to do?', oninput: (e) => { d.summary = e.target.value; markDirty(); } }))),
    h('label', { class: 'check check--inline' }, h('input', { type: 'checkbox', checked: Boolean(d.requiresStableConnection), onchange: (e) => { d.requiresStableConnection = e.target.checked; markDirty(); } }),
      h('span', {}, 'Needs a stable connection ', h('small', {}, '(a dropped connection costs the user an attempt, unless the step has autosave)'))),
    h('div', { id: 'builder-steps', class: 'steps' }));
  renderSteps();
}

// ---------------------------------------------------------------- scenario summary
function whoLabel() {
  const mode = $('sim-mode')?.value || 'standard';
  const n = Math.round(num($('cohort-size-select')?.value, 1000)).toLocaleString();
  if (mode === 'locks') return `${n} Personas built around your locked traits`;
  if (mode === 'saved') {
    const picked = document.querySelectorAll('#sim-mode-detail input[type="checkbox"]:checked').length;
    return `${n} Runs across ${picked} saved persona${picked === 1 ? '' : 's'}`;
  }
  return `${n} Random personas`;
}

function seedLabel() {
  const r = readSeedField();
  if (r.error) return 'Not a valid seed yet';
  return r.seed === undefined ? 'Random (shown after the run)' : r.seed.toLocaleString('en-US');
}

function renderSummary() {
  const box = $('scenario-summary');
  if (!box || !state.draft) return;
  const d = state.draft, steps = d.steps;
  const custom = steps.filter(isCustom).length;
  const tries = Math.round(num($('retry-attempts')?.value, 3));
  const modeNames = { responsive: 'Fully responsive', desktop: 'Desktop only', mobile: 'Mobile only' };
  const fact = (label, value) => h('div', { class: 'summary__fact' }, h('dt', {}, label), h('dd', {}, value));
  box.replaceChildren(
    h('div', { class: 'summary__head' }, h('strong', { class: 'summary__name' }, d.name || 'Untitled scenario'), h('span', { class: 'note' }, d.summary || 'No description')),
    h('dl', { class: 'summary__facts' },
      fact('Scenario Steps', `${steps.length}${custom ? ` · ${custom} with custom conditions` : ''}`),
      fact('Responsive Design', scenarioModeLabel(steps, {})),
      fact('Testing Sample', whoLabel()),
      fact('Retry Attempts', `${tries} ${tries === 1 ? 'Try' : 'Tries'} per step`),
      fact('Seed', seedLabel())),
    h('ol', { class: 'summary__steps' }, steps.map((st, i) => h('li', {},
      h('span', { class: 'summary__num', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', {}, String(st.label || '').replace(/^\s*\d+\.\s*/, '') || `Step ${i + 1}`),
      h('span', { class: 'summary__mode' }, `· ${modeNames[st.responsive || 'responsive']}`)))));
}

// ---------------------------------------------------------------- public api
export function initSetup() {
  const seedInput = $('sim-seed');
  if (seedInput) {
    seedInput.addEventListener('input', () => { validateSeedField(); renderSummary(); });
    $('sim-seed-new')?.addEventListener('click', () => { seedInput.value = String(newSeed()); validateSeedField(); renderSummary(); seedInput.focus(); });
  }
  selectScenario(presets()[0].id);
  const slider = $('outlier-slider'), valEl = $('outlier-value');
  if (slider && valEl) {
    valEl.textContent = Number(slider.value).toFixed(1);
    slider.addEventListener('input', () => { valEl.textContent = Number(slider.value).toFixed(1); });
  }
  // Keep the summary in step with the run-wide controls (the sample picker re-renders itself first: it targets the control)
  $('screen-setup')?.addEventListener('change', (e) => { if (!e.target.closest('#scenario-builder')) renderSummary(); });
  window.addEventListener('pageshow', renderSummary);
  // Row menus and tooltips: close on outside click / Escape
  document.addEventListener('click', (e) => { if (!e.target.closest('.row-menu')) closeMenus(); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    closeMenus();
    if (document.activeElement?.classList?.contains('toggle__info')) document.activeElement.blur();
  });
}

/** Everything a run needs from the Setup screen (mode/locks/saved personas are read by simMode.js). */
const SEED_HELP = `Enter a whole number from 0 to ${MAX_SEED.toLocaleString('en-US')}, or leave it blank for a random cohort.`;

/** Reads the Seed field: blank = random, otherwise a whole number. */
export function readSeedField() {
  const raw = ($('sim-seed')?.value ?? '').replace(/[,\s_]/g, '');
  if (raw === '') return { seed: undefined };
  if (!/^\d+$/.test(raw) || Number(raw) > MAX_SEED) return { error: SEED_HELP };
  return { seed: Number(raw) };
}

/** Same as readSeedField, and shows or clears the inline error. */
export function validateSeedField() {
  const r = readSeedField(), err = $('sim-seed-error'), input = $('sim-seed');
  if (err) { err.textContent = r.error || ''; err.hidden = !r.error; }
  if (input) { if (r.error) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  return r;
}

export function getSetupConfig() {
  const scenario = sanitizeScenario(state.draft);
  return {
    scenario,
    scenarioLabel: scenario.name,
    seed: readSeedField().seed,
    iterations: Math.round(num($('cohort-size-select')?.value, 1000)),
    outlierFactor: num($('outlier-slider')?.value, 1),
    maxAttempts: Math.min(5, Math.max(1, Math.round(num($('retry-attempts')?.value, 3)))),
    // test conditions (not design fixes): the baseline run keeps the design exactly as built
    overrides: {
      minContrast: 'preset', minTapTarget: 'preset', offlineResilience: false, textSize: 'inherit', readingLevel: 'inherit',
      connectivity: $('override-connectivity')?.value ?? 'inherit',
      timePressure: $('override-time-pressure')?.value ?? 'inherit'
    }
  };
}
