// sudoku/js/generator.worker.js
// Builds puzzles off the main thread so Expert and Master never freeze the page.
import { generatePuzzle } from './generator.js';

self.onmessage = ({ data: { id, clues } }) => {
    self.postMessage({ id, ...generatePuzzle(clues) });
};
