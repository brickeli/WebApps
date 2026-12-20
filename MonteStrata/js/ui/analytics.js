// js/ui/analytics.js
// Process-model analytics rendered under the existing results: completion with confidence interval,
// segment x step friction heatmap, time-on-task, errors, failure causes, trait sensitivity, fix impact.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P0 = (x) => `${Math.round(x * 100)}%`;
const P1 = (x) => `${(x * 100).toFixed(1)}%`;
const fmtT = (s) => (s >= 90 ? `${(s / 60).toFixed(1)} min` : `${Math.round(s)} s`);
const cleanStep = (s) => String(s).replace(/^\d+\.\s*/, '');
const tip = (t) => `data-tip="${esc(t)}" aria-label="${esc(t)}" role="img" tabindex="0"`;
const pp = (x) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(1)} pp`;

function timeChart(a) {
  const W = 560, H = 170, L = 12, B = 26, h = a.time.hist, mx = Math.max(1, ...h), bw = (W - L - 8) / h.length, binW = a.time.hi / h.length;
  const done = h.reduce((x, y) => x + y, 0) || 1;
  const xOf = (t) => L + (t / a.time.hi) * (W - L - 8);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="Histogram of total time on task for completed runs">`;
  h.forEach((k, i) => { const bh = (k / mx) * (H - B - 14); s += `<rect x="${L + i * bw + 1}" y="${H - B - bh}" width="${bw - 2}" height="${bh}" class="chart__bar chart__hit" ${tip(`${fmtT(i * binW)} – ${fmtT((i + 1) * binW)}: ${k.toLocaleString()} finishers (${P1(k / done)})`)}/>`; });
  s += `<line x1="${L}" x2="${W - 8}" y1="${H - B}" y2="${H - B}" class="chart__axis"/>`;
  [0, 0.5, 1].forEach((f) => { s += `<text x="${L + f * (W - L - 8)}" y="${H - 8}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}">${fmtT(f * a.time.hi)}</text>`; });
  [['p50', a.time.p50], ['p90', a.time.p90]].forEach(([n, v]) => { if (v <= a.time.hi) s += `<line x1="${xOf(v)}" x2="${xOf(v)}" y1="6" y2="${H - B}" class="chart__mark"/><text class="chart__ink" x="${xOf(v) + 4}" y="16">${n} ${fmtT(v)}</text>`; });
  return `${s}</svg>`;
}

/** One labelled row per step: median time spent on it by users who got through it. */
function stepTimeChart(a) {
  const mx = Math.max(1, ...a.steps.map((s) => s.timeP90));
  const rows = a.steps.map((st, i) => `<div class="cause-row cause-row--time chart__hit" ${tip(`${cleanStep(st.name)}: median ${fmtT(st.timeP50)}, 90% under ${fmtT(st.timeP90)} (includes retries)`)}><span>${i + 1}. ${esc(cleanStep(st.name))}</span><div class="meter meter--range"><i style="width:${(st.timeP50 / mx) * 100}%"></i><b class="meter__tick" style="left:${(st.timeP90 / mx) * 100}%"></b></div><b>${fmtT(st.timeP50)}</b></div>`).join('');
  return `<div class="chart-list">${rows}</div>`;
}

