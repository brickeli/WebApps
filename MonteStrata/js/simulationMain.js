// js/simulationMain.js
// Two-screen flow: Setup (pick / build a scenario, choose the cohort) -> Results (stress test, process
// metrics, fix lab) with "Edit setup" and "Re-run".
import { runMonteCarloCohort } from './engine/monteCarloV2.js';
import { renderStressTestResults } from './ui/stressTest.js';
import { renderAnalytics } from './ui/analytics.js';
import { renderFixLab } from './ui/fixLab.js';
import { initResultTabs } from './ui/resultTabs.js';
import { initSimMode, getSimModeConfig } from './ui/simMode.js';
import { initSetup, getSetupConfig } from './ui/setup.js';

const THEME_STORAGE_KEY = 'ux_persona_theme';
const INSPECT_STORAGE_KEY = 'ux_persona_inspect_candidate';

const $ = (id) => document.getElementById(id);
let lastRun = null; // { cfg, report } of the most recent run

function announce(msg) {
  const el = $('status-announcer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
}

function initTheme() {
  const select = $('theme-select');
  if (!select) return;
  select.value = document.documentElement.getAttribute('data-theme') || 'light';
  select.addEventListener('change', (e) => {
    document.documentElement.setAttribute('data-theme', e.target.value);
    try { localStorage.setItem(THEME_STORAGE_KEY, e.target.value); } catch (_) {}
  });
}

function handleInspectFailure(persona) {
  try { sessionStorage.setItem(INSPECT_STORAGE_KEY, JSON.stringify(persona)); } catch (_) {}
  window.location.href = 'index.html?inspect=1';
}

function showScreen(name) {
  $('screen-setup').hidden = name !== 'setup';
  $('screen-results').hidden = name !== 'results';
  const back = $('back-to-results-btn');
  if (back) back.hidden = !lastRun || name !== 'setup';
  window.scrollTo(0, 0);
  $(name === 'setup' ? 'setup-heading' : 'results-heading')?.focus({ preventScroll: true });
}

function readConfig() {
  const modeCfg = getSimModeConfig();
  if (modeCfg.error) { announce(modeCfg.error); return { error: modeCfg.error }; }
  return { ...getSetupConfig(), modeCfg };
}

function execute(cfg) {
  const { scenario, iterations, outlierFactor, overrides, modeCfg } = cfg;
  const report = runMonteCarloCohort({
    iterations, outlierFactor, overrides, scenario,
    locks: modeCfg.locks, personas: modeCfg.personas, modeLabel: modeCfg.label
  });
  lastRun = { cfg, report };

  $('results-context').textContent =
    `${report.scenarioName} · ${report.iterations.toLocaleString()} simulated users · ${modeCfg.label || 'Standard simulation'}`;
  renderStressTestResults(report, { onInspectFailure: handleInspectFailure });
  renderAnalytics(report);
  renderFixLab(report);
  showScreen('results');
  announce(`Simulated ${report.iterations} personas for ${report.scenarioName}: ${report.rates.pass}% passed, ${report.rates.friction}% friction, ${report.rates.fail}% failed.`);
}

function runFromSetup() {
  const cfg = readConfig();
  if (cfg.error) return;
  const btn = $('run-stress-btn');
  btn.disabled = true; btn.textContent = 'Running…';
  setTimeout(() => { try { execute(cfg); } finally { btn.disabled = false; btn.textContent = 'Run Simulation'; } }, 20);
}

function rerun() {
  if (!lastRun) return;
  const btn = $('rerun-btn');
  btn.disabled = true; btn.textContent = 'Re-running…';
  // Same experiment, fresh random cohort. Saved-persona cohorts are fixed, so only the attempts vary.
  setTimeout(() => { try { execute(lastRun.cfg); } finally { btn.disabled = false; btn.textContent = 'Re-run'; } }, 20);
}

function init() {
  initTheme();
  initResultTabs();
  initSimMode();
  initSetup();

  $('run-stress-btn').addEventListener('click', runFromSetup);
  $('rerun-btn').addEventListener('click', rerun);
  $('edit-setup-btn').addEventListener('click', () => showScreen('setup'));
  $('back-to-results-btn').addEventListener('click', () => showScreen('results'));
  showScreen('setup');
}

document.addEventListener('DOMContentLoaded', init);
