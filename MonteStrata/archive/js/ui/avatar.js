// js/ui/avatar.js

const PALETTES = [
  { bg: '#1d4ed8', fg: '#eff6ff', accent: '#93c5fd' },
  { bg: '#0f766e', fg: '#f0fdfa', accent: '#5eead4' },
  { bg: '#7e22ce', fg: '#faf5ff', accent: '#d8b4fe' },
  { bg: '#b45309', fg: '#fffbeb', accent: '#fcd34d' },
  { bg: '#be123c', fg: '#fff1f2', accent: '#fda4af' }
];

function getInitials(fullName = 'UX Persona') {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

function hashString(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Builds an accessible inline SVG avatar element for a persona.
 * @param {Object} persona
 * @returns {SVGElement}
 */
export function createAvatarSvg(persona) {
  const seedKey = `${persona.demographics.fullName}-${persona.demographics.ageGroup}-${persona.demographics.gender}`;
  const palette = PALETTES[hashString(seedKey) % PALETTES.length];
  const initials = getInitials(persona.demographics.fullName);

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 80 80');
  svg.setAttribute('width', '64');
  svg.setAttribute('height', '64');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Avatar badge for ${persona.demographics.fullName}`);
  svg.classList.add('persona-avatar');

  const circleBg = document.createElementNS(svgNS, 'circle');
  circleBg.setAttribute('cx', '40');
  circleBg.setAttribute('cy', '40');
  circleBg.setAttribute('r', '38');
  circleBg.setAttribute('fill', palette.bg);
  circleBg.setAttribute('stroke', palette.accent);
  circleBg.setAttribute('stroke-width', '3');

  const text = document.createElementNS(svgNS, 'text');
  text.setAttribute('x', '40');
  text.setAttribute('y', '46');
  text.setAttribute('text-anchor', 'middle');
  text.setAttribute('fill', palette.fg);
  text.setAttribute('font-size', '22');
  text.setAttribute('font-weight', '700');
  text.setAttribute('font-family', 'system-ui, -apple-system, sans-serif');
  text.textContent = initials;

  svg.append(circleBg, text);
  return svg;
}
