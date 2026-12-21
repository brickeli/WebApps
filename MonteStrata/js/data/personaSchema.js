// js/data/personaSchema.js
// Upgrades personas and locks saved before vision, hearing and motor became independent traits.
// Old data had one combined `accessibility.sensoryMotor` label; it is split into the three new fields.

import { splitHardwareOS, legacyChannel } from './devices.js';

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

/** Returns the persona upgraded to the current shape (independent vision/hearing/motor; split devices; channel in ecosystem). */
export function migratePersona(p) {
  if (!p) return p;
  let out = p;
  const a = out.accessibility;
  if (a && !(a.vision !== undefined && a.motor !== undefined && a.hearing !== undefined && a.sensoryMotor === undefined)) {
    const { sensoryMotor, ...rest } = a;
    const split = splitSensoryMotor(sensoryMotor);
    out = { ...out, accessibility: { ...split, ...Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) } };
  }
  const e = out.ecosystem;
  const legacyChan = out.behavioral?.preferredChannel;
  if (e && (e.hardwareOS !== undefined || e.computerType === undefined || e.preferredChannel === undefined)) {
    const { hardwareOS, ...restE } = e;
    const devices = e.computerType === undefined ? splitHardwareOS(hardwareOS) : {};
    const next = { ...restE, ...devices };
    if (next.preferredChannel === undefined) next.preferredChannel = legacyChannel(legacyChan) || 'Email';
    out = { ...out, ecosystem: next };
  }
  if (out.behavioral && out.behavioral.preferredChannel !== undefined) {
    const { preferredChannel, ...restB } = out.behavioral;
    out = { ...out, behavioral: restB };
  }
  return out;
}

/** Old locks (combined sensoryMotor, Hardware & OS, behavioral channel) become locks on the fields that replaced them. */
export function migrateLocks(locks) {
  if (!locks || typeof locks !== 'object') return locks;
  let next = locks;
  if ('accessibility.sensoryMotor' in next) {
    const { 'accessibility.sensoryMotor': legacy, ...rest } = next;
    next = { ...rest };
    if (legacy !== null && legacy !== undefined) {
      for (const [k, v] of Object.entries(splitSensoryMotor(legacy))) if (v !== NONE || !(`accessibility.${k}` in next)) next[`accessibility.${k}`] = v;
    }
  }
  if ('ecosystem.hardwareOS' in next) {
    const { 'ecosystem.hardwareOS': legacy, ...rest } = next;
    next = { ...rest };
    if (legacy) {
      const d = splitHardwareOS(legacy);
      next['ecosystem.computerType'] ??= d.computerType;
      next['ecosystem.mobileDevice'] ??= d.mobileDevice;
      next['ecosystem.primaryDevice'] ??= d.primaryDevice;
    }
  }
  if ('behavioral.preferredChannel' in next) {
    const { 'behavioral.preferredChannel': legacy, ...rest } = next;
    next = { ...rest };
    if (legacy) next['ecosystem.preferredChannel'] ??= legacyChannel(legacy);
  }
  return next;
}
