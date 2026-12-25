import { primaryDevicePhrase } from './devices.js';

const FIRST_NAMES = [
  'Nadia', 'Devon', 'Marisol', 'Kenji', 'Callum', 'Tessa',
  'Tariq', 'Claire', 'Mateo', 'Sonia', 'Owen', 'Priya',
  'Hector', 'Miriam', 'Gabe', 'Linnea',
  'Amara', 'Jonas', 'Mei', 'Caleb', 'Farah', 'Tomas',
  'Zara', 'Rohan', 'Camila', 'Darius', 'Ingrid', 'Samir',
  'Beatriz', 'Malcolm', 'Ananya', 'Ewan', 'Yuki', 'Paloma',
  'Julian', 'Noor', 'Kieran', 'Sora', 'Elena', 'Idris',
  'Simone', 'Arjun', 'Maeve', 'Rafael', 'Leila', 'Henrik',
  'Naomi', 'Oscar', 'Talia', 'Cedric', 'Amina', 'Declan',
  'Ji-Hoon', 'Bram', 'Rhea', 'Gideon', 'Catalina', 'Soren',
  'Mirabel', 'Zayd', 'Freya', 'Ignacio', 'Keiko', 'Malik',
  'Padma', 'Conor', 'Ximena', 'Grace', 'Astrid', 'Benoit',
  'Divya', 'Luka', 'Carmen', 'Kofi', 'Salma', 'Hugo',
  'Eleni', 'Mateus', 'Yael', 'Rory'
];

const LAST_NAMES = [
  'Kowalski', 'Chen', 'Alvarez', 'Patel', 'Okafor', 'Lindqvist',
  'Morales', 'Takahashi', 'Bennett', 'Haddad', 'Brooks', 'Novak',
  'Delgado', 'Sato', 'Mercer', 'Khoury',
  'Kim', 'Reyes', 'Dubois', 'Nair', 'Rossi', 'Mensah',
  'Bergstrom', 'Al-Mansoor', 'Castro', 'Park', 'Foster', 'Szymanski',
  'Cruz', 'Adebayo', 'Yamamoto', 'Silva', 'Bianchi', 'Ibrahim',
  'Murphy', 'Rao', 'Gomez', 'Vance', 'Solis', 'Chavez',
  'Petrov', 'Lin', 'Mendoza', 'Kulkarni', 'Nwosu', 'Holm',
  'Castillo', 'Watanabe', 'Gallagher', 'Farooq', 'Hayes', 'Horvat',
  'Ramos', 'Fujimoto', 'Doyle', 'Nassar', 'Choi', 'Espinoza',
  'Laurent', 'Desai', 'Conti', 'Boateng', 'Soderberg', 'El-Amin',
  'Peralta', 'Kang', 'Bauer', 'Dabrowski', 'Fernandes', 'Bakker',
  'Mehta', 'Fraser', 'Valdez', 'Darwish', 'Quinn', 'Subramanian',
  'Ortega', 'Lindholm', 'Cabrera', 'Osei'
];

const QUOTES_BY_TECH = {
  'Methodical / Cautious': [
    'I like to see exactly what a button will do before I click it.',
    'Clear labels save me from having to start the whole form over.',
    'Show me the total and the next step before you ask me to confirm.',
    'If there is no confirmation message, I assume it did not go through.',
    'I would rather read two extra lines of explanation than guess wrong.',
    'Please do not wipe my inputs just because one field had a typo.',
    'Let me review my edits before anything is final or sent.',
    'If a timeout is coming, warn me before my draft disappears.'
  ],
  'Everyday Functional': [
    'Give me a straightforward flow and get out of my way.',
    'If it works smoothly on my phone between errands, I am happy.',
    'Just put the most common action where I expect it to be.',
    'I do not need a tour if the screen is clear, I will figure it out.',
    'Save my progress automatically so I can pick up later without hassle.',
    'I just want to get the task done and move on with my day.',
    'If the signal drops for a second, queue my change instead of failing.',
    'Readable text and big enough buttons matter way more than clever layouts.'
  ],
  'Power User': [
    'Let me scan quickly, use keyboard shortcuts, and skip the fluff.',
    'Good UI respects my time and never hides key controls.',
    'Give me sane defaults, bulk actions, and zero unnecessary modals.',
    'If I have to click three times to reach a setting, it is buried too deep.',
    'Fast feedback and predictable layouts beat decorative animations every time.',
    'Let me filter, sort, and jump straight to what I need.',
    'Support paste, export, and undo so I do not waste cycles rebuilding state.',
    'Keep dense tables scannable without forcing horizontal guesswork.'
  ]
};

const ENVIRONMENT_PHRASES = {
  'Home office or quiet room': 'a quiet home workspace',
  'Busy workplace / shared desk': 'a busy shared desk environment',
  'Commuting / transit': 'a moving transit commute',
  'Outdoors / bright glare': 'an outdoor setting with bright screen glare'
};

