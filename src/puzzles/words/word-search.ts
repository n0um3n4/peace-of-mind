import { type Cell, type Table, at } from '../../core/address.ts';
import { type Direction, type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { THEMES } from '../../data/themes.ts';
import { exactlyOne } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const RIGHT: Direction = [1, 0];
const DOWN: Direction = [0, 1];
const DOWN_RIGHT: Direction = [1, 1];
const UP_RIGHT: Direction = [1, -1];
const EVERY_WAY = [RIGHT, DOWN, DOWN_RIGHT, UP_RIGHT].flatMap(([dx, dy]): Direction[] => [
  [dx, dy],
  [-dx, -dy],
]);

/** The squares a word would cover. Shorter than the word if it runs over the edge. */
const lineFrom = (grid: Grid, start: Cell, way: Direction, word: string): readonly Cell[] =>
  [start, ...grid.ray(start, way)].slice(0, word.length);

/** Every place in the grid that spells this word, in any of the eight directions. */
const findWord = (grid: Grid, letters: Table<Cell, string>, word: string): (readonly Cell[])[] =>
  grid.cells
    .filter((cell) => letters[cell] === word[0])
    .flatMap((cell) => EVERY_WAY.map((way) => lineFrom(grid, cell, way, word)))
    .filter((line) => line.length === word.length && line.every((cell, i) => letters[cell] === word[i]));

/** A random place where the word fits in with the letters that are there already. */
function findRoom(
  rng: Rng,
  grid: Grid,
  letters: ReadonlyMap<Cell, string>,
  word: string,
  ways: readonly Direction[],
): readonly Cell[] | null {
  for (let tries = 0; tries < 200; tries++) {
    const line = lineFrom(grid, at(grid.cells, rng.int(grid.size)), rng.pick(ways), word);
    if (line.length === word.length && line.every((cell, i) => (letters.get(cell) ?? word[i]) === word[i]))
      return line;
  }
  return null;
}

export default definePuzzle({
  board: 'search',
  levels: {
    easy: { size: 8, count: 6, ways: [RIGHT, DOWN] },
    medium: { size: 10, count: 9, ways: [RIGHT, DOWN, DOWN_RIGHT, UP_RIGHT] },
    hard: { size: 13, count: 13, ways: EVERY_WAY },
  },
  rules: [
    'Find every word from the list. Words run in a straight line and may cross each other.',
    'To mark a word, choose its first letter and then its last.',
  ],
  made: 'Words from one theme are dropped in at random, longest first, and the gaps are filled with letters. The finished grid is then searched in all eight directions: if any word turns up twice by accident, the filling is redone.',
  generate(rng, { size, count, ways }) {
    const grid = createGrid(size);
    return retry(() => {
      const theme = rng.pick(THEMES);
      const words = rng
        .sample(
          theme.words.filter((word) => word.length <= size),
          count,
        )
        .map((word) => word.toUpperCase());
      // "PEA" inside "PEACH" would always be found twice.
      const isInside = (word: string): boolean =>
        words.some((other) => other !== word && other.includes(word));
      if (words.length < count || words.some(isInside)) return null;
      const placed = new Map<Cell, string>();
      for (const word of words.toSorted((a, b) => b.length - a.length)) {
        const line = findRoom(rng, grid, placed, word, ways);
        if (!line) return null;
        line.forEach((cell, i) => placed.set(cell, at(word, i)));
      }
      const filler = [...words.join('')];
      const letters = grid.cells.map((cell) => placed.get(cell) ?? rng.pick(filler));
      const sorted = words.toSorted();
      return exactlyOne(
        sorted.map((word) => findWord(grid, letters, word)),
        (lines) => ({
          view: { width: size, height: size, letters, words: sorted, theme: theme.name },
          answer: sorted.map((word, i) => ({ word, cells: at(lines, i) })),
        }),
      );
    });
  },
});
