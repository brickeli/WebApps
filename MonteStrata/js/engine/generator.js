// js/engine/generator.js
import { createTailAwareSampler, sampleInt } from './sampler.js';
import { DISTRIBUTIONS, getConditionalWeights } from '../data/distributions.js';
import { generateName } from '../data/narratives.js';

function resolveAttribute(path, weightMap, locks, outlierFactor) {
  if (Object.hasOwn(locks, path) && locks[path] !== null && locks[path] !== undefined) {
    return locks[path];
  }
  const sampler = createTailAwareSampler(weightMap);
  return sampler.sample(outlierFactor);
}

export function generatePersona({ outlierFactor = 1.0, locks = {} } = {}) {
  const { demographics, ecosystem, behavior, situation } = DISTRIBUTIONS;

  // 1. Demographics
  const ageGroup = resolveAttribute('demographics.ageGroup', demographics.ageGroup, locks, outlierFactor);
  const age = locks['demographics.age'] ?? sampleAgeFromBracket(ageGroup);
  const gender = resolveAttribute('demographics.gender', demographics.gender, locks, outlierFactor);
  const nationality = resolveAttribute('demographics.nationality', demographics.nationality, locks, outlierFactor);
  const religion = resolveAttribute('demographics.religion', demographics.religion, locks, outlierFactor);
  const raceEthnicity = resolveAttribute(
    'demographics.raceEthnicity',
    getConditionalWeights('raceEthnicity', { nationality }),
    locks,
    outlierFactor
  );
  const primaryLanguage = resolveAttribute(
    'demographics.primaryLanguage',
    demographics.primaryLanguage,
    locks,
    outlierFactor
  );

  const occupation = resolveAttribute(
    'demographics.occupation',
    getConditionalWeights('occupation', { ageGroup }),
    locks,
    outlierFactor
  );
  const educationLevel = resolveAttribute(
    'demographics.educationLevel',
    getConditionalWeights('educationLevel', { ageGroup, occupation }),
    locks,
    outlierFactor
  );
  const salaryRange = resolveAttribute(
    'demographics.salaryRange',
    getConditionalWeights('salaryRange', { ageGroup, educationLevel, occupation }),
    locks,
    outlierFactor
  );
  const primaryPriority = resolveAttribute(
    'demographics.primaryPriority',
    getConditionalWeights('priorities', { ageGroup }),
    locks,
    outlierFactor
  );

  // 2. Ecosystem & Situational Context
  const techSavviness = resolveAttribute(
    'ecosystem.techSavviness',
    getConditionalWeights('techSavviness', { ageGroup, occupation }),
    locks,
    outlierFactor
  );
  const deviceCtx = { ageGroup, salaryRange, techSavviness, occupation };
  let computerType = resolveAttribute('ecosystem.computerType', getConditionalWeights('computerType', deviceCtx), locks, outlierFactor);
  let mobileDevice = resolveAttribute('ecosystem.mobileDevice', getConditionalWeights('mobileDevice', deviceCtx), locks, outlierFactor);
  // Everyone has at least one device; a missing one makes the other the primary.
  if (computerType === 'None' && mobileDevice === 'None') mobileDevice = 'Mid-range Smartphone / 390px';
  const primaryDevice = computerType === 'None' ? 'Mobile Device'
    : mobileDevice === 'None' ? 'Computer'
      : resolveAttribute('ecosystem.primaryDevice', getConditionalWeights('primaryDevice', deviceCtx), locks, outlierFactor);

  const household = resolveAttribute('context.household', situation.household, locks, outlierFactor);
  const bandwidth = resolveAttribute('context.bandwidth', situation.bandwidth, locks, outlierFactor);
  const environment = resolveAttribute('context.environment', situation.environment, locks, outlierFactor);
  const postureHands = resolveAttribute('context.postureHands', situation.postureHands, locks, outlierFactor);
  const devicePrivacy = resolveAttribute('context.devicePrivacy', situation.devicePrivacy, locks, outlierFactor);

  const connectivity = resolveAttribute(
    'ecosystem.connectivity',
    getConditionalWeights('connectivity', { salaryRange, nationality, environment }),
    locks,
    outlierFactor
  );

  // 3. Accessibility & Cognitive Load
  // Vision, hearing and motor are sampled independently (each from age / sex / race), so any combination can occur.
  const vision = resolveAttribute('accessibility.vision', getConditionalWeights('vision', { ageGroup, gender, raceEthnicity }), locks, outlierFactor);
  const hearing = resolveAttribute('accessibility.hearing', getConditionalWeights('hearing', { ageGroup, gender, raceEthnicity }), locks, outlierFactor);
  const motor = resolveAttribute('accessibility.motor', getConditionalWeights('motor', { ageGroup, gender, raceEthnicity }), locks, outlierFactor);
  const cognitiveLoad = resolveAttribute(
    'accessibility.cognitiveLoad',
    getConditionalWeights('cognitiveLoad', { ageGroup, gender, raceEthnicity, bandwidth, household }),
    locks,
    outlierFactor
  );
  const assistiveTech = resolveAttribute(
    'accessibility.assistiveTech',
    getConditionalWeights('assistiveTech', { ageGroup, vision, motor, techSavviness }),
    locks,
    outlierFactor
  );

  // 4. Behavioral & Conditional Situational Drivers
  const primaryPainPoint = resolveAttribute(
    'behavioral.painPoint',
    getConditionalWeights('painPoints', { vision, motor, connectivity }),
    locks,
    outlierFactor
  );
  const jtbd = resolveAttribute(
    'behavioral.jtbd',
    getConditionalWeights('jtbd', { ageGroup, techSavviness }),
    locks,
    outlierFactor
  );
  const comparisonStyle = resolveAttribute('behavioral.comparisonStyle', behavior.comparisonStyle, locks, outlierFactor);
  const readingLevel = resolveAttribute(
    'behavioral.readingLevel',
    getConditionalWeights('readingLevel', {
      educationLevel,
      cognitiveLoad,
      vision,
      primaryLanguage
    }),
    locks,
    outlierFactor
  );
  const trustPosture = resolveAttribute('behavioral.trustPosture', behavior.trustPosture, locks, outlierFactor);
  const adoptionTrigger = resolveAttribute('behavioral.adoptionTrigger', behavior.adoptionTrigger, locks, outlierFactor);
  // One or two contact channels, e.g. "SMS / Text + Email" (a lock keeps whatever combination was locked).
  const channelWeights = getConditionalWeights('preferredChannel', { ageGroup, techSavviness });
  let preferredChannel = resolveAttribute('ecosystem.preferredChannel', channelWeights, locks, outlierFactor);
  if (!Object.hasOwn(locks, 'ecosystem.preferredChannel') && Math.random() < 0.55) {
    const rest = Object.fromEntries(Object.entries(channelWeights).filter(([k]) => k !== preferredChannel));
    preferredChannel = `${preferredChannel} + ${resolveAttribute('ecosystem.preferredChannel#2', rest, {}, outlierFactor)}`;
  }
  const errorRecovery = resolveAttribute('behavioral.errorRecovery', behavior.errorRecovery, locks, outlierFactor);
  const onboardingPatience = resolveAttribute(
    'behavioral.onboardingPatience',
    behavior.onboardingPatience,
    locks,
    outlierFactor
  );
  const commitmentCaution = resolveAttribute(
    'behavioral.commitmentCaution',
    behavior.commitmentCaution,
    locks,
    outlierFactor
  );
  const notificationTolerance = resolveAttribute(
    'behavioral.notificationTolerance',
    behavior.notificationTolerance,
    locks,
    outlierFactor
  );

  const interruptions = resolveAttribute(
    'context.interruptions',
    getConditionalWeights('interruptions', { household, bandwidth, occupation }),
    locks,
    outlierFactor
  );
  const timePressure = resolveAttribute(
    'context.timePressure',
    getConditionalWeights('timePressure', { bandwidth }),
    locks,
    outlierFactor
  );
  const lightingGlare = resolveAttribute(
    'context.lightingGlare',
    getConditionalWeights('lightingGlare', { environment, bandwidth }),
    locks,
    outlierFactor
  );

  const fullName = locks['demographics.fullName'] ?? generateName();

  return {
    id: `prs_${Math.random().toString(36).slice(2, 8)}`,
    meta: {
      outlierFactor,
      lockedFields: Object.keys(locks)
    },
    demographics: {
      fullName,
      age,
      ageGroup,
      gender,
      nationality,
      religion,
      raceEthnicity,
      occupation,
      salaryRange,
      educationLevel,
      primaryLanguage,
      primaryPriority,
      priorities: [primaryPriority]
    },
    accessibility: {
      vision,
      hearing,
      motor,
      cognitiveLoad,
      assistiveTech
    },
    ecosystem: {
      techSavviness,
      computerType,
      mobileDevice,
      primaryDevice,
      connectivity,
      preferredChannel
    },
    behavioral: {
      painPoints: [primaryPainPoint],
      painPoint: primaryPainPoint,
      jtbd,
      trustPosture,
      adoptionTrigger,
      errorRecovery,
      onboardingPatience,
      commitmentCaution,
      notificationTolerance,
      comparisonStyle,
      readingLevel
    },
    context: {
      household,
      bandwidth,
      environment,
      interruptions,
      postureHands,
      timePressure,
      lightingGlare,
      devicePrivacy
    }
  };
}

function sampleAgeFromBracket(bracket) {
  const ranges = {
    '18-29': [18, 29],
    '30-49': [30, 49],
    '50-64': [50, 64],
    '65+': [65, 86]
  };
  const [min, max] = ranges[bracket] || [25, 45];
  return sampleInt(min, max);
}
