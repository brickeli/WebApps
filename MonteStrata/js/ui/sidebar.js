// js/ui/sidebar.js
// Collapse / expand button for the left menu. The state is kept on <html data-sidebar> (an inline script in each
// page's <head> restores it before first paint) and remembered in localStorage.
const KEY = 'ux_sidebar_collapsed';

/** Phones (under 640px): the menu becomes a drawer opened from the hamburger button in the top bar. */
function initMobileMenu() {
  const $ = (id) => document.getElementById(id);
  const root = document.documentElement;
  const openBtn = $('menu-btn'), closeBtn = $('menu-close'), scrim = $('menu-scrim'), sidebar = $('sidebar');
  const main = document.querySelector('.app__main');
  if (!openBtn || !sidebar || !scrim) return;
  const phone = window.matchMedia('(max-width: 640px)');
  const isOpen = () => root.getAttribute('data-menu') === 'open';

  const set = (open, returnFocus = true) => {
    if (open) root.setAttribute('data-menu', 'open'); else root.removeAttribute('data-menu');
    openBtn.setAttribute('aria-expanded', String(open));
    openBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    scrim.hidden = !open;
    if (main) main.inert = open; // keep keyboard and screen-reader focus inside the open menu
    if (open) closeBtn?.focus(); else if (returnFocus) openBtn.focus();
  };

  openBtn.addEventListener('click', () => set(!isOpen()));
  closeBtn?.addEventListener('click', () => set(false));
  scrim.addEventListener('click', () => set(false, false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen() || !phone.matches) return;
    if (!document.getElementById('settings-panel')?.hidden) return; // Esc closes the settings popover first
    set(false);
  });
  phone.addEventListener('change', (e) => { if (!e.matches && isOpen()) set(false, false); });
}

export function initSidebar() {
  initMobileMenu();
  const btn = document.getElementById('sidebar-toggle');
  if (!btn) return;
  const root = document.documentElement;

  const apply = (collapsed, remember) => {
    if (collapsed) root.setAttribute('data-sidebar', 'collapsed'); else root.removeAttribute('data-sidebar');
    const label = collapsed ? 'Expand menu' : 'Collapse menu';
    btn.setAttribute('aria-expanded', String(!collapsed));
    btn.setAttribute('aria-label', label);
    btn.title = label;
    if (remember) { try { localStorage.setItem(KEY, collapsed ? '1' : '0'); } catch { /* storage unavailable */ } }
  };

  apply(root.getAttribute('data-sidebar') === 'collapsed', false);
  btn.addEventListener('click', () => apply(root.getAttribute('data-sidebar') !== 'collapsed', true));
}
