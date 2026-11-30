// kenken/js/main.js
import { generateKenKenPuzzle, isCageSatisfied } from './solver.js';
import * as UI from './ui.js';
import { createGameStorage, createSaveSlot } from '../../shared/js/storage.js';
import { initShell } from '../../shared/js/shell.js';
import { createGameController, createKeyboardRouter } from '../../shared/js/gameController.js';
import { initHead } from '../../shared/js/seo.js';

initHead('kenken');

const KENKEN_HOW_TO = `
    <h3>Goal</h3>
    <p>Fill the <strong>N×N</strong> grid with the digits <strong>1 through N</strong> so no number repeats in any row or column, while satisfying every outlined cage's math target.</p>
    <h3>Cages &amp; Operations</h3>
    <ul>
        <li><strong>Target + Operation:</strong> The numbers inside each heavy-bordered cage must combine using the clue's operation (<kbd>+</kbd>, <kbd>−</kbd>, <kbd>×</kbd>, <kbd>÷</kbd>) to equal its target.</li>
        <li><strong>Single-Cell Cages:</strong> A clue with no operator is a freebie—enter that exact digit.</li>
        <li><strong>Repeats Inside Cages:</strong> Digits <em>may</em> repeat inside a cage as long as they don't repeat in the same row or column.</li>
    </ul>
    <h3>Controls &amp; Shortcuts</h3>
    <ul>
        <li>Select a cell and tap the keypad—or use <kbd>Arrows</kbd> and number keys <kbd>1</kbd>–<kbd>7</kbd>.</li>
        <li><kbd>N</kbd> toggle Notes, <kbd>Backspace</kbd> clear cell, <kbd>Z</kbd> undo, <kbd>H</kbd> hint, <kbd>P</kbd> pause.</li>
    </ul>
`;

const storage = createGameStorage('gridwork_kenken_stats', 50);

const state = {
    size: 4,
    difficultyLabel: 'Easy',
    solution: [],
    cages: [],
    playerGrid: [],
    notes: [],
    hintCells: new Set(),
    undoStack: [],
    selected: { r: 0, c: 0 },
    isNotesMode: false,
    hintsUsed: 0,
    seconds: 0,
    active: false,
    paused: false
};

const slot = createSaveSlot('gridwork_kenken_save');

