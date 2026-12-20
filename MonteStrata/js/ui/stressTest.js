// js/ui/stressTest.js
const DEMO_DIMENSIONS = [
  { key: 'educationLevel', label: 'Education Level' },
  { key: 'primaryLanguage', label: 'Language / Locale' },
  { key: 'vision', label: 'Vision' },
  { key: 'hearing', label: 'Hearing' },
  { key: 'motor', label: 'Motor' },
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
  summary.className = 'results__summary';
  summary.textContent = `${report.scenarioName} · ${report.iterations.toLocaleString()} simulated users (λ = ${report.outlierFactor.toFixed(1)})${report.modeLabel ? ` · ${report.modeLabel}` : ''}`;
  container.appendChild(summary);

  const metricsGrid = document.createElement('div');
  metricsGrid.className = 'results__metrics';

  const cards = [
    ['Passed / No Issues', `${report.rates.pass}%`, 'metric--pass'],
    ['High Friction', `${report.rates.friction}%`, 'metric--warn'],
    ['Failed / Drop-off', `${report.rates.fail}%`, 'metric--fail']
  ];

  for (const [label, val, statusClass] of cards) {
    const box = document.createElement('div');
    box.className = `metric ${statusClass}`;

    const lbl = document.createElement('span');
    lbl.className = 'eyebrow';
    lbl.textContent = label;

    const num = document.createElement('strong');
    num.className = 'metric__value';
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
    funnelList.className = 'funnel';

    report.stepDropOffs.forEach((step, idx) => {
      const item = document.createElement('div');
      item.className = 'funnel__item';

      const panelId = `funnel-panel-${idx}`;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'funnel__trigger';
      trigger.setAttribute('aria-expanded', 'false');
      trigger.setAttribute('aria-controls', panelId);

      const titleSpan = document.createElement('span');
      titleSpan.className = 'funnel__title';
      titleSpan.textContent = step.stepLabel;

      const statsWrap = document.createElement('span');
      statsWrap.className = 'funnel__stats';

      const failBadge = document.createElement('span');
      failBadge.className = 'funnel__stat funnel__stat--fail';
      failBadge.textContent = `${step.failPct}% drop (${step.count.toLocaleString()})`;

      const successBadge = document.createElement('span');
      successBadge.className = 'funnel__stat funnel__stat--pass';
      successBadge.textContent = `${step.successPct}% pass (${step.advancedCount.toLocaleString()})`;

      const chevron = document.createElement('span');
      chevron.className = 'funnel__chevron';
      chevron.setAttribute('aria-hidden', 'true');
      chevron.textContent = '▾';

      statsWrap.append(failBadge, successBadge, chevron);
      trigger.append(titleSpan, statsWrap);

      const panel = document.createElement('div');
      panel.id = panelId;
      panel.className = 'funnel__panel';
      panel.hidden = true;

      const reasonsTitle = document.createElement('h4');
      reasonsTitle.className = 'eyebrow funnel__subhead';
      reasonsTitle.textContent = 'Why personas failed at this step';
      panel.appendChild(reasonsTitle);

      if (step.stepReasons && step.stepReasons.length > 0) {
        const rList = document.createElement('ul');
        rList.className = 'funnel__list';
        for (const r of step.stepReasons) {
          const li = document.createElement('li');
          li.textContent = `${r.reason} (${r.pctOfCohort}% of cohort)`;
          rList.appendChild(li);
        }
        panel.appendChild(rList);
      } else {
        const noFailMsg = document.createElement('p');
        noFailMsg.className = 'note funnel__note';
        noFailMsg.textContent = `0% of the ${step.enteredCount.toLocaleString()} personas reaching this step failed.`;
        panel.appendChild(noFailMsg);
      }

      const fixesTitle = document.createElement('h4');
      fixesTitle.className = 'eyebrow funnel__subhead';
      fixesTitle.textContent = 'Ways to improve';
      panel.appendChild(fixesTitle);

      const fixesList = document.createElement('ul');
      fixesList.className = 'funnel__list';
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
    cleanMsg.className = 'note';
    cleanMsg.textContent = 'No major friction rules triggered across this simulated cohort.';
    container.appendChild(cleanMsg);
  } else {
    const list = document.createElement('ul');
    list.className = 'bottlenecks';

    for (const item of report.topBottlenecks) {
      const { heading, detail } = parseBottleneckReason(item.reason);

      const li = document.createElement('li');
      li.className = 'bottlenecks__item';

      const copy = document.createElement('div');
      copy.className = 'bottlenecks__copy';

      const title = document.createElement('div');
      title.className = 'bottlenecks__title';
      title.textContent = heading;
      copy.appendChild(title);

      if (detail) {
        const desc = document.createElement('div');
        desc.className = 'bottlenecks__detail';
        desc.textContent = detail;
        copy.appendChild(desc);
      }

      const stat = document.createElement('div');
      stat.className = 'bottlenecks__stat';

      const pct = document.createElement('span');
      pct.className = 'bottlenecks__pct';
      pct.textContent = `${item.rateOfCohort}%`;

      const sub = document.createElement('span');
      sub.className = 'bottlenecks__sub';
      sub.textContent = `of cohort (${item.count.toLocaleString()})`;

      stat.append(pct, sub);
      li.append(copy, stat);
      list.appendChild(li);
    }

    container.appendChild(list);
  }

  if (report.sampleFailures?.length > 0 && typeof onInspectFailure === 'function') {
    const sampleLabel = document.createElement('h3');
    sampleLabel.className = 'note';
    sampleLabel.textContent = 'Inspect sample failing persona in Persona Generator:';

    const btnRow = document.createElement('div');
    btnRow.className = 'failures';

    report.sampleFailures.forEach(({ persona, reasons = [], failedAtStep }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'failures__btn';
      btn.setAttribute(
        'aria-label',
        `View ${persona.demographics.fullName} in Persona Generator`
      );

      const content = document.createElement('span');
      content.className = 'failures__body';

      const title = document.createElement('span');
      title.className = 'failures__title';
      const stepLabel = formatStepTitle(failedAtStep);
      title.textContent = stepLabel
        ? `${persona.demographics.fullName} @ ${stepLabel}`
        : persona.demographics.fullName;

      const meta = document.createElement('span');
      meta.className = 'failures__meta';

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
          sep.className = 'failures__sep';
          sep.setAttribute('aria-hidden', 'true');
          sep.textContent = '|';
          meta.appendChild(sep);
        }
        const span = document.createElement('span');
        span.className = 'failures__detail';
        span.textContent = detail;
        meta.appendChild(span);
      });

      content.append(title, meta);

      const badge = document.createElement('span');
      badge.className = 'pill pill--choice';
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
  seg.className = `bar__seg ${modifierClass}`;
  seg.style.width = `${pct}%`;
  seg.title = `${outcomeName}: ${pct}% (${Number(countVal || 0).toLocaleString()})`;

  if (pct >= 10) {
    const label = document.createElement('span');
    label.className = 'bar__seg-label';
    label.textContent = `${pct}%`;
    seg.appendChild(label);
  }

  return seg;
}

function renderDemographicChartSection(demographics) {
  const section = document.createElement('div');
  section.className = 'breakdown';

  const heading = document.createElement('h3');
  heading.textContent = 'Tested Cohort Breakdown';
  section.appendChild(heading);

  const headerBar = document.createElement('div');
  headerBar.className = 'breakdown__head';

  const pills = document.createElement('div');
  pills.className = 'breakdown__dims';
  pills.setAttribute('role', 'tablist');
  pills.setAttribute('aria-label', 'Cohort breakdown dimension');

  const legend = document.createElement('div');
  legend.className = 'legend';
  legend.setAttribute('aria-label', 'Outcome legend');
  legend.innerHTML = `
    <span class="legend__item">
      <span class="legend__dot legend__dot--pass" aria-hidden="true"></span>
      <span>Passed</span>
    </span>
    <span class="legend__item">
      <span class="legend__dot legend__dot--friction" aria-hidden="true"></span>
      <span>Friction</span>
    </span>
    <span class="legend__item">
      <span class="legend__dot legend__dot--fail" aria-hidden="true"></span>
      <span>Failed</span>
    </span>
  `;

  headerBar.append(pills, legend);

  const chartBody = document.createElement('div');
  chartBody.className = 'bar-list';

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
      item.className = 'bar';

      const meta = document.createElement('div');
      meta.className = 'bar__meta';

      const lbl = document.createElement('span');
      lbl.className = 'eyebrow';
      lbl.textContent = row.label;

      const stat = document.createElement('span');
      stat.className = 'bar__stat';
      stat.textContent = `${Number(row.count || 0).toLocaleString()} (${row.pct}%)`;

      meta.append(lbl, stat);

      const track = document.createElement('div');
      track.className = 'bar__track bar__track--stacked';
      track.style.width = `${barWidthPct}%`;
      track.setAttribute(
        'aria-label',
        `${row.label}: ${passPct}% passed, ${frictionPct}% friction, ${failPct}% failed`
      );

      if (passPct > 0) {
        track.appendChild(createOutcomeSegment(passPct, 'bar__seg--pass', 'Passed', row.passed));
      }
      if (frictionPct > 0) {
        track.appendChild(
          createOutcomeSegment(frictionPct, 'bar__seg--friction', 'Friction', row.friction)
        );
      }
      if (failPct > 0) {
        track.appendChild(createOutcomeSegment(failPct, 'bar__seg--fail', 'Failed', row.failed));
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
    btn.className = 'pill pill--choice';
    btn.textContent = dim.label;
    btn.addEventListener('click', () => drawDimension(dim.key, btn));
    pills.appendChild(btn);

    if (index === 0) {
      drawDimension(dim.key, btn);
    }
  });

  return section;
}
