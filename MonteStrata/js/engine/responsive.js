// js/engine/responsive.js
// "Responsive Design" test condition. The design supports Desktop only, Mobile only, or both; each persona then
// uses a device from their Tech Ecosystem and pays for any mismatch between that screen and the layout.

import { deviceSetup } from '../data/devices.js';

export const RESPONSIVE_MODES = {
  responsive: 'Fully Responsive (Desktop & Mobile)',
  desktop: 'Desktop Only',
  mobile: 'Mobile Only'
};
export const RESPONSIVE_SHORT = { responsive: 'Responsive', desktop: 'Desktop only', mobile: 'Mobile only' };
export const DESKTOP_MIN_WIDTH = 1024; // widest screen a desktop-only layout still copes with comfortably

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function normalizeMode(mode) {
  return Object.hasOwn(RESPONSIVE_MODES, mode) ? mode : 'responsive';
}

/** The mode a step is tested under: a Fix Lab override wins over what the scenario step says. */
export function stepMode(step, overrides = {}) {
  const o = overrides.responsive;
  return normalizeMode(o && o !== 'inherit' ? o : step?.responsive);
}

/** One label for a whole scenario: the shared mode, or "Mixed per step". */
export function scenarioModeLabel(steps = [], overrides = {}, short = true) {
  const modes = [...new Set(steps.map((st) => stepMode(st, overrides)))];
  const names = short ? RESPONSIVE_SHORT : RESPONSIVE_MODES;
  return modes.length === 1 ? names[modes[0]] : 'Mixed per step';
}

/**
 * Which device this persona ends up on and what it costs them.
 * Returns { used, switched, touch, width, timeMult, points: [{ pts, text, firstStepOnly }] }.
 */
export function resolveLayout(persona, mode = 'responsive', ctx = {}) {
  mode = normalizeMode(mode);
  const { computer, mobile, primaryDevice } = deviceSetup(persona);
  let used = primaryDevice;
  let switched = false;

  // Someone who is out and about stays on their phone; otherwise they will move to a supported device if they own one.
  if (mode === 'desktop' && !used.isComputer && computer && !ctx.oneHandedOrMoving) { used = computer; switched = true; }
  if (mode === 'mobile' && used.isComputer && mobile) { used = mobile; switched = true; }

  const points = [];
  const w = used.width;
  const kindName = used.kind === 'phone' ? 'phone' : used.kind;
  if (mode === 'desktop' && !used.isComputer) {
    points.push({ pts: clamp((DESKTOP_MIN_WIDTH - w) / 400, 0, 1.6), text: `Desktop-only layout on a ${w}px ${kindName} (pinch-zoom & side-scrolling)` });
  } else if (mode === 'mobile' && used.isComputer) {
    points.push({ pts: clamp((w - 768) / 1200, 0, 1), text: `Phone-width layout stretched across a ${w}px ${kindName}` });
  } else if (mode === 'mobile' && used.kind === 'tablet') {
    points.push({ pts: 0.3, text: `Phone-width layout on a ${w}px tablet` });
  } else if (mode === 'responsive' && w <= 340) {
    points.push({ pts: 0.4, text: `Very narrow ${w}px screen strains the responsive layout (wrapping & truncation)` });
  }
  if (switched) {
    points.push({ pts: 0.5, firstStepOnly: true, text: `Has to switch devices (their ${mode === 'desktop' ? 'phone' : 'computer'} is not supported)` });
  }
  return { used, switched, touch: used.isTouch, width: w, mode, timeMult: switched ? 1.12 : 1, points };
}

/** Per-persona cache so the layout is worked out once per run, not once per step. */
export function layoutFor(persona, profile, mode) {
  const m = normalizeMode(mode);
  const cache = profile._layouts || (profile._layouts = {});
  return cache[m] || (cache[m] = resolveLayout(persona, m, profile.ctx));
}
