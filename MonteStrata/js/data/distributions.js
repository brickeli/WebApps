// js/data/distributions.js
/**
 * Base & Conditional Probability Weight Tables
 * Grouped by domain to match the persona & Monte Carlo architecture.
 * Values represent relative weights (normalized dynamically by WeightedSampler).
 */

export const DISTRIBUTIONS = {
  demographics: {
    ageGroup: {
      '30-49': 38,
      '18-29': 27,
      '50-64': 22,
      '65+': 13
    },
    gender: {
      'Woman': 49,
      'Man': 47,
      'Non-binary': 3,
      'Self-described': 1
    },
    nationality: {
      // North America
      'United States': 36,
      'Canada': 8,
      'Mexico': 5,
      // Europe
      'United Kingdom': 8,
      'Germany': 5,
      'France': 4,
      'Spain': 3,
      'Poland': 2,
      // Asia
      'India': 6,
      'Japan': 4,
      'South Korea': 3,
      'Philippines': 3,
      // Latin America & Caribbean
      'Brazil': 4,
      'Colombia': 2,
      'Jamaica': 1,
      // Middle East & North Africa
      'Egypt': 2,
      'United Arab Emirates': 1,
      // Sub-Saharan Africa
      'Nigeria': 2,
      'Kenya': 1,
      // Oceania
      'Australia': 2
    },
    primaryLanguage: {
      'English (US / UK)': 62,
      'Spanish (Bilingual / Primary)': 14,
      'Mandarin / Cantonese': 6,
      'Hindi / South Asian Languages': 6,
      'French / German': 6,
      'Arabic (RTL layout context)': 6
    },
    religion: {
      'Secular / Non-religious': 36,
      'Christian': 34,
      'Muslim': 12,
      'Hindu': 7,
      'Jewish': 4,
      'Buddhist': 4,
      'Other / Spiritual': 3
    },
    priorities: {
      'Career advancement': 24,
      'Financial stability & savings': 26,
      'Work-life balance & flexibility': 22,
      'Family & caregiving': 16,
      'Creative expression & side projects': 12
    },
    raceEthnicity: {
      'White / European heritage': 36,
      'Asian / Asian diaspora': 24,
      'Hispanic / Latino / Latina / Latine': 16,
      'Black / African / Afro-Caribbean': 15,
      'Middle Eastern / North African (MENA)': 5,
      'Indigenous / Multiracial / Other': 4
    }
  },

  personality: {
    oceanRanges: {
      openness: { min: 0.2, max: 0.95 },
      conscientiousness: { min: 0.25, max: 0.95 },
      extraversion: { min: 0.15, max: 0.9 },
      agreeableness: { min: 0.25, max: 0.95 },
      neuroticism: { min: 0.1, max: 0.85 }
    }
  },


  accessibility: {
    // vision, hearing, motor and cognitiveLoad are sampled from DISABILITY_2022 (see visionWeights / hearingWeights / motorWeights / cognitiveLoadWeights)
    assistiveTechBaseline: {
      'None (standard input)': 76,
      'Browser zoom (125%–150%)': 14,
      'Keyboard shortcuts / reduced motion': 10
    }
  },

  behavior: {
    painPoints: {
      'Unclear navigation & hidden controls': 24,
      'Session timeouts & forced re-logins': 20,
      'Low-contrast text & cramped tap targets': 18,
      'Aggressive popups & dark patterns': 20,
      'Slow loading on cellular data': 18
    },
    trustPosture: {
      'Cautious & privacy-conscious': 34,
      'Pragmatic (trusts known brands)': 42,
      'Convenience-first (fast opt-ins)': 24
    },
    adoptionTrigger: {
      'Peer or team recommendation': 32,
      'Clear ROI or time savings': 28,
      'Frictionless free trial / guest flow': 24,
      'Mandatory workplace / org rollout': 16
    },
    errorRecovery: {
      'Hits Back and re-reads carefully': 34,
      'Inspects inline error messages and retries': 30,
      'Refreshes or re-clicks rapidly when stalled': 20,
      'Abandons the flow immediately on error': 16
    },
    onboardingPatience: {
      'Skips tours completely and pokes around': 38,
      'Skims quick tooltips when needed': 30,
      'Reads step-by-step instructions upfront': 18,
      'Gives up when setup feels too long': 14
    },
    commitmentCaution: {
      'Triple-checks totals and terms before confirming': 34,
      'Reviews summary briefly before submitting': 42,
      'Rushes through confirmations to finish fast': 24
    },
    notificationTolerance: {
      'Mutes or batches non-urgent alerts': 40,
      'Acts on push/SMS alerts right away': 32,
      'Frustrated by repeat reminders and prompts': 28
    },
    comparisonStyle: {
      'Compares options side by side across tabs': 36,
      'Picks the first clear option that fits': 38,
      'Sticks to a familiar default option': 26
    },
    readingLevelBaseline: {
      'Plain / Everyday language': 30,
      'Standard conversational': 42,
      'Short-snippet / Skim-first': 16,
      'Technical / Academic jargon-heavy': 12
    }
  },

  situation: {
    household: {
      'Lives with partner / spouse': 32,
      'Lives alone': 26,
      'Parent / caregiver in household': 26,
      'Roommates / shared housing': 16
    },
    bandwidth: {
      'Short mobile bursts (2–5 min between tasks)': 36,
      'Focused desktop blocks (20–45 min)': 34,
      'Late-evening / low-energy wind-down': 18,
      'Interrupted / multitasking shifts': 12
    },
    environment: {
      'Home office or quiet room': 38,
      'Busy workplace / shared desk': 26,
      'Commuting / transit': 20,
      'Outdoors / bright glare': 16
    },
    postureHands: {
      'Seated at desk with two hands free': 42,
      'One-handed mobile use (holding bag/item)': 26,
      'Standing or walking in transit': 18,
      'Reclined / low-energy evening posture': 14
    },
    devicePrivacy: {
      'Personal private device & space': 64,
      'Shared household device / living space': 22,
      'Shared workplace / public-facing screen': 14
    }
  }
};