const shell = initShell({
    storage,
    title: 'KENKEN',
    difficulties: [
        { label: 'Easy', dataset: { size: 4 } },
        { label: 'Medium', dataset: { size: 5 } },
        { label: 'Hard', dataset: { size: 6 } },
        { label: 'Expert', dataset: { size: 7 } }
    ],
    modeToggle: {
        activeClass: 'notes-active',
        syncSelector: '.keypad',
        off: { icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', label: 'Notes Mode:', badge: 'OFF' },
        on: { icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', label: 'Notes Mode:', badge: 'ON' }
    },
    howToHtml: KENKEN_HOW_TO,
    onDifficultyChange: ({ label, dataset }) => {
        state.size = Number(dataset.size) || 4;
        state.difficultyLabel = label;
        initGame();
    },
    onModeToggle: toggleNotesMode,
    onUndo: performUndo,
    onHint: performHint,
    onReset: resetPuzzle,
    onNewGame: initGame,
    restoreFocus: () => UI.focusCell(state.size, state.selected.r, state.selected.c),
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
    onResume: () => UI.focusCell(state.size, state.selected.r, state.selected.c)
});
game.bindControls();

// Bind shell-injected controls
function sync() {
    const { conflicts, completed } = UI.syncBoardUI({
        size: state.size,
        cages: state.cages,
        playerGrid: state.playerGrid,
        hintCells: state.hintCells,
        notes: state.notes,
        selected: state.selected
    });
    shell.trackConflicts(conflicts, 'Conflict: repeated number in a row or column');
    shell.trackCompletions(completed);
}

function selectCell(r, c, moveFocus = false) {
    if (state.paused) return;
    state.selected = { r, c };
    sync();
    if (moveFocus) UI.focusCell(state.size, r, c);
}

function toggleNotesMode() {
    if (state.paused) return;
    state.isNotesMode = !state.isNotesMode;
    shell.setMode(state.isNotesMode);
}

function initGame() {
    const puzzle = generateKenKenPuzzle(state.size);
    Object.assign(state, {
        size: puzzle.size,
        solution: puzzle.solution,
        cages: puzzle.cages,
        playerGrid: Array.from({ length: puzzle.size }, () => Array(puzzle.size).fill(0)),
        notes: Array.from({ length: puzzle.size }, () =>
            Array.from({ length: puzzle.size }, () => Array(puzzle.size + 1).fill(false))
        ),
        undoStack: [],
        selected: { r: 0, c: 0 }
    });
    state.hintCells.clear();

    game.start();
    renderAll();
}

function renderAll() {
    // New or restored board: remember what is already complete so it is not announced.
    shell.trackCompletions(UI.completedUnits(state.size, state.cages, state.playerGrid).map(u => u.name), { silent: true });
    UI.renderKeypad(state.size, state.isNotesMode, inputNumber);
    UI.renderBoard({
        size: state.size,
        cages: state.cages,
        playerGrid: state.playerGrid,
        hintCells: state.hintCells,
        notes: state.notes,
        selected: state.selected,
        onSelectCell: selectCell
    });
}

function resetPuzzle() {
    if (!state.solution.length) return;
    state.undoStack = [];
    state.hintCells.clear();
    state.playerGrid = Array.from({ length: state.size }, () => Array(state.size).fill(0));
    state.notes = Array.from({ length: state.size }, () =>
        Array.from({ length: state.size }, () => Array(state.size + 1).fill(false))
    );
    game.start();
    sync();
}

function recordMove() {
    state.undoStack.push({
        grid: state.playerGrid.map(row => [...row]),
        notes: state.notes.map(row => row.map(cell => [...cell])),
        hints: new Set(state.hintCells),
        selected: { ...state.selected }
    });
}

function clearPeerNotes(r, c, val) {
    for (let i = 0; i < state.size; i++) {
        state.notes[r][i][val] = false;
        state.notes[i][c][val] = false;
    }
}

function inputNumber(num) {
    if (!state.active || state.paused || num < 0 || num > state.size) return;
    const { r, c } = state.selected;
    const key = `${r},${c}`;
    if (state.hintCells.has(key)) return;

    recordMove();

    if (num === 0) {
        state.playerGrid[r][c] = 0;
        state.notes[r][c].fill(false);
    } else if (state.isNotesMode) {
        state.playerGrid[r][c] = 0;
        state.notes[r][c][num] = !state.notes[r][c][num];
    } else {
        state.playerGrid[r][c] = state.playerGrid[r][c] === num ? 0 : num;
        state.notes[r][c].fill(false);
        if (state.playerGrid[r][c] !== 0) clearPeerNotes(r, c, num);
    }

    sync();
    checkWin();
}

function performUndo() {
    if (!state.active || state.paused) return;
    if (!state.undoStack.length) { shell.announce('Nothing to undo'); return; }
    const prev = state.undoStack.pop();
    state.playerGrid = prev.grid;
    state.notes = prev.notes;
    state.hintCells = prev.hints;
    state.selected = prev.selected;
    sync();
    UI.focusCell(state.size, state.selected.r, state.selected.c);
    shell.announce('Move undone');
}

function performHint() {
    if (!state.active || state.paused) return;
    const candidates = [];

    for (let r = 0; r < state.size; r++) {
        for (let c = 0; c < state.size; c++) {
            if (state.playerGrid[r][c] !== state.solution[r][c]) {
                candidates.push({ r, c });
            }
        }
    }
    if (!candidates.length) { shell.announce('No hints available'); return; }

    recordMove();
    const { r, c } = candidates[Math.floor(Math.random() * candidates.length)];
    const val = state.solution[r][c];

    state.playerGrid[r][c] = val;
    state.notes[r][c].fill(false);
    state.hintCells.add(`${r},${c}`);
    state.hintsUsed++;
    clearPeerNotes(r, c, val);
    state.selected = { r, c };

    sync();
    UI.focusCell(state.size, r, c);
    shell.announce(`Hint: row ${r + 1}, column ${c + 1} is ${val}`);
    checkWin();
}

function checkWin() {
    if (!state.active) return;
    const size = state.size;

    // 1. Every row and column contains 1..size without repeats
    for (let i = 0; i < size; i++) {
        const rowSet = new Set();
        const colSet = new Set();
        for (let j = 0; j < size; j++) {
            const rv = state.playerGrid[i][j];
            const cv = state.playerGrid[j][i];
            if (rv < 1 || rv > size || cv < 1 || cv > size) return;
            rowSet.add(rv);
            colSet.add(cv);
        }
        if (rowSet.size !== size || colSet.size !== size) return;
    }

    // 2. Every cage satisfies its arithmetic target
    for (const cage of state.cages) {
        const vals = cage.cells.map(({ r, c }) => state.playerGrid[r][c]);
        if (!isCageSatisfied(cage, vals)) return;
    }

    game.complete({ difficulty: `${state.difficultyLabel} (${size}×${size})` });
}

// --- Event Wiring ---

createKeyboardRouter({
    shell,
    game,
    grid: {
        rows: () => state.size,
        position: () => state.selected,
        moveTo: (r, c) => selectCell(r, c, true)
    },
    keys: { n: toggleNotesMode, m: toggleNotesMode, h: performHint, z: performUndo },
    ctrlKeys: { z: performUndo },
    onKey: (e) => {
        if (e.key >= '1' && e.key <= String(state.size)) {
            e.preventDefault();
            inputNumber(Number(e.key));
            return true;
        }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
            e.preventDefault();
            inputNumber(0);
            return true;
        }
        return false;
    }
});

function snapshotGame() {
    if (!state.active) return null;
    const { size, difficultyLabel, solution, cages, playerGrid, notes, selected, seconds, hintsUsed } = state;
    const moves = playerGrid.flat().filter(Boolean).length;
    return { moves, size, difficultyLabel, solution, cages, playerGrid, notes, selected, seconds, hintsUsed, hintCells: [...state.hintCells] };
}

function restoreGame(saved) {
    if (!saved.cages?.length || saved.playerGrid?.length !== saved.size) throw new Error('bad save');
    Object.assign(state, {
        size: saved.size, difficultyLabel: saved.difficultyLabel, solution: saved.solution,
        cages: saved.cages, playerGrid: saved.playerGrid, notes: saved.notes,
        hintCells: new Set(saved.hintCells), selected: saved.selected, undoStack: []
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
