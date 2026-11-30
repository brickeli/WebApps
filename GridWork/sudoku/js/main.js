// sudoku/js/main.js
import { isValid } from './solver.js';
import { generatePuzzle } from './generator.js';
import * as UI from './ui.js';
import { createGameStorage, createSaveSlot } from '../../shared/js/storage.js';
import { initShell } from '../../shared/js/shell.js';
import { createGameController, createKeyboardRouter } from '../../shared/js/gameController.js';
import { initHead } from '../../shared/js/seo.js';

initHead('sudoku');

const storage = createGameStorage('gridwork_sudoku_stats', 25);

const state = {
    board: Array(81).fill(0),
    solution: Array(81).fill(0),
    givens: Array(81).fill(false),
    hints: Array(81).fill(false),
    notes: Array.from({ length: 81 }, () => Array(10).fill(false)),
    undoStack: [],
    selectedCell: null,
    currentClues: 38,
    currentDiffLabel: 'Easy',
    isNotesMode: false,
    isAutoNotesEnabled: false,
    active: false,
    paused: false,
    hintsUsed: 0,
    seconds: 0
};

const SUDOKU_HOW_TO = `
    <h3>Goal</h3>
    <p>Fill the 9×9 grid so every row, column, and 3×3 box contains the digits <strong>1 through 9</strong> without repeats.</p>
    <h3>Tools</h3>
    <ul>
        <li><strong>Notes Mode:</strong> Pencil in small candidate digits inside empty cells to track possibilities.</li>
        <li><strong>Auto Notes:</strong> Automatically populates valid candidates for all open cells.</li>
        <li><strong>Undo &amp; Hint:</strong> Step backward through moves or reveal a single verified cell.</li>
    </ul>
    <h3>Controls &amp; Shortcuts</h3>
    <ul>
        <li>Select a cell and tap a number on the keypad—or use <kbd>Arrows</kbd> and keys <kbd>1</kbd>–<kbd>9</kbd>.</li>
        <li><kbd>N</kbd> toggle Notes, <kbd>Backspace</kbd> clear cell, <kbd>Z</kbd> undo, <kbd>H</kbd> hint.</li>
    </ul>
`;

const slot = createSaveSlot('gridwork_sudoku_save');

