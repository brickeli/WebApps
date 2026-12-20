// js/engine/monteCarlo.js
import { generatePersona } from './generator.js';
import { buildNarrative } from '../data/narratives.js';

export function normalizeSteps(scenario) {
  if (Array.isArray(scenario?.steps) && scenario.steps.length > 0) {
    return scenario.steps;
  }
  return [
    {
      id: 'main-flow',
      label: scenario?.name || 'Scenario Flow',
      minContrastRatio: scenario?.minContrastRatio ?? 4.5,
      minTapTargetPx: scenario?.minTapTargetPx ?? 44,
      estimatedSeconds: (scenario?.estimatedMinutes ?? 3) * 60,
      complexityScore: scenario?.complexityScore ?? 3,
      requiresMemoryRecall: false,
      penalizesInterruptions: true,
      isHighStakes: false,
      hasHardTimeout: false,
      inputModality: 'standard'
    }
  ];
}

export function applyDesignOverrides(scenario, overrides = {}) {
  const baseSteps = normalizeSteps(scenario);
  const hasContrastOverride =
    overrides.minContrast !== undefined &&
    overrides.minContrast !== null &&
    overrides.minContrast !== '' &&
    overrides.minContrast !== 'preset';

  const hasTapOverride =
    overrides.minTapTarget !== undefined &&
    overrides.minTapTarget !== null &&
    overrides.minTapTarget !== '' &&
    overrides.minTapTarget !== 'preset';

  const hasOfflineResilience = Boolean(overrides.offlineResilience);
  // Time limit fix: 'none' removes hard timeouts, '1.5' / '2' stretch the allowed time on steps that have one
  const timeLimit = overrides.timeLimit;
  const timeoutMult = timeLimit === '1.5' ? 1.5 : timeLimit === '2' ? 2 : 1;

  const contrastVal = hasContrastOverride ? Number(overrides.minContrast) : null;
  const tapVal = hasTapOverride ? Number(overrides.minTapTarget) : null;

  const clonedSteps = baseSteps.map((step) => ({
    ...step,
    minContrastRatio:
      Number.isFinite(contrastVal) && contrastVal > 0 ? contrastVal : step.minContrastRatio,
    minTapTargetPx:
      Number.isFinite(tapVal) && tapVal > 0 ? tapVal : step.minTapTargetPx,
    penalizesInterruptions: hasOfflineResilience ? false : Boolean(step.penalizesInterruptions),
    hasHardTimeout: timeLimit === 'none' ? false : step.hasHardTimeout,
    ...(timeoutMult > 1 ? { timeoutMult } : {})
  }));

  return {
    ...scenario,
    requiresStableConnection: hasOfflineResilience
      ? false
      : Boolean(scenario?.requiresStableConnection),
    steps: clonedSteps
  };
}

