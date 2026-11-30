// kenken/js/ui.js
import { isCageSatisfied } from './solver.js';

export const dom = {
    boardEl: document.getElementById('board'),
    keypadEl: document.getElementById('keypad')
};

import { createGrid } from '../../shared/js/grid.js';

let grid = null;

const OP_WORDS = { '+': 'plus', '−': 'minus', '×': 'times', '÷': 'divided by' };

// "12×" -> "12 times"; a single-cell cage has no operator, e.g. "3" -> "3".
function speakClue(label) {
    const op = OP_WORDS[label.slice(-1)];
    return op ? `${label.slice(0, -1)} ${op}` : label;
}

export function renderKeypad(size, isNotesMode, onInput) {
    dom.keypadEl.innerHTML = '';
    dom.keypadEl.style.gridTemplateColumns = `repeat(${Math.min(size + 1, 5)}, 1fr)`;
    dom.keypadEl.classList.toggle('notes-active', isNotesMode);

    for (let n = 1; n <= size; n++) {
        const btn = document.createElement('button');
        btn.className = 'keypad-btn';
        btn.dataset.num = String(n);
        btn.innerHTML = `<span class="key-num">${n}</span>`;
        btn.addEventListener('click', () => onInput(n));
        dom.keypadEl.appendChild(btn);
    }

    const clearBtn = document.createElement('button');
    clearBtn.className = 'keypad-btn';
    clearBtn.dataset.num = '0';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => onInput(0));
    dom.keypadEl.appendChild(clearBtn);
}

export function renderBoard({ size, cages, playerGrid, hintCells, notes, selected, onSelectCell }) {
    dom.boardEl.style.setProperty('--grid-size', size);

    const cageMap = Array.from({ length: size }, () => Array(size).fill(null));
    const anchorMap = new Map();

    cages.forEach(cage => {
        cage.cells.forEach(({ r, c }) => { cageMap[r][c] = cage.id; });
        const anchor = cage.cells[0];
        anchorMap.set(`${anchor.r},${anchor.c}`, cage.label);
    });

    grid = createGrid({
        el: dom.boardEl,
        rows: size,
        label: 'KenKen grid',
        createCell: (r, c) => {
            const cell = document.createElement('div');
            cell.className = 'cell';
            if (c < size - 1 && cageMap[r][c] !== cageMap[r][c + 1]) cell.classList.add('cage-right');
            if (r < size - 1 && cageMap[r][c] !== cageMap[r + 1][c]) cell.classList.add('cage-bottom');
            cell.addEventListener('click', () => onSelectCell(r, c, false));
            return cell;
        },
        onFocusCell: (r, c) => onSelectCell(r, c, false)
    });

    syncBoardUI({ size, cages, playerGrid, hintCells, notes, selected, anchorMap });
}

const UNIT_CLASSES = ['row-complete', 'col-complete', 'cage-complete'];

/** Rows and columns holding 1..size once each, and cages that are full and meet their target. */
export function completedUnits(size, cages, playerGrid) {
    const units = [];
    const full = vals => new Set(vals).size === size && !vals.includes(0);
    for (let i = 0; i < size; i++) {
        if (full(playerGrid[i])) {
            units.push({ name: `Row ${i + 1}`, cls: 'row-complete', cells: playerGrid[i].map((_, c) => ({ r: i, c })) });
        }
        if (full(playerGrid.map(row => row[i]))) {
            units.push({ name: `Column ${i + 1}`, cls: 'col-complete', cells: playerGrid.map((_, r) => ({ r, c: i })) });
        }
    }
    for (const cage of cages) {
        const vals = cage.cells.map(({ r, c }) => playerGrid[r][c]);
        if (vals.every(v => v !== 0) && isCageSatisfied(cage, vals)) {
            const { r, c } = cage.cells[0];
            units.push({ name: `Cage ${speakClue(cage.label)} at row ${r + 1}, column ${c + 1}`, cls: 'cage-complete', cells: cage.cells });
        }
    }
    return units;
}

function applyCompletedUnits(size, units) {
    const byCell = new Map();
    units.forEach(u => u.cells.forEach(({ r, c }) => {
        const key = `${r},${c}`;
        if (!byCell.has(key)) byCell.set(key, new Set());
        byCell.get(key).add(u.cls);
    }));
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const cell = grid.cellAt(r, c);
            const on = byCell.get(`${r},${c}`);
            UNIT_CLASSES.forEach(cls => cell?.classList.toggle(cls, Boolean(on?.has(cls))));
        }
    }
}

