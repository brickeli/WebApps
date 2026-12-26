// js/data/customScenarios.js
// Custom (tester-built) scenarios: factory helpers, validation and localStorage persistence.
// The shape matches SCENARIO_PRESETS so the engine treats both identically.

const STORAGE_KEY = 'ux_custom_scenarios_v1';

export const INPUT_MODALITIES = [
  ['standard', 'Standard (tap / click)'],
  ['text-entry', 'Text entry'],
  ['precision-pointer', 'Precision pointer (drag, small targets)']
];

export const RESPONSIVE_OPTIONS = [
  ['responsive', 'Fully Responsive (Desktop & Mobile)'],
  ['desktop', 'Desktop Only'],
  ['mobile', 'Mobile Only']
];

export const READABILITY_LEVELS = [
  ['plain', '1 · Plain'],
  ['standard', '2 · Standard'],
  ['advanced', '3 · Advanced']
];

export const DEFAULT_TEXT_PX = 14;

export const COMPLEXITY_LEVELS = [
  [1, '1 · Trivial'],
  [2, '2 · Simple'],
  [3, '3 · Moderate'],
  [4, '4 · Demanding'],
  [5, '5 · Very complex']
];

const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const clamp = (v, lo, hi, dflt) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : dflt;
};
const stripNumber = (label) => String(label || '').replace(/^\s*\d+\.\s*/, '').trim();

export function blankStep(label = 'New step') {
  return {
    id: uid('step'), label, minContrastRatio: 4.5, minTapTargetPx: 44, estimatedSeconds: 30, complexityScore: 2,
    requiresMemoryRecall: false, penalizesInterruptions: false, isHighStakes: false, hasHardTimeout: false, inputModality: 'standard', responsive: 'responsive',
    readability: 'standard', textSizePx: DEFAULT_TEXT_PX, autosave: false
  };
}

export function blankScenario() {
  return {
    id: uid('custom'), name: 'My custom scenario', category: 'Custom', summary: '', requiresStableConnection: false,
    steps: [blankStep('Open the page'), blankStep('Complete the task')]
  };
}

export const cloneScenario = (s) => JSON.parse(JSON.stringify(s));

/** Clamps every field to a sane range and numbers the step labels ("1. Label"). */
export function sanitizeScenario(s) {
  const steps = (s.steps || []).map((st, i) => ({
    id: st.id || uid('step'),
    label: `${i + 1}. ${stripNumber(st.label) || `Step ${i + 1}`}`,
    minContrastRatio: clamp(st.minContrastRatio, 1, 21, 4.5),
    minTapTargetPx: clamp(st.minTapTargetPx, 16, 96, 44),
    estimatedSeconds: Math.round(clamp(st.estimatedSeconds, 1, 900, 30)),
    complexityScore: Math.round(clamp(st.complexityScore, 1, 5, 2)),
    requiresMemoryRecall: Boolean(st.requiresMemoryRecall),
    penalizesInterruptions: Boolean(st.penalizesInterruptions),
    isHighStakes: Boolean(st.isHighStakes),
    hasHardTimeout: Boolean(st.hasHardTimeout),
    inputModality: INPUT_MODALITIES.some(([k]) => k === st.inputModality) ? st.inputModality : 'standard',
    responsive: RESPONSIVE_OPTIONS.some(([k]) => k === st.responsive) ? st.responsive : 'responsive',
    readability: READABILITY_LEVELS.some(([k]) => k === st.readability) ? st.readability : 'standard',
    textSizePx: Math.round(clamp(st.textSizePx, 8, 32, DEFAULT_TEXT_PX)),
    autosave: Boolean(st.autosave)
  }));
  return {
    ...s,
    name: String(s.name || '').trim() || 'Untitled scenario',
    category: s.category || 'Custom',
    summary: String(s.summary || '').trim(),
    requiresStableConnection: Boolean(s.requiresStableConnection),
    steps
  };
}

export function loadCustomScenarios() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.filter((s) => s && Array.isArray(s.steps) && s.steps.length).map(sanitizeScenario) : [];
  } catch {
    return [];
  }
}

export function saveCustomScenarios(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    console.warn('Unable to save custom scenarios:', err);
    return false;
  }
}