/**
 * CDC Disability and Health Data System (DHDS), 2022 (BRFSS), US adults 18+.
 * Source file: 2022 disability estimates CSV supplied with the project. Values are percentages.
 *  - age rows are crude prevalence by age group
 *  - sex and race/ethnicity rows are AGE-ADJUSTED prevalence, so they are used only as ratios against the
 *    overall age-adjusted rate (see disabilityRates) and never multiplied onto a crude rate directly.
 * Types: vision, hearing, mobility (serious difficulty walking/climbing stairs), cognitive (serious difficulty
 * concentrating, remembering or making decisions). Self-care and independent-living disability are subsets of
 * these and are not modelled separately.
 */
export const DISABILITY_2022 = {
  overall: { any: 28.7, vision: 5.5, hearing: 6.2, mobility: 12.2, cognitive: 13.9 },
  age: {
    '18-44': { any: 23.6, vision: 4.0, hearing: 2.9, mobility: 4.7, cognitive: 16.2 },
    '45-64': { any: 29.1, vision: 6.7, hearing: 6.2, mobility: 16.8, cognitive: 11.7 },
    '65+': { any: 43.9, vision: 8.2, hearing: 16.4, mobility: 27.5, cognitive: 10.4 }
  },
  sex: {
    'Male': { any: 26.7, vision: 5.0, hearing: 7.7, mobility: 10.6, cognitive: 12.3 },
    'Female': { any: 30.6, vision: 6.0, hearing: 4.9, mobility: 13.7, cognitive: 15.5 }
  },
  race: {
    'White, non-Hispanic': { any: 27.4, vision: 4.0, hearing: 6.2, mobility: 10.9, cognitive: 13.7 },
    'Black, non-Hispanic': { any: 30.6, vision: 7.6, hearing: 4.8, mobility: 16.0, cognitive: 13.7 },
    'Hispanic': { any: 33.4, vision: 9.4, hearing: 6.5, mobility: 15.3, cognitive: 15.9 },
    'Asian, non-Hispanic': { any: 18.1, vision: 3.9, hearing: 3.7, mobility: 6.5, cognitive: 7.3 },
    'Native Hawaiian or Other Pacific Islander, non-Hispanic': { any: 31.6, vision: 8.6, hearing: 7.7, mobility: 13.2, cognitive: 17.1 },
    'American Indian or Alaska Native, non-Hispanic': { any: 38.7, vision: 7.5, hearing: 10.2, mobility: 18.4, cognitive: 21.6 },
    'Other / Multirace, non-Hispanic': { any: 38.7, vision: 7.9, hearing: 8.1, mobility: 17.2, cognitive: 21.2 }
  }
};

// --- Accessibility sampling driven by the CDC 2022 file above -------------------------------------------------
const CDC_AGE_BAND = { '18-29': '18-44', '30-49': '18-44', '50-64': '45-64', '65+': '65+' };
const CDC_SEX = { Man: 'Male', Woman: 'Female' };
const CDC_RACE = {
  'White / European heritage': ['White, non-Hispanic'],
  'Middle Eastern / North African (MENA)': ['White, non-Hispanic'], // US federal standards classify MENA as White
  'Asian / Asian diaspora': ['Asian, non-Hispanic'],
  'Hispanic / Latino / Latina / Latine': ['Hispanic'],
  'Black / African / Afro-Caribbean': ['Black, non-Hispanic'],
  'Indigenous / Multiracial / Other': ['American Indian or Alaska Native, non-Hispanic', 'Other / Multirace, non-Hispanic']
};
const DISABILITY_TYPES = ['vision', 'hearing', 'mobility', 'cognitive'];
const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Percent of adults with each disability type for a persona's age band, scaled by sex and race/ethnicity.
 *  - Age drives the base rate (crude prevalence).
 *  - Sex and race/ethnicity multiply it by (group rate / overall rate), both age-adjusted, clamped to 0.4x-1.8x.
 *  - An overlap factor (any disability / sum of the four types) keeps people with several types from being
 *    counted once per type, so the total tracks the "any disability" rate.
 * Unknown age, sex or race values fall back to neutral (1.0x). The CDC file is US data and is applied to all
 * personas as an approximation.
 */
