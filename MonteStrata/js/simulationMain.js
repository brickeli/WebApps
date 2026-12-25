import { scenarioModeLabel } from './engine/responsive.js';
// js/simulationMain.js
// Two-screen flow: Setup (pick / build a scenario, choose the cohort) -> Results (stress test, process
// metrics, fix lab) with "Edit setup" and "Re-run".
import { runMonteCarloCohort } from './engine/monteCarloV2.js';
import { renderStressTestResults } from './ui/stressTest.js';
import { renderAnalytics } from './ui/analytics.js';
import { renderFixLab } from './ui/fixLab.js';
import { initResultTabs } from './ui/resultTabs.js';
import { initSimMode, getSimModeConfig } from './ui/simMode.js';
import { initSetup, getSetupConfig, validateSeedField } from './ui/setup.js';
import { initSettings, syncScrollFade } from './ui/settings.js';
import { initSidebar } from './ui/sidebar.js';
import { initExportMenu } from './ui/exportMenu.js';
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
  $('setup-actions').hidden = name !== 'setup';
  const back = $('back-to-results-btn');
  if (back) back.hidden = !lastRun || name !== 'setup';
  window.scrollTo(0, 0);
  $(name === 'setup' ? 'setup-heading' : 'results-heading')?.focus({ preventScroll: true });
}

function readConfig() {
  const seedCheck = validateSeedField();
  if (seedCheck.error) { announce(seedCheck.error); $('sim-seed')?.focus(); return { error: seedCheck.error }; }
  const modeCfg = getSimModeConfig();
  if (modeCfg.error) { announce(modeCfg.error); return { error: modeCfg.error }; }
  return { ...getSetupConfig(), modeCfg };
}

function execute(cfg) {
  const { scenario, iterations, outlierFactor, overrides, modeCfg, maxAttempts, seed } = cfg;
  const report = runMonteCarloCohort({
    iterations, outlierFactor, overrides, scenario, maxAttempts, seed,
    locks: modeCfg.locks, personas: modeCfg.personas, modeLabel: modeCfg.label
  });
  lastRun = { cfg, report };

  $('results-context').textContent =
    `${report.scenarioName} · ${report.iterations.toLocaleString()} simulated users · ${modeCfg.label || 'Standard simulation'} · ${maxAttempts} ${maxAttempts === 1 ? 'try' : 'tries'} per step · ${scenarioModeLabel(report.scenario.steps, report.overrides)}`;
  const seedSetByUser = seed !== undefined;
  $('results-seed-value').textContent = String(report.analytics.seed);
  $('results-seed-kind').textContent = seedSetByUser ? '\u00b7 Set Seed \u00b7' : '\u00b7 Random Seed \u00b7';
  setRerunLocked(seedSetByUser);
  renderStressTestResults(report, { onInspectFailure: handleInspectFailure });
  renderAnalytics(report);
  renderFixLab(report);
  showScreen('results');
  announce(`Simulated ${report.iterations} personas for ${report.scenarioName}: ${report.rates.pass}% passed, ${report.rates.friction}% friction, ${report.rates.fail}% failed.`);
}

/** A run from a typed seed always gives the same numbers, so Run Again is greyed out (kept focusable so its tooltip can explain why). */
function setRerunLocked(locked) {
  const btn = $('rerun-btn');
  btn.setAttribute('aria-disabled', locked ? 'true' : 'false');
  btn.classList.toggle('is-locked', locked);
}

function showRunError(msg) {
  const el = $('run-error');
  el.textContent = msg || '';
  el.hidden = !msg;
}

function runFromSetup() {
  showRunError('');
  const cfg = readConfig();
  if (cfg.error) return;
  const btn = $('run-stress-btn');
  const idle = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Running…';
  setTimeout(() => {
    try { execute(cfg); }
    catch (err) { showRunError(err.message); announce(err.message); }
    finally { btn.disabled = false; btn.innerHTML = idle; }
  }, 20);
}

function rerun() {
  if (!lastRun || $('rerun-btn').getAttribute('aria-disabled') === 'true') return;
  const btn = $('rerun-btn');
  const idle = btn.innerHTML;
  btn.disabled = true; btn.textContent = 'Running…';
  // Same experiment, fresh random cohort (no seed was typed). Saved-persona cohorts are fixed, so only the attempts vary.
  setTimeout(() => {
    try { execute(lastRun.cfg); }
    catch (err) { announce(err.message); }
    finally { btn.disabled = false; btn.innerHTML = idle; }
  }, 20);
}

function initCopySeed() {
  const btn = $('copy-seed-btn');
  btn.addEventListener('click', async () => {
    const seed = $('results-seed-value').textContent;
    try { await navigator.clipboard.writeText(seed); } catch (_) {
      const t = document.createElement('textarea'); t.value = seed; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (__) {} t.remove();
    }
    const idle = btn.textContent;
    btn.textContent = 'Copied';
    announce(`Seed ${seed} copied.`);
    setTimeout(() => { btn.textContent = idle; }, 1500);
  });
}

function initExport() {
  initExportMenu($('export-menu'), (name) => {
    if (!lastRun) return;
    const files = runToCsvs(lastRun.report, lastRun.cfg);
    const parts = name === 'all' ? ['summary', 'steps', 'segments'] : [name];
    parts.forEach((part, i) => setTimeout(() => downloadCsv(runFilename(lastRun.report, part), files[part]), i * 250));
    announce(`Exported ${parts.length === 1 ? 'the ' + parts[0] + ' CSV' : 'three CSV files'}.`);
  });
}

function init() {
  initExport();
  initCopySeed();
  initSettings();
  initSidebar();
  initResultTabs();
  initSimMode();
  initSetup();

  $('run-stress-btn').addEventListener('click', runFromSetup);
  $('rerun-btn').addEventListener('click', rerun);
  initExportMenu($('run-menu'), (name) => { if (name === 'edit-setup') showScreen('setup'); });
  $('back-to-results-btn').addEventListener('click', () => showScreen('results'));
  showScreen('setup');
}

document.addEventListener('DOMContentLoaded', init);
