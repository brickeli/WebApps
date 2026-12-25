// js/engine/monteCarloV2.js
// Probabilistic cohort simulation. Drop-in replacement for runMonteCarloCohort():
// the returned report keeps every field the existing results UI reads (rates, stepDropOffs,
// demographics, topBottlenecks, sampleFailures) and adds `analytics` for the new panels.

import { generatePersona } from './generator.js';
import { deviceSetup, widthBand } from '../data/devices.js';
import { stepMode, RESPONSIVE_MODES } from './responsive.js';
import { normalizeSteps, applyDesignOverrides, applyPersonaOverrides, formatStepTag } from './monteCarlo.js';
import { buildNarrative } from '../data/narratives.js';
import { deriveProfile, TRAIT_LABELS } from './traits.js';
import { runPersona } from './stepModel.js';
import { mulberry32, hash } from './rng.js';

const PERSONA_DIMENSION = { key: 'persona', label: 'Saved Persona', get: (p) => (p.demographics?.fullName ? `${p.demographics.fullName} (${p.demographics.age})` : undefined) };

export const SEGMENT_DIMENSIONS = [
  { key: 'vision', label: 'Vision', get: (p) => p.accessibility?.vision },
  { key: 'hearing', label: 'Hearing', get: (p) => p.accessibility?.hearing },
  { key: 'motor', label: 'Motor', get: (p) => p.accessibility?.motor },
  { key: 'cognitiveLoad', label: 'Cognitive Load', get: (p) => p.accessibility?.cognitiveLoad },
  { key: 'assistiveTech', label: 'Assistive Tech', get: (p) => p.accessibility?.assistiveTech },
  { key: 'techSavviness', label: 'Tech Savviness', get: (p) => p.ecosystem?.techSavviness },
  { key: 'connectivity', label: 'Connectivity', get: (p) => p.ecosystem?.connectivity },
  { key: 'primaryDevice', label: 'Primary Device', get: (p) => { const d = deviceSetup(p).primaryDevice; return { phone: 'Smartphone', tablet: 'Tablet', laptop: 'Laptop', desktop: 'Desktop' }[d.kind]; } },
  { key: 'screenWidth', label: 'Screen Width (primary)', get: (p) => widthBand(deviceSetup(p).primaryDevice.width) },
  { key: 'primaryLanguage', label: 'Language / Locale', get: (p) => p.demographics?.primaryLanguage },
  { key: 'educationLevel', label: 'Education Level', get: (p) => p.demographics?.educationLevel },
  { key: 'ageGroup', label: 'Age Group', get: (p) => p.demographics?.ageGroup },
  { key: 'timePressure', label: 'Time Pressure', get: (p) => p.context?.timePressure }
];
const TRAIT_KEYS = Object.keys(TRAIT_LABELS);

function wilson(k, n, z = 1.96) {
  if (!n) return [0, 0];
  const p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n);
  const h = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - h) / d, (c + h) / d];
}
function pctile(sorted, q) {
  if (!sorted.length) return 0;
  const x = (sorted.length - 1) * q, lo = Math.floor(x), hi = Math.ceil(x);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (x - lo);
}

export const MAX_SEED = 2 ** 31 - 1;
export const newSeed = () => Math.floor(Math.random() * (MAX_SEED + 1));

/** Core loop shared by the main run and the what-if variants. */
function simulateCohort({ rawPersonas, effScenario, overrides, seed, maxAttempts, detail }) {
  const steps = normalizeSteps(effScenario);
  const n = rawPersonas.length, m = steps.length;
  const res = { n, steps, out: new Uint8Array(n), stop: new Uint8Array(n), time: new Float32Array(n), errors: new Uint16Array(n) };
  if (detail) { res.personas = new Array(n); res.profiles = new Array(n); res.runs = new Array(n); }
  for (let i = 0; i < n; i++) {
    const persona = applyPersonaOverrides(rawPersonas[i], overrides);
    const profile = deriveProfile(persona, mulberry32(hash(seed, i, 7, 3)));
    const r = runPersona({ persona, profile, steps, scenario: effScenario, overrides, seed, idx: i, maxAttempts });
    res.out[i] = r.out; res.stop[i] = r.stop; res.time[i] = r.time; res.errors[i] = r.errors;
    if (detail) { res.personas[i] = persona; res.profiles[i] = profile; res.runs[i] = r; }
  }
  return res;
}
const completionOf = (r) => { let d = 0; for (let i = 0; i < r.n; i++) if (r.out[i] === 0) d++; return d / r.n; };
const cleanPassOf = (r) => { let d = 0; for (let i = 0; i < r.n; i++) if (r.out[i] === 0 && r.errors[i] === 0) d++; return d / r.n; };
const status = (out, errors) => (out !== 0 ? 'fail' : errors > 0 ? 'friction' : 'pass');

