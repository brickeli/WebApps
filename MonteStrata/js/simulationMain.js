// js/simulationMain.js
import { SCENARIO_PRESETS, applyScenarioOverrides } from './data/scenarios.js';
import { runMonteCarloCohort } from './engine/monteCarloV2.js';
import { renderStressTestResults } from './ui/stressTest.js';
import { renderAnalytics } from './ui/analytics.js';
import { initResultTabs } from './ui/resultTabs.js';
import { initSimMode, getSimModeConfig } from './ui/simMode.js';

const THEME_STORAGE_KEY = 'ux_persona_theme';
const INSPECT_STORAGE_KEY = 'ux_persona_inspect_candidate';

const els = {
  outlierSlider: document.getElementById('outlier-slider'),
  outlierValue: document.getElementById('outlier-value'),
  themeSelect: document.getElementById('theme-select'),
  scenarioSelect: document.getElementById('scenario-select'),
  scenarioSummary: document.getElementById('scenario-summary'),
  scenarioStepsPreview: document.getElementById('scenario-steps-preview'),
  overrideContrast: document.getElementById('override-contrast'),
  contrastVal: document.getElementById('contrast-val'),
  overrideTap: document.getElementById('override-tap'),
  tapVal: document.getElementById('tap-val'),
  overrideOfflineSave: document.getElementById('override-offline-save'),
  overrideTextSize: document.getElementById('override-text-size'),
  overrideReadingLevel: document.getElementById('override-reading-level'),
  overrideConnectivity: document.getElementById('override-connectivity'),
  overrideTimePressure: document.getElementById('override-time-pressure'),
  cohortSizeSelect: document.getElementById('cohort-size-select'),
  runBtn: document.getElementById('run-stress-btn'),
  announcer: document.getElementById('status-announcer')
};

function announce(msg) {
  if (els.announcer) {
    els.announcer.textContent = '';
    requestAnimationFrame(() => {
      els.announcer.textContent = msg;
    });
  }
}

function initTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  if (els.themeSelect) {
    els.themeSelect.value = current;
    els.themeSelect.addEventListener('change', (e) => {
      const next = e.target.value;
      document.documentElement.setAttribute('data-theme', next);
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch (_) {}
    });
  }
}

function initOutlierControl() {
  if (!els.outlierSlider || !els.outlierValue) return;
  els.outlierValue.textContent = Number(els.outlierSlider.value).toFixed(1);
  els.outlierSlider.addEventListener('input', () => {
    els.outlierValue.textContent = Number(els.outlierSlider.value).toFixed(1);
  });
}

function populateScenarioSelect() {
  if (!els.scenarioSelect) return;
  els.scenarioSelect.replaceChildren();

  Object.values(SCENARIO_PRESETS).forEach((preset) => {
    const opt = document.createElement('option');
    opt.value = preset.id;
    opt.textContent = `${preset.name} (${preset.category})`;
    els.scenarioSelect.appendChild(opt);
  });
}

function getOverrideState() {
  const contrastChoice = els.overrideContrast?.value ?? 'preset';
  const tapChoice = els.overrideTap?.value ?? 'preset';
  const offlineResilience = Boolean(els.overrideOfflineSave?.checked);

  if (els.contrastVal) {
    els.contrastVal.textContent = contrastChoice === 'preset' ? 'Preset' : `${contrastChoice}:1`;
  }
  if (els.tapVal) {
    els.tapVal.textContent = tapChoice === 'preset' ? 'Preset' : `${tapChoice}px`;
  }

  return {
    minContrast: contrastChoice,
    minTapTarget: tapChoice,
    offlineResilience,
    textSize: els.overrideTextSize?.value ?? 'inherit',
    readingLevel: els.overrideReadingLevel?.value ?? 'inherit',
    connectivity: els.overrideConnectivity?.value ?? 'inherit',
    timePressure: els.overrideTimePressure?.value ?? 'inherit'
  };
}

function getActiveScenario() {
  const presetId = els.scenarioSelect?.value || Object.keys(SCENARIO_PRESETS)[0];
  const basePreset = SCENARIO_PRESETS[presetId] || Object.values(SCENARIO_PRESETS)[0];
  const { minContrast, minTapTarget, offlineResilience } = getOverrideState();

  return applyScenarioOverrides(basePreset, {
    minContrastRatio: minContrast === 'preset' ? null : Number(minContrast),
    minTapTargetPx: minTapTarget === 'preset' ? null : Number(minTapTarget),
    offlineResilience
  });
}

function renderScenarioPreview() {
  const scenario = getActiveScenario();
  if (els.scenarioSummary) {
    els.scenarioSummary.textContent = scenario.summary || '';
  }
  if (!els.scenarioStepsPreview) return;

  els.scenarioStepsPreview.replaceChildren();
  for (const step of scenario.steps || []) {
    const row = document.createElement('div');
    row.className = 'step-preview-item';

    const title = document.createElement('div');
    title.className = 'step-preview-title';
    title.textContent = step.label || '';

    const meta = document.createElement('div');
    meta.className = 'step-preview-meta';

    const specs = [
      `Contrast ≥ ${step.minContrastRatio}:1`,
      `Tap ≥ ${step.minTapTargetPx}px`,
      `${step.estimatedSeconds}s`
    ];

    specs.forEach((text, index) => {
      if (index > 0) {
        const sep = document.createElement('span');
        sep.className = 'step-preview-sep';
        sep.setAttribute('aria-hidden', 'true');
        sep.textContent = '|';
        meta.appendChild(sep);
      }

      const value = document.createElement('span');
      value.textContent = text;
      meta.appendChild(value);
    });

    row.append(title, meta);
    els.scenarioStepsPreview.appendChild(row);
  }
}

function handleInspectFailure(persona) {
  try {
    sessionStorage.setItem(INSPECT_STORAGE_KEY, JSON.stringify(persona));
  } catch (_) {}
  window.location.href = 'index.html?inspect=1';
}

function executeSimulation() {
  const modeCfg = getSimModeConfig();
  if (modeCfg.error) {
    announce(modeCfg.error);
    return;
  }
  const overrides = getOverrideState();
  const scenario = getActiveScenario();
  const iterations = Number.parseInt(els.cohortSizeSelect?.value || '1000', 10) || 1000;
  const parsedOutlier = Number.parseFloat(els.outlierSlider?.value ?? '1.0');
  const outlierFactor = Number.isFinite(parsedOutlier) ? parsedOutlier : 1.0;

  const report = runMonteCarloCohort({
    iterations,
    outlierFactor,
    locks: modeCfg.locks,
    personas: modeCfg.personas,
    modeLabel: modeCfg.label,
    overrides,
    scenario
  });

  renderStressTestResults(report, {
    onInspectFailure: handleInspectFailure
  });
  renderAnalytics(report);

  announce(
    `Simulated ${iterations} personas for ${report.scenarioName}: ${report.rates.pass}% passed, ${report.rates.friction}% friction, ${report.rates.fail}% failed.`
  );
}

function init() {
  initTheme();
  initResultTabs();
  initSimMode();
  initOutlierControl();
  populateScenarioSelect();
  renderScenarioPreview();

  els.scenarioSelect?.addEventListener('change', renderScenarioPreview);
  els.overrideContrast?.addEventListener('change', renderScenarioPreview);
  els.overrideTap?.addEventListener('change', renderScenarioPreview);
  els.overrideOfflineSave?.addEventListener('change', renderScenarioPreview);
  els.runBtn?.addEventListener('click', executeSimulation);

  executeSimulation();
}

document.addEventListener('DOMContentLoaded', init);