export function applyPersonaOverrides(persona, overrides = {}) {
  if (!overrides || typeof overrides !== 'object') {
    return persona;
  }

  const next = {
    ...persona,
    demographics: { ...(persona.demographics || {}) },
    accessibility: { ...(persona.accessibility || {}) },
    ecosystem: { ...(persona.ecosystem || {}) },
    behavioral: { ...(persona.behavioral || {}) },
    context: { ...(persona.context || {}) }
  };

  if (overrides.textSize && overrides.textSize !== 'inherit') {
    if (overrides.textSize === 'large') {
      const currentAssistive = next.accessibility.assistiveTech || '';
      if (!currentAssistive.toLowerCase().includes('zoom')) {
        next.accessibility.assistiveTech = currentAssistive
          ? `${currentAssistive}, browser zoom`
          : 'Browser zoom';
      }
    } else if (overrides.textSize === 'small') {
      const currentVision = next.accessibility.vision || '';
      if (!currentVision.includes('Presbyopia') && !currentVision.includes('Low vision')) {
        next.accessibility.vision = currentVision
          ? `${currentVision}, Presbyopia`
          : 'Presbyopia';
      }
    } else if (overrides.textSize === 'regular') {
      next.accessibility.assistiveTech = (next.accessibility.assistiveTech || '')
        .replace(/,?\s*browser zoom/i, '')
        .trim();
    }
  }

  if (overrides.readingLevel && overrides.readingLevel !== 'inherit') {
    if (overrides.readingLevel === 'dense') {
      next.behavioral.readingLevel = 'Technical / Academic jargon-heavy';
      const currentCog = next.accessibility.cognitiveLoad || '';
      if (!currentCog.includes('ADHD') && !currentCog.toLowerCase().includes('distraction')) {
        next.accessibility.cognitiveLoad = currentCog
          ? `${currentCog}, cognitive distraction`
          : 'Cognitive distraction';
      }
      if ((next.demographics.primaryLanguage || '').startsWith('English')) {
        next.demographics.primaryLanguage = 'Non-native English (dense copy)';
      }
    } else if (overrides.readingLevel === 'standard') {
      next.behavioral.readingLevel = 'Standard conversational';
    } else if (overrides.readingLevel === 'plain') {
      next.behavioral.readingLevel = 'Plain / Everyday language';
      if (next.accessibility.cognitiveLoad === 'Cognitive distraction') {
        next.accessibility.cognitiveLoad = 'None';
      }
    }
  }

  if (overrides.connectivity && overrides.connectivity !== 'inherit') {
    const connectivityMap = {
      steady: 'Steady broadband',
      fluctuating: 'Fluctuating connection',
      throttled: 'Throttled cellular',
      'dead-zones': 'Dead Zones / Spotty signal'
    };
    if (connectivityMap[overrides.connectivity]) {
      next.ecosystem.connectivity = connectivityMap[overrides.connectivity];
    }
  }

  if (overrides.timePressure && overrides.timePressure !== 'inherit') {
    if (overrides.timePressure === 'hard-clock') {
      next.context.timePressure = 'Operating under a hard clock / strict deadline';
    } else if (overrides.timePressure === 'short-burst') {
      next.context.bandwidth = '2–5 min quick check';
      next.context.timePressure = 'Short window';
    } else if (overrides.timePressure === 'unrushed') {
      next.context.timePressure = 'Unrushed / Flexible';
      next.context.bandwidth = 'Extended session';
    }
  }

  return next;
}

export function formatStepTag(step, index) {
  const stepNum = index + 1;
  const cleanTitle = (step.label || `Step ${stepNum}`).replace(/^\d+\.\s*/, '');
  const flags = [];

  if (step.requiresMemoryRecall) flags.push('memory recall');
  if (step.penalizesInterruptions) flags.push('interruption-sensitive');
  if (step.complexityScore >= 4) flags.push('high complexity');
  if (step.isHighStakes) flags.push('high-stakes');
  if (step.hasHardTimeout) flags.push('hard timeout');
  if (step.inputModality === 'precision-pointer') flags.push('precision input');

  const detail = flags.length > 0 ? ` (${flags.join(', ')})` : '';
  return `Step ${stepNum}: ${cleanTitle}${detail}`;
}

