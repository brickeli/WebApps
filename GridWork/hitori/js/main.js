// hitori/js/main.js
import { generateHitoriPuzzle, areUnshadedConnected } from './solver.js';
import * as UI from './ui.js';
import { createGameStorage, createSaveSlot } from '../../shared/js/storage.js';
import { initShell } from '../../shared/js/shell.js';
import { createGameController, createKeyboardRouter } from '../../shared/js/gameController.js';
import { initHead } from '../../shared/js/seo.js';

initHead('hitori');

const HITORI_HOW_TO = `
    <h3>Goal</h3>
    <p>Shade out duplicate numbers so no digit appears more than once in any row or column.</p>
    <h3>Rules</h3>
    <ul>
        <li><strong>No Repeat Numbers:</strong> Every unshaded number in a row or column must be unique.</li>
        <li><strong>No Touching Shaded Cells:</strong> Shaded cells cannot touch horizontally or vertically (diagonals are fine).</li>
        <li><strong>Stay Connected:</strong> All remaining unshaded cells must form a single connected group.</li>
    </ul>
    <h3>Controls &amp; Shortcuts</h3>
    <ul>
        <li><strong>Tap / Click</strong> cycles a cell (or uses your active <strong>Shade / Circle</strong> mode); <strong>Right-Click</strong> circles a safe number.</li>
        <li><kbd>Arrows</kbd> move focus, <kbd>S</kbd> shade, <kbd>C</kbd> circle, <kbd>M</kbd> toggle mode, <kbd>Z</kbd> undo, <kbd>H</kbd> hint.</li>
    </ul>
`;

const storage = createGameStorage('gridwork_hitori_stats', 50);

const state = {
    size: 5,
    difficultyLabel: 'Easy',
    numbers: [],
    solution: [],
    playerGrid: [], // 0 = unknown, 1 = shaded, 2 = circled
    hintCells: new Set(),
    undoStack: [],
    focused: { r: 0, c: 0 },
    safeMode: false,
    hintsUsed: 0,
    seconds: 0,
    active: false,
    paused: false
};

const slot = createSaveSlot('gridwork_hitori_save');

const shell = initShell({
    storage,
    title: 'HITORI',
    difficulties: [
        { label: 'Easy', dataset: { size: 5 } },
        { label: 'Medium', dataset: { size: 7 } },
        { label: 'Hard', dataset: { size: 8 } },
        { label: 'Expert', dataset: { size: 9 } }
    ],
    modeToggle: {
        activeClass: 'cross-active',
        off: { icon: '<rect x="4" y="4" width="16" height="16" rx="2" fill="#4f46e5" stroke="none"/>', label: 'Shade Mode:', badge: 'ON' },
        on: { icon: '<circle cx="12" cy="12" r="8" />', label: 'Circle Mode:', badge: 'ON' }
    },
    howToHtml: HITORI_HOW_TO,
    onDifficultyChange: ({ label, dataset }) => {
        state.size = Number(dataset.size) || 5;
        state.difficultyLabel = label;
        initGame();
    },
    onModeToggle: toggleSafeMode,
    onUndo: performUndo,
    onHint: performHint,
    onReset: resetPuzzle,
    onNewGame: initGame,
    restoreFocus: () => UI.focusCell(state.size, state.focused.r, state.focused.c),
    onWinClose: () => {
        initGame();
        UI.focusCell(state.size, 0, 0);
    }
});

const game = createGameController({
    state,
    shell,
    storage,
    slot,
    renderTimer: shell.renderTimer,
    onResume: () => UI.focusCell(state.size, state.focused.r, state.focused.c)
});
game.bindControls();

// Bind controls after initShell injects them
function toggleSafeMode() {
    state.safeMode = !state.safeMode;
    shell.setMode(state.safeMode);
}
function sync() {
    shell.trackConflicts(UI.syncBoardUI(state.size, state.numbers, state.playerGrid, state.hintCells), 'Conflict: a rule is broken');
}

function initGame() {
    const puzzle = generateHitoriPuzzle(state.size);
    Object.assign(state, {
        size: puzzle.size,
        numbers: puzzle.numbers,
        solution: puzzle.solution,
        playerGrid: Array.from({ length: puzzle.size }, () => new Array(puzzle.size).fill(0)),
        undoStack: [],
        focused: { r: 0, c: 0 }
    });
    state.hintCells.clear();

    game.start();
    renderAll();
}

function renderAll() {
    UI.renderBoard({
        size: state.size,
        numbers: state.numbers,
        playerGrid: state.playerGrid,
        hintCells: state.hintCells,
        onCellClick: handleCellPrimaryClick,
        onCellRightClick: handleCellSecondaryClick,
        onCellFocus: (r, c) => { state.focused = { r, c }; }
    });
}

function resetPuzzle() {
    if (!state.numbers.length) return;
    state.undoStack = [];
    state.hintCells.clear();
    state.playerGrid = Array.from({ length: state.size }, () => new Array(state.size).fill(0));
    game.start();
    sync();
}

