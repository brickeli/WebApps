// shared/js/theme-init.js
// Runs before first paint (a plain blocking script in <head>) so a saved dark theme never flashes light.
// theme.js owns the toggle button and the migration of the old key; this only applies the saved value.
(function () {
    try {
        var theme = localStorage.getItem('gridwork_theme') || localStorage.getItem('sudoku_theme');
        if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    } catch (e) { /* storage blocked: stay on the light theme */ }
})();
