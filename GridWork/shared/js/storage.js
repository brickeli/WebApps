// shared/js/storage.js
export function formatTime(totalSeconds) {
    const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
    const seconds = String(totalSeconds % 60).padStart(2, '0');
    return `${minutes}:${seconds}`;
}

export function createGameStorage(storageKey, maxEntries = 50) {
    function getStats() {
        try {
            return JSON.parse(localStorage.getItem(storageKey)) || [];
        } catch {
            return [];
        }
    }

    function saveStat({ difficulty, hints, timeVal }) {
        const stats = getStats();
        const now = new Date();

        stats.push({
            timestamp: now.getTime(),
            date: now.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
            difficulty,
            hints,
            time: formatTime(timeVal),
            timeVal
        });

        localStorage.setItem(storageKey, JSON.stringify(stats.slice(-maxEntries)));
    }

    return { getStats, saveStat };
}

// A puzzle is only worth resuming once the player has put at least this many entries on the board.
export const MIN_SAVED_MOVES = 3;

/**
 * One saved in-progress puzzle per game. `autosave(getSnapshot)` writes when the page is hidden or
 * closed. getSnapshot returns:
 *   - null to leave the slot alone (no puzzle in progress, e.g. already solved or still generating), or
 *   - { moves, ...state }, where `moves` is how many entries the player has on the board. Fewer than
 *     MIN_SAVED_MOVES clears the slot instead, so a barely started puzzle is never resumed over a new one.
 */
export function createSaveSlot(key, version = 1) {
    function load() {
        try {
            const data = JSON.parse(localStorage.getItem(key));
            return data && data.v === version ? data.state : null;
        } catch {
            return null;
        }
    }
    function save(state) {
        try { localStorage.setItem(key, JSON.stringify({ v: version, state })); } catch { /* storage full or blocked */ }
    }
    function clear() {
        try { localStorage.removeItem(key); } catch { /* ignore */ }
    }
    function autosave(getSnapshot) {
        const write = () => {
            const snap = getSnapshot();
            if (!snap) return;
            const { moves, ...state } = snap;
            if (moves >= MIN_SAVED_MOVES) save(state);
            else clear();
        };
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') write(); });
        window.addEventListener('pagehide', write);
    }
    return { load, save, clear, autosave };
}
