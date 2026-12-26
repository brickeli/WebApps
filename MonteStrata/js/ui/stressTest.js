// js/ui/stressTest.js

const DEMO_DIMENSIONS = [
  { key: 'assistiveTech', label: 'Assistive Tech' },
  { key: 'cognitiveLoad', label: 'Cognitive Load' },
  { key: 'hearing', label: 'Hearing' },
  { key: 'motor', label: 'Motor' },
  { key: 'vision', label: 'Vision' }
];

function getImprovementSuggestions(step, scenario) {
  const tips = [];

  if ((step.minContrastRatio ?? 4.5) < 4.5) {
    tips.push(`Raise text and UI contrast to at least 4.5:1 (currently ${step.minContrastRatio}:1) for low-vision and high-glare conditions.`);
  }
  if ((step.minTapTargetPx ?? 44) < 44) {
    tips.push(`Increase interactive control and tap targets to at least 44px (currently ${step.minTapTargetPx}px) to support one-handed and motor-constrained inputs.`);
  }
  if (step.requiresMemoryRecall) {
    tips.push('Remove cross-step recall requirements by keeping reference details visible or supporting direct paste and autofill.');
  }
  if (step.penalizesInterruptions) {
    tips.push('Persist draft state automatically and use generous session or code windows so interruptions do not wipe progress.');
  }
  if (scenario?.requiresStableConnection) {
    tips.push('Add offline or flaky-network queuing with preserved inputs so brief signal drops do not force a restart.');
  }
  if (tips.length === 0) {
    tips.push('Step thresholds meet baseline accessibility targets; inspect higher outlier settings (λ > 1.5) for compounding multi-factor failures.');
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

function extractStepNumber(value = '') {
  const match = String(value).trim().match(/^(?:step\s*)?(\d+)/i);
  return match ? match[1] : '';
}

function normalizeStepLabel(value = '') {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/^step\s*\d+\s*[:.\-—|]?\s*/i, '')
    .replace(/\s+/g, ' ');
}

function cleanStepReason(reason = '', stepLabel = '') {
  let cleaned = String(reason).trim();

  // Strip leading "Step 1: Details - " or "Details: " / "Details — "
  cleaned = cleaned
    .replace(/^(?:step\s*\d+\s*[:.\-—|]\s*)?details\s*[:.\-—|]\s*/i, '')
    .replace(/^step\s*\d+\s*[:.\-—|]\s*/i, '')
    .trim();

  if (stepLabel) {
    const stepName = String(stepLabel).replace(/^(?:step\s*)?\d+\s*[:.\-—|]\s*/i, '').trim();
    for (const candidate of [stepLabel, stepName].filter(Boolean)) {
      const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      cleaned = cleaned
        .replace(new RegExp(`^${escaped}\\s*(?:\\([^)]*\\))?\\s*[:\\-—|]\\s*`, 'i'), '')
        .trim();
    }
  }

  return cleaned || String(reason).trim();
}

function groupFailuresByStep(sampleFailures = [], stepDropOffs = []) {
  const byStepIndex = stepDropOffs.map(() => []);
  const unmatched = [];

  if (!Array.isArray(sampleFailures) || sampleFailures.length === 0) {
    return { byStepIndex, unmatched };
  }

  for (const entry of sampleFailures) {
    const rawStep = entry?.failedAtStep ?? entry?.stepLabel ?? '';
    const normFailure = normalizeStepLabel(rawStep);
    const numFailure = extractStepNumber(rawStep);

    let matchedIdx = stepDropOffs.findIndex((step) => {
      const label = String(step?.stepLabel ?? '').trim().toLowerCase();
      const rawLower = String(rawStep).trim().toLowerCase();
      if (rawLower && label && (label === rawLower || label.startsWith(rawLower))) {
        return true;
      }
      const normStep = normalizeStepLabel(step?.stepLabel ?? '');
      return Boolean(normFailure && normStep && normFailure === normStep);
    });

    if (matchedIdx === -1 && numFailure) {
      matchedIdx = stepDropOffs.findIndex((step, i) => {
        const stepNum = extractStepNumber(step?.stepLabel ?? step?.stepId ?? step?.id ?? '');
        return stepNum === numFailure || (!stepNum && String(i + 1) === numFailure);
      });
    }

    if (matchedIdx >= 0) {
      byStepIndex[matchedIdx].push(entry);
    } else {
      unmatched.push(entry);
    }
  }

  return { byStepIndex, unmatched };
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

function buildSampleFailureButton({ persona, reasons = [], failedAtStep }, onInspectFailure) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'failures__btn';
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

  const hint = document.createElement('span');
  hint.className = 'u-sr-only';
  hint.textContent = '. Opens this persona in the Persona Generator.';
  btn.append(content, hint);
  btn.addEventListener('click', () => onInspectFailure(persona));

  return btn;
}

export function renderStressTestResults(report, { onInspectFailure } = {}) {
  const container = document.getElementById('stress-results');
  if (!container || !report) return;

  container.replaceChildren();

  const summary = document.createElement('p');
  summary.className = 'results__summary';

  const heading = document.createElement('h2');
  heading.className = 'results__title';
  heading.textContent = 'Stress Test';

  if (report.modeLabel) {
    const mode = document.createElement('small');
    mode.className = 'analytics__mode';
    mode.textContent = report.modeLabel;
    heading.append(' ', mode);
  }

  summary.append(heading);
  container.appendChild(summary);

  const metricsGrid = document.createElement('div');
  metricsGrid.className = 'results__metrics';

  const cards = [
    ['Passed', `${report.rates.pass}%`, 'metric--pass', 'Completed every step cleanly on the first try.'],
    ['Friction', `${report.rates.friction}%`, 'metric--warn', 'Finished with warnings, retries, or slowdowns.'],
    ['Failed', `${report.rates.fail}%`, 'metric--fail', 'Dropped out before completing the scenario.']
  ];

  for (const [label, val, statusClass, description] of cards) {
    const box = document.createElement('div');
    box.className = `metric ${statusClass}`;

    const lbl = document.createElement('span');
    lbl.className = 'eyebrow';
    lbl.textContent = label;

    const num = document.createElement('strong');
    num.className = 'metric__value';
    num.textContent = val;

    const desc = document.createElement('small');
    desc.className = 'metric__desc';
    desc.textContent = description;

    box.append(lbl, num, desc);
    metricsGrid.appendChild(box);
  }
  container.appendChild(metricsGrid);

  const resultsSection = document.createElement('div');
  resultsSection.className = 'results__section';

  const canInspect = typeof onInspectFailure === 'function';
  const { byStepIndex, unmatched: unmatchedFailures } = groupFailuresByStep(
    canInspect ? report.sampleFailures : [],
    report.stepDropOffs || []
  );

  if (Array.isArray(report.stepDropOffs) && report.stepDropOffs.length > 0) {
    const funnelSection = document.createElement('div');
    funnelSection.className = 'results__section--funnel';

    const stepHeading = document.createElement('h3');
    stepHeading.textContent = 'Step Drop-Off Funnel';
    funnelSection.appendChild(stepHeading);

    const funnelList = document.createElement('div');
    funnelList.className = 'funnel';

    report.stepDropOffs.forEach((step, idx) => {
      const isDefaultOpen = idx === 0;
      const item = document.createElement('div');
      item.className = isDefaultOpen ? 'funnel__item is-open' : 'funnel__item';

      const panelId = `funnel-panel-${idx}`;

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'funnel__trigger';
      trigger.setAttribute('aria-expanded', String(isDefaultOpen));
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
      panel.hidden = !isDefaultOpen;

      const reasonsTitle = document.createElement('h4');
      reasonsTitle.className = 'eyebrow funnel__subhead';
      reasonsTitle.textContent = 'Step failure drivers';
      panel.appendChild(reasonsTitle);

      if (step.stepReasons && step.stepReasons.length > 0) {
        const rList = document.createElement('ul');
        rList.className = 'funnel__list';
        for (const r of step.stepReasons) {
          const li = document.createElement('li');
          const reasonText = cleanStepReason(r.reason, step.stepLabel);
          li.textContent = `${reasonText} (${r.pctOfCohort}% of cohort)`;
          rList.appendChild(li);
        }
        panel.appendChild(rList);
      } else {
        const noFailMsg = document.createElement('p');
        noFailMsg.className = 'note funnel__note';
        noFailMsg.textContent = `0% failure across the ${step.enteredCount.toLocaleString()} personas reaching this step.`;
        panel.appendChild(noFailMsg);
      }

      const fixesTitle = document.createElement('h4');
      fixesTitle.className = 'eyebrow funnel__subhead';
      fixesTitle.textContent = 'Mitigation options';
      panel.appendChild(fixesTitle);

      const fixesList = document.createElement('ul');
      fixesList.className = 'funnel__list';
      for (const tip of getImprovementSuggestions(step, report.scenario)) {
        const li = document.createElement('li');
        li.textContent = tip;
        fixesList.appendChild(li);
      }
      panel.appendChild(fixesList);

      const stepSamples = byStepIndex[idx] || [];
      if (stepSamples.length > 0 && canInspect) {
        const samplesTitle = document.createElement('h4');
        samplesTitle.className = 'eyebrow funnel__subhead';
        samplesTitle.textContent = 'Sample failing personas';
        panel.appendChild(samplesTitle);

        const btnRow = document.createElement('div');
        btnRow.className = 'failures';
        for (const failure of stepSamples) {
          btnRow.appendChild(buildSampleFailureButton(failure, onInspectFailure));
        }
        panel.appendChild(btnRow);
      }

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

    funnelSection.appendChild(funnelList);
    resultsSection.appendChild(funnelSection);
  }

  const bottleneckSection = document.createElement('div');
  bottleneckSection.className = 'results__section--bottleneck';

  const bottleneckHeading = document.createElement('h3');
  bottleneckHeading.textContent = 'Top Friction & Failure Drivers';
  bottleneckSection.appendChild(bottleneckHeading);

  if (!report.topBottlenecks || report.topBottlenecks.length === 0) {
    const cleanMsg = document.createElement('p');
    cleanMsg.className = 'note';
    cleanMsg.textContent = 'No friction thresholds triggered across this cohort.';
    bottleneckSection.appendChild(cleanMsg);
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

    bottleneckSection.appendChild(list);
  }
  resultsSection.appendChild(bottleneckSection);

  if (unmatchedFailures.length > 0 && canInspect) {
    const sampleSection = document.createElement('div');
    sampleSection.className = 'results__section--failures';

    const sampleLabel = document.createElement('h3');
    sampleLabel.className = 'note';
    sampleLabel.textContent = 'Other Sample Failing Personas';

    const btnRow = document.createElement('div');
    btnRow.className = 'failures';
    for (const failure of unmatchedFailures) {
      btnRow.appendChild(buildSampleFailureButton(failure, onInspectFailure));
    }

    sampleSection.append(sampleLabel, btnRow);
    resultsSection.appendChild(sampleSection);
  }

  if (report.demographics) {
    const breakdownSection = document.createElement('div');
    breakdownSection.className = 'results__section--breakdown';
    breakdownSection.appendChild(renderDemographicChartSection(report.demographics));
    resultsSection.appendChild(breakdownSection);
  }

  container.appendChild(resultsSection);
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

    for (const row of rows) {
      const passPct = row.passPct ?? 0;
      const frictionPct = row.frictionPct ?? 0;
      const failPct = row.failPct ?? 0;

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