export function evaluatePersonaAgainstScenario(persona, scenario, overrides = {}) {
  const reasons = [];
  let frictionPoints = 0;

  const visionLabel = persona.accessibility?.vision || '';
  const motorLabel = persona.accessibility?.motor || '';
  const assistive = persona.accessibility?.assistiveTech || '';
  const cognitive = persona.accessibility?.cognitiveLoad || '';
  const connectivity = persona.ecosystem?.connectivity || '';
  const tech = persona.ecosystem?.techSavviness || '';
  const bandwidth = persona.context?.bandwidth || '';
  const lighting = persona.context?.lightingGlare || '';
  const posture = persona.context?.postureHands || '';
  const interruptions = persona.context?.interruptions || '';
  const urgency = persona.context?.timePressure || '';
  const language = persona.demographics?.primaryLanguage || '';
  const readingLevel = persona.behavioral?.readingLevel || '';
  const caution = persona.behavioral?.commitmentCaution || '';
  const hardware = persona.ecosystem?.hardwareOS || '';

  const hasVisionConstraint =
    visionLabel.includes('Low vision') ||
    visionLabel.includes('Presbyopia') ||
    assistive.includes('zoom') ||
    assistive.includes('Screen reader');

  const hasMotorConstraint =
    motorLabel.includes('tremor') ||
    motorLabel.includes('RSI') ||
    motorLabel.includes('mobility') ||
    motorLabel.includes('one-handed') ||
    assistive.includes('Keyboard');

  const hasSpottyNetwork =
    connectivity.includes('Fluctuating') ||
    connectivity.includes('Dead Zones') ||
    connectivity.includes('Throttled');

  const hasCognitiveFriction =
    cognitive.includes('ADHD') ||
    cognitive.includes('distraction') ||
    cognitive.includes('Dyslexia');

  const prefersPlainOrSkim =
    readingLevel.includes('Plain') || readingLevel.includes('Skim-first');

  const steps = normalizeSteps(scenario);
  const totalSeconds = steps.reduce((sum, s) => sum + (s.estimatedSeconds || 0), 0);

  let failedAtStep = null;
  let failedAtStepTag = null;
  const stepReasonEntries = [];

  function addStepReason(stepObj, stepTagStr, text) {
    reasons.push(`${stepTagStr} — ${text}`);
    stepReasonEntries.push({
      stepLabel: stepObj.label,
      reason: text
    });
  }

  for (const [index, step] of steps.entries()) {
    const stepTag = formatStepTag(step, index);
    let stepFriction = 0;

    const effectiveComplexity =
      overrides.readingLevel === 'plain'
        ? Math.max(1, step.complexityScore - 2)
        : overrides.readingLevel === 'dense'
          ? step.complexityScore + 1
          : step.complexityScore;

    if (prefersPlainOrSkim && effectiveComplexity >= 4) {
      stepFriction += 1;
      addStepReason(step, stepTag, `Dense copy exceeds ${readingLevel.toLowerCase()} preference`);
    }

    if (hasVisionConstraint && step.minContrastRatio < 4.5) {
      stepFriction += 2;
      addStepReason(step, stepTag, `Contrast below 4.5:1 (min ${step.minContrastRatio}:1) for vision/zoom user`);
    }

    if (hasMotorConstraint && step.minTapTargetPx < 44) {
      stepFriction += 2;
      addStepReason(step, stepTag, `Tap targets under 44px (${step.minTapTargetPx}px) for motor/keyboard user`);
    }

    if (!language.startsWith('English') && step.complexityScore >= 4) {
      stepFriction += 1;
      addStepReason(step, stepTag, `Non-English locale (${language}) & label clarity risk`);
    }

    if (hasCognitiveFriction && step.complexityScore >= 3 && tech === 'Methodical / Cautious') {
      stepFriction += 2;
      addStepReason(step, stepTag, 'High complexity + cautious tech under distraction');
    } else if (hasCognitiveFriction && (step.complexityScore >= 3 || step.requiresMemoryRecall)) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Cognitive or recall load on step');
    }

    if (lighting.includes('Bright outdoor sun') && step.minContrastRatio < 4.5) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Outdoor glare washes out contrast');
    }

    if ((posture.includes('One-handed') || posture.includes('Standing or walking')) && step.minTapTargetPx < 44) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'One-handed/moving posture with small tap targets');
    }

    if (interruptions.includes('Pulled away every few minutes') && step.penalizesInterruptions) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Frequent interruptions during step');
    }

    if (urgency.includes('hard clock') && step.complexityScore >= 3) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Hard time deadline on complex step');
    }

    // High-stakes / irreversible actions hit cautious or rushing users differently
    if (step.isHighStakes && (caution.includes('Triple-checks') || caution.includes('Rushes'))) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'High-stakes step conflicts with commitment caution habit');
    }

    // Hard server-side timeouts penalize interrupted, methodical, or motor-constrained users
    if (
      step.hasHardTimeout &&
      (interruptions.includes('Pulled away every few minutes') ||
        tech === 'Methodical / Cautious' ||
        hasMotorConstraint)
    ) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Hard session timeout pressure during step');
    }

    // Precision-pointer steps create extra friction for touch/mobile, one-handed, or keyboard-only users
    if (
      step.inputModality === 'precision-pointer' &&
      (hasMotorConstraint ||
        posture.includes('One-handed') ||
        posture.includes('Standing or walking') ||
        hardware.toLowerCase().includes('phone') ||
        hardware.toLowerCase().includes('mobile'))
    ) {
      stepFriction += 1;
      addStepReason(step, stepTag, 'Precision pointer control is hard on touch/keyboard/moving input');
    }

    frictionPoints += stepFriction;

    if (!failedAtStep && frictionPoints >= 3) {
      failedAtStep = step.label;
      failedAtStepTag = stepTag;
    }
  }

  if (hasSpottyNetwork && scenario.requiresStableConnection) {
    frictionPoints += 2;
    const flowReason = 'Spotty connection during connected flow';
    reasons.push(flowReason);
    if (failedAtStep) {
      stepReasonEntries.push({
        stepLabel: failedAtStep,
        reason: flowReason
      });
    }
  }

  if (bandwidth.includes('2–5 min') && totalSeconds > 180) {
    frictionPoints += 1;
    const flowReason = 'Total flow duration exceeds short burst window';
    reasons.push(flowReason);
    if (failedAtStep) {
      stepReasonEntries.push({
        stepLabel: failedAtStep,
        reason: flowReason
      });
    }
  }

  if (frictionPoints >= 3) {
    const resolvedStep = failedAtStep || steps[steps.length - 1].label;
    return {
      status: 'fail',
      reasons: [...new Set(reasons)],
      stepReasonEntries,
      failedAtStep: resolvedStep
    };
  }
  if (frictionPoints >= 1) {
    return {
      status: 'friction',
      reasons: [...new Set(reasons)],
      failedAtStep: null
    };
  }
  return {
    status: 'pass',
    reasons: [],
    failedAtStep: null
  };
}