export function disabilityRates({ ageGroup, gender, raceEthnicity } = {}) {
  const age = DISABILITY_2022.age[CDC_AGE_BAND[ageGroup] ?? '18-44'];
  const overlap = age.any / DISABILITY_TYPES.reduce((sum, type) => sum + age[type], 0);
  const sex = DISABILITY_2022.sex[CDC_SEX[gender]];
  const races = (CDC_RACE[raceEthnicity] || []).map((k) => DISABILITY_2022.race[k]);
  const rates = {};
  for (const type of DISABILITY_TYPES) {
    const sexRatio = sex ? sex[type] / DISABILITY_2022.overall[type] : 1;
    const raceRatio = races.length
      ? races.reduce((sum, r) => sum + r[type], 0) / races.length / DISABILITY_2022.overall[type]
      : 1;
    const scale = Math.min(1.8, Math.max(0.4, sexRatio * raceRatio));
    rates[type] = round1(age[type] * overlap * scale);
  }
  return rates;
}

// Vision, hearing and motor are three independent traits: each is sampled on its own from age / sex / race,
// so one persona can have any combination (e.g. presbyopia AND a tremor, or neither).
const NONE = 'None (baseline)';
const noneShare = (w) => round1(Math.max(5, 100 - Object.values(w).reduce((sum, x) => sum + x, 0)));

function visionWeights(ctx) {
  const r = disabilityRates(ctx);
  const w = {};
  w['Low vision / contrast sensitivity'] = r.vision; // CDC 2022: blind or serious difficulty seeing
  // Not in the CDC file: presbyopia onset (near-focus loss) by age, estimated; red-green colour-vision deficiency
  // is about 8% of men and 0.5% of women (general epidemiology).
  w['Presbyopia (needs larger type)'] = { '18-29': 1, '30-49': 7, '50-64': 30, '65+': 32 }[ctx.ageGroup] ?? 7;
  w['Deuteranopia (red-green CVD)'] = ctx.gender === 'Man' ? 8 : ctx.gender === 'Woman' ? 0.5 : 4.3;
  w[NONE] = noneShare(w);
  return w;
}

function hearingWeights(ctx) {
  const r = disabilityRates(ctx);
  const w = { 'Hearing / auditory fatigue': r.hearing }; // CDC 2022: deaf or serious difficulty hearing
  w[NONE] = noneShare(w);
  return w;
}

function motorWeights(ctx) {
  const r = disabilityRates(ctx);
  const byAge = (v) => v[ctx.ageGroup] ?? v['30-49'];
  const w = {};
  w['Limited mobility / reduced dexterity'] = r.mobility; // CDC 2022: serious difficulty walking or climbing stairs
  // Not in the CDC file: functional and situational motor labels, estimated by age.
  w['Mild tremor'] = byAge({ '18-29': 0.5, '30-49': 1.5, '50-64': 4, '65+': 12 });
  w['RSI / wrist strain'] = byAge({ '18-29': 4, '30-49': 8, '50-64': 12, '65+': 6 });
  w['Temporary strain / one-handed use'] = byAge({ '18-29': 14, '30-49': 14, '50-64': 6, '65+': 4 });
  w[NONE] = noneShare(w);
  return w;
}

// ---- Tech ecosystem: devices (each label carries its screen width) and contact channels ------------------------------
const lowIncomeCtx = (ctx) => ctx.salaryRange === 'Under $25,000' || ctx.salaryRange === '$25,000 – $44,999';
const highIncomeCtx = (ctx) => ['$95,000+', '$95,000 – $139,999', '$140,000+'].includes(ctx.salaryRange);
const scale = (w, key, f) => { if (key in w) w[key] *= f; };

function computerWeights(ctx) {
  const w = lowIncomeCtx(ctx)
    ? { 'Dual-Monitor Desktop / 2560px': 0.5, 'Desktop / 1920px': 9, '15" Laptop / 1440px': 8, '13" Laptop / 1280px': 14, 'Budget Laptop / 1366px': 28, None: 40 }
    : highIncomeCtx(ctx)
      ? { 'Dual-Monitor Desktop / 2560px': 15, 'Desktop / 1920px': 22, '15" Laptop / 1440px': 29, '13" Laptop / 1280px': 22, 'Budget Laptop / 1366px': 3, None: 6 }
      : { 'Dual-Monitor Desktop / 2560px': 6, 'Desktop / 1920px': 18, '15" Laptop / 1440px': 26, '13" Laptop / 1280px': 22, 'Budget Laptop / 1366px': 14, None: 14 };
  if (ctx.techSavviness === 'Power User') { ['Dual-Monitor Desktop / 2560px', 'Desktop / 1920px'].forEach((k) => scale(w, k, 1.6)); scale(w, 'None', 0.25); }
  if (ctx.techSavviness === 'Methodical / Cautious') scale(w, 'None', 1.2);
  if (ctx.ageGroup === '18-29') { scale(w, 'None', 1.4); scale(w, 'Dual-Monitor Desktop / 2560px', 0.6); }
  if (ctx.ageGroup === '65+') { scale(w, 'Desktop / 1920px', 1.3); scale(w, 'None', 1.3); scale(w, 'Dual-Monitor Desktop / 2560px', 0.3); }
  return w;
}

