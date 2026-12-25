import { type Dot, type Link, type Table, at, createAddresses, range } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { createLattice } from '../../core/lattice.ts';
import { type Rng, retry } from '../../core/random.ts';
import { repair } from '../../logic/craft.ts';
import { YES } from '../../logic/options.ts';
import { exactly } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { drawDots, lineSteps, toCount } from '../loops/shared.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure } from './shared.ts';

type Place = readonly [Dot, Dot];
type Domino = readonly [number, number];

/** A random way to cover the grid with dominoes: start from neat rows and twist random 2x2 blocks. */
function randomTiling(grid: Grid<Dot>, rng: Rng): readonly Place[] {
  const partner = grid.cells.map((cell) => {
    const [x, y] = [grid.xOf(cell), grid.yOf(cell)];
    return grid.width % 2 === 0
      ? grid.cellAt(x % 2 === 0 ? x + 1 : x - 1, y)
      : grid.cellAt(x, y % 2 === 0 ? y + 1 : y - 1);
  });
  const pair = (a: Dot, b: Dot): void => {
    partner[a] = b;
    partner[b] = a;
  };
  for (let i = 0; i < grid.size * 40; i++) {
    const [x, y] = [rng.int(grid.width - 1), rng.int(grid.height - 1)];
    const [corner, right] = [grid.cellAt(x, y), grid.cellAt(x + 1, y)];
    const [below, across] = [grid.cellAt(x, y + 1), grid.cellAt(x + 1, y + 1)];
    if (partner[corner] === right && partner[below] === across) {
      pair(corner, below);
      pair(right, across);
    } else if (partner[corner] === below && partner[right] === across) {
      pair(corner, right);
      pair(below, across);
    }
  }
  return grid.cells.map((cell): Place => [cell, at(partner, cell)]).filter(([a, b]) => a < b);
}

const nameOf = ([a, b]: Domino): string => `${Math.min(a, b)}-${Math.max(a, b)}`;

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { top: 3, chain: 1 },
    medium: { top: 4, chain: 4 },
    hard: { top: 6, chain: Infinity },
  },
  rules: [
    'The numbers are a full set of dominoes with the edges rubbed out. Join pairs of neighbors to bring them back.',
    'Every number belongs to exactly one domino.',
    'Every domino of the set appears exactly once, doubles included.',
  ],
  made: 'A full domino set is laid out at random and the outlines are erased. If the numbers could be read in more than one way, the dominoes in the unclear area are swapped until they cannot.',
  generate(rng, { top, chain }) {
    const grid = createGrid<Dot>(top + 2, top + 1);
    const { links, ends, linksAt, linkBetween } = createLattice(grid);
    const start = allUnsure(links);
    const dominoes = range(top + 1).flatMap((a) => range(a + 1).map((b): Domino => [b, a]));
    const solverFor = (numbers: Table<Dot, number>): Solver<Link> => {
      const dominoAt = ([a, b]: Place): string => nameOf([at(numbers, a), at(numbers, b)]);
      return createSolver(links, [
        ...grid.cells.map((dot) =>
          exactly(
            1,
            at(linksAt, dot),
            `the ${at(numbers, dot)} at ${grid.name(dot)} is in exactly one domino`,
          ),
        ),
        ...dominoes.map(nameOf).map((name) =>
          exactly(
            1,
            links.filter((link) => dominoAt(at(ends, link)) === name),
            `the ${name} domino appears exactly once`,
          ),
        ),
      ]);
    };
    return retry(() => {
      const tiling = randomTiling(grid, rng);
      const everyPlace = createAddresses(tiling.length);
      /** Lay the dominoes, one on each place of the tiling, and read the numbers off. */
      const numbersFrom = (hand: readonly Domino[]): Table<Dot, number> => {
        const numbers = new Map(
          tiling.flatMap(([a, b], i) => {
            const [first, second] = at(hand, i);
            return [
              [a, first],
              [b, second],
            ];
          }),
        );
        return grid.cells.map((dot) => numbers.get(dot) ?? 0);
      };
      const turned = ([a, b]: Domino): Domino => (rng.chance(0.5) ? [b, a] : [a, b]);
      const settled = repair(rng.shuffle(dominoes).map(turned), {
        tries: 60,
        prove: (hand) => solverFor(numbersFrom(hand)).solve(start, { chain }),
        change(hand, verdict) {
          if (verdict.status === 'impossible') return null;
          const open = everyPlace.filter((i) => verdict.unclear.includes(linkBetween(...at(tiling, i))));
          if (open.length === 0) return null;
          const [i, j] = [rng.pick(open), rng.pick(everyPlace)];
          const [first, second] = [turned(at(hand, j)), turned(at(hand, i))];
          return hand.map((domino, k) => (k === j ? second : k === i ? first : domino));
        },
      });
      if (!settled) return null;
      const { candidate, proof } = settled;
      const numbers = numbersFrom(candidate);
      return deduced(proof, {
        view: {
          width: grid.width,
          height: grid.height,
          look: 'domino',
          most: 1,
          links: ends,
          nodes: drawDots(grid, (dot) => ({ look: 'number', text: String(at(numbers, dot)) })),
          note: `Dominoes in this set: ${dominoes.map(nameOf).join(', ')}`,
        },
        answer: { links: proof.answer.map(toCount) },
        steps: lineSteps(proof, (link, value) => {
          const between = at(ends, link).map(grid.name).join(' and ');
          return value === YES ? `Join ${between}` : `No domino covers ${between}`;
        }),
      });
    });
  },
});
