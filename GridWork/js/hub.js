// js/hub.js
import { initTheme } from '../shared/js/theme.js';
import { createGameStorage } from '../shared/js/storage.js';
import { initHead } from '../shared/js/seo.js';

initHead('hub');

initTheme(document.getElementById('theme-menu-btn'));

const GAMES = [
    { storageKey: 'gridwork_sudoku_stats', pillId: 'sudoku-stat-pill' },
    { storageKey: 'gridwork_nonogram_stats', pillId: 'nonogram-stat-pill' },
    { storageKey: 'gridwork_hitori_stats', pillId: 'hitori-stat-pill' },
    { storageKey: 'gridwork_kenken_stats', pillId: 'kenken-stat-pill' }
];

GAMES.forEach(({ storageKey, pillId }) => {
    const pill = document.getElementById(pillId);
    if (!pill) return;

    const count = createGameStorage(storageKey).getStats().length;
    pill.textContent = `${count} Solved`;
});
