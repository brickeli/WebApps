import { scenarioModeLabel, stepMode, RESPONSIVE_MODES } from '../engine/responsive.js';
// js/data/exporters.js
// CSV export for personas and simulation runs. Pure functions build the text; downloadCsv() hands it to the browser.
// Every cell goes through csvCell(), which quotes per RFC 4180 and defuses spreadsheet formula injection.

const FORMULA_START = /^[=+\-@\t\r]/;

/** One CSV cell. Numbers pass through; strings that a spreadsheet could read as a formula get a leading apostrophe. */
export function csvCell(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  let s = Array.isArray(value) ? value.join('; ') : typeof value === 'object' ? JSON.stringify(value) : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows) {
  return rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** Saves text as a .csv file (UTF-8 with BOM so Excel reads accents correctly). */
export function downloadCsv(filename, csv) {
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 10);
const slug = (s) => String(s || 'export').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'export';
const humanize = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const pct = (x) => (Number.isFinite(x) ? Math.round(x * 1000) / 10 : '');
const sec = (x) => (Number.isFinite(x) ? Math.round(x * 10) / 10 : '');

// ------------------------------------------------------------------ personas
const SECTIONS = [['demographics', 'Demographics'], ['accessibility', 'Accessibility & load'], ['ecosystem', 'Tech ecosystem'], ['behavioral', 'Behavioral'], ['context', 'Situational context']];
const SKIP = new Set(['priorities', 'painPoints']); // duplicates of primaryPriority / painPoint

/** [{section, key, value}] in display order for one persona. */
function personaFields(p) {
  const out = [{ section: 'Identity', key: 'id', value: p.id }];
  SECTIONS.forEach(([sk, label]) => {
    Object.entries(p[sk] || {}).forEach(([k, v]) => { if (!SKIP.has(k)) out.push({ section: label, key: k, value: v }); });
  });
  out.push({ section: 'Generation', key: 'outlierFactor', value: p.meta?.outlierFactor });
  out.push({ section: 'Generation', key: 'lockedFields', value: p.meta?.lockedFields || [] });
  if (p.narrative) out.push({ section: 'Narrative', key: 'narrative', value: p.narrative });
  return out;
}

/** One persona as a readable Section / Field / Value sheet. */
export function personaToCsv(p) {
  return toCsv([['Section', 'Field', 'Value'], ...personaFields(p).map((f) => [f.section, humanize(f.key), f.value])]);
}

/** Many personas: one row each, one column per field. */
export function personasToCsv(list) {
  const cols = [];
  const seen = new Set();
  const rows = list.map((p) => {
    const row = {};
    personaFields(p).forEach((f) => {
      const name = f.section === 'Identity' ? 'id' : f.section === 'Generation' || f.section === 'Narrative' ? f.key : `${f.section.split(' ')[0].toLowerCase()}.${f.key}`;
      row[name] = f.value;
      if (!seen.has(name)) { seen.add(name); cols.push(name); }
    });
    return row;
  });
  return toCsv([cols, ...rows.map((r) => cols.map((c) => r[c]))]);
}

export const personaFilename = (p) => `persona-${slug(p.demographics?.fullName)}-${stamp()}.csv`;
export const personasFilename = (n) => `personas-${n}-${stamp()}.csv`;

// ------------------------------------------------------------------ simulation runs
/** Returns the three CSVs for a finished run: { summary, steps, segments }. */
export function runToCsvs(report, cfg = {}) {
  const a = report.analytics;
  const ov = report.overrides || {};
  const rows = [['Section', 'Metric', 'Value', 'Detail']];
  const add = (section, metric, value, detail = '') => rows.push([section, metric, value, detail]);

  add('Setup', 'Scenario', report.scenarioName);
  add('Setup', 'Steps', a.steps.length, a.steps.map((s) => s.name).join(' > '));
  add('Setup', 'Simulation mode', report.modeLabel || 'Standard simulation');
  add('Setup', 'Cohort size', report.iterations);
  add('Setup', 'Outlier factor (lambda)', report.outlierFactor);
  add('Setup', 'Retry attempts per step', a.maxAttempts);
  add('Setup', 'Connectivity', ov.connectivity && ov.connectivity !== 'inherit' ? ov.connectivity : 'Persona default');
  add('Setup', 'Time pressure', ov.timePressure && ov.timePressure !== 'inherit' ? ov.timePressure : 'Persona default');
  add('Setup', 'Responsive design', scenarioModeLabel(report.scenario.steps, ov, false), report.scenario.steps.map((st) => `${st.label}: ${RESPONSIVE_MODES[stepMode(st, ov)]}`).join(' > '));
  add('Setup', 'Random seed', a.seed, 'Typing this seed into Setup with the same settings reproduces these numbers');
  add('Setup', 'Exported on', new Date().toISOString());

  add('Outcomes (% of cohort)', 'Completed', pct(a.completion), `95% CI ${pct(a.ci[0])} to ${pct(a.ci[1])}`);
  add('Outcomes (% of cohort)', 'Passed on first try', pct(a.firstTry), 'Finished with no failed attempt on any step');
  add('Outcomes (% of cohort)', 'Finished after retrying', pct(a.errSplit.recovered));
  add('Outcomes (% of cohort)', 'Left without failing', pct(a.errSplit.left), 'Disengaged or ran out of time before any failed attempt');
  add('Outcomes (% of cohort)', 'Failed or gave up after errors', pct(a.errSplit.failed));

  add('Time on task (completed runs)', 'Median seconds', sec(a.time.p50));
  add('Time on task (completed runs)', '90th percentile seconds', sec(a.time.p90));
  add('Time on task (completed runs)', 'Mean seconds', sec(a.time.mean));
  add('Errors', 'Mean failed attempts per run', Math.round(a.meanErrors * 100) / 100);
  a.errHist.forEach((c, i) => add('Errors', `Users with ${i === 5 ? '5+' : i} errors`, pct(c / a.n), `${c} users`));

  a.failureCauses.forEach((c) => add('Why runs fail', c.reason, pct(c.pctOfFailures), 'Share of failed runs'));
  a.sensitivity.forEach((s) => add('What drives completion', s.label, Math.round(s.r * 100) / 100, 'Correlation with completing; positive helps'));

  const steps = [['Step', 'Name', 'Users who reached it', 'Passed on first try (%)', 'Abandoned here', 'Failed here (out of attempts)', 'Failed attempts per attempt (%)', 'Median seconds on step', '90th percentile seconds on step', 'Drop-off among those who reached it (%)']];
  a.steps.forEach((s, i) => steps.push([i + 1, s.name, s.reached, pct(s.firstTry), s.abandon, s.fail, pct(s.errRate), sec(s.timeP50), sec(s.timeP90), s.reached ? pct((s.abandon + s.fail) / s.reached) : '']));

  const seg = [['Dimension', 'Segment', 'Users', 'Completed (%)', 'Passed on first try (%)', 'Finished after retrying (%)', 'Left without failing (%)', 'Failed or gave up (%)', 'Mean errors per run', 'Mean seconds (completers)',
    ...a.steps.map((s, i) => `Drop-off at step ${i + 1} (%)`)]];
  a.segments.forEach((d) => d.rows.forEach((r) => seg.push([d.label, r.label, r.n, pct(r.completion), pct(r.errSplit.clean), pct(r.errSplit.recovered), pct(r.errSplit.left), pct(r.errSplit.failed), Math.round(r.meanErrors * 100) / 100, sec(r.meanTime), ...r.dropRate.map((x, s) => (r.reach[s] ? pct(x) : ''))])));

  return { summary: toCsv(rows), steps: toCsv(steps), segments: toCsv(seg) };
}

export const runFilename = (report, part) => `simulation-${slug(report.scenarioName)}-${part}-${stamp()}.csv`;