function errChart(a) {
  const W = 560, H = 160, L = 8, B = 24, c = a.errHist, mx = Math.max(1, ...c), bw = (W - L * 2) / c.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="group" aria-label="Errors per simulated user">`;
  c.forEach((k, i) => {
    const bh = (k / mx) * (H - B - 20), cx = L + i * bw + bw / 2;
    const dh = i === 0 ? (a.zeroErrDropped / mx) * (H - B - 20) : 0; // part of the 0-error bar that left without finishing
    s += `<rect x="${L + i * bw + 8}" y="${H - B - bh}" width="${bw - 16}" height="${bh}" class="chart__bar chart__hit" ${tip(`${i === 5 ? '5 or more' : i} error${i === 1 ? '' : 's'}: ${k.toLocaleString()} users (${P1(k / a.n)})`)}/>${dh ? `<rect x="${L + i * bw + 8}" y="${H - B - bh}" width="${bw - 16}" height="${dh}" class="chart__bar chart__bar--drop chart__hit" ${tip(`${a.zeroErrDropped.toLocaleString()} users left without ever failing an attempt`)}/>` : ''}<text class="chart__ink" x="${cx}" y="${H - B - bh - 4}" text-anchor="middle">${P0(k / a.n)}</text><text x="${cx}" y="${H - 8}" text-anchor="middle">${i === 5 ? '5+' : i}</text>`;
  });
  return `${s}</svg>`;
}

const SPLIT = [
  ['clean', 'Finished cleanly', 'No failed attempt on any step'],
  ['recovered', 'Finished after retrying', 'Failed at least once, then finished'],
  ['left', 'Left without failing', 'Disengaged or ran out of time before any failed attempt'],
  ['failed', 'Failed or gave up', 'Left after one or more failed attempts']
];

function splitRows(a, dimKey) {
  const dim = dimKey === 'all' ? null : a.segments.find((d) => d.key === dimKey);
  const rows = dim ? dim.rows : [{ label: 'All users', n: a.n, errSplit: a.errSplit, meanErrors: a.meanErrors }];
  const html = rows.map((r) => `<div class="split-row"><span class="split-row__label">${esc(r.label)}<small>n=${r.n.toLocaleString()}</small></span><div class="split">${SPLIT.map(([k, name, why]) => `<i class="split__seg split__seg--${k} chart__hit" style="width:${(r.errSplit[k] * 100).toFixed(2)}%" ${tip(`${r.label} · ${name}: ${P1(r.errSplit[k])} (${why})`)}></i>`).join('')}</div><b class="split-row__val">${P0(r.errSplit.clean)}<small>${r.meanErrors.toFixed(2)} err/run</small></b></div>`).join('');
  return `<div class="chart-list">${html}</div>`;
}

function splitPanel(a) {
  return `<label class="analytics__select">Break down by <select id="an-err-dim"><option value="all">All users</option>${a.segments.map((d) => `<option value="${d.key}">${esc(d.label)}</option>`).join('')}</select></label>
    <div class="legend legend--sm" aria-label="Outcome key">${SPLIT.map(([k, name]) => `<span class="legend__item"><i class="legend__dot split__seg--${k}"></i>${name}</span>`).join('')}</div>
    <div id="an-err-split">${splitRows(a, 'all')}</div>
    <p class="note note--panel">Each bar sums to 100% of that segment. <strong>Left without failing</strong> users never had a failed attempt, so they are not counted in errors per run.</p>`;
}

/** Per-step first-try pass rate. */
function firstTryList(a) {
  return `<div class="chart-list">${a.steps.map((st, i) => `<div class="cause-row chart__hit" ${tip(`${cleanStep(st.name)}: ${P1(st.firstTry)} of the ${st.tried.toLocaleString()} users who tried it passed on the first attempt`)}><span>${i + 1}. ${esc(cleanStep(st.name))}</span><div class="meter"><i style="width:${st.firstTry * 100}%"></i></div><b>${P0(st.firstTry)}</b></div>`).join('')}</div>`;
}

function tornado(a) {
  const rows = [...a.sensitivity].sort((x, y) => Math.abs(y.r) - Math.abs(x.r));
  const mx = Math.max(0.15, Math.abs(rows[0].r));
  const list = rows.map((r) => {
    const w = (Math.abs(r.r) / mx) * 50;
    return `<div class="driver-row chart__hit" ${tip(`${r.label}: correlation ${r.r >= 0 ? '+' : ''}${r.r.toFixed(2)} with completing (${r.r >= 0 ? 'helps' : 'hurts'} completion)`)}><span>${esc(r.label)}</span><div class="driver-row__track"><i class="driver-row__fill ${r.r >= 0 ? 'driver-row__fill--pos' : 'driver-row__fill--neg'}" style="width:${w}%"></i></div><b>${r.r >= 0 ? '+' : ''}${r.r.toFixed(2)}</b></div>`;
  }).join('');
  return `<div class="chart-fill">${list}</div><p class="driver-axis"><span>← hurts completion</span><span>helps completion →</span></p>`;
}

function heatTable(a, dimKey) {
  const dim = a.segments.find((d) => d.key === dimKey) || a.segments[0];
  const head = `<tr><th scope="col">${esc(dim.label)}</th>${a.steps.map((s, i) => `<th scope="col" title="${esc(s.name)}">${i + 1}<br><span>${esc(cleanStep(s.name).slice(0, 14))}</span></th>`).join('')}<th scope="col">Completed</th></tr>`;
  const rows = dim.rows.map((r) => `<tr><th scope="row">${esc(r.label)}<small>n=${r.n.toLocaleString()}</small></th>${r.dropRate.map((d, s) => {
    if (r.reach[s] < 15) return '<td class="heatmap__na">–</td>';
    const al = Math.min(1, d / 0.4);
    return `<td style="--a:${Math.round(al * 85)}%" class="heatmap__cell${al > 0.55 ? ' heatmap__cell--hot' : ''} chart__hit" ${tip(`${r.label} · step ${s + 1} ${cleanStep(a.steps[s].name)}: ${P1(d)} dropped, of ${r.reach[s].toLocaleString()} who reached it`)}>${P0(d)}</td>`;
  }).join('')}<td><strong>${P0(r.completion)}</strong></td></tr>`).join('');
  return `<div class="analytics__scroll"><table class="heatmap">${head}${rows}</table></div>`;
}

export function fixTable(f) {
  const bars = (list) => {
    const mx = Math.max(0.001, ...list.map((x) => x.lift));
    return list.map((x) => `<div class="fix-row"><div><strong>${esc(x.label)}</strong><small>${esc(x.detail)}</small></div><div class="meter"><i style="width:${(Math.max(0, x.lift) / mx) * 100}%"></i></div><span>${pp(x.lift)}</span></div>`).join('');
  };
  return `<p class="note note--panel">Baseline completion ${P1(f.baseCompletion)} on ${f.n.toLocaleString()} personas. Each change is applied alone to the identical personas and random draws, so the lift is caused by the change, not noise.</p>
    ${f.global.length ? `<h4>Design levers</h4>${bars(f.global)}` : ''}<h4>Fix one step</h4>${bars(f.steps)}`;
}

export function renderAnalytics(report) {
  const root = document.getElementById('analytics-results');
  if (!root || !report?.analytics) return;
  const a = report.analytics;
  const topSeg = a.segments.filter((d) => ['vision', 'hearing', 'motor'].includes(d.key))
    .flatMap((d) => d.rows.filter((r) => !r.label.startsWith('None')).map((r) => ({ ...r, dim: d.label })))
    .sort((x, y) => x.completion - y.completion)[0];
  const finishedAfter = a.completion - a.cleanPass;
  root.innerHTML = `
    <h3>Process Metrics${report.modeLabel ? ` <small class="analytics__mode">${esc(report.modeLabel)}</small>` : ''}</h3>
    <div class="analytics__kpis">
      <div class="metric"><span class="eyebrow">Completion</span><strong class="metric__value">${P1(a.completion)}</strong><small>95% CI ${P1(a.ci[0])} – ${P1(a.ci[1])}</small></div>
      <div class="metric"><span class="eyebrow">Passed on first try</span><strong class="metric__value">${P1(a.firstTry)}</strong><small>No failed attempt on any step · ${P0(a.completion ? a.cleanPass / a.completion : 0)} of finishers</small></div>
      <div class="metric"><span class="eyebrow">Finished after retrying</span><strong class="metric__value">${P1(finishedAfter)}</strong><small>Recovered within ${a.maxAttempts} ${a.maxAttempts === 1 ? 'try' : 'tries'} per step</small></div>
      <div class="metric"><span class="eyebrow">Time on task (median)</span><strong class="metric__value">${fmtT(a.time.p50)}</strong><small>p90 ${fmtT(a.time.p90)} · completed runs</small></div>
      <div class="metric"><span class="eyebrow">Errors per run</span><strong class="metric__value">${a.meanErrors.toFixed(2)}</strong><small>seed ${a.seed} · up to ${a.maxAttempts} tries/step</small></div>
    </div>
    <p class="note note--panel">Pass = finished with no errors · High friction = finished after one or more failed attempts · Failed = abandoned or ran out of attempts.${topSeg ? ` Weakest accessibility group: <strong>${esc(topSeg.label)}</strong> (${esc(topSeg.dim)}, ${P0(topSeg.completion)} complete).` : ''}</p>

    <h3>Passed on First Try, by Step</h3>
    ${firstTryList(a)}
    <p class="note note--panel">Share of users who tried the step and passed it on their first attempt. Low values mark steps that depend on retries to get people through.</p>

    <h3>Friction Heatmap</h3>
    <label class="analytics__select">Segment by <select id="an-dim">${a.segments.map((d) => `<option value="${d.key}">${esc(d.label)}</option>`).join('')}</select></label>
    <div id="an-heat">${heatTable(a, a.segments[0].key)}</div>
    <p class="note note--panel">Cell = share of that segment who drop at the step, among those who reach it. Darker = more friction. Segments under 1% of the cohort are hidden.</p>

    <div class="analytics__grid">
      <section class="analytics__panel"><h3>Time on Task</h3><h4>Total time, completed runs</h4>${timeChart(a)}<h4>Median time by step</h4>${stepTimeChart(a)}
        <p class="note note--panel">Bars show the median time users spent on each step, retries included; the tick marks the 90th percentile.</p></section>
      <section class="analytics__panel"><h3>Errors per Run</h3>${errChart(a)}${splitPanel(a)}</section>
    </div>

    <div class="analytics__grid">
      <section class="analytics__panel"><h3>Why Runs Fail</h3><div class="chart-fill">${a.failureCauses.length ? a.failureCauses.map((c) => `<div class="cause-row chart__hit" ${tip(`${c.reason}: a cause in ${P1(c.pctOfFailures)} of failed runs`)}><span>${esc(c.reason)}</span><div class="meter"><i style="width:${c.pctOfFailures * 100}%"></i></div><b>${P0(c.pctOfFailures)}</b></div>`).join('') : '<p class="note">No failures in this cohort.</p>'}</div>
        <p class="note note--panel">Share of failed runs where this was a cause of the failed attempts on the step they dropped at.</p></section>
      <section class="analytics__panel"><h3>What Drives Completion</h3>${tornado(a)}
        <p class="note note--panel">Correlation between each simulated trait and finishing the flow. Bars to the right help completion; bars to the left hurt it.</p></section>
    </div>`;

  root.querySelector('#an-dim').addEventListener('change', (e) => { root.querySelector('#an-heat').innerHTML = heatTable(a, e.target.value); });
  root.querySelector('#an-err-dim').addEventListener('change', (e) => { root.querySelector('#an-err-split').innerHTML = splitRows(a, e.target.value); });
  bindChartTips(root);
}

// ---- chart hover / focus tooltips: one shared bubble, driven by [data-tip] ---------------------
let tipEl = null;
function bindChartTips(root) {
  if (root.dataset.tipsBound) return;
  root.dataset.tipsBound = '1';
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'chart-tip'; tipEl.hidden = true; tipEl.setAttribute('aria-hidden', 'true'); document.body.append(tipEl); }
  const target = (e) => (e.target.closest ? e.target.closest('[data-tip]') : null);
  const place = (x, y) => {
    const r = tipEl.getBoundingClientRect(), pad = 8;
    tipEl.style.left = `${Math.max(pad, Math.min(window.innerWidth - r.width - pad, x - r.width / 2))}px`;
    tipEl.style.top = `${y - r.height - 12 < pad ? y + 18 : y - r.height - 12}px`;
  };
  const show = (el, x, y) => { tipEl.textContent = el.dataset.tip; tipEl.hidden = false; place(x, y); };
  const hide = () => { tipEl.hidden = true; };
  root.addEventListener('pointerover', (e) => { const el = target(e); if (el) show(el, e.clientX, e.clientY); });
  root.addEventListener('pointermove', (e) => { const el = target(e); if (el) show(el, e.clientX, e.clientY); else hide(); });
  root.addEventListener('pointerleave', hide);
  root.addEventListener('focusin', (e) => { const el = target(e); if (!el) return; const b = el.getBoundingClientRect(); show(el, b.left + b.width / 2, b.top); });
  root.addEventListener('focusout', hide);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
