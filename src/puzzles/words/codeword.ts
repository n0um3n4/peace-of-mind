import { type Cell, at } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { LADDER_WORDS, THEMES } from '../../data/themes.ts';
import type { HiddenWord } from '../../machines/content.ts';
import { definePuzzle } from '../recipe.ts';
import { createSymbols, publishCode } from './cipher.ts';

interface Crossword {
  readonly letters: ReadonlyMap<Cell, string>;
  readonly entries: readonly HiddenWord[];
}

/** Builds a crossword by hooking each new word onto letters that are already on the grid. */
function interlock(rng: Rng, grid: Grid, pool: readonly string[], goal: number): Crossword | null {
  const letters = new Map<Cell, string>();
  const entries: HiddenWord[] = [];
  const put = (word: string, cells: readonly Cell[]): void => {
    cells.forEach((cell, i) => letters.set(cell, at(word, i)));
    entries.push({ word, cells });
  };

  /** How many letters the word would share with others at this place. Null if it cannot go there. */
  const crossingsAt = (word: string, line: readonly Cell[], from: number, isRow: boolean): number | null => {
    // The squares just before and after must be empty, or two words would run together.
    const isTaken = (cell: Cell | undefined): boolean => cell !== undefined && letters.has(cell);
    if (isTaken(line[from - 1]) || isTaken(line[from + word.length])) return null;
    // Nor may it swallow another word, as ROWING would swallow WING. The solver would still count on WING being a
    // word, but nobody could see that any more.
    const cells = line.slice(from, from + word.length);
    if (entries.some((entry) => entry.cells.every((cell) => cells.includes(cell)))) return null;
    let crossings = 0;
    for (const [i, letter] of [...word].entries()) {
      const cell = at(cells, i);
      const there = letters.get(cell);
      if (there === letter) crossings++;
      else if (there !== undefined) return null;
      // A new letter may not touch another word sideways: that would spell something by accident.
      else if (
        at(grid.sides, cell).some((near) => (grid.yOf(near) !== grid.yOf(cell)) === isRow && isTaken(near))
      ) {
        return null;
      }
    }
    return crossings;
  };

  const lines = [
    ...grid.rows.map((line) => ({ line, isRow: true })),
    ...grid.columns.map((line) => ({ line, isRow: false })),
  ];
  const first = pool.find((word) => word.length >= 7);
  if (first === undefined) return null;
  const middle = at(grid.rows, Math.floor(grid.height / 2));
  const from = Math.floor((grid.width - first.length) / 2);
  put(first, middle.slice(from, from + first.length));
  for (const word of pool) {
    if (entries.length === goal) break;
    if (entries.some((entry) => entry.word === word)) continue;
    const places = lines.flatMap(({ line, isRow }) =>
      line.slice(0, Math.max(0, line.length - word.length + 1)).map((_, i) => ({
        cells: line.slice(i, i + word.length),
        crossings: crossingsAt(word, line, i, isRow) ?? 0,
      })),
    );
    const most = Math.max(...places.map(({ crossings }) => crossings));
    if (most > 0) put(word, rng.pick(places.filter(({ crossings }) => crossings === most)).cells);
  }
  return entries.length === goal ? { letters, entries } : null;
}

export default definePuzzle({
  board: 'cipher',
  levels: {
    easy: { size: 9, words: 9, spare: 5 },
    medium: { size: 11, words: 14, spare: 3 },
    hard: { size: 13, words: 20, spare: 0 },
  },
  rules: [
    'Every number stands for one letter, the same one everywhere in the grid.',
    'Work out the code so that every row and column of joined squares spells a word.',
    'Different numbers always stand for different letters.',
  ],
  made: 'Words are hooked together one at a time like a crossword, and letters are swapped for numbers. The solver tests every numbered pattern against a 45,000-word dictionary and gives away letters only where more than one reading is left.',
  generate(rng, { size, words: goal, spare }) {
    const grid = createGrid(size);
    const pool = [...THEMES.flatMap(({ words }) => words), ...LADDER_WORDS[4]].filter(
      (word) => word.length <= size,
    );
    const lettersIn = (crossword: Crossword): ReadonlySet<string> =>
      new Set(grid.cells.map((cell) => crossword.letters.get(cell)).filter((letter) => letter !== undefined));
    const crossword = retry(() => {
      const made = interlock(rng, grid, rng.shuffle(pool), goal);
      return made && lettersIn(made).size >= 13 ? made : null;
    });
    // The first letter becomes number 1, and so on.
    const letters = rng.shuffle(lettersIn(crossword));
    const names = letters.map((_, i) => String(i + 1));
    const symbolFor = createSymbols(letters);
    const entries = crossword.entries.map(({ word }) => {
      const symbols = [...word].map(symbolFor);
      return { symbols, label: symbols.map((symbol) => at(names, symbol)).join('-') };
    });
    return publishCode(rng, { letters, names, entries }, spare, {
      layout: 'grid',
      width: size,
      height: size,
      cells: grid.cells.map((cell) => {
        const letter = crossword.letters.get(cell);
        return letter === undefined ? null : symbolFor(letter);
      }),
    });
  },
});