const POSTURE_PHRASES = {
  'One-handed': 'one-handed grip',
  'Two-handed': 'two-handed control',
  'Seated / desk': 'a seated desk setup',
  'Standing / mobile': 'a standing, on-the-move stance'
};

const TIME_PRESSURE_PHRASES = {
  'High / urgent': 'under tight time pressure',
  'Moderate': 'with moderate time constraints',
  'Low / unhurried': 'with plenty of time to spare'
};

const INTERRUPTION_PHRASES = {
  'Frequent': 'frequent interruptions',
  'Occasional': 'occasional distractions',
  'Rare / none': 'minimal interruptions'
};

function preserveAcronymsLowercase(text = '') {
  return text
    .toLowerCase()
    .replace(/\b(adhd|rsi|cvd|5g|4g|lte|os|ui|nvda|voiceover|sms)\b/g, (m) => m.toUpperCase());
}

function formatClause(value, map, fallbackPrefix = '') {
  if (!value) return '';
  if (map[value]) return map[value];
  const cleaned = preserveAcronymsLowercase(value);
  return fallbackPrefix ? `${fallbackPrefix} ${cleaned}` : cleaned;
}

export function generateName(rng = Math.random) {
  const first = FIRST_NAMES[Math.floor(rng() * FIRST_NAMES.length)];
  const last = LAST_NAMES[Math.floor(rng() * LAST_NAMES.length)];
  return `${first} ${last}`;
}

export function buildNarrative(persona, rng = Math.random) {
  const { demographics, accessibility, ecosystem, context, behavioral } = persona;
  const quotePool = QUOTES_BY_TECH[ecosystem.techSavviness] || QUOTES_BY_TECH['Everyday Functional'];
  const quote = quotePool[Math.floor(rng() * quotePool.length)];

  const envPhrase = formatClause(context.environment, ENVIRONMENT_PHRASES, 'a');
  const posturePhrase = formatClause(context.postureHands, POSTURE_PHRASES);
  const pressurePhrase = formatClause(context.timePressure, TIME_PRESSURE_PHRASES);
  const interruptionPhrase = formatClause(context.interruptions, INTERRUPTION_PHRASES);

  const priorityPhrase = preserveAcronymsLowercase(demographics.priorities?.[0] ?? demographics.primaryPriority ?? '');
  const hardwarePhrase = primaryDevicePhrase(persona);
  const bandwidthPhrase = preserveAcronymsLowercase(context.bandwidth ?? '');
  const jtbdPhrase = preserveAcronymsLowercase(behavioral.jtbd ?? '');
  const cognitivePhrase = preserveAcronymsLowercase(accessibility.cognitiveLoad ?? '');
  const painPhrase = preserveAcronymsLowercase(behavioral.painPoints?.[0] ?? behavioral.painPoint ?? '');

  const trustPhrase = preserveAcronymsLowercase(behavioral.trustPosture ?? '');
  const errorPhrase = preserveAcronymsLowercase(behavioral.errorRecovery ?? '');
  const cautionPhrase = preserveAcronymsLowercase(behavioral.commitmentCaution ?? '');
  const channelPhrase = preserveAcronymsLowercase(ecosystem.preferredChannel ?? '');

  const postureSegment = posturePhrase ? ` with a ${posturePhrase}` : '';
  const privacySegment = context.devicePrivacy
    ? ` and ${preserveAcronymsLowercase(context.devicePrivacy)} screen privacy`
    : '';
  const channelSegment = channelPhrase
    ? ` They tend to follow up via ${channelPhrase}.`
    : '';

  const bio = [
    `${demographics.fullName} (${demographics.age}) is a ${demographics.occupation.toLowerCase()} in ${demographics.nationality} focused on ${priorityPhrase}.`,
    `They typically connect from ${envPhrase} on ${hardwarePhrase}${postureSegment}${privacySegment}.${channelSegment}`
  ].join(' ');

  const pressureSegment = pressurePhrase ? ` ${pressurePhrase}` : '';
  const interruptionSegment = interruptionPhrase ? `, amid ${interruptionPhrase}` : '';
  const glareSegment =
    context.lightingGlare && context.lightingGlare !== 'None'
      ? ` Screen glare is ${preserveAcronymsLowercase(context.lightingGlare)}.`
      : '';

  const behaviorBits = [
    trustPhrase ? `${trustPhrase} trust` : '',
    cautionPhrase ? `${cautionPhrase} before committing` : '',
    errorPhrase ? `${errorPhrase} after errors` : ''
  ].filter(Boolean);

  const behaviorSegment = behaviorBits.length
    ? ` Behaviorally, they lean on ${behaviorBits.join(', ')}.`
    : '';

  const dayInTheLife = [
    `During ${bandwidthPhrase}${pressureSegment}, ${demographics.fullName} opens the interface to ${jtbdPhrase}${interruptionSegment}.`,
    `Because they navigate with ${cognitivePhrase}, ${painPhrase} quickly creates friction.${glareSegment}${behaviorSegment}`
  ].join(' ');

  return {
    quote,
    bio,
    dayInTheLife,
    jtbd: behavioral.jtbd
  };
}