function setCellState(r, c, nextVal) {
    if (!state.active || state.paused) return;
    const prevVal = state.playerGrid[r][c];
    if (prevVal === nextVal) return;

    state.undoStack.push({ r, c, prevVal });
    state.playerGrid[r][c] = nextVal;
    sync();
    checkWin();
}

function handleCellPrimaryClick(r, c) {
    const cur = state.playerGrid[r][c];
    const target = state.safeMode ? 2 : 1;
    setCellState(r, c, cur === target ? 0 : target);
}

function handleCellSecondaryClick(r, c) {
    const cur = state.playerGrid[r][c];
    const target = state.safeMode ? 1 : 2;
    setCellState(r, c, cur === target ? 0 : target);
}

function performUndo() {
    if (!state.active || state.paused) return;
    if (!state.undoStack.length) { shell.announce('Nothing to undo'); return; }
    const { r, c, prevVal } = state.undoStack.pop();
    state.playerGrid[r][c] = prevVal;
    sync();
    UI.focusCell(state.size, r, c);
    shell.announce('Move undone');
}

function performHint() {
    if (!state.active || state.paused) return;
    const candidates = [];

    for (let r = 0; r < state.size; r++) {
        for (let c = 0; c < state.size; c++) {
            const target = state.solution[r][c]; // 1 = SHADED, 2 = WHITE (circled)
            if (state.playerGrid[r][c] !== target) {
                candidates.push({ r, c, target });
            }
        }
    }
    if (!candidates.length) { shell.announce('No hints available'); return; }

    const { r, c, target } = candidates[Math.floor(Math.random() * candidates.length)];
    state.undoStack.push({ r, c, prevVal: state.playerGrid[r][c] });
    state.playerGrid[r][c] = target;
    state.hintCells.add(`${r},${c}`);
    state.hintsUsed++;
    sync();
    UI.focusCell(state.size, r, c);
    shell.announce(`Hint: row ${r + 1}, column ${c + 1} ${target === 1 ? 'shaded' : 'circled'}`);
    checkWin();
}

function checkWin() {
    if (!state.active) return;
    const size = state.size;

    // 1. No adjacent shaded cells
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (state.playerGrid[r][c] !== 1) continue;
            if (r + 1 < size && state.playerGrid[r + 1][c] === 1) return;
            if (c + 1 < size && state.playerGrid[r][c + 1] === 1) return;
        }
    }

    // 2. All unshaded numbers unique in every row and column
    for (let i = 0; i < size; i++) {
        const rowSeen = new Set();
        const colSeen = new Set();
        for (let j = 0; j < size; j++) {
            if (state.playerGrid[i][j] !== 1) {
                const v = state.numbers[i][j];
                if (rowSeen.has(v)) return;
                rowSeen.add(v);
            }
            if (state.playerGrid[j][i] !== 1) {
                const v = state.numbers[j][i];
                if (colSeen.has(v)) return;
                colSeen.add(v);
            }
        }
    }

    // 3. All unshaded cells form one connected region
    if (!areUnshadedConnected(size, (r, c) => state.playerGrid[r][c] === 1)) return;

    game.complete({ difficulty: `${state.difficultyLabel} (${size}×${size})` });
}

// --- Event Wiring ---

const toggleCell = (target) => () => {
    const { r, c } = state.focused;
    setCellState(r, c, state.playerGrid[r][c] === target ? 0 : target);
};

createKeyboardRouter({
    shell,
    game,
    grid: {
        rows: () => state.size,
        position: () => state.focused,
        moveTo: (r, c) => {
            state.focused = { r, c };
            UI.focusCell(state.size, r, c);
        }
    },
    keys: { s: toggleCell(1), c: toggleCell(2), m: toggleSafeMode, n: toggleSafeMode, h: performHint, z: performUndo },
    ctrlKeys: { z: performUndo },
    onKey: (e) => {
        if (e.key !== 'Backspace' && e.key !== 'Delete') return false;
        e.preventDefault();
        setCellState(state.focused.r, state.focused.c, 0);
        return true;
    }
});

function snapshotGame() {
    if (!state.active) return null;
    const { size, difficultyLabel, numbers, solution, playerGrid, seconds, hintsUsed } = state;
    const moves = playerGrid.flat().filter(Boolean).length;
    return { moves, size, difficultyLabel, numbers, solution, playerGrid, seconds, hintsUsed, hintCells: [...state.hintCells] };
}

function restoreGame(saved) {
    if (!saved.numbers?.length || saved.playerGrid?.length !== saved.size) throw new Error('bad save');
    Object.assign(state, {
        size: saved.size, difficultyLabel: saved.difficultyLabel, numbers: saved.numbers,
        solution: saved.solution, playerGrid: saved.playerGrid,
        hintCells: new Set(saved.hintCells), focused: { r: 0, c: 0 }, undoStack: []
    });
    shell.setActiveDifficulty(state.difficultyLabel);
    renderAll();
    game.resume(saved);
}

// --- Save / restore ---
// Restored puzzles open paused; a bad or outdated save falls back to a fresh puzzle.
const saved = slot.load();
try {
    if (!saved) throw new Error('no save');
    restoreGame(saved);
} catch {
    slot.clear();
    initGame();
}
slot.autosave(snapshotGame);
