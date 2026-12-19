// js/ui/stressTest.js
const DEMO_DIMENSIONS = [
  { key: 'educationLevel', label: 'Education Level' },
  { key: 'primaryLanguage', label: 'Language / Locale' },
  { key: 'sensoryMotor', label: 'Sensory / Motor' },
  { key: 'cognitiveLoad', label: 'Cognitive Load' },
  { key: 'assistiveTech', label: 'Assistive Tech' }
];

function getImprovementSuggestions(step, scenario) {
  const tips = [];

  if ((step.minContrastRatio ?? 4.5) < 4.5) {
    tips.push(`Raise text & UI contrast on this step to at least 4.5:1 (currently ${step.minContrastRatio}:1) for low-vision and outdoor-glare users.`);
  }
  if ((step.minTapTargetPx ?? 44) < 44) {
    tips.push(`Increase interactive control & tap targets to ≥ 44px (currently ${step.minTapTargetPx}px) to help one-handed mobile and motor-constrained users.`);
  }
  if (step.requiresMemoryRecall) {
    tips.push('Avoid requiring code/detail memorization across views; keep key info visible or support direct paste/autofill.');
  }
  if (step.penalizesInterruptions) {
    tips.push('Persist form drafts automatically and use generous session/code timeouts so interrupted users do not lose progress.');
  }
  if (scenario?.requiresStableConnection) {
    tips.push('Add offline/flaky-network queuing or clear retry states with preserved inputs so brief signal drops do not fail the step.');
  }
  if (tips.length === 0) {
    tips.push('Step thresholds already align well with baseline accessibility targets; monitor edge-case multipliers (λ > 1.5) for multi-factor compounding.');
  }

  return tips;
}

function parseBottleneckReason(reason = '') {
  const raw = String(reason).trim();
  const dashMatch = raw.match(/^(.+?)\s+[—–-]\s+(.+)$/);

  if (dashMatch) {
    return {
      heading: dashMatch[1].trim(),
      detail: dashMatch[2].trim()
    };
  }

  return {
    heading: raw,
    detail: ''
  };
}

function formatStepTitle(failedAtStep = '') {
  const step = String(failedAtStep).trim();
  if (!step) return '';
  return /^Step\s*\d+/i.test(step) ? step : `Step ${step}`;
}

function cleanFailureDetail(text = '', failedAtStep = '') {
  let cleaned = String(text).trim();

  cleaned = cleaned.replace(/^(?:Step\s*)?\d+\s*[:.]\s*/i, '').trim();

  if (failedAtStep) {
    const stepName = failedAtStep.replace(/^(?:Step\s*)?\d+\s*[:.]\s*/i, '').trim();
    const candidates = [failedAtStep, stepName].filter(Boolean);

    for (const candidate of candidates) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleaned = cleaned
        .replace(new RegExp(`^${escaped}\\s*(?:\\([^)]*\\))?\\s*[:\\-—|]\\s*`, 'i'), '')
        .trim();
    }
  }

  return cleaned.replace(/^[^—]+?\([^)]*\)\s*—\s*/, '').trim();
}

