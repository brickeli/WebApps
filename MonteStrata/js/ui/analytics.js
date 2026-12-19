// js/ui/analytics.js
// Process-model analytics rendered under the existing results: completion with confidence interval,
// segment x step friction heatmap, time-on-task, errors, failure causes, trait sensitivity, fix impact.
import { runFixImpact } from '../engine/monteCarloV2.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P0 = (x) => `${Math.round(x * 100)}%`;
const P1 = (x) => `${(x * 100).toFixed(1)}%`;
const fmtT = (s) => (s >= 90 ? `${(s / 60).toFixed(1)} min` : `${Math.round(s)} s`);
const cleanStep = (s) => String(s).replace(/^\d+\.\s*/, '');
const pp = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)} pp`;

function timeChart(a) {
  const W = 560, H = 190, L = 12, B = 26, h = a.time.hist, mx = Math.max(1, ...h), bw = (W - L - 8) / h.length;
  const xOf = (t) => L + (t / a.time.hi) * (W - L - 8);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Histogram of time on task for completed runs">`;
  h.forEach((k, i) => { const bh = (k / mx) * (H - B - 14); s += `<rect x="${L + i * bw + 1}" y="${H - B - bh}" width="${bw - 2}" height="${bh}" class="an-bar"/>`; });
  s += `<line x1="${L}" x2="${W - 8}" y1="${H - B}" y2="${H - B}" class="an-axis"/>`;
  [0, 0.5, 1].forEach((f) => { s += `<text x="${L + f * (W - L - 8)}" y="${H - 8}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${fmtT(f * a.time.hi)}</text>`; });
  [['p50', a.time.p50], ['p90', a.time.p90]].forEach(([n, v]) => { if (v <= a.time.hi) s += `<line x1="${xOf(v)}" x2="${xOf(v)}" y1="6" y2="${H - B}" class="an-mark"/><text class="an-ink" x="${xOf(v) + 4}" y="16">${n} ${fmtT(v)}</text>`; });
  return `${s}</svg>`;
}

function errChart(a) {
  const W = 560, H = 160, L = 8, B = 24, c = a.errHist, mx = Math.max(1, ...c), bw = (W - L * 2) / c.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Errors per simulated user">`;
  c.forEach((k, i) => {
    const bh = (k / mx) * (H - B - 20), cx = L + i * bw + bw / 2;
    const dh = i === 0 ? (a.zeroErrDropped / mx) * (H - B - 20) : 0; // part of the 0-error bar that left without finishing
    s += `<rect x="${L + i * bw + 8}" y="${H - B - bh}" width="${bw - 16}" height="${bh}" class="an-bar"/>${dh ? `<rect x="${L + i * bw + 8}" y="${H - B - bh}" width="${bw - 16}" height="${dh}" class="an-bar-drop"/>` : ''}<text class="an-ink" x="${cx}" y="${H - B - bh - 4}" text-anchor="middle">${P0(k / a.n)}</text><text x="${cx}" y="${H - 8}" text-anchor="middle">${i === 5 ? '5+' : i}</text>`;
  });
  return `${s}</svg><p class="an-note">0 errors = ${P0(a.errHist[0] / a.n)} of users: <span class="an-key an-key-ok"></span>${P0((a.errHist[0] - a.zeroErrDropped) / a.n)} finished cleanly (the clean-pass rate) · <span class="an-key an-key-drop"></span>${P0(a.zeroErrDropped / a.n)} left without ever failing an attempt (disengaged or ran out of time).</p>`;
}

function tornado(a) {
  const rows = [...a.sensitivity].sort((x, y) => Math.abs(y.r) - Math.abs(x.r));
  const W = 560, rh = 28, H = rows.length * rh + 22, c0 = 340, sc = 160 / Math.max(0.15, Math.abs(rows[0].r));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Trait sensitivity"><line x1="${c0}" x2="${c0}" y1="0" y2="${H - 18}" class="an-axis"/>`;
  rows.forEach((r, i) => {
    const y = i * rh + 4, w = Math.abs(r.r) * sc, x = r.r >= 0 ? c0 : c0 - w;
    s += `<text class="an-ink" x="170" y="${y + 15}" text-anchor="end">${esc(r.label)}</text><rect x="${x}" y="${y}" width="${w}" height="18" rx="3" class="${r.r >= 0 ? 'an-pos' : 'an-neg'}"/><text x="${r.r >= 0 ? c0 + w + 5 : c0 - w - 5}" y="${y + 14}" text-anchor="${r.r >= 0 ? 'start' : 'end'}">${r.r >= 0 ? '+' : ''}${r.r.toFixed(2)}</text>`;
  });
  return `${s}<text x="${c0 - 6}" y="${H - 4}" text-anchor="end">← hurts completion</text><text x="${c0 + 6}" y="${H - 4}">helps completion →</text></svg>`;
}

