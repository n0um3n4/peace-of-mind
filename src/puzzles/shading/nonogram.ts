import { type Cell, at, range } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Rng, retry } from '../../core/random.ts';
import { type Bits, NO, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure, shadeOrClear, toMark } from './shared.ts';

type Blocks = readonly number[];

/** How the blocks of a line can be placed, looking from one end. */
interface FromOneEnd {
  /** The first `count` blocks can be placed in the first `length` squares. */
  readonly fits: (count: number, length: number) => boolean;
  /** The same, but leaving the last of those squares blank, so that another block can start right after. */
  readonly leavesGap: (count: number, length: number) => boolean;
  /** Every square from `start` up to `end` can be shaded. */
  readonly canShade: (start: number, end: number) => boolean;
}

function fromOneEnd(line: readonly Bits[], blocks: Blocks): FromOneEnd {
  const width = line.length + 1;
  const table = new Uint8Array(width * (blocks.length + 1));
  const run = new Uint8Array(line.length); // how many squares in a row, ending here, can be shaded
  line.forEach((bits, i) => (run[i] = (bits & YES) === 0 ? 0 : (run[i - 1] ?? 0) + 1));

  const fits = (count: number, length: number): boolean => table[count * width + length] === 1;
  const leavesGap = (count: number, length: number): boolean =>
    length === 0 ? count === 0 : ((line[length - 1] ?? 0) & NO) !== 0 && fits(count, length - 1);
  const canShade = (start: number, end: number): boolean => start >= 0 && (run[end - 1] ?? 0) >= end - start;

  // Each answer builds on smaller ones: either the last square stays blank, or the last block ends there.
  for (let count = 0; count <= blocks.length; count++) {
    for (let length = 0; length <= line.length; length++) {
      const start = length - (blocks[count - 1] ?? 0);
      const possible =
        leavesGap(count, length) || (count > 0 && canShade(start, length) && leavesGap(count - 1, start));
      table[count * width + length] = possible ? 1 : 0;
    }
  }
  return { fits, leavesGap, canShade };
}

/** Which squares of a line can still be shaded or blank, over every way of fitting its blocks? */
function lineRule(places: readonly Cell[], blocks: Blocks, label: string): LocalRule<Cell> {
  const length = places.length;
  const count = blocks.length;
  const backwards = blocks.toReversed();
  const splits = range(count + 1);
  const why = `every way to fit ${blocks.join(' ')} into ${label} agrees here`;
  return {
    places,
    text: `${label} must read ${blocks.join(' ')}`,
    prune(options, cut) {
      const line = places.map((place) => bitsAt(options, place));
      const left = fromOneEnd(line, blocks);
      const right = fromOneEnd(line.toReversed(), backwards);
      const shadable = new Uint8Array(length);
      blocks.forEach((block, j) => {
        for (let start = 0, end = block; end <= length; start++, end++) {
          const others = left.leavesGap(j, start) && right.leavesGap(count - j - 1, length - end);
          if (others && left.canShade(start, end)) shadable.fill(1, start, end);
        }
      });
      places.forEach((place, i) => {
        const canBeBlank =
          (at(line, i) & NO) !== 0 &&
          splits.some((j) => left.fits(j, i) && right.fits(count - j, length - i - 1));
        cut(place, (canBeBlank ? NO : 0) | (shadable[i] === 1 ? YES : 0), why);
      });
    },
  };
}

/** A blobby picture rather than static: start with noise, then let each square copy its neighborhood. */
function drawPicture(grid: Grid, rng: Rng, mirrored: boolean): ReadonlySet<Cell> {
  const noise = new Set(grid.cells.filter(() => rng.chance(0.56)));
  const picture = grid.cells.filter((cell) => {
    const near = at(grid.around, cell);
    const shaded = near.filter((other) => noise.has(other)).length + (noise.has(cell) ? 1.5 : 0);
    return shaded / (near.length + 1.5) > 0.5;
  });
  if (!mirrored) return new Set(picture);
  // Mirrored pictures come out looking like little creatures.
  return new Set(
    grid.cells.filter((cell) => {
      const x = grid.xOf(cell);
      return picture.includes(grid.cellAt(Math.min(x, grid.width - 1 - x), grid.yOf(cell)));
    }),
  );
}

const readBlocks = (line: readonly Cell[], shaded: ReadonlySet<Cell>): Blocks =>
  line
    .map((cell) => (shaded.has(cell) ? '#' : ' '))
    .join('')
    .split(/ +/)
    .filter((block) => block !== '')
    .map((block) => block.length);

export default definePuzzle({
  board: 'marks',
  levels: { easy: { size: 5 }, medium: { size: 10 }, hard: { size: 15 } },
  rules: [
    'Shade squares to reveal a picture.',
    'The numbers beside a row or above a column are the lengths of its shaded blocks, in order.',
    'Blocks in the same line have at least one clear square between them.',
  ],
  made: 'A random blobby picture is drawn first and the numbers are read off it. A solver that works on one line at a time must then finish the grid from the numbers alone, or the picture is thrown away.',
  generate(rng, { size }) {
    const grid = createGrid(size);
    return retry(() => {
      const picture = drawPicture(grid, rng, size > 5 && rng.chance(0.4));
      const rows = grid.rows.map((line) => readBlocks(line, picture));
      const columns = grid.columns.map((line) => readBlocks(line, picture));
      if ([...rows, ...columns].some((blocks) => blocks.length === 0)) return null;
      const solver = createSolver(grid.cells, [
        ...grid.rows.map((line, i) => lineRule(line, at(rows, i), `row ${i + 1}`)),
        ...grid.columns.map((line, i) => lineRule(line, at(columns, i), `column ${i + 1}`)),
      ]);
      const verdict = solver.solve(allUnsure(grid.cells), { chain: 0 });
      if (verdict.status !== 'solved') return null;
      return deduced(verdict, {
        view: { width: size, height: size, mark: 'shade', outside: { rows, columns } },
        answer: verdict.answer.map(toMark),
        steps: explain(verdict, shadeOrClear(grid)),
      });
    });
  },
});
