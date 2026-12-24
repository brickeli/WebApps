// js/ui/icons.js
const SVG_NS = 'http://www.w3.org/2000/svg';

export function svg(viewBox, size, markup, attrs = {}) {
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('width', String(size));
  el.setAttribute('height', String(size));
  el.setAttribute('class', attrs.class ?? 'icon');
  el.setAttribute('fill', attrs.fill ?? 'none');
  el.setAttribute('stroke', attrs.stroke ?? 'currentColor');
  el.setAttribute('stroke-width', String(attrs['stroke-width'] ?? 2));
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');
  el.innerHTML = markup;
  return el;
}

export const ICON = {
  check: () => svg('0 0 24 24', 12, '<path d="M5 12l5 5 9-10"/>', { 'stroke-width': 3 }),
  info: () => svg('0 0 24 24', 18, '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>', { 'stroke-width': 2 }),
  chevron: () => svg('0 0 24 24', 16, '<path class="link-btn__chev" d="M6 9l6 6 6-6"/>', { 'stroke-width': 2.5 }),
  dots: () => svg('0 0 24 24', 20, '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>', { fill: 'currentColor', stroke: 'none' }),
  save: () => svg('0 0 24 24', 16, '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>'),
  trash: () => svg('0 0 24 24', 16, '<path d="M3 6h18"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
  export: () => svg('0 0 24 24', 16, '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>'),
  download: () => svg('0 0 24 24', 16, '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
  edit: () => svg('0 0 24 24', 16, '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z"/>'),
  persona: () => svg('0 0 24 24', 20, '<circle cx="9" cy="9" r="3.5"/><path d="M2.5 21c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5"/><path d="M18.5 2.5l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1z"/>'),
  play: () => svg('0 0 24 24', 20, '<path d="M7 4l13 8-13 8z"/>'),
  arrowRight: () => svg('0 0 24 24', 16, '<path d="M5 12h14"/><path d="M12 5l7 7-7 7"/>')
};


export function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    if (el.dataset.iconApplied === '1') return;
    const factory = ICON[el.dataset.icon];
    if (typeof factory === 'function') {
      el.prepend(factory());
      el.dataset.iconApplied = '1';
    }
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => hydrateIcons(), { once: true });
  } else {
    hydrateIcons();
  }
}
