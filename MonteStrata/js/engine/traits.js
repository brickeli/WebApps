// js/engine/traits.js
// Maps a categorical MonteStrata persona onto continuous 0..1 behavioral traits,
// accessibility flags and situational context used by the probabilistic step model.
// Every mapping is a plain lookup (see TABLES) so it is easy to audit and recalibrate.

import { clamp, randn } from './rng.js';
import { deviceSetup } from '../data/devices.js';

const lc = (s) => String(s || '').toLowerCase();
const has = (s, ...needles) => needles.some((n) => lc(s).includes(lc(n)));

// First matching needle wins. Anything unmatched falls back to `dflt`.
function lookup(value, rows, dflt) {
  for (const [needle, v] of rows) if (has(value, needle)) return v;
  return dflt;
}

export const TABLES = {
  tech: [['power user', 0.88], ['everyday', 0.6], ['methodical', 0.38]],
  errorRecovery: [['abandons', 0.1], ['refreshes', 0.35], ['inspects', 0.7], ['hits back', 0.78]],
  onboarding: [['gives up', 0.15], ['skips', 0.4], ['skims', 0.55], ['reads step', 0.8]],
  attention: [['steady focus', 0.78], ['adhd', 0.38], ['dyslexia', 0.55], ['high situational distraction', 0.32], ['distraction', 0.4]],
  trust: [['cautious', 0.3], ['pragmatic', 0.5], ['convenience', 0.7]],
  connectivity: [['stable broadband', 0.92], ['5g with dead', 0.42], ['5g', 0.85], ['shared', 0.65], ['fluctuating', 0.5], ['throttled', 0.3], ['dead zones', 0.35], ['steady', 0.92]],
  netDrop: [['dead zones', 0.16], ['5g with dead', 0.16], ['fluctuating', 0.1], ['throttled', 0.08], ['shared', 0.03]],
  bandwidthSec: [['2–5 min', 300], ['2-5 min', 300], ['extended', 2400], ['focused desktop', 1800], ['late-evening', 900], ['interrupted', 480]]
};

export function deriveProfile(persona, rng = Math.random) {
  const A = persona.accessibility || {};
  const E = persona.ecosystem || {};
  const B = persona.behavioral || {};
  const C = persona.context || {};
  const D = persona.demographics || {};

  const visionLabel = A.vision || '';
  const motorLabel = A.motor || '';
  const assistive = A.assistiveTech || '';
  const cognitive = A.cognitiveLoad || '';
  const connectivity = E.connectivity || '';
  const jitter = (sd) => randn(rng) * sd;

  // --- accessibility flags (same definitions as the original rule engine) ---
  const vision = has(visionLabel, 'low vision', 'presbyopia') || has(assistive, 'zoom', 'screen reader');
  const motor = has(motorLabel, 'tremor', 'rsi', 'one-handed', 'mobility') || has(assistive, 'keyboard');
  const cognitiveFlag = has(cognitive, 'adhd', 'distraction', 'dyslexia');
  const severity = clamp(
    Math.max(
      has(visionLabel, 'low vision') ? 0.8 : has(visionLabel, 'presbyopia') ? 0.5 : 0,
      has(assistive, 'screen reader') ? 0.9 : has(assistive, 'zoom', 'magnifier') ? 0.6 : 0,
      has(motorLabel, 'tremor', 'rsi', 'mobility') ? 0.6 : has(motorLabel, 'one-handed') ? 0.4 : 0,
      has(assistive, 'keyboard') ? 0.5 : 0,
      cognitiveFlag ? 0.55 : 0
    )
  );

  // --- context ---
  const interrupted = has(C.interruptions, 'pulled away') || has(C.bandwidth, 'interrupted');
  const hardClock = has(C.timePressure, 'hard clock');
  const casual = has(C.timePressure, 'browsing casually', 'unrushed');
  const shortBurst = has(C.bandwidth, '2–5 min', '2-5 min');
  const glare = has(C.lightingGlare, 'bright outdoor');
  const oneHandedOrMoving = has(C.postureHands, 'one-handed', 'standing or walking');

  // --- continuous traits ---
  const tech = clamp(lookup(E.techSavviness, TABLES.tech, 0.55) + jitter(0.06), 0.05, 0.98);
  const patience = clamp(
    0.6 * lookup(B.errorRecovery, TABLES.errorRecovery, 0.5) + 0.4 * lookup(B.onboardingPatience, TABLES.onboarding, 0.5) + jitter(0.05),
    0.03, 0.97
  );
  const attention = clamp(lookup(cognitive, TABLES.attention, 0.6) - (interrupted ? 0.1 : 0) + jitter(0.05), 0.05, 0.97);
  const risk = clamp(
    0.6 * lookup(B.trustPosture, TABLES.trust, 0.5) + 0.4 * (has(B.onboardingPatience, 'skips') ? 0.7 : 0.45) - (has(B.comparisonStyle, 'familiar default') ? 0.05 : 0) + jitter(0.05),
    0.05, 0.95
  );
  const motivation = clamp(
    0.55 + (hardClock ? 0.15 : 0) - (casual ? 0.2 : 0) +
      (has(B.adoptionTrigger, 'mandatory') ? 0.2 : has(B.adoptionTrigger, 'frictionless') ? -0.1 : has(B.adoptionTrigger, 'roi') ? 0.1 : 0.03) + jitter(0.06),
    0.05, 0.97
  );
  const device = clamp(lookup(connectivity, TABLES.connectivity, 0.65) - (deviceSetup(persona).primaryDevice.budget ? 0.12 : 0) + jitter(0.04), 0.05, 0.98);

  // --- time budget for the whole flow (seconds) ---
  let budgetSec = lookup(C.bandwidth, TABLES.bandwidthSec, 900);
  if (hardClock) budgetSec *= 0.7;
  if (casual) budgetSec *= 1.3;

  return {
    traits: { tech, patience, attention, risk, motivation, a11y: severity, device },
    flags: {
      vision, motor, cognitive: cognitiveFlag,
      nonEnglish: !String(D.primaryLanguage || 'English').startsWith('English'),
      cautiousTech: has(E.techSavviness, 'methodical'),
      keyboardOnly: has(assistive, 'keyboard'),
      phone: deviceSetup(persona).primaryDevice.kind === 'phone',
      tripleChecks: has(B.commitmentCaution, 'triple-checks'),
      rushes: has(B.commitmentCaution, 'rushes'),
      prefersPlainOrSkim: has(B.readingLevel, 'plain', 'skim-first')
    },
    ctx: {
      interrupted, hardClock, shortBurst, glare, oneHandedOrMoving,
      netDropP: lookup(connectivity, TABLES.netDrop, 0),
      budgetSec
    }
  };
}

export const TRAIT_LABELS = {
  tech: 'Tech savviness',
  patience: 'Patience / error recovery',
  attention: 'Focus & attention',
  risk: 'Exploration / trust',
  motivation: 'Motivation',
  a11y: 'Accessibility need',
  device: 'Device & connection quality'
};
