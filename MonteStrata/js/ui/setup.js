// js/ui/setup.js
// Setup screen: pick a preset or a saved custom scenario (or start from scratch), tweak every step
// parameter in the builder, and read the cohort/test-condition controls.
import { SCENARIO_PRESETS } from '../data/scenarios.js';
import { INPUT_MODALITIES, RESPONSIVE_OPTIONS, COMPLEXITY_LEVELS, blankScenario, blankStep, cloneScenario, sanitizeScenario, loadCustomScenarios, saveCustomScenarios } from '../data/customScenarios.js';
import { h } from './dom.js';

const state = {
  customs: loadCustomScenarios(),
  selectedId: null, // id of the card that is selected
  draft: null,      // the editable working copy
  dirty: false
};

const $ = (id) => document.getElementById(id);
const presets = () => Object.values(SCENARIO_PRESETS);
const findSource = (id) => presets().find((p) => p.id === id) || state.customs.find((c) => c.id === id) || null;
const isSavedCustom = (id) => state.customs.some((c) => c.id === id);
const isPreset = (id) => presets().some((p) => p.id === id);
const totalSeconds = (s) => (s.steps || []).reduce((a, st) => a + (Number(st.estimatedSeconds) || 0), 0);

// ---------------------------------------------------------------- scenario cards
function selectScenario(id) {
  const src = id === '__new__' ? blankScenario() : findSource(id);
  if (!src) return;
  state.selectedId = id === '__new__' ? src.id : id;
  state.draft = cloneScenario(src);
  state.dirty = id === '__new__';
  renderCards();
  renderBuilder();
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
    h('span', { class: 'scenario-card__plus', 'aria-hidden': 'true' }, '+'), h('strong', {}, 'Create your own'), h('span', { class: 'scenario-card__summary' }, 'Start from a blank flow and define each step.')));
  box.replaceChildren(...kids);
}

