import { type Cell, at } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { bitOf, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

type Area = readonly Cell[];

const rectangle = (grid: Grid, x: number, y: number, width: number, height: number): Area =>
  Array.from({ length: width * height }, (_, i) => grid.cellAt(x + (i % width), y + Math.floor(i / width)));

/** Split the grid into rectangles by repeatedly filling the first free square. */
function randomRectangles(grid: Grid, rng: Rng, largest: number): readonly Area[] | null {
  const taken = new Set<Cell>();
  const areas: Area[] = [];
  for (const cell of grid.cells) {
    if (taken.has(cell)) continue;
    const [x, y] = [grid.xOf(cell), grid.yOf(cell)];
    const fits: Area[] = [];
    for (let height = 1; y + height <= grid.height; height++) {
      for (let width = 1; x + width <= grid.width && width * height <= largest; width++) {
        const area = rectangle(grid, x, y, width, height);
        if (area.some((square) => taken.has(square))) break;
        if (area.length > 1) fits.push(area);
      }
    }
    if (fits.length === 0) return null;
    const area = rng.pick(fits);
    for (const square of area) taken.add(square);
    areas.push(area);
  }
  return areas;
}

/** A printed number, and every rectangle that covers it and no other number. */
interface Clue {
  readonly cell: Cell;
  readonly size: number;
  /** The value the solver uses for "this number's rectangle covers me". */
  readonly id: number;
  readonly areas: readonly Area[];
}

function areasFor(grid: Grid, cell: Cell, size: number, clueCells: readonly Cell[]): readonly Area[] {
  const [cx, cy] = [grid.xOf(cell), grid.yOf(cell)];
  const areas: Area[] = [];
  for (let width = 1; width <= Math.min(size, grid.width); width++) {
    const height = size / width;
    if (!Number.isInteger(height) || height > grid.height) continue;
    for (let x = Math.max(0, cx - width + 1); x <= Math.min(cx, grid.width - width); x++) {
      for (let y = Math.max(0, cy - height + 1); y <= Math.min(cy, grid.height - height); y++) {
        const area = rectangle(grid, x, y, width, height);
        if (!clueCells.some((other) => other !== cell && area.includes(other))) areas.push(area);
      }
    }
  }
  return areas;
}

/** Each square's options are "which number's rectangle covers me?", so the engine works unchanged. */
function clueRule(grid: Grid, { cell: clueCell, size, id, areas }: Clue): LocalRule<Cell> {
  const bit = bitOf(id);
  const places = [...new Set(areas.flat())];
  const label = `the ${size} at ${grid.name(clueCell)}`;
  const covered = `every rectangle that fits ${label} covers it`;
  return {
    places,
    text: `${label} needs a rectangle of ${size} squares`,
    prune(options, cut) {
      const fitting = areas.filter((area) => area.every((cell) => (bitsAt(options, cell) & bit) !== 0));
      const uses = new Uint8Array(grid.size);
      for (const area of fitting) for (const cell of area) uses[cell] = (uses[cell] ?? 0) + 1;
      for (const place of places) {
        if (uses[place] === 0) cut(place, ~bit, 'no rectangle for the other numbers fits here');
        else if (uses[place] === fitting.length) cut(place, bit, covered);
      }
      if (fitting.length === 0) cut(clueCell, 0);
    },
  };
}

export default definePuzzle({
  board: 'areas',
  levels: {
    easy: { size: 5, largest: 6, chain: 0 },
    medium: { size: 7, largest: 9, chain: 1 },
    hard: { size: 10, largest: 12, chain: Infinity },
  },
  rules: [
    'Divide the grid into rectangles (squares count too).',
    'Each rectangle contains exactly one number, and that number is its area.',
    'To draw one, choose two opposite corners.',
  ],
  made: 'The grid is cut into random rectangles, and each one gets its area written in a random square. The solver tries every possible rectangle for every number and must be left with exactly one arrangement.',
  generate(rng, { size, largest, chain }) {
    const grid = createGrid(size);
    return retry(() => {
      const areas = randomRectangles(grid, rng, largest);
      if (!areas || areas.length > 30) return null; // the solver has room for 31 values
      const clueCells = areas.map((area) => rng.pick(area));
      const clues = clueCells.map((cell, i): Clue => {
        const { length } = at(areas, i);
        return { cell, size: length, id: i + 1, areas: areasFor(grid, cell, length, clueCells) };
      });
      const start = grid.cells.map((cell) =>
        clues.reduce(
          (bits, clue) => (clue.areas.some((area) => area.includes(cell)) ? bits | bitOf(clue.id) : bits),
          0,
        ),
      );
      const solver = createSolver(
        grid.cells,
        clues.map((clue) => clueRule(grid, clue)),
      );
      const clueAt = new Map(clues.map((clue) => [clue.cell, clue]));
      const verdict = solver.solve(start, {
        chain,
        obvious: (cell) => (clueAt.has(cell) ? null : 'no other number has a rectangle that reaches it'),
      });
      if (verdict.status !== 'solved') return null;
      return deduced(verdict, {
        view: {
          width: size,
          height: size,
          given: grid.cells.map((cell) => clueAt.get(cell)?.size.toString() ?? null),
        },
        answer: verdict.answer,
        steps: explain(verdict, (cell, id) => {
          const clue = at(clues, id - 1);
          return `${grid.name(cell)} belongs to the ${clue.size} at ${grid.name(clue.cell)}`;
        }),
      });
    });
  },
});
