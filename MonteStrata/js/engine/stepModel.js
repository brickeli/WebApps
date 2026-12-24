// js/engine/stepModel.js
// Probabilistic step model. The original rule set is kept (same reasons, same triggers), but each
// triggered rule now lowers the chance of success on that step instead of adding to a pass/fail tally.
// Personas then retry, build frustration, run out of time, or abandon.

import { mulberry32, hash, randn, sigmoid, clamp } from './rng.js';
import { formatStepTag } from './monteCarlo.js';
import { layoutFor, stepMode } from './responsive.js';

export const LOGIT_PER_POINT = 0.6; // one old "friction point" ≈ 0.7 logit of success probability
const ABILITY = {
  navigate: { tech: 0.35, attention: 0.25, risk: 0.4 },
  form: { tech: 0.3, attention: 0.5, device: 0.2 },
  decide: { attention: 0.4, risk: 0.3, motivation: 0.3 },
  pay: { tech: 0.4, attention: 0.3, risk: 0.3 }
};

export function stepKind(step) {
  if (step.isHighStakes) return 'pay';
  if (step.inputModality === 'text-entry') return 'form';
  if (step.inputModality === 'precision-pointer') return 'navigate';
  return step.complexityScore >= 4 ? 'decide' : 'navigate';
}

const lc = (s) => String(s || '').toLowerCase();

/** Evaluates every friction rule for one persona on one step. Returns graded points per rule. */
export function stepPenalties(step, index, persona, profile, overrides = {}, prevStep = null) {
  const { flags, ctx } = profile;
  const tag = formatStepTag(step, index);
  const readingLevel = persona.behavioral?.readingLevel || '';
  const language = persona.demographics?.primaryLanguage || '';
  // Copy readability: a Fix Lab override wins; otherwise each step's own setting applies
  const copy = overrides.readingLevel && overrides.readingLevel !== 'inherit'
    ? overrides.readingLevel
    : step.readability === 'plain' ? 'plain' : step.readability === 'advanced' ? 'dense' : 'standard';
  const effComplexity =
    copy === 'plain' ? Math.max(1, step.complexityScore - 2)
      : copy === 'dense' ? step.complexityScore + 1
        : step.complexityScore;

  const contrast = step.minContrastRatio ?? 4.5;
  const tap = step.minTapTargetPx ?? 44;
  const contrastDef = Math.min(1.5, Math.max(0, (4.5 - contrast) / 1.0)); // 3.5:1 => 1.0
  const tapDef = Math.min(1.5, Math.max(0, (44 - tap) / 8)); // 36px => 1.0
  const textPx = step.textSizePx ?? 14;
  const textDef = Math.min(1.5, Math.max(0, (14 - textPx) / 3)); // 11px => 1.0

  const items = [];
  const add = (pts, text) => { if (pts > 0) items.push({ pts, text, reason: `${tag} — ${text}` }); };

  if (flags.prefersPlainOrSkim && effComplexity >= 4) add(1, `Dense copy exceeds ${lc(readingLevel)} preference`);
  if (flags.vision) add(2 * contrastDef, `Contrast below 4.5:1 (min ${contrast}:1) for vision/zoom user`);
  if (flags.vision) add(1.5 * textDef, `Text smaller than 14px (${textPx}px) for vision/zoom user`);
  if (flags.motor) add(2 * tapDef, `Tap targets under 44px (${tap}px) for motor/keyboard user`);
  if (flags.nonEnglish && step.complexityScore >= 4) add(1, `Non-English locale (${language}) & label clarity risk`);
  if (flags.cognitive && step.complexityScore >= 3 && flags.cautiousTech) add(2, 'High complexity + cautious tech under distraction');
  else if (flags.cognitive && (step.complexityScore >= 3 || step.requiresMemoryRecall)) add(1, 'Cognitive or recall load on step');
  if (ctx.glare) add(contrastDef, 'Outdoor glare washes out contrast');
  if (ctx.oneHandedOrMoving) add(tapDef, 'One-handed/moving posture with small tap targets');
  if (ctx.interrupted && step.penalizesInterruptions && !step.autosave) add(1, 'Frequent interruptions during step');
  if (ctx.hardClock && step.complexityScore >= 3) add(1, 'Hard time deadline on complex step');
  if (step.isHighStakes && (flags.tripleChecks || flags.rushes)) add(1, 'High-stakes step conflicts with commitment caution habit');
  if (step.hasHardTimeout && (ctx.interrupted || flags.cautiousTech || flags.motor)) add(0.5 / (step.timeoutMult || 1), 'Hard session timeout pressure during step');
  const layout = layoutFor(persona, profile, stepMode(step, overrides));
  const prevLayout = prevStep ? layoutFor(persona, profile, stepMode(prevStep, overrides)) : null;
  if (step.inputModality === 'precision-pointer' && (flags.motor || ctx.oneHandedOrMoving || layout.touch)) add(1, 'Precision pointer control is hard on touch/keyboard/moving input');
  // Responsive design: screen-vs-layout mismatch hurts input-heavy steps most; switching devices costs once, on step 1.
  const layoutWeight = step.inputModality === 'text-entry' || step.inputModality === 'precision-pointer' ? 1 : 0.6;
  for (const lp of layout.points) {
    if (lp.firstStepOnly) { if (!prevLayout || prevLayout.used.label !== layout.used.label) add(lp.pts, lp.text); } // only when the person has to change device
    else add(lp.pts * layoutWeight, lp.text);
  }

  // Better-than-baseline design earns a small relief for the users it helps.
  let relief = 0;
  if (flags.vision && contrast >= 7) relief += 0.3;
  if (flags.motor && tap >= 48) relief += 0.3;

  const pts = items.reduce((a, b) => a + b.pts, 0);
  return { tag, items, pts, relief, effComplexity };
}