// Returns { conflicts: number of conflicting cells, completed: names of complete rows, columns and cages }.
export function syncBoardUI({ size, cages, playerGrid, hintCells, notes, selected, anchorMap }) {
    if (!anchorMap) {
        anchorMap = new Map();
        cages.forEach(cage => anchorMap.set(`${cage.cells[0].r},${cage.cells[0].c}`, cage.label));
    }

    const cageOf = new Map();
    cages.forEach(cage => cage.cells.forEach(({ r, c }) => cageOf.set(`${r},${c}`, cage)));

    const conflicts = computeConflicts(size, cages, playerGrid);
    if (selected) grid.setTabbable(selected.r, selected.c);
    const counts = Array(size + 1).fill(0);

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const cell = grid.cellAt(r, c);
            if (!cell) continue;

            const val = playerGrid[r][c];
            const key = `${r},${c}`;
            const isSelected = selected && selected.r === r && selected.c === c;
            const isPeer = selected && !isSelected && (selected.r === r || selected.c === c);

            cell.classList.toggle('selected', Boolean(isSelected));
            cell.classList.toggle('peer-highlight', Boolean(isPeer));
            cell.classList.toggle('user-input', val !== 0 && !hintCells.has(key));
            cell.classList.toggle('hint-cell', val !== 0 && hintCells.has(key));
            cell.classList.toggle('conflict', conflicts.has(key));

            if (isSelected) cell.setAttribute('aria-selected', 'true');
            else cell.removeAttribute('aria-selected');
            if (conflicts.has(key)) cell.setAttribute('aria-invalid', 'true');
            else cell.removeAttribute('aria-invalid');

            cell.innerHTML = '';
            const clueText = anchorMap.get(key);
            if (clueText) {
                const clueEl = document.createElement('span');
                clueEl.className = 'cage-clue';
                clueEl.textContent = clueText;
                clueEl.setAttribute('aria-hidden', 'true');
                cell.appendChild(clueEl);
            }

            if (val !== 0) {
                counts[val]++;
                cell.appendChild(document.createTextNode(String(val)));
            } else {
                const cellNotes = notes[r][c];
                if (cellNotes.some(Boolean)) {
                    const grid = document.createElement('div');
                    grid.className = 'notes-grid';
                    for (let n = 1; n <= size; n++) {
                        const item = document.createElement('div');
                        item.className = 'note-item';
                        if (cellNotes[n]) item.textContent = String(n);
                        grid.appendChild(item);
                    }
                    grid.setAttribute('aria-hidden', 'true');
                    cell.appendChild(grid);
                }
            }

            // Accessible name: position, value or notes, cage clue, and hint/conflict state.
            const cage = cageOf.get(key);
            const parts = [`Row ${r + 1}, column ${c + 1}`];
            if (val !== 0) {
                parts.push(String(val));
                if (hintCells.has(key)) parts.push('hint');
            } else {
                const noted = [];
                notes[r][c].forEach((on, n) => { if (on && n > 0) noted.push(n); });
                parts.push(noted.length ? `empty, notes ${noted.join(' ')}` : 'empty');
            }
            if (cage) {
                const cellCount = cage.cells.length;
                parts.push(`cage ${speakClue(cage.label)}, ${cellCount} ${cellCount === 1 ? 'cell' : 'cells'}`);
            }
            cell.setAttribute('aria-label', parts.join(', '));
        }
    }

    for (let n = 1; n <= size; n++) {
        const btn = dom.keypadEl.querySelector(`.keypad-btn[data-num="${n}"]`);
        btn?.classList.toggle('completed', counts[n] >= size);
    }
    const units = completedUnits(size, cages, playerGrid);
    applyCompletedUnits(size, units);
    return { conflicts: conflicts.size, completed: units.map(u => u.name) };
}

function computeConflicts(size, cages, playerGrid) {
    const bad = new Set();

    // Row & column duplicates
    for (let i = 0; i < size; i++) {
        for (let a = 0; a < size; a++) {
            for (let b = a + 1; b < size; b++) {
                if (playerGrid[i][a] !== 0 && playerGrid[i][a] === playerGrid[i][b]) {
                    bad.add(`${i},${a}`);
                    bad.add(`${i},${b}`);
                }
                if (playerGrid[a][i] !== 0 && playerGrid[a][i] === playerGrid[b][i]) {
                    bad.add(`${a},${i}`);
                    bad.add(`${b},${i}`);
                }
            }
        }
    }

    // Completed cages that fail their math target
    for (const cage of cages) {
        const vals = cage.cells.map(({ r, c }) => playerGrid[r][c]);
        if (vals.every(v => v !== 0) && !isCageSatisfied(cage, vals)) {
            cage.cells.forEach(({ r, c }) => bad.add(`${r},${c}`));
        }
    }

    return bad;
}

export function focusCell(size, r, c) {
    grid.focus(r, c);
}
