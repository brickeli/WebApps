// js/engine/monteCarlo.js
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