// ---------------------------------------------------------------- builder
function numberField(label, value, min, max, step, onInput, hint) {
  const input = h('input', { type: 'number', value, min, max, step, oninput: (e) => onInput(e.target.value) });
  return h('label', { class: 'field field--compact' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
}

function checkField(label, checked, onChange) {
  return h('label', { class: 'check check--inline' }, h('input', { type: 'checkbox', checked, onchange: (e) => onChange(e.target.checked) }), h('span', {}, label));
}

function stepEditor(step, i, total) {
  const set = (k, v) => { step[k] = v; markDirty(); };
  return h('fieldset', { class: 'step-editor' },
    h('legend', {}, `Step ${i + 1}`),
    h('div', { class: 'builder__grid' },
      h('label', { class: 'field field--compact builder__wide' }, h('span', {}, 'Step name'),
        h('input', { type: 'text', value: String(step.label || '').replace(/^\s*\d+\.\s*/, ''), maxLength: 60, oninput: (e) => set('label', e.target.value) })),
      h('label', { class: 'field field--compact' }, h('span', {}, 'Input type'),
        h('select', { onchange: (e) => set('inputModality', e.target.value) }, INPUT_MODALITIES.map(([v, l]) => h('option', { value: v, selected: v === step.inputModality }, l)))),
      h('label', { class: 'field field--compact' }, h('span', {}, 'Responsive design'),
        h('select', { onchange: (e) => set('responsive', e.target.value) }, RESPONSIVE_OPTIONS.map(([v, l]) => h('option', { value: v, selected: v === (step.responsive || 'responsive') }, l)))),
      h('label', { class: 'field field--compact' }, h('span', {}, 'Complexity'),
        h('select', { onchange: (e) => set('complexityScore', Number(e.target.value)) }, COMPLEXITY_LEVELS.map(([v, l]) => h('option', { value: v, selected: v === step.complexityScore }, l)))),
      numberField('Time (seconds)', step.estimatedSeconds, 1, 900, 1, (v) => set('estimatedSeconds', v), 'Typical time to complete'),
      numberField('Text contrast (:1)', step.minContrastRatio, 1, 21, 0.1, (v) => set('minContrastRatio', v), 'WCAG AA needs 4.5'),
      numberField('Tap target (px)', step.minTapTargetPx, 16, 96, 1, (v) => set('minTapTargetPx', v), 'WCAG / Apple HIG: 44')),
    h('div', { class: 'builder__checks' },
      checkField('Needs memory recall', step.requiresMemoryRecall, (v) => set('requiresMemoryRecall', v)),
      checkField('Hurt by interruptions', step.penalizesInterruptions, (v) => set('penalizesInterruptions', v)),
      checkField('High stakes (payment, commit)', step.isHighStakes, (v) => set('isHighStakes', v)),
      checkField('Hard timeout', step.hasHardTimeout, (v) => set('hasHardTimeout', v))),
    h('div', { class: 'builder__step-actions' },
      h('button', { type: 'button', class: 'btn btn--secondary', disabled: i === 0, 'aria-label': `Move step ${i + 1} up`, onclick: () => moveStep(i, -1) }, '↑ Up'),
      h('button', { type: 'button', class: 'btn btn--secondary', disabled: i === total - 1, 'aria-label': `Move step ${i + 1} down`, onclick: () => moveStep(i, 1) }, '↓ Down'),
      h('button', { type: 'button', class: 'btn btn--secondary', disabled: total <= 1, 'aria-label': `Remove step ${i + 1}`, onclick: () => removeStep(i) }, 'Remove')));
}

function markDirty() {
  state.dirty = true;
  const status = $('builder-status');
  if (status) status.textContent = statusText();
}

function statusText() {
  const src = findSource(state.selectedId);
  if (isPreset(state.selectedId)) return state.dirty ? `Based on the “${src.name}” preset · edited (changes apply to this run only unless you save them)` : 'Preset · you can edit any value below';
  if (isSavedCustom(state.selectedId)) return state.dirty ? 'Saved scenario · unsaved edits' : 'Saved scenario';
  return 'New custom scenario · not saved yet';
}

function moveStep(i, dir) { const s = state.draft.steps, j = i + dir; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; markDirty(); renderBuilder(); }
function removeStep(i) { if (state.draft.steps.length > 1) { state.draft.steps.splice(i, 1); markDirty(); renderBuilder(); } }

function saveDraft() {
  const clean = sanitizeScenario(state.draft);
  if (isPreset(state.selectedId)) { clean.id = `custom-${Date.now().toString(36)}`; clean.category = 'Custom'; }
  const idx = state.customs.findIndex((c) => c.id === clean.id);
  if (idx >= 0) state.customs[idx] = clean; else state.customs.push(clean);
  saveCustomScenarios(state.customs);
  state.selectedId = clean.id; state.draft = cloneScenario(clean); state.dirty = false;
  renderCards(); renderBuilder();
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
      h('div', {}, h('h3', {}, 'Customize the flow'), h('p', { id: 'builder-status', class: 'note', role: 'status' }, statusText())),
      h('div', { class: 'builder__head-actions' },
        (preset || saved) && state.dirty ? h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => selectScenario(state.selectedId) }, 'Discard edits') : null,
        h('button', { type: 'button', class: 'btn btn--secondary', onclick: saveDraft }, saved ? 'Save changes' : 'Save as my scenario'),
        saved ? h('button', { type: 'button', class: 'btn btn--secondary', onclick: deleteSaved }, 'Delete') : null)),
    h('div', { class: 'builder__grid builder__grid--top' },
      h('label', { class: 'field field--compact builder__wide' }, h('span', {}, 'Scenario name'), h('input', { type: 'text', value: d.name, maxLength: 60, oninput: (e) => { d.name = e.target.value; markDirty(); } })),
      h('label', { class: 'field field--compact builder__wide' }, h('span', {}, 'Description'), h('input', { type: 'text', value: d.summary || '', maxLength: 140, placeholder: 'What is the user trying to do?', oninput: (e) => { d.summary = e.target.value; markDirty(); } }))),
    checkField('Needs a stable connection (a dropped connection costs the user an attempt)', d.requiresStableConnection, (v) => { d.requiresStableConnection = v; markDirty(); }),
    h('div', { class: 'builder__steps' }, d.steps.map((s, i) => stepEditor(s, i, d.steps.length))),
    h('button', { type: 'button', class: 'btn btn--secondary builder__add', onclick: () => { d.steps.push(blankStep(`Step ${d.steps.length + 1}`)); markDirty(); renderBuilder(); } }, '+ Add a step'));
}

// ---------------------------------------------------------------- public api
export function initSetup() {
  selectScenario(presets()[0].id);
  const slider = $('outlier-slider'), val = $('outlier-value');
  if (slider && val) {
    val.textContent = Number(slider.value).toFixed(1);
    slider.addEventListener('input', () => { val.textContent = Number(slider.value).toFixed(1); });
  }
}

/** Everything a run needs from the Setup screen (mode/locks/saved personas are read by simMode.js). */
export function getSetupConfig() {
  const scenario = sanitizeScenario(state.draft);
  const num = (v, d) => { const n = Number.parseFloat(v); return Number.isFinite(n) ? n : d; };
  return {
    scenario,
    scenarioLabel: scenario.name,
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
