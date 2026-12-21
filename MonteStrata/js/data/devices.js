// js/data/devices.js
// Device labels carry their screen width ("Desktop / 1920px"), so the label is the single source of truth.
// Shared by the generator, the persona views, the simulation engine and the saved-persona migration.

export const NO_DEVICE = 'None';

export const COMPUTER_TYPES = [
  'Dual-Monitor Desktop / 2560px',
  'Desktop / 1920px',
  '15" Laptop / 1440px',
  '13" Laptop / 1280px',
  'Budget Laptop / 1366px',
  NO_DEVICE
];

export const MOBILE_DEVICES = [
  'Flagship Smartphone / 430px',
  'Mid-range Smartphone / 390px',
  'Budget Smartphone / 360px',
  'Small Budget Smartphone / 320px',
  'Tablet / 820px',
  'Large Tablet / 1024px',
  NO_DEVICE
];

export const PRIMARY_COMPUTER = 'Computer';
export const PRIMARY_MOBILE = 'Mobile Device';

export const CHANNELS = ['SMS / Text', 'Email', 'Push Notifications', 'Postal Mail'];

/** Parses a device label into { label, width, kind, budget } or null for "None" / empty. */
export function parseDevice(label) {
  if (!label || /^none/i.test(String(label))) return null;
  const s = String(label);
  const lc = s.toLowerCase();
  const m = /\/\s*(\d+)\s*px/.exec(s);
  const kind = lc.includes('tablet') ? 'tablet' : lc.includes('phone') ? 'phone' : lc.includes('laptop') ? 'laptop' : lc.includes('desktop') ? 'desktop' : 'phone';
  const width = m ? Number(m[1]) : { phone: 390, tablet: 820, laptop: 1440, desktop: 1920 }[kind];
  return { label: s, width, kind, budget: lc.includes('budget'), isComputer: kind === 'laptop' || kind === 'desktop', isTouch: kind === 'phone' || kind === 'tablet' };
}

/** The persona's devices and which one is primary. Works on any persona (old ones are upgraded on the fly). */
export function deviceSetup(persona) {
  let e = persona?.ecosystem || {};
  if (e.computerType === undefined && e.hardwareOS !== undefined) e = { ...e, ...splitHardwareOS(e.hardwareOS) };
  const computer = parseDevice(e.computerType);
  const mobile = parseDevice(e.mobileDevice);
  let primary = e.primaryDevice === PRIMARY_COMPUTER ? 'computer' : e.primaryDevice === PRIMARY_MOBILE ? 'mobile' : null;
  if (!computer && !mobile) return { computer: null, mobile: parseDevice('Mid-range Smartphone / 390px'), primary: 'mobile', primaryDevice: parseDevice('Mid-range Smartphone / 390px') };
  if (!computer) primary = 'mobile';
  else if (!mobile) primary = 'computer';
  else if (!primary) primary = 'mobile';
  return { computer, mobile, primary, primaryDevice: primary === 'computer' ? computer : mobile };
}

/** "Desktop / 1920px (Primary)" style text for display. */
export function deviceText(label, isPrimary) {
  if (!label || /^none/i.test(label)) return NO_DEVICE;
  return isPrimary ? `${label} (Primary)` : label;
}

/** Short phrase for narratives: "mid-range smartphone (390px)". */
export function primaryDevicePhrase(persona) {
  const { primaryDevice } = deviceSetup(persona);
  const name = primaryDevice.label.replace(/\s*\/\s*\d+px/, '').toLowerCase();
  return `${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name} (${primaryDevice.width}px)`;
}

/** Width bands used by the segment tables. */
export function widthBand(w) {
  return w <= 360 ? 'Narrow phone (≤360px)' : w <= 480 ? 'Phone (361–480px)' : w <= 1024 ? 'Tablet (481–1024px)' : w <= 1440 ? 'Laptop (1025–1440px)' : 'Large desktop (>1440px)';
}

// ---- Upgrading personas saved with the old single "Hardware & OS" / behavioral channel fields ------------------
const LEGACY_HARDWARE = [
  ['dual-monitor', 'Dual-Monitor Desktop / 2560px', 'Flagship Smartphone / 430px', PRIMARY_COMPUTER],
  ['14" laptop', '15" Laptop / 1440px', 'Flagship Smartphone / 430px', PRIMARY_COMPUTER],
  ['workstation', '15" Laptop / 1440px', 'Mid-range Smartphone / 390px', PRIMARY_COMPUTER],
  ['windows laptop', '15" Laptop / 1440px', 'Mid-range Smartphone / 390px', PRIMARY_COMPUTER],
  ['13"–15" laptop', '15" Laptop / 1440px', 'Mid-range Smartphone / 390px', PRIMARY_COMPUTER],
  ['large tablet', NO_DEVICE, 'Large Tablet / 1024px', PRIMARY_MOBILE],
  ['shared tablet', NO_DEVICE, 'Budget Smartphone / 360px', PRIMARY_MOBILE],
  ['budget', NO_DEVICE, 'Budget Smartphone / 360px', PRIMARY_MOBILE],
  ['mid-range', NO_DEVICE, 'Mid-range Smartphone / 390px', PRIMARY_MOBILE],
  ['tablet', NO_DEVICE, 'Tablet / 820px', PRIMARY_MOBILE],
  ['laptop', '15" Laptop / 1440px', 'Mid-range Smartphone / 390px', PRIMARY_COMPUTER],
  ['desktop', 'Desktop / 1920px', 'Mid-range Smartphone / 390px', PRIMARY_COMPUTER]
];

export function splitHardwareOS(label = '') {
  const s = String(label).toLowerCase();
  const hit = LEGACY_HARDWARE.find(([k]) => s.includes(k));
  const [, computerType, mobileDevice, primaryDevice] = hit || [0, NO_DEVICE, 'Mid-range Smartphone / 390px', PRIMARY_MOBILE];
  return { computerType, mobileDevice, primaryDevice };
}

const LEGACY_CHANNEL = {
  'Email & Push Alerts': 'Email + Push Notifications',
  'SMS / Messaging': 'SMS / Text',
  'Desktop Web App': 'Email',
  'Native Mobile App': 'Push Notifications',
  'Mobile Web Browser': 'SMS / Text'
};
export function legacyChannel(label) { return LEGACY_CHANNEL[label] ?? label; }
