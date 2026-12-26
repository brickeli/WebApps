// js/ui/fixLab.js
// Fix Impact tab: hand-tune design fixes (globally and per step), simulate them on the identical cohort
// and random draws as the baseline run, and compare before/after.
import { runWhatIf, runFixImpact } from '../engine/monteCarloV2.js';
import { fixTable } from './analytics.js';
import { h } from './dom.js';
import { stepMode, scenarioModeLabel } from '../engine/responsive.js';

const P1 = (x) => `${(x * 100).toFixed(1)}%`;
const P0 = (x) => `${Math.round(x * 100)}%`;
const pp = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x * 100).toFixed(1)} pp`;
const fmtT = (s) => (s >= 90 ? `${(s / 60).toFixed(1)} min` : `${Math.round(s)} s`);
const range = (vals) => { const lo = Math.min(...vals), hi = Math.max(...vals); return lo === hi ? `${lo}` : `${lo}–${hi}`; };

const PRESETS = [
  { id: 'aa', label: 'WCAG AA Basics', hint: 'Contrast 4.5:1, tap target 44px', design: { contrast: 4.5, tap: 44 } },
  { id: 'best', label: 'Best Practice Bundle', hint: 'AAA contrast, 48px targets, plain copy, autosave', design: { contrast: 7, tap: 48, readingLevel: 'plain', offline: true, timeLimit: 'none', responsive: 'responsive' } },
  { id: 'worse', label: 'Worst Case Design', hint: 'Test a regression: weak contrast, small targets, dense copy', design: { contrast: 3, tap: 32, readingLevel: 'dense' } }
];

export function renderFixLab(report) {
  const root = document.getElementById('fix-results');
  if (!root || !report?._replay) return;
  const steps = report.scenario.steps;
  const ctl = {}; // control handles
  const stepCtl = [];

  // ---- global controls ----
  const sliderRow = (key, label, min, max, step, dflt, unit, asBuilt) => {
    const on = h('input', { type: 'checkbox', id: `fx-${key}-on`, 'aria-label': `Apply ${label}` });
    const rng = h('input', { type: 'range', id: `fx-${key}`, min, max, step, value: dflt, disabled: true, 'aria-label': label });
    const out = h('output', { for: `fx-${key}` }, `${dflt}${unit}`);
    const sync = () => { rng.disabled = !on.checked; out.textContent = on.checked ? `${Number(rng.value)}${unit}` : 'As built'; };
    on.addEventListener('change', sync); rng.addEventListener('input', sync);
    out.textContent = 'As built';
    ctl[key] = { on, rng, sync };
    return h('div', { class: 'fix-lab__row' }, h('label', { class: 'fix-lab__label', for: `fx-${key}-on` }, h('strong', {}, label), h('small', {}, `As built: ${asBuilt}`)),
      h('div', { class: 'fix-lab__control' }, on, rng, out));
  };
  const selectRow = (key, label, opts) => {
    const sel = h('select', { id: `fx-${key}` }, opts.map(([v, l]) => h('option', { value: v }, l)));
    ctl[key] = { sel };
    return h('div', { class: 'fix-lab__row' }, h('label', { class: 'fix-lab__label', for: `fx-${key}` }, h('strong', {}, label)), h('div', { class: 'fix-lab__control' }, sel));
  };
  // Responsive design: the only fix is supporting both screen sizes, so it is disabled when the test already did
  const allResponsive = steps.every((st) => stepMode(st, report.overrides) === 'responsive');
  const baseResponsive = allResponsive ? 'responsive' : 'limited';
  ctl.responsive = { sel: h('select', { id: 'fx-responsive', disabled: baseResponsive === 'responsive' }, [['inherit', 'As built'], ['responsive', 'Fully responsive']].map(([v, l]) => h('option', { value: v }, l))) };
  const offline = h('input', { type: 'checkbox', id: 'fx-offline' });
  ctl.offline = { cb: offline };

  // Time limit: only meaningful when at least one step has a hard session timeout
  const hasTimeouts = steps.some((st) => st.hasHardTimeout);
  const timeSel = h('select', { id: 'fx-timeLimit', disabled: !hasTimeouts }, [['inherit', 'As built'], ['1.5', 'Extend by 50%'], ['2', 'Double the time allowed'], ['none', 'Remove time limits']].map(([v, l]) => h('option', { value: v }, l)));
  ctl.timeLimit = { sel: timeSel };

  const setDesign = (d = {}) => {
    ctl.contrast.on.checked = d.contrast != null; if (d.contrast != null) ctl.contrast.rng.value = d.contrast; ctl.contrast.sync();
    ctl.tap.on.checked = d.tap != null; if (d.tap != null) ctl.tap.rng.value = d.tap; ctl.tap.sync();
    ctl.readingLevel.sel.value = d.readingLevel || 'inherit';
    ctl.textSize.sel.value = d.textSize || 'inherit';
    ctl.responsive.sel.value = baseResponsive !== 'responsive' && d.responsive ? d.responsive : 'inherit';
    offline.checked = Boolean(d.offline);
    timeSel.value = hasTimeouts && d.timeLimit ? d.timeLimit : 'inherit';
    stepCtl.forEach((c) => { c.contrast.value = ''; c.tap.value = ''; c.complexity.value = ''; c.noRecall.checked = false; c.noInterrupt.checked = false; c.noTimeout.checked = false; });
  };

  const globalBox = h('div', { class: 'fix-lab__global' },
    sliderRow('contrast', 'Minimum contrast ratio (all steps)', 1, 21, 0.5, 4.5, ':1', range(steps.map((s) => s.minContrastRatio)) + ':1'),
    sliderRow('tap', 'Minimum tap target (all steps)', 24, 72, 2, 44, 'px', range(steps.map((s) => s.minTapTargetPx)) + 'px'),
    selectRow('readingLevel', 'Content readability', [['inherit', 'As built'], ['plain', 'Plain / accessible copy'], ['standard', 'Standard copy'], ['dense', 'Dense / jargon-heavy copy']]),
    selectRow('textSize', 'Text size', [['inherit', 'As built'], ['small', 'Small / fine print'], ['regular', 'Regular'], ['large', 'Large / enlarged']]),
    h('div', { class: 'fix-lab__row' }, h('label', { class: 'fix-lab__label', for: 'fx-responsive' }, h('strong', {}, 'Responsive design'), h('small', {}, baseResponsive === 'responsive' ? 'Every step is already fully responsive' : `Tested as ${scenarioModeLabel(steps, report.overrides)}`)), h('div', { class: 'fix-lab__control' }, ctl.responsive.sel)),
    h('div', { class: 'fix-lab__row' }, h('label', { class: 'fix-lab__label', for: 'fx-timeLimit' }, h('strong', {}, 'Time limit'), h('small', {}, hasTimeouts ? `Steps with a hard session timeout: ${steps.filter((st) => st.hasHardTimeout).length} of ${steps.length}` : 'No step in this flow has a hard time limit')), h('div', { class: 'fix-lab__control' }, timeSel)),
    h('div', { class: 'fix-lab__row' }, h('span', { class: 'fix-lab__label' }, h('strong', {}, 'Autosave & offline resilience')), h('div', { class: 'fix-lab__control fix-lab__control--check' }, offline, h('label', { for: 'fx-offline', class: 'fix-lab__hint' }, 'Drafts persist; a dropped connection or interruption stops costing progress'))));

  // ---- per-step table ----
  const numCell = (val, ph, min, max, step, label) => h('input', { type: 'number', value: val, placeholder: ph, min, max, step, 'aria-label': label });
  const rows = steps.map((st, i) => {
    const c = {
      contrast: numCell('', st.minContrastRatio, 1, 21, 0.5, `Step ${i + 1} contrast`),
      tap: numCell('', st.minTapTargetPx, 16, 96, 1, `Step ${i + 1} tap target`),
      complexity: h('select', { 'aria-label': `Step ${i + 1} complexity` }, h('option', { value: '' }, `As built (${st.complexityScore})`), [1, 2, 3, 4, 5].map((n) => h('option', { value: n }, `${n}`))),
      noRecall: h('input', { type: 'checkbox', disabled: !st.requiresMemoryRecall, 'aria-label': `Step ${i + 1} remove memory recall` }),
      noInterrupt: h('input', { type: 'checkbox', disabled: !st.penalizesInterruptions, 'aria-label': `Step ${i + 1} make interruption-safe` }),
      noTimeout: h('input', { type: 'checkbox', disabled: !st.hasHardTimeout, 'aria-label': `Step ${i + 1} remove hard timeout` })
    };
    stepCtl.push(c);
    return h('tr', {}, h('th', { scope: 'row' }, st.label), h('td', {}, c.contrast), h('td', {}, c.tap), h('td', {}, c.complexity), h('td', {}, c.noRecall), h('td', {}, c.noInterrupt), h('td', {}, c.noTimeout));
  });
  const stepTable = h('div', { class: 'analytics__scroll scroll-fade' }, h('table', { class: 'data-table data-table--steps' },
    h('thead', {}, h('tr', {}, h('th', {}, 'Step'), h('th', {}, 'Contrast (:1)'), h('th', {}, 'Tap (px)'), h('th', {}, 'Complexity'), h('th', {}, 'No recall load'), h('th', {}, 'Interrupt-safe'), h('th', {}, 'No timeout'))),
    h('tbody', {}, rows)));

  // ---- read the controls ----
  const readDesign = () => {
    const d = {};
    if (ctl.contrast.on.checked) d.minContrast = String(ctl.contrast.rng.value);
    if (ctl.tap.on.checked) d.minTapTarget = String(ctl.tap.rng.value);
    if (ctl.readingLevel.sel.value !== 'inherit') d.readingLevel = ctl.readingLevel.sel.value;
    if (ctl.textSize.sel.value !== 'inherit') d.textSize = ctl.textSize.sel.value;
    if (hasTimeouts && timeSel.value !== 'inherit') d.timeLimit = timeSel.value;
    if (baseResponsive !== 'responsive' && ctl.responsive.sel.value !== 'inherit') d.responsive = ctl.responsive.sel.value;
    if (offline.checked) d.offlineResilience = true;
    return d;
  };
  const readEdits = () => stepCtl.map((c) => {
    const e = { contrast: c.contrast.value, tap: c.tap.value, complexity: c.complexity.value, noRecall: c.noRecall.checked, noInterrupt: c.noInterrupt.checked, noTimeout: c.noTimeout.checked };
    return Object.values(e).some((v) => v !== '' && v !== false) ? e : null;
  });

  const output = h('div', { id: 'fx-output', 'aria-live': 'polite' });
  const simBtn = h('button', { type: 'button', class: 'btn btn--primary', id: 'fx-simulate' }, 'Simulate What-If');
  simBtn.addEventListener('click', () => {
    const design = readDesign(), edits = readEdits();
    if (!Object.keys(design).length && edits.every((e) => !e)) { output.replaceChildren(h('p', { class: 'note' }, 'Change at least one setting above, then simulate.')); return; }
    simBtn.disabled = true; simBtn.textContent = 'Simulating…';
    setTimeout(() => {
      const res = runWhatIf(report, { design, stepEdits: edits });
      renderOutput(output, res, describeChanges(design, edits, steps));
      simBtn.disabled = false; simBtn.textContent = 'Simulate What-if';
    }, 20);
  });
  const resetBtn = h('button', { type: 'button', class: 'btn btn--secondary', onclick: () => { setDesign({}); output.replaceChildren(); } }, 'Reset as Built');

  const presetBtns = PRESETS.map((p) => h('button', { type: 'button', class: 'btn btn--secondary', title: p.hint, onclick: () => setDesign(p.design) }, p.label));

  // ---- quick-win ranking (the original one-change-at-a-time view) ----
  const rankBox = h('div', { id: 'an-fix' }, h('button', { type: 'button', class: 'btn btn--secondary', id: 'an-fix-btn', onclick: (e) => {
    e.target.disabled = true; e.target.textContent = 'Replaying cohort…';
    setTimeout(() => { rankBox.innerHTML = fixTable(runFixImpact(report)); }, 20);
  } }, 'Rank Individual Fixes'));

  root.replaceChildren(
    h('h2', { class: 'results__title' }, 'Design Fix Lab'),
    h('p', { class: 'note' }, 'Tune the design, then simulate it against the baseline. Both runs use the same simulated users and the same random draws, so any difference comes from your changes. Leave a control at “As built” to keep it unchanged.'),
    h('div', { class: 'fix-lab__presets', role: 'group', 'aria-label': 'Starting points' }, h('span', { class: 'note' }, 'Start from:'), presetBtns),
    h('h3', { class: 'subhead' }, 'Across the whole flow'), globalBox,
    h('h3', { class: 'subhead' }, 'Step by step'), h('p', { class: 'note' }, 'Blank values keep the step as built (shown as the placeholder). Step edits are applied on top of the settings above.'), stepTable,
    h('div', { class: 'fix-lab__actions' }, simBtn, resetBtn),
    output,
    h('details', { class: 'fix-lab__rank' }, h('summary', {}, 'Which single fix helps most? (one change at a time)'), rankBox));
}

function describeChanges(design, edits, steps) {
  const out = [];
  if (design.minContrast) out.push(`Contrast ${design.minContrast}:1 on every step`);
  if (design.minTapTarget) out.push(`Tap targets ${design.minTapTarget}px on every step`);
  if (design.readingLevel) out.push(`Copy: ${design.readingLevel}`);
  if (design.textSize) out.push(`Text size: ${design.textSize}`);
  if (design.timeLimit) out.push(design.timeLimit === 'none' ? 'Time limits removed' : `Time limits extended ${design.timeLimit === '2' ? '100%' : '50%'}`);
  if (design.responsive) out.push('Fully responsive layout');
  if (design.offlineResilience) out.push('Autosave & offline resilience');
  edits.forEach((e, i) => {
    if (!e) return;
    const bits = [];
    if (e.contrast !== '') bits.push(`contrast ${e.contrast}:1`);
    if (e.tap !== '') bits.push(`tap ${e.tap}px`);
    if (e.complexity !== '') bits.push(`complexity ${e.complexity}`);
    if (e.noRecall) bits.push('no recall load');
    if (e.noInterrupt) bits.push('interrupt-safe');
    if (e.noTimeout) bits.push('no timeout');
    out.push(`${steps[i].label.replace(/^\d+\.\s*/, 'Step ' + (i + 1) + ': ')} → ${bits.join(', ')}`);
  });
  return out;
}

// ---------------------------------------------------------------- output
function delta(value, { lowerIsBetter = false, fmt = pp } = {}) {
  const improved = lowerIsBetter ? value < -0.0005 : value > 0.0005, worse = lowerIsBetter ? value > 0.0005 : value < -0.0005;
  const cls = improved ? 'delta--good' : worse ? 'delta--bad' : 'delta--flat';
  const arrow = value > 0.0005 ? '▲' : value < -0.0005 ? '▼' : '●';
  return h('span', { class: `delta ${cls}` }, `${arrow} ${fmt(value)}`);
}

function metric(label, baseTxt, varTxt, dl) {
  return h('div', { class: 'metric' }, h('span', { class: 'eyebrow' }, label), h('strong', { class: 'metric__value' }, varTxt), h('small', {}, `was ${baseTxt}`), dl);
}

function renderOutput(box, r, changes) {
  const d = r.diff;
  const headline = d.ci[0] > 0 ? `These changes lift completion by ${pp(d.completion)} (95% CI ${pp(d.ci[0])} to ${pp(d.ci[1])}).`
    : d.ci[1] < 0 ? `These changes lower completion by ${pp(Math.abs(d.completion)).replace(/^\+/, '')} (95% CI ${pp(d.ci[0])} to ${pp(d.ci[1])}).`
    : `No clear change in completion (${pp(d.completion)}, 95% CI ${pp(d.ci[0])} to ${pp(d.ci[1])}).`;

  // segment table
  const segTable = h('div', { id: 'fx-seg' });
  const drawSeg = (key) => {
    const dim = r.segments.find((s) => s.key === key) || r.segments[0];
    segTable.replaceChildren(h('div', { class: 'analytics__scroll scroll-fade' }, h('table', { class: 'data-table' },
      h('thead', {}, h('tr', {}, h('th', {}, dim.label), h('th', {}, 'Users'), h('th', {}, 'Before'), h('th', {}, 'After'), h('th', {}, 'Change'))),
      h('tbody', {}, dim.rows.map((x) => h('tr', {}, h('th', { scope: 'row' }, x.label), h('td', {}, x.n.toLocaleString()), h('td', {}, P0(x.base)), h('td', {}, P0(x.variant)), h('td', {}, delta(x.delta))))))));
  };
  const segSelect = h('select', { id: 'fx-dim', onchange: (e) => drawSeg(e.target.value) }, r.segments.map((s) => h('option', { value: s.key }, s.label)));
  drawSeg(r.segments[0].key);

  box.replaceChildren(
    h('h3', {}, 'What-if results'),
    h('p', { class: 'fix-lab__headline' }, headline),
    h('ul', { class: 'fix-lab__changes' }, changes.map((c) => h('li', {}, c))),
    h('div', { class: 'fix-lab__metrics' },
      metric('Completion', P1(r.base.completion), P1(r.variant.completion), delta(d.completion)),
      metric('Clean finish', P1(r.base.clean), P1(r.variant.clean), delta(d.clean)),
      metric('Failed or abandoned', P1(r.base.fail), P1(r.variant.fail), delta(d.fail, { lowerIsBetter: true })),
      metric('Errors per run', r.base.meanErrors.toFixed(2), r.variant.meanErrors.toFixed(2), delta(d.errors, { lowerIsBetter: true, fmt: (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)}` })),
      metric('Median time', fmtT(r.base.p50), fmtT(r.variant.p50), delta(d.p50, { lowerIsBetter: true, fmt: (x) => `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x))} s` }))),
    h('h3', { class: 'subhead' }, 'Drop-off by step'),
    h('p', { class: 'note' }, 'Share of users who reach the step but leave there.'),
    h('div', { class: 'analytics__scroll scroll-fade' }, h('table', { class: 'data-table' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Step'), h('th', {}, 'Before'), h('th', {}, 'After'), h('th', {}, 'Change'))),
      h('tbody', {}, r.steps.map((s) => h('tr', {}, h('th', { scope: 'row' }, s.name), h('td', {}, P1(s.baseDrop)), h('td', {}, P1(s.varDrop)), h('td', {}, delta(s.varDrop - s.baseDrop, { lowerIsBetter: true }))))))),
    h('h3', { class: 'subhead' }, 'Who benefits'),
    h('label', { class: 'analytics__select' }, 'Segment by ', segSelect), segTable,
    h('p', { class: 'note' }, `Simulated on ${r.n.toLocaleString()} users. Users who are fixed by one change can still fail later in the flow, so a step's drop-off can rise when more people reach it.`));
}
