// js/data/lockStore.js
// Shares the Persona Generator's attribute locks with the Monte Carlo Lab (same origin localStorage).
import { migrateLocks } from './personaSchema.js';

const LOCKS_KEY = 'ux_persona_locks_v1';

export function loadLocks() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LOCKS_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? migrateLocks(parsed) : {};
  } catch {
    return {};
  }
}

export function persistLocks(locks) {
  try {
    localStorage.setItem(LOCKS_KEY, JSON.stringify(locks));
  } catch (err) {
    console.warn('Unable to save locks to localStorage:', err);
  }
}

/** 'demographics.ageGroup' -> 'Age Group' */
export function prettyLockKey(key = '') {
  const last = String(key).split('.').pop() || '';
  const spaced = last.replace(/([a-z])([A-Z])/g, '$1 $2');
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
