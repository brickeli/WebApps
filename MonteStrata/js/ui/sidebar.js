// js/ui/sidebar.js
// Collapse / expand button for the left menu. The state is kept on <html data-sidebar> (an inline script in each
// page's <head> restores it before first paint) and remembered in localStorage.
const KEY = 'ux_sidebar_collapsed';

export function initSidebar() {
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
