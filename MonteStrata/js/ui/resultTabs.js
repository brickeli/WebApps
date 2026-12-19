// js/ui/resultTabs.js
// Accessible tabs (WAI-ARIA tabs pattern) switching between the Cohort Stress-Test results and the
// Process Metrics panels. Panels stay in the DOM, so a re-run updates both and keeps the active tab.

export function initResultTabs() {
  const tablist = document.getElementById('result-tablist');
  if (!tablist) return;
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];

  function select(tab, { focus = false } = {}) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(tabs[(next + tabs.length) % tabs.length], { focus: true });
    });
  });

  select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]);
}
