// js/ui/renderer.js
import { createAvatarSvg } from './avatar.js';

function createFieldRow(label, value) {
  const item = document.createElement('div');
  item.className = 'meta-item';

  const dt = document.createElement('dt');
  dt.textContent = label;

  const dd = document.createElement('dd');
  dd.textContent = value || 'Unspecified';

  item.append(dt, dd);
  return item;
}

function renderKeyValueList(entries) {
  const dl = document.createElement('dl');
  dl.className = 'meta-list';

  for (const [label, value] of entries) {
    dl.appendChild(createFieldRow(label, value));
  }
  return dl;
}

/**
 * Renders a complete Persona object into the bento dossier cards.
 * @param {Object} persona
 */
export function renderPersonaDossier(persona) {
  const identityEl = document.getElementById('identity-content');
  const a11yEl = document.getElementById('a11y-content');
  const techEl = document.getElementById('tech-content');
  const behaviorEl = document.getElementById('behavior-content');
  const announcer = document.getElementById('status-announcer');

  if (!identityEl || !a11yEl || !techEl || !behaviorEl) return;

  // 1. Identity & Narrative Card
  identityEl.replaceChildren();
  const headerRow = document.createElement('div');
  headerRow.className = 'identity-header';

  const avatar = createAvatarSvg(persona);
  const titleBlock = document.createElement('div');
  titleBlock.className = 'identity-title-block';

  const nameHeading = document.createElement('h3');
  nameHeading.className = 'persona-name';
  nameHeading.textContent = persona.demographics.fullName;

  const roleMeta = document.createElement('p');
  roleMeta.className = 'persona-role';
  roleMeta.textContent = `${persona.demographics.occupation} · Age ${persona.demographics.age} (${persona.demographics.ageGroup}) · ${persona.demographics.nationality}`;

  titleBlock.append(nameHeading, roleMeta);
  const priorityBadge = document.createElement('div');
  priorityBadge.className = 'identity-priority';

  const priorityLabel = document.createElement('span');
  priorityLabel.className = 'identity-priority-label';
  priorityLabel.textContent = 'Top Priority';

  const priorityValue = document.createElement('span');
  priorityValue.className = 'identity-priority-value';
  priorityValue.textContent = persona.demographics.priorities?.[0] || 'Unspecified';

  priorityBadge.append(priorityLabel, priorityValue);
  headerRow.append(avatar, titleBlock, priorityBadge);

  const quoteEl = document.createElement('blockquote');
  quoteEl.className = 'persona-quote';
  quoteEl.textContent = `“${persona.narrative.quote}”`;

  const bioEl = document.createElement('p');
  bioEl.textContent = persona.narrative.bio;

  const scenarioEl = document.createElement('p');
  scenarioEl.className = 'scenario-text';
  scenarioEl.textContent = persona.narrative.dayInTheLife;

  const demoList = renderKeyValueList([
    ['Gender', persona.demographics.gender],
    ['Religion / Worldview', persona.demographics.religion],
    ['Salary Range', persona.demographics.salaryRange],
    ['Education Level', persona.demographics.educationLevel],
    ['Language & Locale', persona.demographics.primaryLanguage],
    ['Race / Ethnicity', persona.demographics.raceEthnicity],
  ]);

  identityEl.append(headerRow, quoteEl, bioEl, scenarioEl, demoList);

  // 2. Accessibility & Cognitive Load Card
  a11yEl.replaceChildren(
    renderKeyValueList([
      ['Sensory & Motor', persona.accessibility.sensoryMotor],
      ['Cognitive Load', persona.accessibility.cognitiveLoad],
      ['Assistive Tech', persona.accessibility.assistiveTech]
    ])
  );

  // 3. Tech Ecosystem Card
  techEl.replaceChildren(
    renderKeyValueList([
      ['Tech Savviness', persona.ecosystem.techSavviness],
      ['Hardware & OS', persona.ecosystem.hardwareOS],
      ['Connectivity', persona.ecosystem.connectivity],
      ['Preferred Channel', persona.behavioral.preferredChannel]
    ])
  );

  // 4. Behavioral & Situational Context Card
  behaviorEl.replaceChildren(
    renderKeyValueList([
      ['Job to Be Done', persona.behavioral.jtbd],
      ['Primary Pain Point', persona.behavioral.painPoint],
      ['Trust Posture', persona.behavioral.trustPosture],
      ['Adoption Trigger', persona.behavioral.adoptionTrigger],
      ['Error Recovery Habit', persona.behavioral.errorRecovery],
      ['Onboarding Patience', persona.behavioral.onboardingPatience],
      ['Commitment Caution', persona.behavioral.commitmentCaution],
      ['Notification Tolerance', persona.behavioral.notificationTolerance],
      ['Comparison Style', persona.behavioral.comparisonStyle],
      ['Household', persona.context.household],
      ['Time Bandwidth', persona.context.bandwidth],
      ['Interruptions', persona.context.interruptions],
      ['Posture & Hands', persona.context.postureHands],
      ['Time Pressure', persona.context.timePressure],
      ['Lighting & Glare', persona.context.lightingGlare],
      ['Device Privacy', persona.context.devicePrivacy],
      ['Environment', persona.context.environment],
      ['Reading Level', persona.behavioral.readingLevel]
    ])
  );

  if (announcer) {
    announcer.textContent = `Generated persona ${persona.demographics.fullName}, ${persona.demographics.age}, ${persona.demographics.occupation}.`;
  }
}