function toOutcomePcts(stats) {
  if (!stats.count) return { passPct: 0, frictionPct: 0, failPct: 0 };
  const e = [['passPct', stats.passed], ['frictionPct', stats.friction], ['failPct', stats.failed]].map(([key, v]) => {
    const exact = (v / stats.count) * 100; return { key, floored: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let rest = 100 - e.reduce((s, x) => s + x.floored, 0);
  [...e].sort((a, b) => b.rem - a.rem).forEach((x) => { if (rest-- > 0) x.floored++; });
  return Object.fromEntries(e.map((x) => [x.key, x.floored]));
}

export function runMonteCarloCohort({ iterations = 1000, outlierFactor = 1.0, locks = {}, overrides = {}, scenario, seed, maxAttempts = 3, personas = null, modeLabel = '' }) {
  // Input checks: fail loudly instead of quietly simulating a default step or returning NaN
  const fixedCohort = Array.isArray(personas) && personas.length > 0;
  if (!scenario || !Array.isArray(scenario.steps) || scenario.steps.length === 0) throw new Error('This use case needs at least one step before it can be simulated.');
  if (!fixedCohort && !(Number.isInteger(iterations) && iterations >= 1)) throw new Error('Testing size must be a whole number of at least 1.');
  if (seed !== undefined && seed !== null && !(Number.isInteger(seed) && seed >= 0 && seed <= MAX_SEED)) throw new Error(`Seed must be a whole number from 0 to ${MAX_SEED.toLocaleString('en-US')}.`);
  seed = seed ?? newSeed();
  const effScenario = applyDesignOverrides(scenario, overrides);
  // personas given => fixed cohort cycled to the requested size; otherwise sample (honoring any locks)
  const fixed = Array.isArray(personas) && personas.length > 0;
  if (fixed) iterations = Math.max(iterations, personas.length);
  const rawPersonas = fixed
    ? Array.from({ length: iterations }, (_, i) => personas[i % personas.length])
    : Array.from({ length: iterations }, (_, i) => generatePersona({ outlierFactor, locks, rng: mulberry32(hash(seed, i, 11, 5)) })); // one stream per persona: the same seed rebuilds the same cohort
  const dims = fixed ? [PERSONA_DIMENSION, ...SEGMENT_DIMENSIONS] : SEGMENT_DIMENSIONS;
  const sim = simulateCohort({ rawPersonas, effScenario, overrides, seed, maxAttempts, detail: true });
  const { steps, n } = sim, m = steps.length;

  // ---- tallies ----
  let pass = 0, friction = 0, fail = 0;
  const reasonCounts = new Map(), stepReasonCounts = new Map(), causeCounts = new Map();
  const dropAb = new Array(m).fill(0), dropFail = new Array(m).fill(0), reached = new Array(m).fill(0), attempts = new Array(m).fill(0), fails = new Array(m).fill(0);
  const tried = new Array(m).fill(0), firstTry = new Array(m).fill(0), stepTimes = Array.from({ length: m }, () => []);
  const sampleFailures = [], times = [], errHist = [0, 0, 0, 0, 0, 0], zeroErrDropped = { count: 0 };
  const bump = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  const demo = Object.fromEntries(dims.map((d) => [d.key, new Map()]));

  for (let i = 0; i < n; i++) {
    const o = sim.out[i], run = sim.runs[i], persona = sim.personas[i], stop = sim.stop[i];
    const st = status(o, sim.errors[i]);
    if (st === 'pass') pass++; else if (st === 'friction') friction++; else fail++;
    errHist[Math.min(5, sim.errors[i])]++;
    if (sim.errors[i] === 0 && o !== 0) zeroErrDropped.count++; // left without ever failing an attempt
    if (o === 0) times.push(sim.time[i]);
    const last = o === 0 ? m - 1 : stop;
    for (let s = 0; s <= last; s++) reached[s]++;
    for (let s = 0; s < m; s++) {
      attempts[s] += run.attempts[s]; fails[s] += run.fails[s];
      if (run.attempts[s] > 0) { tried[s]++; if (run.fails[s] === 0) firstTry[s]++; } // first-try = tried the step and never failed an attempt there
      if (o === 0 || s < stop) stepTimes[s].push(run.stepTime[s]); // time spent on steps the user got through
    }

    // reasons: every persona's active rules, once each (matches the original bottleneck semantics)
    const uniq = new Set(run.flowReasons);
    run.stepReasons.forEach((rs) => rs.forEach((r) => uniq.add(r)));
    uniq.forEach((r) => bump(reasonCounts, r));

    for (const d of dims) {
      const label = d.get(persona) || 'Unspecified';
      const cell = demo[d.key].get(label) || { count: 0, passed: 0, friction: 0, failed: 0, reach: new Array(m).fill(0), drop: new Array(m).fill(0), time: 0, done: 0, clean: 0, recovered: 0, left: 0, failedErr: 0, errSum: 0 };
      cell.count++; if (st === 'pass') cell.passed++; else if (st === 'friction') cell.friction++; else cell.failed++;
      for (let s = 0; s <= last; s++) cell.reach[s]++;
      if (o !== 0) cell.drop[stop]++; else { cell.done++; cell.time += sim.time[i]; }
      cell.errSum += sim.errors[i];
      if (o === 0) { if (sim.errors[i] === 0) cell.clean++; else cell.recovered++; } else if (sim.errors[i] === 0) cell.left++; else cell.failedErr++;
      demo[d.key].set(label, cell);
    }

    if (o !== 0) {
      (o === 1 ? dropAb : dropFail)[stop]++;
      const label = steps[stop].label;
      let pm = stepReasonCounts.get(label); if (!pm) stepReasonCounts.set(label, (pm = new Map()));
      new Set([...run.stepReasons[stop], ...run.flowReasons]).forEach((r) => bump(pm, r));
      // causal attribution: what actually caused the failed attempts on the step where they dropped
      new Set(run.failCauses.filter((c) => c.step === stop).map((c) => c.reason)).forEach((c) => bump(causeCounts, c));
      if (run.dropReason && !run.failCauses.length) bump(causeCounts, run.dropReason);
      if (sampleFailures.length < 3) {
        persona.narrative = buildNarrative(persona, mulberry32(hash(seed, i, 13, 9)));
        const reasons = [...new Set([...run.stepReasons.flat(), ...run.flowReasons, ...(run.dropReason ? [`${formatStepTag(steps[stop], stop)} — ${run.dropReason}`] : [])])];
        sampleFailures.push({ persona, reasons, failedAtStep: label });
      }
    }
  }

  // ---- old-shape report sections ----
  const topBottlenecks = [...reasonCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([reason, count]) => ({ reason, count, rateOfCohort: ((count / n) * 100).toFixed(1) }));

  let remaining = n;
  const stepDropOffs = steps.map((step, s) => {
    const entered = remaining, count = dropAb[s] + dropFail[s], advanced = Math.max(0, entered - count);
    remaining = advanced;
    const pm = stepReasonCounts.get(step.label) || new Map();
    return {
      stepLabel: step.label, enteredCount: entered, advancedCount: advanced, count,
      pctOfCohort: ((count / n) * 100).toFixed(1),
      failPct: entered > 0 ? ((count / entered) * 100).toFixed(1) : '0.0',
      successPct: entered > 0 ? ((advanced / entered) * 100).toFixed(1) : '100.0',
      minContrastRatio: step.minContrastRatio, minTapTargetPx: step.minTapTargetPx,
      requiresMemoryRecall: Boolean(step.requiresMemoryRecall), penalizesInterruptions: Boolean(step.penalizesInterruptions),
      isHighStakes: Boolean(step.isHighStakes), hasHardTimeout: Boolean(step.hasHardTimeout), inputModality: step.inputModality || 'standard', responsive: stepMode(step, overrides),
      stepReasons: [...pm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([reason, c]) => ({ reason, count: c, pctOfCohort: ((c / n) * 100).toFixed(1) }))
    };
  });

  const breakdown = (map) => [...map.entries()].sort((a, b) => b[1].count - a[1].count).map(([label, s]) => ({
    label, count: s.count, pct: ((s.count / n) * 100).toFixed(1), passed: s.passed, friction: s.friction, failed: s.failed, ...toOutcomePcts(s)
  }));
  const demographics = Object.fromEntries(['educationLevel', 'primaryLanguage', 'vision', 'hearing', 'motor', 'cognitiveLoad', 'assistiveTech'].map((k) => [k, breakdown(demo[k])]));

  // ---- new analytics ----
  times.sort((a, b) => a - b);
  const hi = Math.max(1, Math.ceil(pctile(times, 0.98))), bins = 24, hist = new Array(bins).fill(0);
  times.forEach((x) => { hist[Math.min(bins - 1, Math.floor((x / hi) * bins))]++; });
  const done = pass + friction;

  const y = new Float64Array(n).map((_, i) => (sim.out[i] === 0 ? 1 : 0)), my = done / n;
  const sensitivity = TRAIT_KEYS.map((k) => {
    let mx = 0; for (let i = 0; i < n; i++) mx += sim.profiles[i].traits[k]; mx /= n;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { const dx = sim.profiles[i].traits[k] - mx, dy = y[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
    return { key: k, label: TRAIT_LABELS[k], r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0 };
  });

  const segments = dims.map((d) => ({
    key: d.key, label: d.label,
    rows: [...demo[d.key].entries()].filter(([, c]) => c.count >= (d.key === 'persona' ? 1 : Math.max(10, n * 0.01))).sort((a, b) => b[1].count - a[1].count).map(([label, c]) => ({
      label, n: c.count, completion: (c.passed + c.friction) / c.count, ci: wilson(c.passed + c.friction, c.count),
      meanTime: c.done ? c.time / c.done : 0, meanErrors: c.errSum / c.count,
      errSplit: { clean: c.clean / c.count, recovered: c.recovered / c.count, left: c.left / c.count, failed: c.failedErr / c.count }, reach: c.reach, dropRate: c.reach.map((rc, s) => (rc ? c.drop[s] / rc : 0))
    }))
  }));

  const analytics = {
    n, seed, maxAttempts, completion: done / n, ci: wilson(done, n), cleanPass: pass / n,
    time: { mean: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0, p50: pctile(times, 0.5), p90: pctile(times, 0.9), p99: pctile(times, 0.99), hist, hi },
    meanErrors: sim.errors.reduce((a, b) => a + b, 0) / n, errHist, zeroErrDropped: zeroErrDropped.count,
    firstTry: pass / n, recovered: friction / n,
    errSplit: { clean: pass / n, recovered: friction / n, left: zeroErrDropped.count / n, failed: (fail - zeroErrDropped.count) / n },
    steps: steps.map((st, s) => {
      const ts = stepTimes[s].sort((x, y) => x - y);
      return { name: st.label, reached: reached[s], abandon: dropAb[s], fail: dropFail[s], errRate: attempts[s] ? fails[s] / attempts[s] : 0, tried: tried[s], firstTry: tried[s] ? firstTry[s] / tried[s] : 0, timeP50: pctile(ts, 0.5), timeP90: pctile(ts, 0.9) };
    }),
    segments, sensitivity,
    failureCauses: [...causeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([reason, c]) => ({ reason, count: c, pctOfFailures: fail ? c / fail : 0 }))
  };

  return {
    iterations, outlierFactor, modeLabel, scenarioName: effScenario.name, scenario: effScenario, overrides,
    rates: { pass: ((pass / n) * 100).toFixed(1), friction: ((friction / n) * 100).toFixed(1), fail: ((fail / n) * 100).toFixed(1) },
    stepDropOffs, demographics, topBottlenecks, sampleFailures, analytics,
    _replay: { rawPersonas, scenario, overrides, seed, maxAttempts, baseCompletion: completionOf(sim), baseClean: cleanPassOf(sim) }
  };
}

/**
 * Counterfactual fix ranking. Replays the identical personas and random draws with one design change
 * at a time; the lift is therefore attributable to the change itself.
 */
export function runFixImpact(report, { maxN = 3000 } = {}) {
  const { rawPersonas, scenario, overrides, seed, maxAttempts } = report._replay;
  const pool = rawPersonas.slice(0, maxN);
  const run = (sc, ov) => simulateCohort({ rawPersonas: pool, effScenario: sc, overrides: ov, seed, maxAttempts });
  const eff = report.scenario;
  const base = run(eff, overrides);
  const b = { completion: completionOf(base), clean: cleanPassOf(base) };
  const out = { n: pool.length, baseCompletion: b.completion, baseClean: b.clean, global: [], steps: [] };
  const measure = (label, detail, sc, ov) => {
    const r = run(sc, ov);
    return { label, detail, lift: completionOf(r) - b.completion, cleanLift: cleanPassOf(r) - b.clean };
  };
  const st = normalizeSteps(eff);
  const merged = (extra) => ({ ...overrides, ...extra });

  if (st.some((s) => (s.minContrastRatio ?? 4.5) < 4.5)) out.global.push(measure('Raise contrast to ≥ 4.5:1', 'All steps meet WCAG AA contrast', applyDesignOverrides(scenario, merged({ minContrast: '4.5' })), merged({ minContrast: '4.5' })));
  if (st.some((s) => (s.minTapTargetPx ?? 44) < 44)) out.global.push(measure('Enlarge tap targets to ≥ 44px', 'All steps meet the WCAG / Apple HIG target size', applyDesignOverrides(scenario, merged({ minTapTarget: '44' })), merged({ minTapTarget: '44' })));
  if (!overrides.offlineResilience && (eff.requiresStableConnection || st.some((s) => s.penalizesInterruptions))) out.global.push(measure('Autosave & offline resilience', 'Drafts persist; brief signal drops and interruptions stop costing progress', applyDesignOverrides(scenario, merged({ offlineResilience: true })), merged({ offlineResilience: true })));
  if ((overrides.timeLimit || 'inherit') !== 'none' && st.some((s) => s.hasHardTimeout)) out.global.push(measure('Remove hard time limits', 'Sessions no longer expire mid-step; slower users can finish at their own pace', applyDesignOverrides(scenario, merged({ timeLimit: 'none' })), merged({ timeLimit: 'none' })));
  if (st.some((x) => stepMode(x, overrides) !== 'responsive')) out.global.push(measure('Make every step fully responsive', 'Steps built for one screen size support desktop and mobile instead', applyDesignOverrides(scenario, merged({ responsive: 'responsive' })), merged({ responsive: 'responsive' })));
  if (overrides.readingLevel !== 'plain') out.global.push(measure('Plain-language copy', 'Reduces effective complexity by two points on every step', applyDesignOverrides(scenario, merged({ readingLevel: 'plain' })), merged({ readingLevel: 'plain' })));

  st.forEach((step, k) => {
    const fixed = { ...step, minContrastRatio: Math.max(step.minContrastRatio ?? 4.5, 4.5), minTapTargetPx: Math.max(step.minTapTargetPx ?? 44, 44), complexityScore: Math.max(1, step.complexityScore - 1), requiresMemoryRecall: false, penalizesInterruptions: false, hasHardTimeout: false, responsive: 'responsive' };
    out.steps.push(measure(step.label, 'Contrast ≥ 4.5:1, tap ≥ 44px, one less complexity point, no recall load, no timeout, interruption-safe', { ...eff, steps: st.map((x, j) => (j === k ? fixed : x)) }, overrides));
  });
  out.global.sort((a, c) => c.lift - a.lift); out.steps.sort((a, c) => c.lift - a.lift);
  return out;
}


// ---------------------------------------------------------------------------------------------
// What-if lab: simulate hand-tuned design fixes against the baseline on identical personas and
// identical random draws. Differences are therefore caused by the changes, not sampling noise.
// ---------------------------------------------------------------------------------------------

const DESIGN_KEYS = ['minContrast', 'minTapTarget', 'textSize', 'readingLevel', 'offlineResilience', 'timeLimit', 'responsive'];

/** Applies one step's hand edits on top of the (already globally-overridden) step. */
function applyStepEdit(step, edit) {
  if (!edit) return step;
  const next = { ...step };
  const contrast = Number(edit.contrast), tap = Number(edit.tap), cx = Number(edit.complexity);
  if (edit.contrast !== '' && edit.contrast != null && Number.isFinite(contrast) && contrast > 0) next.minContrastRatio = contrast;
  if (edit.tap !== '' && edit.tap != null && Number.isFinite(tap) && tap > 0) next.minTapTargetPx = tap;
  if (edit.complexity !== '' && edit.complexity != null && Number.isFinite(cx) && cx >= 1 && cx <= 5) next.complexityScore = cx;
  if (edit.noRecall) next.requiresMemoryRecall = false;
  if (edit.noInterrupt) next.penalizesInterruptions = false;
  if (edit.noTimeout) next.hasHardTimeout = false;
  return next;
}

function summarizeRun(sim, rawPersonas) {
  const { n, steps } = sim, m = steps.length;
  let done = 0, clean = 0, errors = 0;
  const times = [], reach = new Array(m).fill(0), drop = new Array(m).fill(0);
  for (let i = 0; i < n; i++) {
    const o = sim.out[i], last = o === 0 ? m - 1 : sim.stop[i];
    errors += sim.errors[i];
    if (o === 0) { done++; times.push(sim.time[i]); if (sim.errors[i] === 0) clean++; }
    else drop[sim.stop[i]]++;
    for (let s = 0; s <= last; s++) reach[s]++;
  }
  times.sort((a, b) => a - b);
  return {
    completion: done / n, clean: clean / n, fail: 1 - done / n, meanErrors: errors / n, p50: pctile(times, 0.5),
    stepDrop: steps.map((st, s) => ({ name: st.label, reach: reach[s], drop: reach[s] ? drop[s] / reach[s] : 0 }))
  };
}

/**
 * @param report   a report from runMonteCarloCohort()
 * @param design   { minContrast, minTapTarget, textSize, readingLevel, offlineResilience } (omit a key to keep as built)
 * @param stepEdits array (one per step) of { contrast, tap, complexity, noRecall, noInterrupt, noTimeout } or null
 */
export function runWhatIf(report, { design = {}, stepEdits = [], maxN = 5000 } = {}) {
  const { rawPersonas, scenario, overrides, seed, maxAttempts } = report._replay;
  const pool = rawPersonas.slice(0, maxN), n = pool.length;
  const varOverrides = { ...overrides };
  for (const k of DESIGN_KEYS) if (design[k] !== undefined && design[k] !== null && design[k] !== '' && design[k] !== 'preset' && design[k] !== 'inherit') varOverrides[k] = design[k];

  const baseSc = report.scenario;
  const varSc = applyDesignOverrides(scenario, varOverrides);
  varSc.steps = normalizeSteps(varSc).map((st, i) => applyStepEdit(st, stepEdits[i]));

  const base = simulateCohort({ rawPersonas: pool, effScenario: baseSc, overrides, seed, maxAttempts });
  const vari = simulateCohort({ rawPersonas: pool, effScenario: varSc, overrides: varOverrides, seed, maxAttempts });

  // paired difference in completion (McNemar-style interval)
  let b = 0, c = 0;
  for (let i = 0; i < n; i++) { const x = base.out[i] === 0, y = vari.out[i] === 0; if (!x && y) b++; else if (x && !y) c++; }
  const d = (b - c) / n, se = Math.sqrt(Math.max(0, (b + c) - ((b - c) ** 2) / n)) / n;

  const segments = SEGMENT_DIMENSIONS.map((dim) => {
    const cells = new Map();
    for (let i = 0; i < n; i++) {
      const label = dim.get(pool[i]) || 'Unspecified';
      const cell = cells.get(label) || { n: 0, base: 0, vari: 0 };
      cell.n++; if (base.out[i] === 0) cell.base++; if (vari.out[i] === 0) cell.vari++;
      cells.set(label, cell);
    }
    return { key: dim.key, label: dim.label, rows: [...cells.entries()].filter(([, v]) => v.n >= Math.max(10, n * 0.01))
      .map(([label, v]) => ({ label, n: v.n, base: v.base / v.n, variant: v.vari / v.n, delta: (v.vari - v.base) / v.n })).sort((x, y) => y.delta - x.delta) };
  });

  const sb = summarizeRun(base), sv = summarizeRun(vari);
  return {
    n, base: sb, variant: sv,
    diff: { completion: d, ci: [d - 1.96 * se, d + 1.96 * se], clean: sv.clean - sb.clean, fail: sv.fail - sb.fail, errors: sv.meanErrors - sb.meanErrors, p50: sv.p50 - sb.p50 },
    steps: sb.stepDrop.map((s, i) => ({ name: s.name, baseDrop: s.drop, varDrop: sv.stepDrop[i]?.drop ?? 0, baseReach: s.reach, varReach: sv.stepDrop[i]?.reach ?? 0 })),
    segments
  };
}
