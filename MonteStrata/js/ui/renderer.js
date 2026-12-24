// js/ui/renderer.js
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
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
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
  body.setAttribute('fill', isLocked ? 'currentColor' : 'none');

  svg.append(shackle, body);
  return svg;
}

/** Initials for the avatar circle ("Tariq Lindqvist" -> "TL"). */
function initialsOf(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

/**
 * Lock chips under the persona name: Profession, Age and Location. Each chip shows the current value and toggles
 * one lock key. Age uses 'demographics.age'; the toggle handler locks the matching age group too.
 */
function renderHeaderLocks(persona, { locks = {}, onToggleLock } = {}) {
  const chips = [
    ['Profession', 'demographics.occupation', persona.demographics.occupation],
    ['Age', 'demographics.age', `Age ${persona.demographics.age} (${persona.demographics.ageGroup})`],
    ['Location', 'demographics.nationality', persona.demographics.nationality]
  ];
  const row = document.createElement('div');
  row.className = 'identity__locks';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Lock identity attributes');

  for (const [label, key, text] of chips) {
    const isLocked = Boolean(locks[key]);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip-lock';
    btn.setAttribute('aria-pressed', String(isLocked));
    btn.setAttribute('aria-label', `${isLocked ? 'Unlock' : 'Lock'} ${label.toLowerCase()}: ${text}`);
    const span = document.createElement('span');
    span.textContent = text;
    btn.append(createLockIcon(isLocked), span);
    if (typeof onToggleLock === 'function') btn.addEventListener('click', () => onToggleLock(key));
    else btn.disabled = true;
    row.appendChild(btn);
  }
  return row;
}

function renderKeyValueList(entries, { locks = {}, onToggleLock, single = false } = {}) {
  const list = document.createElement('dl');
  list.className = single ? 'meta meta--single' : 'meta';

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
    row.dataset.locked = String(Boolean(lockKey && locks[lockKey]));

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

  // 1. Identity & Narrative card: avatar + name + lock chips, then Narrative beside Demographics
  identityEl.replaceChildren();
  const headerRow = document.createElement('div');
  headerRow.className = 'identity';

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.setAttribute('role', 'img');
  avatar.setAttribute('aria-label', `Avatar with initials ${initialsOf(persona.demographics.fullName)}`);
  avatar.textContent = initialsOf(persona.demographics.fullName);

  const titleBlock = document.createElement('div');
  titleBlock.className = 'identity__title';
  const nameHeading = document.createElement('h3');
  nameHeading.className = 'identity__name';
  nameHeading.textContent = persona.demographics.fullName;
  titleBlock.append(nameHeading, renderHeaderLocks(persona, lockOpts));
  headerRow.append(avatar, titleBlock);

  const narrative = document.createElement('div');
  narrative.className = 'identity__narrative';
  const narrativeHeading = document.createElement('h3');
  narrativeHeading.className = 'section-title';
  narrativeHeading.textContent = 'Narrative';
  const bioEl = document.createElement('p');
  bioEl.textContent = persona.narrative.bio;
  const quoteEl = document.createElement('blockquote');
  quoteEl.className = 'quote';
  quoteEl.textContent = `“${persona.narrative.quote}”`;
  const scenarioEl = document.createElement('p');
  scenarioEl.textContent = persona.narrative.dayInTheLife;
  narrative.append(narrativeHeading, bioEl, quoteEl, scenarioEl);

  const demographics = document.createElement('div');
  demographics.className = 'identity__demographics';
  const demoHeading = document.createElement('h3');
  demoHeading.className = 'section-title';
  demoHeading.textContent = 'Demographics';
  demographics.append(
    demoHeading,
    renderKeyValueList(
      [
        ['Top priority', persona.demographics.priorities?.[0], 'demographics.primaryPriority'],
        ['Gender', persona.demographics.gender, 'demographics.gender'],
        ['Religion / worldview', persona.demographics.religion, 'demographics.religion'],
        ['Salary range', persona.demographics.salaryRange, 'demographics.salaryRange'],
        ['Education level', persona.demographics.educationLevel, 'demographics.educationLevel'],
        ['Language and locale', persona.demographics.primaryLanguage, 'demographics.primaryLanguage'],
        ['Race / ethnicity', persona.demographics.raceEthnicity, 'demographics.raceEthnicity'],
      ],
      { ...lockOpts, single: true }
    )
  );

  const body = document.createElement('div');
  body.className = 'identity__body';
  body.append(narrative, demographics);
  identityEl.append(headerRow, body);

  // 2. Accessibility & Cognitive Load Card
  a11yEl.replaceChildren(
    renderKeyValueList(
      [
        ['Vision', persona.accessibility.vision, 'accessibility.vision'],
        ['Hearing', persona.accessibility.hearing, 'accessibility.hearing'],
        ['Motor', persona.accessibility.motor, 'accessibility.motor'],
        ['Cognitive load', persona.accessibility.cognitiveLoad, 'accessibility.cognitiveLoad'],
        ['Assistive tech', persona.accessibility.assistiveTech, 'accessibility.assistiveTech'],
      ],
      lockOpts
    )
  );

  // 3. Tech Ecosystem Card
  techEl.replaceChildren(
    renderKeyValueList(
      [
        ['Tech savviness', persona.ecosystem.techSavviness, 'ecosystem.techSavviness'],
        ['Computer type', deviceText(persona.ecosystem.computerType, persona.ecosystem.primaryDevice === PRIMARY_COMPUTER), 'ecosystem.computerType'],
        ['Mobile device', deviceText(persona.ecosystem.mobileDevice, persona.ecosystem.primaryDevice !== PRIMARY_COMPUTER), 'ecosystem.mobileDevice'],
        ['Connectivity', persona.ecosystem.connectivity, 'ecosystem.connectivity'],
        ['Preferred channel', persona.ecosystem.preferredChannel, 'ecosystem.preferredChannel'],
      ],
      lockOpts
    )
  );

  // 4. Behavioral & Situational Context card, in three groups
  const B = persona.behavioral;
  const C = persona.context;
  const groups = [
    ['Goals and motivation', [
      ['Job to be done', B.jtbd, 'behavioral.jtbd'],
      ['Primary pain point', B.painPoint, 'behavioral.painPoint'],
      ['Adoption trigger', B.adoptionTrigger, 'behavioral.adoptionTrigger'],
      ['Onboarding patience', B.onboardingPatience, 'behavioral.onboardingPatience'],
      ['Time pressure', C.timePressure, 'context.timePressure'],
    ]],
    ['Trust and decision style', [
      ['Commitment caution', B.commitmentCaution, 'behavioral.commitmentCaution'],
      ['Trust posture', B.trustPosture, 'behavioral.trustPosture'],
      ['Comparison style', B.comparisonStyle, 'behavioral.comparisonStyle'],
      ['Error recovery habit', B.errorRecovery, 'behavioral.errorRecovery'],
      ['Notification tolerance', B.notificationTolerance, 'behavioral.notificationTolerance'],
    ]],
    ['Context and environment', [
      ['Posture and hands', C.postureHands, 'context.postureHands'],
      ['Lighting and glare', C.lightingGlare, 'context.lightingGlare'],
      ['Household', C.household, 'context.household'],
      ['Device privacy', C.devicePrivacy, 'context.devicePrivacy'],
      ['Time bandwidth', C.bandwidth, 'context.bandwidth'],
      ['Environment', C.environment, 'context.environment'],
      ['Interruptions', C.interruptions, 'context.interruptions'],
      ['Reading level', B.readingLevel, 'behavioral.readingLevel'],
    ]],
  ];
  behaviorEl.replaceChildren(
    ...groups.map(([title, entries]) => {
      const group = document.createElement('div');
      group.className = 'behavior-group';
      const h = document.createElement('h3');
      h.className = 'group-title';
      h.textContent = title;
      group.append(h, renderKeyValueList(entries, lockOpts));
      return group;
    })
  );

  if (announcer) {
    announcer.textContent = `Generated persona ${persona.demographics.fullName}, ${persona.demographics.age}, ${persona.demographics.occupation}.`;
  }
}