function mobileWeights(ctx) {
  const w = lowIncomeCtx(ctx)
    ? { 'Flagship Smartphone / 430px': 3, 'Mid-range Smartphone / 390px': 30, 'Budget Smartphone / 360px': 36, 'Small Budget Smartphone / 320px': 15, 'Tablet / 820px': 7, 'Large Tablet / 1024px': 2, None: 4 }
    : highIncomeCtx(ctx)
      ? { 'Flagship Smartphone / 430px': 52, 'Mid-range Smartphone / 390px': 28, 'Budget Smartphone / 360px': 2, 'Small Budget Smartphone / 320px': 0.5, 'Tablet / 820px': 11, 'Large Tablet / 1024px': 5, None: 1.5 }
      : { 'Flagship Smartphone / 430px': 22, 'Mid-range Smartphone / 390px': 42, 'Budget Smartphone / 360px': 12, 'Small Budget Smartphone / 320px': 3, 'Tablet / 820px': 12, 'Large Tablet / 1024px': 4, None: 5 };
  if (ctx.ageGroup === '65+') { scale(w, 'Tablet / 820px', 1.8); scale(w, 'Large Tablet / 1024px', 2.4); scale(w, 'None', 3); }
  if (ctx.ageGroup === '18-29') { scale(w, 'None', 0.2); scale(w, 'Tablet / 820px', 0.6); scale(w, 'Large Tablet / 1024px', 0.5); }
  return w;
}

/** Which of the two the person mostly uses. Chosen after both devices are known (a missing one forces the other). */
function primaryDeviceWeights(ctx) {
  let computer = { '18-29': 28, '30-49': 48, '50-64': 58, '65+': 62 }[ctx.ageGroup] ?? 48;
  if (lowIncomeCtx(ctx)) computer -= 15;
  if (highIncomeCtx(ctx)) computer += 8;
  if (ctx.techSavviness === 'Power User') computer += 18;
  if (ctx.techSavviness === 'Methodical / Cautious') computer += 6;
  if (['Developer', 'Engineer', 'Analyst', 'Accountant', 'Manager', 'Legal', 'Administrator'].some((k) => (ctx.occupation || '').includes(k))) computer += 12;
  computer = Math.min(92, Math.max(8, computer));
  return { Computer: computer, 'Mobile Device': 100 - computer };
}

/** One or two contact channels are drawn from these (see generator.js). */
function channelWeights(ctx) {
  const w = {
    '18-29': { 'SMS / Text': 32, Email: 22, 'Push Notifications': 32, 'Postal Mail': 2 },
    '30-49': { 'SMS / Text': 28, Email: 34, 'Push Notifications': 25, 'Postal Mail': 5 },
    '50-64': { 'SMS / Text': 26, Email: 40, 'Push Notifications': 13, 'Postal Mail': 15 },
    '65+': { 'SMS / Text': 27, Email: 33, 'Push Notifications': 7, 'Postal Mail': 28 }
  }[ctx.ageGroup] || { 'SMS / Text': 28, Email: 34, 'Push Notifications': 25, 'Postal Mail': 8 };
  const out = { ...w };
  if (ctx.techSavviness === 'Power User') { scale(out, 'Push Notifications', 1.3); scale(out, 'Postal Mail', 0.4); }
  if (ctx.techSavviness === 'Methodical / Cautious') { scale(out, 'Postal Mail', 1.6); scale(out, 'Push Notifications', 0.7); }
  return out;
}

function cognitiveLoadWeights(ctx) {
  const r = disabilityRates(ctx);
  // The CDC cognitive item (concentrating, remembering, deciding) is split across the two disability-linked
  // labels in the ratio the earlier model used (ADHD 18 : dyslexia 16).
  const situational =
    ctx.bandwidth === 'Interrupted / multitasking shifts' || ctx.household === 'Parent / caregiver in household' ? 44 : 18;
  const adhd = round1((r.cognitive * 18) / 34);
  const dyslexia = round1(r.cognitive - adhd);
  const steady = round1(Math.max(5, 100 - situational - r.cognitive));
  return {
    [situational > 18 ? 'Steady focus when unhurried' : 'Steady focus; prefers clear hierarchy']: steady,
    'ADHD / task-switching friction': adhd,
    'Dyslexia / dense-text fatigue': dyslexia,
    'High situational distraction; short attention span': situational
  };
}