const shell = initShell({
    storage,
    title: 'SUDOKU',
    difficulties: [
        { label: 'Easy', dataset: { clues: 38 } },
        { label: 'Medium', dataset: { clues: 32 } },
        { label: 'Hard', dataset: { clues: 27 } },
        { label: 'Expert', dataset: { clues: 23 } },
        { label: 'Master', dataset: { clues: 19 } }
    ],
    modeToggle: {
        activeClass: 'notes-active',
        syncSelector: '.keypad',
        off: { icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', label: 'Notes Mode:', badge: 'OFF' },
        on: { icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>', label: 'Notes Mode:', badge: 'ON' }
    },
    howToHtml: SUDOKU_HOW_TO,
    extraMenuItems: [{
        id: 'autonotes-menu-btn',
        label: 'Auto Notes',
        icon: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
        badgeId: 'autonotes-status',
        badgeText: 'OFF'
    }],
    onDifficultyChange: ({ label, dataset }) => {
        state.currentClues = Number(dataset.clues);
        state.currentDiffLabel = label;
        newGame();
    },
    onModeToggle: toggleNotesMode,
    onUndo: undo,
    onHint: provideHint,
    onReset: resetPuzzle,
    onNewGame: newGame
});

const game = createGameController({
    state,
    shell,
    storage,
    slot,
    renderTimer: shell.renderTimer,
    onResume: () => { if (state.selectedCell !== null) selectCell(state.selectedCell, true); }
});
game.bindControls();

document.getElementById('autonotes-menu-btn')?.addEventListener('click', toggleAutoNotes);

function triggerRender() {
    UI.renderBoard(state.board, state.solution, state.givens, state.hints, state.notes, state.selectedCell);
    shell.trackConflicts(UI.updateDuplicateHighlights(state.board), 'Conflict: repeated number');
    shell.trackCompletions(UI.updateCompletedUnits(state.board));
}

function recordMove() {
    state.undoStack.push({
        board: [...state.board],
        notes: state.notes.map(cellNotes => [...cellNotes]),
        hints: [...state.hints],
        selectedCell: state.selectedCell
    });
}

function selectCell(index, moveDomFocus = false) {
    if (state.paused) return;
    state.selectedCell = index;
    UI.highlightCellPeers(index);
    if (moveDomFocus && index !== null) {
        UI.focusCell(index);
    }
}

function undo() {
    if (!state.active || state.paused) return;
    if (!state.undoStack.length) { shell.announce('Nothing to undo'); return; }
    const prev = state.undoStack.pop();
    state.board = prev.board;
    state.notes = prev.notes;
    state.hints = prev.hints;
    state.selectedCell = prev.selectedCell;

    triggerRender();
    if (state.selectedCell !== null) UI.highlightCellPeers(state.selectedCell);
    shell.announce('Move undone');
}

function toggleNotesMode() {
    if (state.paused) return;
    state.isNotesMode = !state.isNotesMode;
    shell.setMode(state.isNotesMode);
}

function toggleAutoNotes() {
    if (state.paused || !state.active) return;
    state.isAutoNotesEnabled = !state.isAutoNotesEnabled;
    UI.updateAutoNotesMenuLabel(state.isAutoNotesEnabled);

    if (state.isAutoNotesEnabled) {
        autoFillNotes();
    } else {
        state.notes.forEach(cellNotes => cellNotes.fill(false));
        triggerRender();
    }
}

function clearPeerNotes(index, val) {
    const row = Math.floor(index / 9);
    const col = index % 9;
    const boxRow = Math.floor(row / 3);
    const boxCol = Math.floor(col / 3);

    for (let i = 0; i < 81; i++) {
        const r = Math.floor(i / 9);
        const c = i % 9;
        if (r === row || c === col || (Math.floor(r / 3) === boxRow && Math.floor(c / 3) === boxCol)) {
            state.notes[i][val] = false;
        }
    }
}

function autoFillNotes() {
    for (let i = 0; i < 81; i++) {
        state.notes[i].fill(false);
        if (state.board[i] === 0) {
            for (let num = 1; num <= 9; num++) {
                if (isValid(state.board, i, num)) state.notes[i][num] = true;
            }
        }
    }
    triggerRender();
}

function inputNumber(num) {
    const idx = state.selectedCell;
    if (idx === null || state.givens[idx] || !state.active || state.paused) return;

    recordMove();

    if (num === 0) {
        state.board[idx] = 0;
        state.hints[idx] = false;
        state.notes[idx].fill(false);
    } else if (state.isNotesMode) {
        if (state.board[idx] !== 0) {
            state.board[idx] = 0;
            state.hints[idx] = false;
        }
        state.notes[idx][num] = !state.notes[idx][num];
    } else {
        state.board[idx] = state.board[idx] === num ? 0 : num;
        state.hints[idx] = false;
        state.notes[idx].fill(false);
        if (state.board[idx] !== 0) clearPeerNotes(idx, num);
    }

    triggerRender();
    UI.highlightCellPeers(idx);
    checkWinCondition();
}

function provideHint() {
    if (!state.active || state.paused) return;
    recordMove();

    let targetIdx = state.selectedCell;
    if (targetIdx === null || state.givens[targetIdx] || state.board[targetIdx] === state.solution[targetIdx]) {
        const candidates = [];
        for (let i = 0; i < 81; i++) {
            if (!state.givens[i] && (state.board[i] === 0 || state.board[i] !== state.solution[i])) {
                candidates.push(i);
            }
        }
        if (!candidates.length) { shell.announce('No hints available'); state.undoStack.pop(); return; }
        targetIdx = candidates[Math.floor(Math.random() * candidates.length)];
    }

    state.board[targetIdx] = state.solution[targetIdx];
    state.notes[targetIdx].fill(false);
    state.hints[targetIdx] = true;
    state.hintsUsed++;
    clearPeerNotes(targetIdx, state.solution[targetIdx]);
    selectCell(targetIdx, false);

    if (state.isAutoNotesEnabled) autoFillNotes();
    else triggerRender();
    shell.announce(`Hint: row ${Math.floor(targetIdx / 9) + 1}, column ${targetIdx % 9 + 1} is ${state.solution[targetIdx]}`);
    checkWinCondition();
}

function resetPuzzle() {
    if (!state.solution.length) return;
    state.undoStack.length = 0;

    for (let i = 0; i < 81; i++) {
        if (!state.givens[i]) {
            state.board[i] = 0;
            state.hints[i] = false;
            state.notes[i].fill(false);
        }
    }
    state.selectedCell = null;
    game.start();
    if (state.isAutoNotesEnabled) autoFillNotes();
    else triggerRender();
}

function checkWinCondition() {
    const isComplete = state.board.every((val, idx) => val !== 0 && isValid(state.board, idx, val));
    if (!isComplete) return;

    game.complete({ difficulty: state.currentDiffLabel });
}

// --- Puzzle generation ---
// Generation runs in a Web Worker so Expert and Master never freeze the page. If workers are not
// available (or fail to start) the same code runs on the main thread instead.
let worker = null;
let workerBroken = typeof Worker === 'undefined';
const pending = new Map();
let requestId = 0;
let gameTicket = 0;
let busyTimer = null;

function startWorker() {
    worker = new Worker(new URL('./generator.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
        pending.get(data.id)?.(data);
        pending.delete(data.id);
    };
    worker.onerror = () => {
        workerBroken = true;
        const waiting = [...pending.values()];
        pending.clear();
        worker = null;
        waiting.forEach(resolve => resolve(null));
    };
}

// A request for a new puzzle makes any unfinished one pointless: stop it so it cannot delay the new one.
function cancelGeneration() {
    if (!worker) return;
    worker.terminate();
    worker = null;
    pending.clear();
}

async function generate(clues) {
    if (!workerBroken) {
        try {
            if (!worker) startWorker();
            const id = ++requestId;
            const result = await new Promise(resolve => {
                pending.set(id, resolve);
                worker.postMessage({ id, clues });
            });
            if (result) return result;
        } catch {
            workerBroken = true;
        }
    }
    return generatePuzzle(clues);
}

async function newGame() {
    const ticket = ++gameTicket;
    cancelGeneration();
    clearTimeout(busyTimer);
    game.stop();
    state.active = false;
    // Only show the loading state if it takes noticeable time.
    busyTimer = setTimeout(() => {
        UI.setBusy(true);
        shell.announce('Generating puzzle');
    }, 200);

    const { board, solution } = await generate(state.currentClues);
    if (ticket !== gameTicket) return; // a newer request replaced this one

    clearTimeout(busyTimer);
    UI.setBusy(false);
    state.undoStack.length = 0;
    state.solution = solution;
    state.board = board;
    state.givens = state.board.map(val => val !== 0);
    state.hints = Array(81).fill(false);
    state.notes = Array.from({ length: 81 }, () => Array(10).fill(false));
    state.selectedCell = null;

    if (state.isAutoNotesEnabled) autoFillNotes();
    else triggerRender();
    game.start();
}

// --- Event Wiring ---

UI.dom.keypadBtns.forEach(btn => {
    btn.addEventListener('click', () => inputNumber(Number(btn.dataset.num)));
});

createKeyboardRouter({
    shell,
    game,
    grid: {
        rows: () => 9,
        position: () => (state.selectedCell === null
            ? null
            : { r: Math.floor(state.selectedCell / 9), c: state.selectedCell % 9 }),
        moveTo: (r, c) => selectCell(r * 9 + c, true)
    },
    keys: { n: toggleNotesMode, m: toggleNotesMode, h: provideHint, z: undo },
    ctrlKeys: { z: undo },
    onKey: (e) => {
        if (e.key >= '1' && e.key <= '9') {
            inputNumber(parseInt(e.key, 10));
            return true;
        }
        if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
            inputNumber(0);
            return true;
        }
        return false;
    }
});

UI.initBoardUI((idx) => selectCell(idx, false));

function snapshotGame() {
    if (!state.active) return null;
    const { board, givens, solution, notes, hints, selectedCell, currentClues, currentDiffLabel, seconds, hintsUsed } = state;
    const moves = board.filter((v, i) => v !== 0 && !givens[i]).length; // entries (and hints) the player has placed
    return { moves, board, givens, solution, notes, hints, selectedCell, currentClues, currentDiffLabel, seconds, hintsUsed };
}

function restoreGame(saved) {
    if (saved.board?.length !== 81 || saved.solution?.length !== 81) throw new Error('bad save');
    Object.assign(state, {
        board: saved.board, givens: saved.givens, solution: saved.solution,
        notes: saved.notes, hints: saved.hints, selectedCell: saved.selectedCell,
        currentClues: saved.currentClues, currentDiffLabel: saved.currentDiffLabel,
        undoStack: []
    });
    shell.setActiveDifficulty(state.currentDiffLabel);
    shell.trackCompletions(UI.completedUnits(state.board).map(u => u.name), { silent: true });
    triggerRender();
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
    newGame();
}
slot.autosave(snapshotGame);
