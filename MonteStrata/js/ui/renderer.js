// js/ui/renderer.js
import { createAvatarSvg } from './avatar.js';
import { deviceText, PRIMARY_COMPUTER } from '../data/devices.js';

function createFieldRow(label, value) {
  const item = document.createElement('div');

  const dt = document.createElement('dt');
  dt.textContent = label;

  const dd = document.createElement('dd');
  dd.textContent = value || 'Unspecified';

  item.append(dt, dd);
  return item;
}

function createLockIcon(isLocked) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const shackle = document.createElementNS(svgNS, 'path');
  shackle.setAttribute(
    'd',
    isLocked ? 'M7 11V7a5 5 0 0 1 10 0v4' : 'M7 11V7a5 5 0 0 1 9.9-1'
  );

  const body = document.createElementNS(svgNS, 'rect');
  body.setAttribute('x', '5');
  body.setAttribute('y', '11');
  body.setAttribute('width', '14');
  body.setAttribute('height', '10');
  body.setAttribute('rx', '2');

  svg.append(shackle, body);
  return svg;
}

/**
 * Quick-lock pills for the identity header. Each pill toggles one lock key.
 * Age uses 'demographics.age'; the toggle handler locks the matching age group too.
 */
const HEADER_LOCKS = [
  ['Profession', 'demographics.occupation'],
  ['Age', 'demographics.age'],
  ['Location', 'demographics.nationality'],
  ['Priority', 'demographics.primaryPriority']
];