function toOutcomePcts(stats) {
  if (!stats.count) {
    return { passPct: 0, frictionPct: 0, failPct: 0 };
  }

  const entries = [
    { key: 'passPct', exact: (stats.passed / stats.count) * 100 },
    { key: 'frictionPct', exact: (stats.friction / stats.count) * 100 },
    { key: 'failPct', exact: (stats.failed / stats.count) * 100 }
  ];

  const rounded = entries.map((e) => ({
    ...e,
    floored: Math.floor(e.exact),
    rem: e.exact - Math.floor(e.exact)
  }));

  const remainder = 100 - rounded.reduce((sum, r) => sum + r.floored, 0);
  const byRemainder = [...rounded].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remainder; i++) {
    byRemainder[i].floored += 1;
  }

  return rounded.reduce((acc, item) => {
    acc[item.key] = item.floored;
    return acc;
  }, {});
}

export function runMonteCarloCohort({
  iterations = 1000,
  outlierFactor = 1.0,
  locks = {},
  overrides = {},
  scenario
}) {
  const effectiveScenario = applyDesignOverrides(scenario, overrides);

  let passCount = 0;
  let frictionCount = 0;
  let failCount = 0;
  const reasonCounts = new Map();
  const dropOffCounts = new Map();
  const stepReasonCounts = new Map();
  const sampleFailures = [];

  const demographics = {
    educationLevel: new Map(),
    primaryLanguage: new Map(),
    vision: new Map(),
    hearing: new Map(),
    motor: new Map(),
    cognitiveLoad: new Map(),
    assistiveTech: new Map()
  };

  function incrementCount(map, key) {
    const label = key || 'Unspecified';
    map.set(label, (map.get(label) || 0) + 1);
  }

  function recordDemographicOutcome(dimMap, rawKey, status) {
    const label = rawKey || 'Unspecified';
    const current = dimMap.get(label) || { count: 0, passed: 0, friction: 0, failed: 0 };
    current.count += 1;

    if (status === 'fail') {
      current.failed += 1;
    } else if (status === 'friction') {
      current.friction += 1;
    } else {
      current.passed += 1;
    }

    dimMap.set(label, current);
  }

  for (let i = 0; i < iterations; i++) {
    const rawPersona = generatePersona({ outlierFactor, locks });
    const persona = applyPersonaOverrides(rawPersona, overrides);
    const result = evaluatePersonaAgainstScenario(persona, effectiveScenario, overrides);

    recordDemographicOutcome(demographics.educationLevel, persona.demographics?.educationLevel, result.status);
    recordDemographicOutcome(demographics.primaryLanguage, persona.demographics?.primaryLanguage, result.status);
    recordDemographicOutcome(demographics.vision, persona.accessibility?.vision, result.status);
    recordDemographicOutcome(demographics.hearing, persona.accessibility?.hearing, result.status);
    recordDemographicOutcome(demographics.motor, persona.accessibility?.motor, result.status);
    recordDemographicOutcome(demographics.cognitiveLoad, persona.accessibility?.cognitiveLoad, result.status);
    recordDemographicOutcome(demographics.assistiveTech, persona.accessibility?.assistiveTech, result.status);

    if (result.failedAtStep && Array.isArray(result.stepReasonEntries)) {
      let perStepMap = stepReasonCounts.get(result.failedAtStep);
      if (!perStepMap) {
        perStepMap = new Map();
        stepReasonCounts.set(result.failedAtStep, perStepMap);
      }
      const uniqueForFailedStep = new Set(
        result.stepReasonEntries
          .filter((entry) => entry.stepLabel === result.failedAtStep)
          .map((entry) => entry.reason)
      );
      for (const reason of uniqueForFailedStep) {
        perStepMap.set(reason, (perStepMap.get(reason) || 0) + 1);
      }
    }

    if (result.status === 'pass') {
      passCount++;
    } else if (result.status === 'friction') {
      frictionCount++;
    } else {
      failCount++;
      if (result.failedAtStep) {
        incrementCount(dropOffCounts, result.failedAtStep);
      }
      if (sampleFailures.length < 3) {
        persona.narrative = buildNarrative(persona);
        sampleFailures.push({
          persona,
          reasons: result.reasons,
          failedAtStep: result.failedAtStep
        });
      }
    }

    for (const reason of result.reasons) {
      reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
    }
  }

  const topBottlenecks = [...reasonCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([reason, count]) => ({
      reason,
      count,
      rateOfCohort: ((count / iterations) * 100).toFixed(1)
    }));

  let remainingAtStep = iterations;
  const stepDropOffs = normalizeSteps(effectiveScenario).map((step) => {
    const enteredCount = remainingAtStep;
    const count = dropOffCounts.get(step.label) || 0;
    const advancedCount = Math.max(0, enteredCount - count);

    const failPct = enteredCount > 0 ? ((count / enteredCount) * 100).toFixed(1) : '0.0';
    const successPct = enteredCount > 0 ? ((advancedCount / enteredCount) * 100).toFixed(1) : '100.0';
    const pctOfCohort = ((count / iterations) * 100).toFixed(1);

    remainingAtStep = advancedCount;

    const perStepMap = stepReasonCounts.get(step.label) || new Map();
    const stepReasons = [...perStepMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([reason, reasonCount]) => ({
        reason,
        count: reasonCount,
        pctOfCohort: ((reasonCount / iterations) * 100).toFixed(1)
      }));

    return {
      stepLabel: step.label,
      enteredCount,
      advancedCount,
      count,
      pctOfCohort,
      failPct,
      successPct,
      minContrastRatio: step.minContrastRatio,
      minTapTargetPx: step.minTapTargetPx,
      requiresMemoryRecall: Boolean(step.requiresMemoryRecall),
      penalizesInterruptions: Boolean(step.penalizesInterruptions),
      isHighStakes: Boolean(step.isHighStakes),
      hasHardTimeout: Boolean(step.hasHardTimeout),
      inputModality: step.inputModality || 'standard',
      stepReasons
    };
  });

  function toSortedBreakdown(map, total) {
    return [...map.entries()]
      .sort((a, b) => b[1].count - a[1].count)
      .map(([label, stats]) => {
        const { passPct, frictionPct, failPct } = toOutcomePcts(stats);
        return {
          label,
          count: stats.count,
          pct: ((stats.count / total) * 100).toFixed(1),
          passed: stats.passed,
          friction: stats.friction,
          failed: stats.failed,
          passPct,
          frictionPct,
          failPct
        };
      });
  }

  return {
    iterations,
    outlierFactor,
    scenarioName: effectiveScenario.name,
    scenario: effectiveScenario,
    overrides,
    rates: {
      pass: ((passCount / iterations) * 100).toFixed(1),
      friction: ((frictionCount / iterations) * 100).toFixed(1),
      fail: ((failCount / iterations) * 100).toFixed(1)
    },
    stepDropOffs,
    demographics: {
      educationLevel: toSortedBreakdown(demographics.educationLevel, iterations),
      primaryLanguage: toSortedBreakdown(demographics.primaryLanguage, iterations),
      vision: toSortedBreakdown(demographics.vision, iterations),
      hearing: toSortedBreakdown(demographics.hearing, iterations),
      motor: toSortedBreakdown(demographics.motor, iterations),
      cognitiveLoad: toSortedBreakdown(demographics.cognitiveLoad, iterations),
      assistiveTech: toSortedBreakdown(demographics.assistiveTech, iterations)
    },
    topBottlenecks,
    sampleFailures
  };
}
