// sudoku/js/ui.js
export const dom = {
    boardEl: document.getElementById('board'),
    keypadBtns: document.querySelectorAll('.keypad-btn[data-num]')
};

import { createGrid } from '../../shared/js/grid.js';

let grid = null;
let cells = []; // board-order cell elements (index 0-80), set by initBoardUI

export function initBoardUI(onSelectCell) {
    grid = createGrid({
        el: dom.boardEl,
        rows: 9,
        label: 'Sudoku board',
        createCell: (r, c) => {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.addEventListener('click', () => onSelectCell(r * 9 + c));
            return cell;
        },
        onFocusCell: (r, c) => onSelectCell(r * 9 + c)
    });
    cells = grid.cells;
}

export function focusCell(index) {
    cells[index]?.focus();
}

export function updateAutoNotesMenuLabel(isEnabled) {
    const badge = document.getElementById('autonotes-status');
    const btn = document.getElementById('autonotes-menu-btn');
    if (!badge) return;

    badge.textContent = isEnabled ? 'ON' : 'OFF';
    badge.className = `toggle-status ${isEnabled ? 'on' : 'off'}`;
    btn?.setAttribute('aria-pressed', String(isEnabled));
}

export function highlightCellPeers(index) {
    cells.forEach(c => {
        c.classList.remove('selected', 'highlight');
        c.removeAttribute('aria-selected');
    });
    grid.setTabbable(Math.floor((index ?? 0) / 9), (index ?? 0) % 9);
    if (index === null) return;

    const cellEl = cells[index];
    cellEl.classList.add('selected');
    cellEl.setAttribute('aria-selected', 'true');

    const row = Math.floor(index / 9);
    const col = index % 9;
    const boxRow = Math.floor(row / 3);
    const boxCol = Math.floor(col / 3);

    for (let i = 0; i < 81; i++) {
        const r = Math.floor(i / 9);
        const c = i % 9;
        if (r === row || c === col || (Math.floor(r / 3) === boxRow && Math.floor(c / 3) === boxCol)) {
            cells[i].classList.add('highlight');
        }
    }
    cellEl.classList.remove('highlight');
}

export function updateDuplicateHighlights(boardState) {
    cells.forEach(cell => {
        cell.classList.remove('duplicate');
        cell.removeAttribute('aria-invalid');
    });

    for (let i = 0; i < 81; i++) {
        const val = boardState[i];
        if (!val) continue;

        const row = Math.floor(i / 9);
        const col = i % 9;
        const boxRow = Math.floor(row / 3);
        const boxCol = Math.floor(col / 3);

        for (let j = i + 1; j < 81; j++) {
            if (boardState[j] === val) {
                const r = Math.floor(j / 9);
                const c = j % 9;
                if (r === row || c === col || (Math.floor(r / 3) === boxRow && Math.floor(c / 3) === boxCol)) {
                    cells[i].classList.add('duplicate');
                    cells[j].classList.add('duplicate');
                    cells[i].setAttribute('aria-invalid', 'true');
                    cells[j].setAttribute('aria-invalid', 'true');
                }
            }
        }
    }
    return cells.filter(cell => cell.classList.contains('duplicate')).length;
}

const UNIT_CLASSES = ['row-complete', 'col-complete', 'box-complete'];

/** Rows, columns and boxes that are full with 1-9 exactly once: [{ name, cls, idxs }]. */
export function completedUnits(board) {
    const units = [];
    const check = (name, cls, idxs) => {
        const seen = new Set(idxs.map(i => board[i]));
        if (seen.size === 9 && !seen.has(0)) units.push({ name, cls, idxs });
    };
    for (let n = 0; n < 9; n++) {
        check(`Row ${n + 1}`, 'row-complete', Array.from({ length: 9 }, (_, k) => n * 9 + k));
        check(`Column ${n + 1}`, 'col-complete', Array.from({ length: 9 }, (_, k) => k * 9 + n));
        const base = Math.floor(n / 3) * 27 + (n % 3) * 3;
        check(`Box ${n + 1}`, 'box-complete', Array.from({ length: 9 }, (_, k) => base + Math.floor(k / 3) * 9 + (k % 3)));
    }
    return units;
}

/** Sets the row-/col-/box-complete classes on the cells and returns the complete unit names. */
export function updateCompletedUnits(board) {
    cells.forEach(cell => cell.classList.remove(...UNIT_CLASSES));
    const units = completedUnits(board);
    units.forEach(u => u.idxs.forEach(i => cells[i].classList.add(u.cls)));
    return units.map(u => u.name);
}

/** Marks the board as busy while a puzzle is being generated. */
export function setBusy(isBusy) {
    dom.boardEl.setAttribute('aria-busy', String(isBusy));
}

export function renderBoard(board, solution, givens, hints, notes, selectedCell) {
    for (let i = 0; i < 81; i++) {
        const cellEl = cells[i];
        const val = board[i];
        cellEl.textContent = '';
        cellEl.className = 'cell';
        const position = `Row ${Math.floor(i / 9) + 1}, column ${(i % 9) + 1}`;

        if (val !== 0) {
            cellEl.textContent = val;
            cellEl.dataset.value = val;
            const kind = givens[i] ? 'given' : hints[i] ? 'hint' : 'entered';
            cellEl.setAttribute('aria-label', `${position}, ${val}, ${kind}`);
            if (givens[i]) cellEl.classList.add('given');
            else if (hints[i]) cellEl.classList.add('hint-cell');
            else cellEl.classList.add('user-input');
        } else {
            cellEl.dataset.value = '';
            const notesGrid = document.createElement('div');
            notesGrid.className = 'notes-grid';
            notesGrid.setAttribute('aria-hidden', 'true');
            for (let n = 1; n <= 9; n++) {
                const noteItem = document.createElement('div');
                noteItem.className = 'note-item';
                if (notes[i][n]) noteItem.textContent = n;
                notesGrid.appendChild(noteItem);
            }
            cellEl.appendChild(notesGrid);
            const noted = [];
            for (let n = 1; n <= 9; n++) if (notes[i][n]) noted.push(n);
            cellEl.setAttribute('aria-label', noted.length
                ? `${position}, empty, notes ${noted.join(' ')}`
                : `${position}, empty`);
        }

        if (i === selectedCell) cellEl.classList.add('selected');
        if (i === selectedCell) cellEl.setAttribute('aria-selected', 'true');
        else cellEl.removeAttribute('aria-selected');
    }

    const counts = Array(10).fill(0);
    for (let i = 0; i < 81; i++) {
        const val = board[i];
        if (val >= 1 && val <= 9 && val === solution[i]) counts[val]++;
    }
    for (let num = 1; num <= 9; num++) {
        document.getElementById(`key-${num}`)?.classList.toggle('completed', counts[num] === 9);
    }
}