export function renderStressTestResults(report, { onInspectFailure } = {}) {
  const container = document.getElementById('stress-results');
  if (!container || !report) return;

  container.replaceChildren();

  const summary = document.createElement('p');
  summary.className = 'stress-summary';
  summary.textContent = `${report.scenarioName} · ${report.iterations.toLocaleString()} simulated users (λ = ${report.outlierFactor.toFixed(1)})${report.modeLabel ? ` · ${report.modeLabel}` : ''}`;
  container.appendChild(summary);

  const metricsGrid = document.createElement('div');
  metricsGrid.className = 'stress-metrics';

  const cards = [
    ['Passed / No Issues', `${report.rates.pass}%`, 'metric-box--pass'],
    ['High Friction', `${report.rates.friction}%`, 'metric-box--warn'],
    ['Failed / Drop-off', `${report.rates.fail}%`, 'metric-box--fail']
  ];

  for (const [label, val, statusClass] of cards) {
    const box = document.createElement('div');
    box.className = `metric-box ${statusClass}`;

    const lbl = document.createElement('span');
    lbl.className = 'metric-label';
    lbl.textContent = label;

    const num = document.createElement('strong');
    num.className = 'metric-value';
    num.textContent = val;

    box.append(lbl, num);
    metricsGrid.appendChild(box);
  }
  container.appendChild(metricsGrid);

  if (Array.isArray(report.stepDropOffs) && report.stepDropOffs.length > 0) {
    const stepHeading = document.createElement('h3');
    stepHeading.textContent = 'Step Drop-Off Funnel';
    container.appendChild(stepHeading);

    const funnelList = document.createElement('div');
    funnelList.className = 'funnel-list';

    report.stepDropOffs.forEach((step, idx) => {
      const item = document.createElement('div');
      item.className = 'funnel-accordion';

      const panelId = `funnel-panel-${idx}`;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'funnel-trigger';
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', panelId);

      const titleSpan = document.createElement('span');
      titleSpan.className = 'funnel-step-title';
      titleSpan.textContent = step.stepLabel;

      const statsWrap = document.createElement('span');
      statsWrap.className = 'funnel-step-stats';

      const failBadge = document.createElement('span');
      failBadge.className = 'funnel-stat funnel-stat--fail';
      failBadge.textContent = `${step.failPct}% drop (${step.count.toLocaleString()})`;

      const successBadge = document.createElement('span');
      successBadge.className = 'funnel-stat funnel-stat--pass';
      successBadge.textContent = `${step.successPct}% success (${step.advancedCount.toLocaleString()})`;

      const chevron = document.createElement('span');
      chevron.className = 'funnel-chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = '▾';

      statsWrap.append(failBadge, successBadge, chevron);
      trigger.append(titleSpan, statsWrap);

      const panel = document.createElement('div');
      panel.id = panelId;
      panel.className = 'funnel-panel';
      panel.hidden = true;

      const reasonsTitle = document.createElement('h4');
      reasonsTitle.className = 'funnel-subhead';
      reasonsTitle.textContent = 'Why personas failed at this step';
      panel.appendChild(reasonsTitle);

      if (step.stepReasons && step.stepReasons.length > 0) {
        const rList = document.createElement('ul');
        rList.className = 'funnel-detail-list';
        for (const r of step.stepReasons) {
          const li = document.createElement('li');
          li.textContent = `${r.reason} (${r.pctOfCohort}% of cohort)`;
          rList.appendChild(li);
        }
        panel.appendChild(rList);
      } else {
        const noFailMsg = document.createElement('p');
        noFailMsg.className = 'muted-note funnel-note';
        noFailMsg.textContent = `0% of the ${step.enteredCount.toLocaleString()} personas reaching this step failed.`;
        panel.appendChild(noFailMsg);
      }

      const fixesTitle = document.createElement('h4');
      fixesTitle.className = 'funnel-subhead';
      fixesTitle.textContent = 'Ways to improve';
      panel.appendChild(fixesTitle);

      const fixesList = document.createElement('ul');
      fixesList.className = 'funnel-detail-list funnel-detail-list--fixes';
      for (const tip of getImprovementSuggestions(step, report.scenario)) {
        const li = document.createElement('li');
        li.textContent = tip;
        fixesList.appendChild(li);
      }
      panel.appendChild(fixesList);

      trigger.addEventListener('click', () => {
        const expanded = trigger.getAttribute('aria-expanded') === 'true';
        const nextState = !expanded;
        trigger.setAttribute('aria-expanded', String(nextState));
        panel.hidden = !nextState;
        item.classList.toggle('is-open', nextState);
      });

      item.append(trigger, panel);
      funnelList.appendChild(item);
    });

    container.appendChild(funnelList);
  }

  const bottleneckHeading = document.createElement('h3');
  bottleneckHeading.textContent = 'Top Friction & Failure Drivers';
  container.appendChild(bottleneckHeading);

  if (!report.topBottlenecks || report.topBottlenecks.length === 0) {
    const cleanMsg = document.createElement('p');
    cleanMsg.className = 'muted-note';
    cleanMsg.textContent = 'No major friction rules triggered across this simulated cohort.';
    container.appendChild(cleanMsg);
  } else {
    const list = document.createElement('ul');
    list.className = 'bottleneck-list';

    for (const item of report.topBottlenecks) {
      const { heading, detail } = parseBottleneckReason(item.reason);

      const li = document.createElement('li');
      li.className = 'bottleneck-item';

      const copy = document.createElement('div');
      copy.className = 'bottleneck-copy';

      const title = document.createElement('div');
      title.className = 'bottleneck-title';
      title.textContent = heading;
      copy.appendChild(title);

      if (detail) {
        const desc = document.createElement('div');
        desc.className = 'bottleneck-detail';
        desc.textContent = detail;
        copy.appendChild(desc);
      }

      const stat = document.createElement('div');
      stat.className = 'bottleneck-stat';

      const pct = document.createElement('span');
      pct.className = 'bottleneck-pct';
      pct.textContent = `${item.rateOfCohort}%`;

      const sub = document.createElement('span');
      sub.className = 'bottleneck-sub';
      sub.textContent = `of cohort (${item.count.toLocaleString()})`;

      stat.append(pct, sub);
      li.append(copy, stat);
      list.appendChild(li);
    }

    container.appendChild(list);
  }

  if (report.sampleFailures?.length > 0 && typeof onInspectFailure === 'function') {
    const sampleLabel = document.createElement('h3');
    sampleLabel.className = 'muted-note';
    sampleLabel.textContent = 'Inspect sample failing persona in Persona Generator:';

    const btnRow = document.createElement('div');
    btnRow.className = 'sample-failures';

    report.sampleFailures.forEach(({ persona, reasons = [], failedAtStep }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sample-failure-btn';
      btn.setAttribute(
        'aria-label',
        `View ${persona.demographics.fullName} in Persona Generator`
      );

      const content = document.createElement('span');
      content.className = 'sample-failure-body';

      const title = document.createElement('span');
      title.className = 'sample-failure-title';
      const stepLabel = formatStepTitle(failedAtStep);
      title.textContent = stepLabel
        ? `${persona.demographics.fullName} @ ${stepLabel}`
        : persona.demographics.fullName;

      const meta = document.createElement('span');
      meta.className = 'sample-failure-meta';

      const hasTag = reasons.some((r) => /\(interruption-sensitive\)/i.test(r));
      const cleanedReasons = reasons
        .map((r) => cleanFailureDetail(r, failedAtStep))
        .filter(Boolean);

      const details = [];
      if (hasTag) details.push('Interruption-sensitive');
      if (cleanedReasons.length > 0) details.push(cleanedReasons[0]);

      const finalDetails = details.length > 0 ? details : ['Friction'];
      finalDetails.forEach((detail, idx) => {
        if (idx > 0) {
          const sep = document.createElement('span');
          sep.className = 'sample-failure-sep';
          sep.setAttribute('aria-hidden', 'true');
          sep.textContent = '|';
          meta.appendChild(sep);
        }
        const span = document.createElement('span');
        span.className = 'sample-failure-detail';
        span.textContent = detail;
        meta.appendChild(span);
      });

      content.append(title, meta);

      const badge = document.createElement('span');
      badge.className = 'pill-btn';
      badge.setAttribute('aria-hidden', 'true');

      const badgeLabel = document.createElement('span');
      badgeLabel.textContent = 'View Persona';

      badge.append(badgeLabel);
      btn.append(content, badge);
      btn.addEventListener('click', () => onInspectFailure(persona));
      btnRow.appendChild(btn);
    });

    container.append(sampleLabel, btnRow);
  }

  if (report.demographics) {
    container.appendChild(renderDemographicChartSection(report.demographics));
  }
}

