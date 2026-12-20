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
import { initSettings } from './ui/settings.js';
import { downloadCsv, runToCsvs, runFilename } from './data/exporters.js';

const INSPECT_STORAGE_KEY = 'ux_persona_inspect_candidate';

const $ = (id) => document.getElementById(id);
let lastRun = null; // { cfg, report } of the most recent run

function announce(msg) {
  const el = $('status-announcer');
  if (!el) return;
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = msg; });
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
  const { scenario, iterations, outlierFactor, overrides, modeCfg, maxAttempts } = cfg;
  const report = runMonteCarloCohort({
    iterations, outlierFactor, overrides, scenario, maxAttempts,
    locks: modeCfg.locks, personas: modeCfg.personas, modeLabel: modeCfg.label
  });
  lastRun = { cfg, report };

  $('results-context').textContent =
    `${report.scenarioName} · ${report.iterations.toLocaleString()} simulated users · ${modeCfg.label || 'Standard simulation'} · ${maxAttempts} ${maxAttempts === 1 ? 'try' : 'tries'} per step`;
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

function initExport() {
  const menu = $('export-menu');
  if (!menu) return;
  const close = (focus) => { menu.open = false; if (focus) menu.querySelector('summary').focus(); };
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-export]');
    if (!item || !lastRun) return;
    const files = runToCsvs(lastRun.report, lastRun.cfg);
    const parts = item.dataset.export === 'all' ? ['summary', 'steps', 'segments'] : [item.dataset.export];
    parts.forEach((part, i) => setTimeout(() => downloadCsv(runFilename(lastRun.report, part), files[part]), i * 250));
    announce(`Exported ${parts.length === 1 ? 'the ' + parts[0] + ' CSV' : 'three CSV files'}.`);
    close(true);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) close(true); });
  document.addEventListener('pointerdown', (e) => { if (menu.open && !menu.contains(e.target)) close(false); });
}

function init() {
  initExport();
  initSettings();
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
