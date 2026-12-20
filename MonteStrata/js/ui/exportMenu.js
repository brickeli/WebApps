// js/ui/exportMenu.js
// Behaviour for the <details class="export-menu"> dropdowns: runs onSelect(name) for a [data-export] item,
// then closes. Esc and clicks outside also close it. Esc returns focus to the summary button.
export function initExportMenu(menu, onSelect) {
  if (!menu) return;
  const close = (focus) => { menu.open = false; if (focus) menu.querySelector('summary')?.focus(); };
  menu.addEventListener('click', (e) => {
    const item = e.target.closest('[data-export]');
    if (!item || item.disabled) return;
    onSelect(item.dataset.export);
    close(true);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) close(true); });
  document.addEventListener('pointerdown', (e) => { if (menu.open && !menu.contains(e.target)) close(false); });
}