function createOutcomeSegment(pct, modifierClass, outcomeName, countVal) {
  const seg = document.createElement('div');
  seg.className = `cohort-seg ${modifierClass}`;
  seg.style.width = `${pct}%`;
  seg.title = `${outcomeName}: ${pct}% (${Number(countVal || 0).toLocaleString()})`;

  if (pct >= 10) {
    const label = document.createElement('span');
    label.className = 'cohort-seg-label';
    label.textContent = `${pct}%`;
    seg.appendChild(label);
  }

  return seg;
}

function renderDemographicChartSection(demographics) {
  const section = document.createElement('div');
  section.className = 'demo-chart-section';

  const heading = document.createElement('h3');
  heading.textContent = 'Tested Cohort Breakdown';
  section.appendChild(heading);

  const headerBar = document.createElement('div');
  headerBar.className = 'cohort-breakdown-header';

  const pills = document.createElement('div');
  pills.className = 'demo-dimension-pills';
  pills.setAttribute('role', 'tablist');
  pills.setAttribute('aria-label', 'Cohort breakdown dimension');

  const legend = document.createElement('div');
  legend.className = 'cohort-legend';
  legend.setAttribute('aria-label', 'Outcome legend');
  legend.innerHTML = `
    <span class="cohort-legend-item">
      <span class="cohort-legend-dot cohort-legend-dot--pass" aria-hidden="true"></span>
      <span>Passed</span>
    </span>
    <span class="cohort-legend-item">
      <span class="cohort-legend-dot cohort-legend-dot--friction" aria-hidden="true"></span>
      <span>Friction</span>
    </span>
    <span class="cohort-legend-item">
      <span class="cohort-legend-dot cohort-legend-dot--fail" aria-hidden="true"></span>
      <span>Failed</span>
    </span>
  `;

  headerBar.append(pills, legend);

  const chartBody = document.createElement('div');
  chartBody.className = 'demo-bar-list';

  function drawDimension(dimKey, activeBtn) {
    pills.querySelectorAll('button').forEach((b) => {
      b.setAttribute('aria-selected', String(b === activeBtn));
    });

    chartBody.replaceChildren();
    const rows = demographics?.[dimKey] || [];
    const maxCount = Math.max(1, ...rows.map((r) => r.count || 0));

    for (const row of rows) {
      const passPct = row.passPct ?? 0;
      const frictionPct = row.frictionPct ?? 0;
      const failPct = row.failPct ?? 0;
      const barWidthPct = ((row.count || 0) / maxCount) * 100;

      const item = document.createElement('div');
      item.className = 'demo-bar-row cohort-row';

      const meta = document.createElement('div');
      meta.className = 'demo-bar-meta cohort-row-meta';

      const lbl = document.createElement('span');
      lbl.className = 'demo-bar-label';
      lbl.textContent = row.label;

      const stat = document.createElement('span');
      stat.className = 'demo-bar-stat';
      stat.textContent = `${Number(row.count || 0).toLocaleString()} (${row.pct}%)`;

      meta.append(lbl, stat);

      const track = document.createElement('div');
      track.className = 'demo-bar-track cohort-track';
      track.style.width = `${barWidthPct}%`;
      track.setAttribute(
        'aria-label',
        `${row.label}: ${passPct}% passed, ${frictionPct}% friction, ${failPct}% failed`
      );

      if (passPct > 0) {
        track.appendChild(createOutcomeSegment(passPct, 'cohort-seg--pass', 'Passed', row.passed));
      }
      if (frictionPct > 0) {
        track.appendChild(
          createOutcomeSegment(frictionPct, 'cohort-seg--friction', 'Friction', row.friction)
        );
      }
      if (failPct > 0) {
        track.appendChild(createOutcomeSegment(failPct, 'cohort-seg--fail', 'Failed', row.failed));
      }

      item.append(meta, track);
      chartBody.appendChild(item);
    }
  }

  section.append(headerBar, chartBody);

  DEMO_DIMENSIONS.forEach((dim, index) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = 'pill-btn';
    btn.textContent = dim.label;
    btn.addEventListener('click', () => drawDimension(dim.key, btn));
    pills.appendChild(btn);

    if (index === 0) {
      drawDimension(dim.key, btn);
    }
  });

  return section;
}
