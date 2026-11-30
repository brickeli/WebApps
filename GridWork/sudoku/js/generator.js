// sudoku/js/generator.js
import { solveSudoku, countSolutions, evaluatePuzzleLogic } from './solver.js';

// A clue may go only if its digit still appears elsewhere and its box keeps enough givens.
function canSafelyRemoveClue(boardState, idx, minBoxGivens) {
    const val = boardState[idx];
    let digitCount = 0;
    for (let i = 0; i < 81; i++) {
        if (boardState[i] === val) digitCount++;
    }
    if (digitCount <= 1) return false;

    const startRow = Math.floor(Math.floor(idx / 9) / 3) * 3;
    const startCol = Math.floor((idx % 9) / 3) * 3;
    let boxGivens = 0;
    for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
            if (boardState[(startRow + r) * 9 + (startCol + c)] !== 0) boxGivens++;
        }
    }
    return boxGivens > minBoxGivens;
}

/**
 * Builds a puzzle with a unique solution that needs the solving techniques the difficulty asks for.
 * Pure (no DOM), so it runs in the Web Worker and in tests. Returns { board, solution }.
 */
export function generatePuzzle(clues) {
    let minLogicTier = 1;
    let maxLogicTier = 1;
    if (clues <= 25) { minLogicTier = 3; maxLogicTier = 3; }
    else if (clues <= 28) { minLogicTier = 2; maxLogicTier = 3; }
    else if (clues <= 31) { minLogicTier = 2; maxLogicTier = 2; }

    const minBoxGivens = clues <= 26 ? 1 : 2;
    const targetRemoved = 81 - clues;

    let bestPuzzle = null;
    let bestSolution = null;
    let bestScore = -1;

    for (let attempt = 0; attempt < 35; attempt++) {
        const candidateSolution = Array(81).fill(0);
        solveSudoku(candidateSolution);
        const candidateBoard = [...candidateSolution];

        const cellIndices = Array.from({ length: 81 }, (_, i) => i);
        for (let i = cellIndices.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [cellIndices[i], cellIndices[j]] = [cellIndices[j], cellIndices[i]];
        }

        let removed = 0;
        let currentEval = { solvable: true, highestTierUsed: 1 };

        for (const idx of cellIndices) {
            if (removed >= targetRemoved) break;
            if (!canSafelyRemoveClue(candidateBoard, idx, minBoxGivens)) continue;

            const backup = candidateBoard[idx];
            candidateBoard[idx] = 0;

            if (countSolutions(candidateBoard, 2) === 1) {
                const evalResult = evaluatePuzzleLogic(candidateBoard, maxLogicTier);
                if (evalResult.solvable) {
                    removed++;
                    currentEval = evalResult;
                } else {
                    candidateBoard[idx] = backup;
                }
            } else {
                candidateBoard[idx] = backup;
            }
        }

        const meetsMinLogic = currentEval.highestTierUsed >= minLogicTier ? 100 : 0;
        const score = meetsMinLogic + removed;

        if (score > bestScore) {
            bestScore = score;
            bestPuzzle = candidateBoard;
            bestSolution = candidateSolution;
        }
        if (meetsMinLogic > 0 && removed >= targetRemoved) break;
    }

    return { board: bestPuzzle, solution: bestSolution };
}