/**
 * Returns a weight map conditioned on upstream sampled traits.
 */
export function getConditionalWeights(node, context = {}) {
  switch (node) {
    // --- Demographics ---
    case 'occupation': {
      if (context.ageGroup === '65+') {
        return {
          'Retired Specialist': 24,
          'Retired Educator': 10,
          'Retired Healthcare Professional': 9,
          'Retired Administrator': 9,
          'Retired Tradesperson': 8,
          'Part-time Consultant': 10,
          'Volunteer / Community Coordinator': 10,
          'Small Business Advisor': 6,
          'Seasonal / Part-time Retail': 5,
          'Full-time Caregiver': 5,
          'Homemaker': 4
        };
      }
      if (context.ageGroup === '18-29') {
        return {
          'Retail / Service Specialist': 16,
          'Graduate / Trade Student': 14,
          'Junior Designer / Developer': 12,
          'Operations / Support Associate': 11,
          'Freelance Creator': 9,
          'Food Service / Hospitality Staff': 9,
          'Customer Support Agent': 8,
          'Warehouse / Delivery Associate': 7,
          'Healthcare Assistant / EMT': 5,
          'Sales Associate': 5,
          'Apprentice / Skilled Trades Trainee': 4
        };
      }
      if (context.ageGroup === '50-64') {
        return {
          'Product / Project Manager': 11,
          'Operations / Field Supervisor': 11,
          'Financial / Administrative Analyst': 10,
          'Educator / Trainer': 10,
          'Healthcare / Lab Technician': 8,
          'Registered Nurse / Clinical Staff': 8,
          'Skilled Trades / Construction': 8,
          'Small Business Owner': 7,
          'Government / Public Sector Administrator': 7,
          'Sales / Account Representative': 6,
          'Software Engineer / Developer': 5,
          'Legal / Compliance Specialist': 4,
          'Warehouse / Logistics Associate': 3,
          'Customer Support Agent': 2
        };
      }
      // 30-49
      return {
        'Product / Project Manager': 11,
        'Software Engineer / Developer': 10,
        'Financial / Administrative Analyst': 10,
        'Operations / Field Supervisor': 9,
        'Educator / Trainer': 8,
        'Healthcare / Lab Technician': 8,
        'Registered Nurse / Clinical Staff': 7,
        'Sales / Account Representative': 7,
        'Skilled Trades / Construction': 6,
        'Customer Support Agent': 5,
        'Small Business Owner': 5,
        'Warehouse / Logistics Associate': 4,
        'Government / Public Sector Administrator': 4,
        'Legal / Compliance Specialist': 3,
        'Marketing / Communications Specialist': 3
      };
    }

    case 'salaryRange': {
      const occ = context.occupation || '';
      const hasGradOrBachelors =
        context.educationLevel?.includes("Bachelor's") ||
        context.educationLevel?.includes("Master's / Doctorate");
      const professional = ['Manager', 'Analyst', 'Developer', 'Engineer', 'Legal', 'Nurse'].some((k) => occ.includes(k));
      const hourly = ['Retail', 'Food Service', 'Warehouse', 'Customer Support', 'Sales Associate', 'Delivery', 'Assistant'].some((k) => occ.includes(k));

      if (occ.includes('Retired') || occ.includes('Homemaker') || occ.includes('Caregiver') || occ.includes('Volunteer')) {
        return {
          'Under $25,000': 26,
          '$25,000 – $44,999': 34,
          '$45,000 – $64,999': 24,
          '$65,000 – $94,999': 12,
          '$95,000+': 4
        };
      }
      if (context.ageGroup === '18-29' || occ.includes('Student') || occ.includes('Apprentice') || hourly) {
        return {
          'Under $25,000': context.ageGroup === '18-29' ? 12 : 6,
          '$25,000 – $44,999': 44,
          '$45,000 – $64,999': 30,
          '$65,000 – $94,999': 11,
          '$95,000+': 3
        };
      }
      if (hasGradOrBachelors && professional) {
        return context.ageGroup === '50-64'
          ? {
              '$45,000 – $64,999': 10,
              '$65,000 – $94,999': 32,
              '$95,000 – $139,999': 36,
              '$140,000+': 22
            }
          : {
              '$45,000 – $64,999': 16,
              '$65,000 – $94,999': 38,
              '$95,000 – $139,999': 32,
              '$140,000+': 14
            };
      }
      return {
        'Under $25,000': 14,
        '$25,000 – $44,999': 28,
        '$45,000 – $64,999': 34,
        '$65,000 – $94,999': 18,
        '$95,000+': 6
      };
    }

    case 'educationLevel': {
      const occ = context.occupation || '';
      if (context.ageGroup === '18-29') {
        return {
          'Some college / In progress': 34,
          'High school / GED': 28,
          "Bachelor's degree": 28,
          'Trade / Technical certification': 6,
          "Master's / Doctorate": 4
        };
      }
      if (['Engineer', 'Manager', 'Analyst', 'Legal', 'Developer'].some((k) => occ.includes(k))) {
        return {
          "Bachelor's degree": 54,
          "Master's / Doctorate": 28,
          'Some college / Associate degree': 12,
          'Trade / Technical certification': 6
        };
      }
      if (['Nurse', 'Educator', 'Healthcare', 'Lab Technician', 'Government'].some((k) => occ.includes(k))) {
        return {
          "Bachelor's degree": 42,
          "Master's / Doctorate": 20,
          'Some college / Associate degree': 26,
          'Trade / Technical certification': 8,
          'High school / GED': 4
        };
      }
      if (['Skilled Trades', 'Warehouse', 'Delivery', 'Food Service', 'Customer Support', 'Tradesperson'].some((k) => occ.includes(k))) {
        return {
          'High school / GED': 44,
          'Trade / Technical certification': 24,
          'Some college / Associate degree': 22,
          "Bachelor's degree": 9,
          "Master's / Doctorate": 1
        };
      }
      if (context.ageGroup === '65+') {
        return {
          'High school / GED': 32,
          'Some college / Associate degree': 24,
          "Bachelor's degree": 22,
          'Trade / Technical certification': 10,
          "Master's / Doctorate": 12
        };
      }
      return {
        "Bachelor's degree": 32,
        'High school / GED': 26,
        'Some college / Associate degree': 22,
        'Trade / Technical certification': 10,
        "Master's / Doctorate": 10
      };
    }

    case 'raceEthnicity': {
      const nat = (context.nationality || '').toLowerCase();

      if (
        ['japan', 'china', 'south korea', 'india', 'vietnam', 'philippines', 'indonesia', 'thailand'].some((k) =>
          nat.includes(k)
        )
      ) {
        return {
          'Asian / Asian diaspora': 86,
          'Indigenous / Multiracial / Other': 6,
          'White / European heritage': 3,
          'Middle Eastern / North African (MENA)': 2,
          'Hispanic / Latino / Latina / Latine': 2,
          'Black / African / Afro-Caribbean': 1
        };
      }

      if (
        ['nigeria', 'ghana', 'kenya', 'ethiopia', 'south africa', 'jamaica', 'trinidad', 'barbados', 'haiti'].some((k) =>
          nat.includes(k)
        )
      ) {
        return {
          'Black / African / Afro-Caribbean': 86,
          'Indigenous / Multiracial / Other': 6,
          'White / European heritage': 4,
          'Middle Eastern / North African (MENA)': 2,
          'Asian / Asian diaspora': 1,
          'Hispanic / Latino / Latina / Latine': 1
        };
      }

      if (
        ['mexico', 'brazil', 'colombia', 'argentina', 'chile', 'peru', 'puerto rico', 'dominican'].some((k) =>
          nat.includes(k)
        )
      ) {
        return {
          'Hispanic / Latino / Latina / Latine': 62,
          'White / European heritage': 20,
          'Black / African / Afro-Caribbean': 10,
          'Indigenous / Multiracial / Other': 6,
          'Asian / Asian diaspora': 1,
          'Middle Eastern / North African (MENA)': 1
        };
      }

      if (
        ['egypt', 'saudi arabia', 'uae', 'united arab emirates', 'morocco', 'lebanon', 'jordan', 'turkey', 'iran'].some(
          (k) => nat.includes(k)
        )
      ) {
        return {
          'Middle Eastern / North African (MENA)': 82,
          'White / European heritage': 8,
          'Asian / Asian diaspora': 4,
          'Black / African / Afro-Caribbean': 3,
          'Indigenous / Multiracial / Other': 2,
          'Hispanic / Latino / Latina / Latine': 1
        };
      }

      // United States, Canada, United Kingdom, Germany, France, Spain, Poland, Australia
      return DISTRIBUTIONS.demographics.raceEthnicity;
    }

    case 'priorities': {
      if (context.ageGroup === '65+') {
        return {
          'Staying independent & self-reliant': 36,
          'Financial predictability & fixed-budget security': 28,
          'Health management & daily routine': 22,
          'Community & family connection': 14
        };
      }
      if (context.ageGroup === '18-29') {
        return {
          'Career advancement & skill growth': 34,
          'Affordability & avoiding hidden fees': 28,
          'Work-life balance & flexibility': 22,
          'Creative expression & side projects': 16
        };
      }
      if (context.ageGroup === '50-64') {
        return {
          'Financial stability & retirement readiness': 32,
          'Work-life balance & flexibility': 22,
          'Health management & daily routine': 18,
          'Family & caregiving responsibilities': 16,
          'Career advancement & efficiency': 12
        };
      }
      return {
        'Financial stability & savings': 30,
        'Work-life balance & flexibility': 28,
        'Family & caregiving responsibilities': 24,
        'Career advancement & efficiency': 18
      };
    }

    // --- Ecosystem ---
    case 'techSavviness': {
      const occ = context.occupation || '';
      if (context.ageGroup === '65+') {
        return {
          'Methodical / Cautious': 48,
          'Everyday Functional': 36,
          'Power User': 16
        };
      }
      if (['Developer', 'Engineer', 'Analyst'].some((k) => occ.includes(k))) {
        return {
          'Methodical / Cautious': 10,
          'Everyday Functional': 42,
          'Power User': 48
        };
      }
      if (['Designer', 'Marketing', 'Freelance'].some((k) => occ.includes(k))) {
        return {
          'Methodical / Cautious': 14,
          'Everyday Functional': 46,
          'Power User': 40
        };
      }
      if (context.ageGroup === '18-29') {
        return {
          'Methodical / Cautious': 14,
          'Everyday Functional': 50,
          'Power User': 36
        };
      }
      if (context.ageGroup === '50-64') {
        return {
          'Methodical / Cautious': 32,
          'Everyday Functional': 50,
          'Power User': 18
        };
      }
      return {
        'Methodical / Cautious': 24,
        'Everyday Functional': 52,
        'Power User': 24
      };
    }

    case 'computerType':
      return computerWeights(context);

    case 'mobileDevice':
      return mobileWeights(context);

    case 'primaryDevice':
      return primaryDeviceWeights(context);

    case 'preferredChannel':
      return channelWeights(context);

    case 'connectivity': {
      const nat = context.nationality || '';
      const lowIncome = context.salaryRange === 'Under $25,000' || context.salaryRange === '$25,000 – $44,999';
      const patchyInfrastructure = ['Nigeria', 'Kenya', 'Egypt', 'India', 'Philippines', 'Jamaica', 'Colombia', 'Brazil', 'Mexico'].includes(nat);
      if (context.environment === 'Commuting / transit' || context.environment === 'Outdoors / bright glare') {
        return {
          'Fluctuating 4G / LTE': patchyInfrastructure ? 54 : 46,
          '5G with Dead Zones': patchyInfrastructure ? 24 : 34,
          'Throttled / High-Latency Mobile': lowIncome || patchyInfrastructure ? 22 : 20
        };
      }
      if (patchyInfrastructure) {
        return {
          'Stable Broadband Wi-Fi': lowIncome ? 30 : 44,
          '5G / High-Speed Mobile': 22,
          'Shared / Moderate Wi-Fi': 24,
          'Fluctuating 4G / LTE': lowIncome ? 24 : 10
        };
      }
      if (lowIncome) {
        return {
          'Stable Broadband Wi-Fi': 44,
          '5G / High-Speed Mobile': 24,
          'Shared / Moderate Wi-Fi': 22,
          'Throttled / High-Latency Mobile': 10
        };
      }
      return {
        'Stable Broadband Wi-Fi': 58,
        '5G / High-Speed Mobile': 28,
        'Shared / Moderate Wi-Fi': 14
      };
    }

    // --- Accessibility ---
    case 'vision':
      return visionWeights(context);

    case 'hearing':
      return hearingWeights(context);

    case 'motor':
      return motorWeights(context);

    case 'cognitiveLoad':
      return cognitiveLoadWeights(context);

    case 'assistiveTech': {
      // Vision and motor needs are independent, so a persona with both gets a blend of both tool sets.
      const lowVision = context.vision?.includes('Low vision');
      const motor = /tremor|RSI|mobility/.test(context.motor || '');
      const visionTools = { 'Screen magnifier (200% zoom) + high contrast': 45, 'Screen reader (NVDA / VoiceOver)': 35, 'Large system font + bold text': 20 };
      const motorTools = { 'Keyboard navigation + large targets': 45, 'Voice dictation / sticky keys': 30, 'Standard pointer + OS scale': 25 };
      if (lowVision && motor) return Object.fromEntries([...Object.entries(visionTools), ...Object.entries(motorTools)].map(([k, v]) => [k, v / 2]));
      if (lowVision) return visionTools;
      if (motor) return motorTools;
      return DISTRIBUTIONS.accessibility.assistiveTechBaseline;
    }

    // --- Behavior & Situation ---
    case 'jtbd': {
      if (context.ageGroup === '65+') {
        return {
          'Review statements and download records without needing phone support': 38,
          'Manage recurring appointments or renewals with clear confirmation': 32,
          'Compare plans or services without confusing jargon': 30
        };
      }
      if (context.techSavviness === 'Power User') {
        return {
          'Batch-process tasks or export structured data in under a minute': 40,
          'Configure preferences and security controls without bloated wizards': 35,
          'Compare tiers and technical specs side by side': 25
        };
      }
      return {
        'Complete a time-sensitive task accurately on the first try': 36,
        'Compare options, pricing, or plans without hidden catches': 28,
        'Update account details or records without support tickets': 20,
        'Find and save key information on mobile between errands': 16
      };
    }

    case 'painPoints': {
      if (context.vision?.includes('Low vision') || context.vision?.includes('Presbyopia')) {
        return {
          'Low-contrast text & cramped tap targets': 48,
          'Layouts that break at 175%–200% zoom': 32,
          'Unclear navigation & hidden controls': 20
        };
      }
      if (/tremor|RSI|mobility/.test(context.motor || '')) {
        return {
          'Small tap targets & precise drag gestures': 46,
          'Session timeouts & forced re-logins': 30,
          'Unclear navigation & hidden controls': 24
        };
      }
      if (context.connectivity?.includes('Fluctuating') || context.connectivity?.includes('Dead Zones')) {
        return {
          'Form resets & lost progress on spotty cellular connections': 46,
          'Heavy unoptimized media slowing page loads': 34,
          'Session timeouts & forced re-logins': 20
        };
      }
      return {
        'Unclear navigation & hidden controls': 30,
        'Session timeouts & forced re-logins': 26,
        'Aggressive popups & dark patterns': 24,
        'Ambiguous icon-only buttons without text labels': 20
      };
    }

    case 'readingLevel': {
      const edu = context.educationLevel || '';
      const cog = context.cognitiveLoad || '';
      const vision = context.vision || '';
      const lang = context.primaryLanguage || '';

      const hasDyslexiaOrAdhd =
        cog.includes('Dyslexia') ||
        cog.includes('ADHD') ||
        cog.includes('short attention span');
      const hasVisionLoad =
        vision.includes('Low vision') ||
        vision.includes('Presbyopia');
      const isNonEnglishPrimary = !lang.startsWith('English');
      const hasAdvancedDegree = edu.includes("Master's / Doctorate");
      const hasBachelors = edu.includes("Bachelor's");

      if (hasDyslexiaOrAdhd || hasVisionLoad) {
        return {
          'Plain / Everyday language': 46,
          'Short-snippet / Skim-first': 34,
          'Standard conversational': 16,
          'Technical / Academic jargon-heavy': hasAdvancedDegree ? 4 : 2
        };
      }

      if (isNonEnglishPrimary) {
        return {
          'Plain / Everyday language': 44,
          'Standard conversational': 32,
          'Short-snippet / Skim-first': 16,
          'Technical / Academic jargon-heavy': hasAdvancedDegree ? 8 : 4
        };
      }

      if (hasAdvancedDegree) {
        return {
          'Technical / Academic jargon-heavy': 44,
          'Standard conversational': 34,
          'Short-snippet / Skim-first': 12,
          'Plain / Everyday language': 10
        };
      }

      if (hasBachelors) {
        return {
          'Standard conversational': 44,
          'Technical / Academic jargon-heavy': 24,
          'Plain / Everyday language': 18,
          'Short-snippet / Skim-first': 14
        };
      }

      // High school / GED, Trade / Technical certification, or Some college
      return {
        'Plain / Everyday language': 42,
        'Standard conversational': 38,
        'Short-snippet / Skim-first': 14,
        'Technical / Academic jargon-heavy': 6
      };
    }

    case 'interruptions': {
      const interruptiveRole = ['Nurse', 'Customer Support', 'Educator', 'Healthcare Assistant', 'Caregiver'].some((k) => (context.occupation || '').includes(k));
      if (context.household === 'Parent / caregiver in household' || context.bandwidth === 'Interrupted / multitasking shifts') {
        return {
          'Pulled away every few minutes (kids, calls, tasks)': 52,
          'Occasional background pings or check-ins': 34,
          'Uninterrupted 20–45 minute focus stretch': 14
        };
      }
      if (interruptiveRole) {
        return {
          'Pulled away every few minutes (kids, calls, tasks)': 40,
          'Occasional background pings or check-ins': 38,
          'Uninterrupted 20–45 minute focus stretch': 22
        };
      }
      return {
        'Uninterrupted 20–45 minute focus stretch': 44,
        'Occasional background pings or check-ins': 38,
        'Pulled away every few minutes (kids, calls, tasks)': 18
      };
    }

    case 'timePressure': {
      if (context.bandwidth === 'Short mobile bursts (2–5 min between tasks)') {
        return {
          'Working against a hard clock (meeting/deadline)': 48,
          'Moderate pace; wants to wrap up soon': 36,
          'Browsing casually with no time limit': 16
        };
      }
      return {
        'Browsing casually with no time limit': 40,
        'Moderate pace; wants to wrap up soon': 38,
        'Working against a hard clock (meeting/deadline)': 22
      };
    }

    case 'lightingGlare': {
      if (context.environment === 'Outdoors / bright glare') {
        return {
          'Bright outdoor sun / heavy screen glare': 68,
          'Variable transit / window glare': 24,
          'Normal indoor lighting': 8
        };
      }
      if (context.bandwidth === 'Late-evening / low-energy wind-down') {
        return {
          'Dim room / night-mode lighting': 54,
          'Normal indoor lighting': 38,
          'Variable transit / window glare': 8
        };
      }
      return {
        'Normal indoor lighting': 62,
        'Dim room / night-mode lighting': 24,
        'Bright outdoor sun / heavy screen glare': 14
      };
    }

    default:
      return { 'Standard': 100 };
  }
}
