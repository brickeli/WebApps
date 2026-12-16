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

  ecosystem: {
    preferredChannels: {
      'Mobile Web Browser': 30,
      'Native Mobile App': 28,
      'Desktop Web App': 24,
      'Email & Push Alerts': 10,
      'SMS / Messaging': 8
    }
  },

  accessibility: {
    sensoryMotorBaseline: {
      'None (baseline)': 66,
      'Deuteranopia (red-green CVD)': 12,
      'Temporary strain / one-handed use': 14,
      'Low vision': 8
    },
    cognitiveLoadBaseline: {
      'Steady focus; prefers clear hierarchy': 48,
      'ADHD / task-switching friction': 18,
      'Dyslexia / dense-text fatigue': 16,
      'High situational distraction; short attention span': 18
    },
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
 * Returns a weight map conditioned on upstream sampled traits.
 */
export function getConditionalWeights(node, context = {}) {
  switch (node) {
    // --- Demographics ---
    case 'occupation': {
      if (context.ageGroup === '65+') {
        return {
          'Retired Specialist': 58,
          'Part-time Consultant': 20,
          'Volunteer / Community Coordinator': 12,
          'Small Business Advisor': 10
        };
      }
      if (context.ageGroup === '18-29') {
        return {
          'Junior Designer / Developer': 22,
          'Retail / Service Specialist': 24,
          'Graduate / Trade Student': 20,
          'Operations / Support Associate': 18,
          'Freelance Creator': 16
        };
      }
      return {
        'Product / Project Manager': 22,
        'Healthcare / Lab Technician': 18,
        'Educator / Trainer': 16,
        'Financial / Administrative Analyst': 22,
        'Operations / Field Supervisor': 22
      };
    }

    case 'salaryRange': {
      const hasGradOrBachelors =
        context.educationLevel?.includes("Bachelor's") ||
        context.educationLevel?.includes("Master's / Doctorate");

      if (context.ageGroup === '18-29' || context.occupation?.includes('Student') || context.occupation?.includes('Retail')) {
        return {
          '$25,000 – $44,999': 46,
          '$45,000 – $64,999': 34,
          '$65,000 – $94,999': 15,
          '$95,000+': 5
        };
      }
      if (hasGradOrBachelors && (context.occupation?.includes('Manager') || context.occupation?.includes('Analyst') || context.occupation?.includes('Developer'))) {
        return {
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
      if (context.ageGroup === '18-29') {
        return {
          'Some college / In progress': 34,
          'High school / GED': 28,
          "Bachelor's degree": 28,
          'Trade / Technical certification': 6,
          "Master's / Doctorate": 4
        };
      }
      if (context.occupation?.includes('Engineer') || context.occupation?.includes('Manager') || context.occupation?.includes('Analyst')) {
        return {
          "Bachelor's degree": 54,
          "Master's / Doctorate": 28,
          'Some college / Associate degree': 12,
          'Trade / Technical certification': 6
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
      return {
        'Financial stability & savings': 30,
        'Work-life balance & flexibility': 28,
        'Family & caregiving responsibilities': 24,
        'Career advancement & efficiency': 18
      };
    }

    // --- Ecosystem ---
    case 'techSavviness': {
      if (context.ageGroup === '65+') {
        return {
          'Methodical / Cautious': 48,
          'Everyday Functional': 36,
          'Power User': 16
        };
      }
      if (context.occupation?.includes('Developer') || context.occupation?.includes('Analyst')) {
        return {
          'Methodical / Cautious': 10,
          'Everyday Functional': 42,
          'Power User': 48
        };
      }
      return {
        'Methodical / Cautious': 24,
        'Everyday Functional': 52,
        'Power User': 24
      };
    }

    case 'hardwareOS': {
      const highTier = context.salaryRange === '$95,000 – $139,999' || context.salaryRange === '$140,000+';
      if (context.techSavviness === 'Power User' && highTier) {
        return {
          'Dual-Monitor Desktop + Flagship Phone': 45,
          '14" Laptop + Flagship Phone': 40,
          '16" Workstation Laptop': 15
        };
      }
      if (context.ageGroup === '65+') {
        return {
          '15" Windows Laptop + Mid-range Android': 36,
          'Large Tablet + Wi-Fi': 34,
          'Budget Android Phone': 30
        };
      }
      return {
        '13"–15" Laptop + Mid-range Smartphone': 44,
        'Mid-range Smartphone (Primary)': 34,
        'Budget Smartphone + Shared Tablet': 22
      };
    }

    case 'connectivity': {
      if (context.environment === 'Commuting / transit' || context.environment === 'Outdoors / bright glare') {
        return {
          'Fluctuating 4G / LTE': 46,
          '5G with Dead Zones': 34,
          'Throttled / High-Latency Mobile': 20
        };
      }
      return {
        'Stable Broadband Wi-Fi': 58,
        '5G / High-Speed Mobile': 28,
        'Shared / Moderate Wi-Fi': 14
      };
    }

    // --- Accessibility ---
    case 'sensoryMotor': {
      if (context.ageGroup === '65+') {
        return {
          'Presbyopia & mild tremor': 36,
          'Low vision / contrast sensitivity': 28,
          'None (baseline)': 24,
          'Hearing / auditory fatigue': 12
        };
      }
      if (context.ageGroup === '50-64') {
        return {
          'None (baseline)': 46,
          'Presbyopia (needs larger type)': 28,
          'Deuteranopia (red-green CVD)': 12,
          'RSI / wrist strain': 14
        };
      }
      return DISTRIBUTIONS.accessibility.sensoryMotorBaseline;
    }

    case 'cognitiveLoad': {
      if (context.bandwidth === 'Interrupted / multitasking shifts' || context.household === 'Parent / caregiver in household') {
        return {
          'High situational distraction; short attention span': 44,
          'ADHD / task-switching friction': 24,
          'Steady focus when unhurried': 32
        };
      }
      return DISTRIBUTIONS.accessibility.cognitiveLoadBaseline;
    }

    case 'assistiveTech': {
      if (context.sensoryMotor?.includes('Low vision')) {
        return {
          'Screen magnifier (200% zoom) + high contrast': 45,
          'Screen reader (NVDA / VoiceOver)': 35,
          'Large system font + bold text': 20
        };
      }
      if (context.sensoryMotor?.includes('tremor') || context.sensoryMotor?.includes('RSI')) {
        return {
          'Keyboard navigation + large targets': 45,
          'Voice dictation / sticky keys': 30,
          'Standard pointer + OS scale': 25
        };
      }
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
      if (context.sensoryMotor?.includes('Low vision') || context.sensoryMotor?.includes('Presbyopia')) {
        return {
          'Low-contrast text & cramped tap targets': 48,
          'Layouts that break at 175%–200% zoom': 32,
          'Unclear navigation & hidden controls': 20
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
      const sensory = context.sensoryMotor || '';
      const lang = context.primaryLanguage || '';

      const hasDyslexiaOrAdhd =
        cog.includes('Dyslexia') ||
        cog.includes('ADHD') ||
        cog.includes('short attention span');
      const hasVisionLoad =
        sensory.includes('Low vision') ||
        sensory.includes('Presbyopia');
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
      if (context.household === 'Parent / caregiver in household' || context.bandwidth === 'Interrupted / multitasking shifts') {
        return {
          'Pulled away every few minutes (kids, calls, tasks)': 52,
          'Occasional background pings or check-ins': 34,
          'Uninterrupted 20–45 minute focus stretch': 14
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