export function stepDifficulty(step, effComplexity) {
  return clamp(0.12 + 0.11 * effComplexity + (step.requiresMemoryRecall ? 0.05 : 0), 0.05, 0.95);
}

export const BASE_BIAS = 1.7; // baseline success logit when ability == difficulty (about 85%)
const FLOW_SPOTTY = 'Spotty connection during connected flow';
const TIMEOUT_SLACK = 1.9; // hard timeouts allow 1.9x the nominal step time
const FLOW_BURST = 'Total flow duration exceeds short burst window';

/**
 * Runs one persona through all steps.
 * outcome: 0 completed, 1 abandoned, 2 failed (ran out of attempts).
 */
export function runPersona({ persona, profile, steps, scenario, overrides, seed, idx, maxAttempts = 3 }) {
  const t = profile.traits, f = profile.flags, ctx = profile.ctx;
  const m = steps.length;
  const budget = ctx.budgetSec * (0.7 + 0.5 * t.patience);
  const tol = 0.3 + 0.7 * (0.6 * t.patience + 0.4 * t.motivation);
  const connected = Boolean(scenario.requiresStableConnection) && !scenario.offlineResilience;
  const totalBase = steps.reduce((s, x) => s + (x.estimatedSeconds || 0), 0);

  let frustration = 0, time = 0, errors = 0, out = 0, stop = m, dropReason = null;
  const attempts = new Uint8Array(m), fails = new Uint8Array(m), stepTime = new Float32Array(m); // seconds spent per step
  const stepReasons = Array.from({ length: m }, () => []); // active rules per step
  const failCauses = []; // sampled cause per failed attempt
  const flowReasons = [];
  if (connected && ctx.netDropP > 0 && steps.some((x) => !x.autosave)) flowReasons.push(FLOW_SPOTTY);
  if (ctx.shortBurst && totalBase > 180) flowReasons.push(FLOW_BURST);

  for (let s = 0; s < m; s++) {
    const st = steps[s];
    const rng = mulberry32(hash(seed, idx, s + 1, 17)); // per-step stream => paired what-if runs
    const pen = stepPenalties(st, s, persona, profile, overrides, s > 0 ? steps[s - 1] : null);
    stepReasons[s] = pen.items.map((i) => i.reason);
    const w = ABILITY[stepKind(st)];
    let ability = 0;
    for (const k in w) ability += w[k] * t[k];
    const difficulty = stepDifficulty(st, pen.effComplexity);
    const base = 8 * (ability - difficulty) + BASE_BIAS;
    const logit = base - LOGIT_PER_POINT * pen.pts + pen.relief;
    const pSucc = sigmoid(logit);
    const uDis = rng();

    if (time > budget) { out = 1; stop = s; dropReason = ctx.shortBurst ? FLOW_BURST : ctx.hardClock ? 'Ran out of time under a hard clock' : 'Ran out of time or patience'; break; }
    if (uDis < (1 - t.motivation) * difficulty * 0.08) { out = 1; stop = s; dropReason = 'Disengaged before trying (low motivation vs step effort)'; break; }

    const timeMult = (1.6 - 0.8 * t.tech) * (1.3 - 0.5 * t.device) * (1 + 0.5 * t.a11y) * (f.nonEnglish && st.complexityScore >= 3 ? 1.15 : 1) * layoutFor(persona, profile, stepMode(st, overrides)).timeMult;
    let ok = false, dropped = false;
    for (let a = 1; a <= maxAttempts; a++) {
      attempts[s]++;
      const z = randn(rng), uInt = rng(), uNet = rng(), uSucc = rng(), uAb = rng(), uCause = rng();
      let attemptTime = (st.estimatedSeconds || 30) * Math.exp(0.25 * z) * timeMult;
      if (ctx.interrupted && st.penalizesInterruptions && !st.autosave && uInt < 0.5) attemptTime += 20 + 30 * uInt;
      time += attemptTime; stepTime[s] += attemptTime;

      let cause = null;
      if (connected && !st.autosave && uNet < ctx.netDropP) { cause = FLOW_SPOTTY; frustration += 0.2; }
      else if (st.hasHardTimeout && attemptTime > (st.estimatedSeconds || 30) * TIMEOUT_SLACK * (st.timeoutMult || 1)) cause = 'Hard session timeout pressure during step';
      else if (uSucc >= pSucc) {
        const weights = pen.items.map((i) => i.pts * LOGIT_PER_POINT);
        const w0 = Math.max(0.3, -base);
        const tot = w0 + weights.reduce((x, y) => x + y, 0);
        let r = uCause * tot;
        cause = 'Step complexity exceeds user skill/attention';
        r -= w0;
        for (let i = 0; i < weights.length && r > 0; i++) { r -= weights[i]; if (r <= 0) cause = pen.items[i].text; }
      }

      if (!cause) { ok = true; frustration *= 0.7; break; }

      errors++; fails[s]++;
      failCauses.push({ step: s, reason: cause });
      frustration += (0.12 + 0.35 * difficulty) * (1.4 - t.patience);
      time += (st.estimatedSeconds || 30) * 0.5; stepTime[s] += (st.estimatedSeconds || 30) * 0.5;
      if (time > budget) { out = 1; dropped = true; dropReason = ctx.shortBurst ? FLOW_BURST : ctx.hardClock ? 'Ran out of time under a hard clock' : 'Ran out of time or patience'; break; }
      if (a === maxAttempts) { out = 2; dropped = true; dropReason = `Ran out of attempts (${cause})`; break; }
      if (uAb < sigmoid(8 * (frustration - tol))) { out = 1; dropped = true; dropReason = `Gave up after repeated errors (${cause})`; break; }
    }
    if (dropped || !ok) { stop = s; break; }
  }
  return { out, stop, time, errors, attempts, fails, stepTime, stepReasons, flowReasons, failCauses, dropReason };
}