function renderHeaderLocks({ locks = {}, onToggleLock } = {}) {
  if (typeof onToggleLock !== 'function') return null;
  const row = document.createElement('div');
  row.className = 'identity__locks';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Lock identity attributes');

  for (const [label, key] of HEADER_LOCKS) {
    const isLocked = Boolean(locks[key]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pill pill--lock';
    btn.setAttribute('aria-pressed', String(isLocked));
    btn.append(createLockIcon(isLocked), document.createTextNode(`${isLocked ? 'Unlock' : 'Lock'} ${label}`));
    btn.addEventListener('click', () => onToggleLock(key));
    row.appendChild(btn);
  }
  return row;
}

function renderKeyValueList(entries, { locks = {}, onToggleLock } = {}) {
  const list = document.createElement('dl');
  list.className = 'meta';

  for (const [label, value, lockKey] of entries) {
    const row = document.createElement('div');
    row.className = 'meta__row';

    const textGroup = document.createElement('div');
    textGroup.className = 'meta__body';

    const dt = document.createElement('dt');
    dt.textContent = label;

    const dd = document.createElement('dd');
    dd.textContent = value || 'Unspecified';

    textGroup.append(dt, dd);
    row.append(textGroup);

    if (lockKey && typeof onToggleLock === 'function') {
      const isLocked = Boolean(locks[lockKey]);
      const lockBtn = document.createElement('button');
      lockBtn.type = 'button';
      lockBtn.className = 'meta__lock';
      lockBtn.setAttribute('aria-pressed', String(isLocked));
      lockBtn.setAttribute(
        'aria-label',
        isLocked ? `Unlock ${label}` : `Lock ${label}`
      );
      lockBtn.appendChild(createLockIcon(isLocked));
      lockBtn.addEventListener('click', () => onToggleLock(lockKey));
      row.appendChild(lockBtn);
    }

    list.appendChild(row);
  }

  return list;
}

/**
 * Renders a complete Persona object into the bento dossier cards.
 * @param {Object} persona
 * @param {{ locks?: Object, onToggleLock?: Function }} [options]
 */
export function renderPersonaDossier(persona, { locks = {}, onToggleLock } = {}) {
  const identityEl = document.getElementById('identity-content');
  const a11yEl = document.getElementById('a11y-content');
  const techEl = document.getElementById('tech-content');
  const behaviorEl = document.getElementById('behavior-content');
  const announcer = document.getElementById('status-announcer');

  if (!identityEl || !a11yEl || !techEl || !behaviorEl) return;
  const lockOpts = { locks, onToggleLock };

  // 1. Identity & Narrative Card
  identityEl.replaceChildren();
  const headerRow = document.createElement('div');
  headerRow.className = 'identity';

  const avatar = createAvatarSvg(persona);
  const titleBlock = document.createElement('div');
  titleBlock.className = 'identity__title';

  const nameHeading = document.createElement('h3');
  nameHeading.className = 'identity__name';
  nameHeading.textContent = persona.demographics.fullName;

  const roleMeta = document.createElement('p');
  roleMeta.className = 'identity__role';
  roleMeta.textContent = `${persona.demographics.occupation} · Age ${persona.demographics.age} (${persona.demographics.ageGroup}) · ${persona.demographics.nationality}`;

  titleBlock.append(nameHeading, roleMeta);
  const priorityBadge = document.createElement('div');
  priorityBadge.className = 'identity__priority';

  const priorityLabel = document.createElement('span');
  priorityLabel.className = 'identity__priority-label';
  priorityLabel.textContent = 'Top Priority';

  const priorityValue = document.createElement('span');
  priorityValue.className = 'identity__priority-value';
  priorityValue.textContent = persona.demographics.priorities?.[0] || 'Unspecified';

  priorityBadge.append(priorityLabel, priorityValue);
  headerRow.append(avatar, titleBlock, priorityBadge);

  const narrativeGroup = document.createElement('div');

  const quoteEl = document.createElement('blockquote');
  quoteEl.className = 'quote';
  quoteEl.textContent = `“${persona.narrative.quote}”`;

  const bioEl = document.createElement('p');
  bioEl.textContent = persona.narrative.bio;

  const scenarioEl = document.createElement('p');
  scenarioEl.className = 'callout';
  scenarioEl.textContent = persona.narrative.dayInTheLife;

  const demoList = renderKeyValueList(
    [
      ['Gender', persona.demographics.gender, 'demographics.gender'],
      ['Religion / Worldview', persona.demographics.religion, 'demographics.religion'],
      ['Salary Range', persona.demographics.salaryRange, 'demographics.salaryRange'],
      ['Education Level', persona.demographics.educationLevel, 'demographics.educationLevel'],
      ['Language & Locale', persona.demographics.primaryLanguage, 'demographics.primaryLanguage'],
      ['Race / Ethnicity', persona.demographics.raceEthnicity, 'demographics.raceEthnicity'],
    ],
    lockOpts
  );

  narrativeGroup.append(quoteEl, bioEl, scenarioEl);
  identityEl.append(headerRow, ...[renderHeaderLocks(lockOpts)].filter(Boolean), narrativeGroup, demoList);

  // 2. Accessibility & Cognitive Load Card
  a11yEl.replaceChildren(
    renderKeyValueList(
      [
        ['Vision', persona.accessibility.vision, 'accessibility.vision'],
        ['Hearing', persona.accessibility.hearing, 'accessibility.hearing'],
        ['Motor', persona.accessibility.motor, 'accessibility.motor'],
        ['Cognitive Load', persona.accessibility.cognitiveLoad, 'accessibility.cognitiveLoad'],
        ['Assistive Tech', persona.accessibility.assistiveTech, 'accessibility.assistiveTech'],
      ],
      lockOpts
    )
  );

  // 3. Tech Ecosystem Card
  techEl.replaceChildren(
    renderKeyValueList(
      [
        ['Tech Savviness', persona.ecosystem.techSavviness, 'ecosystem.techSavviness'],
        ['Computer Type', deviceText(persona.ecosystem.computerType, persona.ecosystem.primaryDevice === PRIMARY_COMPUTER), 'ecosystem.computerType'],
        ['Mobile Device', deviceText(persona.ecosystem.mobileDevice, persona.ecosystem.primaryDevice !== PRIMARY_COMPUTER), 'ecosystem.mobileDevice'],
        ['Connectivity', persona.ecosystem.connectivity, 'ecosystem.connectivity'],
        ['Preferred Channel', persona.ecosystem.preferredChannel, 'ecosystem.preferredChannel'],
      ],
      lockOpts
    )
  );

  // 4. Behavioral & Situational Context Card
  behaviorEl.replaceChildren(
    renderKeyValueList(
      [
        ['Job to Be Done', persona.behavioral.jtbd, 'behavioral.jtbd'],
        ['Primary Pain Point', persona.behavioral.painPoint, 'behavioral.painPoint'],
        ['Trust Posture', persona.behavioral.trustPosture, 'behavioral.trustPosture'],
        ['Adoption Trigger', persona.behavioral.adoptionTrigger, 'behavioral.adoptionTrigger'],
        ['Error Recovery Habit', persona.behavioral.errorRecovery, 'behavioral.errorRecovery'],
        ['Onboarding Patience', persona.behavioral.onboardingPatience, 'behavioral.onboardingPatience'],
        ['Commitment Caution', persona.behavioral.commitmentCaution, 'behavioral.commitmentCaution'],
        ['Notification Tolerance', persona.behavioral.notificationTolerance, 'behavioral.notificationTolerance'],
        ['Comparison Style', persona.behavioral.comparisonStyle, 'behavioral.comparisonStyle'],
        ['Household', persona.context.household, 'context.household'],
        ['Time Bandwidth', persona.context.bandwidth, 'context.bandwidth'],
        ['Interruptions', persona.context.interruptions, 'context.interruptions'],
        ['Posture & Hands', persona.context.postureHands, 'context.postureHands'],
        ['Time Pressure', persona.context.timePressure, 'context.timePressure'],
        ['Lighting & Glare', persona.context.lightingGlare, 'context.lightingGlare'],
        ['Device Privacy', persona.context.devicePrivacy, 'context.devicePrivacy'],
        ['Environment', persona.context.environment, 'context.environment'],
        ['Reading Level', persona.behavioral.readingLevel, 'behavioral.readingLevel'],
      ],
      lockOpts
    )
  );

  if (announcer) {
    announcer.textContent = `Generated persona ${persona.demographics.fullName}, ${persona.demographics.age}, ${persona.demographics.occupation}.`;
  }
}
