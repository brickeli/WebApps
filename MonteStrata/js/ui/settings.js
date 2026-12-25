// js/ui/settings.js
// Gear-button settings popover shared by both pages. Currently holds the theme choice.
import { currentTheme, applyTheme } from './theme.js';

export function initSettings() {
  const btn = document.getElementById('settings-btn');
  const panel = document.getElementById('settings-panel');
  if (!btn || !panel) return;
  const radios = [...panel.querySelectorAll('input[name="theme"]')];

  const syncRadios = () => { const t = currentTheme(); radios.forEach((r) => { r.checked = r.value === t; }); };
  syncRadios();
  radios.forEach((r) => r.addEventListener('change', () => { if (r.checked) applyTheme(r.value); }));

  const isOpen = () => !panel.hidden;
  const open = () => {
    syncRadios();
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    (radios.find((r) => r.checked) || radios[0])?.focus();
  };
  const close = (returnFocus = true) => {
    if (!isOpen()) return;
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    if (returnFocus) btn.focus();
  };

  btn.addEventListener('click', () => (isOpen() ? close() : open()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { e.preventDefault(); close(); } });
  document.addEventListener('pointerdown', (e) => { if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) close(false); });
  // Tabbing out of the popover closes it (it is not modal)
  panel.addEventListener('focusout', (e) => { if (isOpen() && e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== btn) close(false); });
}


export function syncScrollFade(el) {
  const remaining = el.scrollWidth - el.clientWidth - el.scrollLeft;
  const canScrollRight = remaining > 2;
  el.classList.toggle('is-at-end', !canScrollRight);
}

document.querySelectorAll('.scroll-fade').forEach((el) => {
  syncScrollFade(el);
  el.addEventListener('scroll', () => syncScrollFade(el), { passive: true });
});

window.addEventListener('resize', () => {
  document.querySelectorAll('.scroll-fade').forEach(syncScrollFade);
});
