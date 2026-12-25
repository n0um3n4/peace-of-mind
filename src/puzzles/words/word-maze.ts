import { type Cell, type Table, at, lastOf } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { THEMES } from '../../data/themes.ts';
import type { HiddenWord } from '../../machines/content.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

/** Letters that many words share, so that they do not give away what is only filling. */
const COMMON = Array.from('AEIOURSTLNDM');

/** The ways to trace a word from side to side without using a square twice. Stops at two, which is too many. */
function tracesOf(grid: Grid, letters: Table<Cell, string>, word: string): HiddenWord[] {
  const found: HiddenWord[] = [];
  const walk = (path: readonly Cell[]): void => {
    if (path.length === word.length) found.push({ word, cells: path });
    if (path.length === word.length || found.length > 1) return;
    for (const next of path.length === 0 ? grid.cells : at(grid.sides, lastOf(path))) {
      if (at(letters, next) === word[path.length] && !path.includes(next)) walk([...path, next]);
    }
  };
  walk([]);
  return found;
}

function wander(rng: Rng, grid: Grid, length: number): readonly Cell[] | null {
  const path = [at(grid.cells, rng.int(grid.size))];
  while (path.length < length) {
    const next = at(grid.sides, lastOf(path)).filter((cell) => !path.includes(cell));
    if (next.length === 0) return null;
    path.push(rng.pick(next));
  }
  return path;
}

const turnsIn = (path: readonly Cell[]): number =>
  path.slice(2).filter((cell, i) => cell - at(path, i + 1) !== at(path, i + 1) - at(path, i)).length;

export default definePuzzle({
  board: 'maze',
  levels: {
    easy: { size: 4, from: 5, to: 6 },
    medium: { size: 5, from: 7, to: 8 },
    hard: { size: 6, from: 9, to: 10 },
  },
  rules: [
    'One word is hidden along a winding path. Trace it letter by letter.',
    'Each letter is directly above, below, left or right of the one before it.',
    'The theme and the number of letters are your clues.',
  ],
  made: 'A random winding path is walked across the grid and a word is written along it. The other squares are filled mostly with letters from the same word, to lay false trails, and the grid is kept only if the word can be traced in exactly one way.',
  generate(rng, { size, from, to }) {
    const grid = createGrid(size);
    return retry(() => {
      const theme = rng.pick(THEMES);
      const fitting = theme.words.filter((word) => word.length >= from && word.length <= to);
      if (fitting.length === 0) return null;
      const word = rng.pick(fitting).toUpperCase();
      const path = wander(rng, grid, word.length);
      if (!path || turnsIn(path) < word.length / 2 - 1) return null; // too straight to be a maze
      const letters = grid.cells.map((cell) => {
        const own = word[path.indexOf(cell)];
        if (own !== undefined) return own;
        return rng.chance(0.6) ? rng.pick([...word]) : rng.pick(COMMON);
      });
      // Another word of the same theme and length would also look like the answer.
      const candidates = fitting.filter((other) => other.length === word.length);
      return exactlyOne(
        [candidates.flatMap((other) => tracesOf(grid, letters, other.toUpperCase()))],
        (answers) => ({
          view: { width: size, height: size, letters, theme: theme.name, length: word.length },
          answer: at(answers, 0),
        }),
      );
    });
  },
});