function heatTable(a, dimKey) {
  const dim = a.segments.find((d) => d.key === dimKey) || a.segments[0];
  const head = `<tr><th scope="col">${esc(dim.label)}</th>${a.steps.map((s, i) => `<th scope="col" title="${esc(s.name)}">${i + 1}<br><span>${esc(cleanStep(s.name).slice(0, 14))}</span></th>`).join('')}<th scope="col">Completed</th></tr>`;
  const rows = dim.rows.map((r) => `<tr><th scope="row">${esc(r.label)}<small>n=${r.n.toLocaleString()}</small></th>${r.dropRate.map((d, s) => {
    if (r.reach[s] < 15) return '<td class="an-na">–</td>';
    const al = Math.min(1, d / 0.4);
    return `<td style="--a:${Math.round(al * 85)}%" class="an-cell${al > 0.55 ? ' an-hot' : ''}">${P0(d)}</td>`;
  }).join('')}<td><strong>${P0(r.completion)}</strong></td></tr>`).join('');
  return `<div class="an-scroll"><table class="an-heat">${head}${rows}</table></div>`;
}

function fixTable(f) {
  const bars = (list) => {
    const mx = Math.max(0.001, ...list.map((x) => x.lift));
    return list.map((x) => `<div class="an-fix"><div><strong>${esc(x.label)}</strong><small>${esc(x.detail)}</small></div><div class="an-track"><i style="width:${(Math.max(0, x.lift) / mx) * 100}%"></i></div><span>${pp(x.lift)}</span></div>`).join('');
  };
  return `<p class="an-note">Baseline completion ${P1(f.baseCompletion)} on ${f.n.toLocaleString()} personas. Each change is applied alone to the identical personas and random draws, so the lift is caused by the change, not noise.</p>
    ${f.global.length ? `<h4>Design levers</h4>${bars(f.global)}` : ''}<h4>Fix one step</h4>${bars(f.steps)}`;
}

export function renderAnalytics(report) {
  const root = document.getElementById('analytics-results');
  if (!root || !report?.analytics) return;
  const a = report.analytics;
  const topSeg = [...(a.segments.find((d) => d.key === 'sensoryMotor')?.rows || [])].sort((x, y) => x.completion - y.completion)[0];
  root.innerHTML = `
    <h3>Process Metrics${report.modeLabel ? ` <small class="an-mode">${esc(report.modeLabel)}</small>` : ''}</h3>
    <div class="an-kpis">
      <div class="an-kpi"><span class="metric-label">Completion</span><strong class="metric-value">${P1(a.completion)}</strong><small>95% CI ${P1(a.ci[0])} – ${P1(a.ci[1])}</small></div>
      <div class="an-kpi"><span class="metric-label">No errors</span><strong class="metric-value">${P1(a.cleanPass)}</strong><small>${P1(a.completion - a.cleanPass)} finished after errors</small></div>
      <div class="an-kpi"><span class="metric-label">Time on task (median)</span><strong class="metric-value">${fmtT(a.time.p50)}</strong><small>p90 ${fmtT(a.time.p90)} · completed runs</small></div>
      <div class="an-kpi"><span class="metric-label">Errors per run</span><strong class="metric-value">${a.meanErrors.toFixed(2)}</strong><small>seed ${a.seed} · up to ${a.maxAttempts} tries/step</small></div>
    </div>
    <p class="an-note">Pass = finished with no errors · High friction = finished after one or more failed attempts · Failed = abandoned or ran out of attempts.${topSeg ? ` Weakest sensory/motor group: <strong>${esc(topSeg.label)}</strong> (${P0(topSeg.completion)} complete).` : ''}</p>

    <h3>Friction Heatmap</h3>
    <label class="an-select">Segment by <select id="an-dim">${a.segments.map((d) => `<option value="${d.key}">${esc(d.label)}</option>`).join('')}</select></label>
    <div id="an-heat">${heatTable(a, a.segments[0].key)}</div>
    <p class="an-note">Cell = share of that segment who drop at the step, among those who reach it. Darker = more friction. Segments under 1% of the cohort are hidden.</p>

    <div class="an-grid">
      <section><h3>Time on Task</h3>${timeChart(a)}</section>
      <section><h3>Errors per Run</h3>${errChart(a)}</section>
    </div>

    <div class="an-grid">
      <section><h3>Why Runs Fail</h3>${a.failureCauses.length ? a.failureCauses.map((c) => `<div class="an-cause"><span>${esc(c.reason)}</span><div class="an-track"><i style="width:${c.pctOfFailures * 100}%"></i></div><b>${P0(c.pctOfFailures)}</b></div>`).join('') : '<p class="an-note">No failures in this cohort.</p>'}
        <p class="an-note">Share of failed runs where this was a cause of the failed attempts on the step they dropped at.</p></section>
      <section><h3>What Drives Completion</h3>${tornado(a)}</section>
    </div>`;

  root.querySelector('#an-dim').addEventListener('change', (e) => { root.querySelector('#an-heat').innerHTML = heatTable(a, e.target.value); });
  renderFixImpact(report);
}


/** Fix-impact tab: counterfactual ranking, computed on demand because it replays the cohort. */
export function renderFixImpact(report) {
  const root = document.getElementById('fix-results');
  if (!root || !report?._replay) return;
  root.innerHTML = `<h3>Where To Invest (Fix Impact)</h3>
    <p class="an-note">Ranks design changes by how much they lift completion, using the same simulated users for every test.</p>
    <div id="an-fix"><button type="button" class="btn-primary" id="an-fix-btn">Estimate impact of each fix</button></div>`;
  const btn = root.querySelector('#an-fix-btn');
  btn.addEventListener('click', () => {
    btn.disabled = true;
    btn.textContent = 'Replaying cohort…';
    setTimeout(() => { root.querySelector('#an-fix').innerHTML = fixTable(runFixImpact(report)); }, 20);
  });
}
