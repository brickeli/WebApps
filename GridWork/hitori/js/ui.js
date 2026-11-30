// hitori/js/ui.js
export const dom = {
    boardEl: document.getElementById('board')
};

import { createGrid } from '../../shared/js/grid.js';

let grid = null;

const STATE_WORDS = ['unmarked', 'shaded', 'circled'];

export function renderBoard({ size, numbers, playerGrid, hintCells, onCellClick, onCellRightClick, onCellFocus }) {
    dom.boardEl.style.setProperty('--grid-size', size);
    grid = createGrid({
        el: dom.boardEl,
        rows: size,
        label: 'Hitori grid',
        createCell: (r, c) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'hitori-cell';

            const span = document.createElement('span');
            span.className = 'cell-num';
            span.textContent = numbers[r][c];
            btn.appendChild(span);

            btn.addEventListener('click', () => onCellClick(r, c));
            btn.addEventListener('contextmenu', (e) => {
                e.preventDefault();
                onCellRightClick(r, c);
            });
            return btn;
        },
        onFocusCell: onCellFocus
    });

    syncBoardUI(size, numbers, playerGrid, hintCells);
}

export function syncBoardUI(size, numbers, playerGrid, hintCells) {
    const conflicts = computeConflicts(size, numbers, playerGrid);

    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            const cell = grid.cellAt(r, c);
            if (!cell) continue;
            const key = `${r},${c}`;
            const state = playerGrid[r][c]; // 0 = unknown, 1 = shaded, 2 = circled
            const isConflict = conflicts.has(key);
            cell.classList.toggle('shaded', state === 1);
            cell.classList.toggle('circled', state === 2);
            cell.classList.toggle('hinted', hintCells.has(key));
            cell.classList.toggle('conflict', isConflict);

            // The label carries the number AND the player's mark, which the visuals show by color/shape.
            const parts = [`Row ${r + 1}, column ${c + 1}`, `number ${numbers[r][c]}`, STATE_WORDS[state]];
            if (hintCells.has(key)) parts.push('hint');
            cell.setAttribute('aria-label', parts.join(', '));
            if (isConflict) cell.setAttribute('aria-invalid', 'true');
            else cell.removeAttribute('aria-invalid');
        }
    }
    return conflicts.size;
}

export function focusCell(size, r, c) {
    grid.focus(r, c);
}

function computeConflicts(size, numbers, playerGrid) {
    const conflicts = new Set();

    // 1. Adjacent shaded cells
    for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
            if (playerGrid[r][c] !== 1) continue;
            if (r + 1 < size && playerGrid[r + 1][c] === 1) {
                conflicts.add(`${r},${c}`);
                conflicts.add(`${r + 1},${c}`);
            }
            if (c + 1 < size && playerGrid[r][c + 1] === 1) {
                conflicts.add(`${r},${c}`);
                conflicts.add(`${r},${c + 1}`);
            }
        }
    }

    // 2. Duplicate unshaded numbers in rows and columns
    for (let i = 0; i < size; i++) {
        const rowMap = new Map();
        const colMap = new Map();

        for (let j = 0; j < size; j++) {
            if (playerGrid[i][j] !== 1) {
                const val = numbers[i][j];
                if (rowMap.has(val)) {
                    conflicts.add(`${i},${j}`);
                    conflicts.add(`${i},${rowMap.get(val)}`);
                } else {
                    rowMap.set(val, j);
                }
            }

            if (playerGrid[j][i] !== 1) {
                const val = numbers[j][i];
                if (colMap.has(val)) {
                    conflicts.add(`${j},${i}`);
                    conflicts.add(`${colMap.get(val)},${i}`);
                } else {
                    colMap.set(val, j);
                }
            }
        }
    }

    return conflicts;
}
