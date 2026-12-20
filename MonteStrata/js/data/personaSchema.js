// js/data/personaSchema.js
// Upgrades personas and locks saved before vision, hearing and motor became independent traits.
// Old data had one combined `accessibility.sensoryMotor` label; it is split into the three new fields.

const NONE = 'None (baseline)';
const has = (s, ...needles) => needles.some((n) => s.toLowerCase().includes(n));

/** Splits one legacy sensoryMotor label into { vision, hearing, motor }. */
export function splitSensoryMotor(label = '') {
  const out = { vision: NONE, hearing: NONE, motor: NONE };
  const s = String(label);
  if (has(s, 'low vision')) out.vision = 'Low vision / contrast sensitivity';
  else if (has(s, 'presbyopia')) out.vision = 'Presbyopia (needs larger type)';
  else if (has(s, 'deuteranopia', 'cvd')) out.vision = 'Deuteranopia (red-green CVD)';
  if (has(s, 'hearing')) out.hearing = 'Hearing / auditory fatigue';
  if (has(s, 'mobility', 'dexterity')) out.motor = 'Limited mobility / reduced dexterity';
  else if (has(s, 'tremor')) out.motor = 'Mild tremor';
  else if (has(s, 'rsi')) out.motor = 'RSI / wrist strain';
  else if (has(s, 'one-handed')) out.motor = 'Temporary strain / one-handed use';
  return out;
}

/** Returns the persona with accessibility.vision / hearing / motor filled in. Safe to call on current personas. */
export function migratePersona(p) {
  const a = p?.accessibility;
  if (!a || (a.vision !== undefined && a.motor !== undefined && a.hearing !== undefined && a.sensoryMotor === undefined)) return p;
  const { sensoryMotor, ...rest } = a;
  const split = splitSensoryMotor(sensoryMotor);
  return { ...p, accessibility: { ...split, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) } };
}

/** A lock on the old combined field becomes locks on whichever new fields it determines. */
export function migrateLocks(locks) {
  if (!locks || typeof locks !== 'object' || !('accessibility.sensoryMotor' in locks)) return locks;
  const { 'accessibility.sensoryMotor': legacy, ...rest } = locks;
  if (legacy === null || legacy === undefined) return rest;
  const split = splitSensoryMotor(legacy);
  const next = { ...rest };
  for (const [k, v] of Object.entries(split)) if (v !== NONE || !(`accessibility.${k}` in next)) next[`accessibility.${k}`] = v;
  return next;
}
