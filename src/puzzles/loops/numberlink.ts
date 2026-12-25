import { type Dot, type KeyedBy, type Link, type Table, at, lastOf, range } from '../../core/address.ts';
import { type Grid, createGrid } from '../../core/grid.ts';
import { type Lattice, createJoiner, createLattice } from '../../core/lattice.ts';
import { type Rng, retry } from '../../core/random.ts';
import { YES, bitsAt } from '../../logic/options.ts';
import { exactly } from '../../logic/rules.ts';
import { type BoardRule, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure } from '../shading/shared.ts';
import { drawDots, drawOrSkip, lineSteps, toCount } from './shared.ts';

type Path = readonly Dot[];
const NOBODY = -1;

/**
 * Cover the grid with paths. Each path keeps clear of itself: if it ever ran alongside itself, a shortcut
 * would exist and the puzzle would have a second answer.
 */
function coverWithPaths(grid: Grid<Dot>, rng: Rng, longest: number): readonly Path[] | null {
  const owner = grid.cells.map(() => NOBODY);
  const isFree = (dot: Dot): boolean => at(owner, dot) === NOBODY;
  const freeAround = (dot: Dot): Dot[] => at(grid.sides, dot).filter(isFree);
  // Tight spots first, otherwise they end up as leftovers. Ties are broken by a random key drawn up front.
  const tightest = (dots: readonly Dot[]): Dot =>
    dots
      .map((dot) => ({ dot, key: freeAround(dot).length + rng.next() * 1.2 }))
      .reduce((best, item) => (item.key < best.key ? item : best)).dot;
  /** Walk on from the end of the path for as long as it goes, and hand the path back turned round. */
  const growEnd = (path: Dot[], id: number): Dot[] => {
    const keepsClear = (dot: Dot): boolean =>
      at(grid.sides, dot).filter((near) => at(owner, near) === id).length === 1;
    while (path.length < longest) {
      const next = freeAround(lastOf(path)).filter(keepsClear);
      if (next.length === 0) break;
      const dot = tightest(next);
      owner[dot] = id;
      path.push(dot);
    }
    return path.toReversed();
  };
  const paths: Path[] = [];
  for (;;) {
    const free = grid.cells.filter(isFree);
    if (free.length === 0) return paths;
    const first = tightest(free);
    owner[first] = paths.length;
    const path = growEnd(growEnd([first], paths.length), paths.length);
    if (path.length < 3) return null;
    paths.push(path);
  }
}

const NO_LABEL = 0;

/** Lines may not form rings or join two different numbers. */
function keepPairsApart(lattice: Lattice, labelAt: Table<Dot, number>): BoardRule<Link> {
  const { points, links, ends } = lattice;
  const joiner = createJoiner(points.cells);
  const label: Int32Array & KeyedBy<Dot> = new Int32Array(points.size);
  return {
    whole: true,
    text: 'two different numbers would be joined, or a path would close into a ring',
    broken(options) {
      joiner.reset();
      label.set(labelAt);
      return links.some((link) => {
        if (bitsAt(options, link) !== YES) return false;
        const [a, b] = at(ends, link);
        const [rootA, rootB] = [joiner.find(a), joiner.find(b)];
        const [labelA, labelB] = [at(label, rootA), at(label, rootB)];
        const clash = labelA !== NO_LABEL && labelB !== NO_LABEL && labelA !== labelB;
        if (rootA === rootB || clash) return true;
        joiner.join(rootA, rootB);
        if (labelB === NO_LABEL) label[rootB] = labelA;
        return false;
      });
    },
  };
}

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { size: 5, pairs: 5, chain: Infinity },
    medium: { size: 6, pairs: 5, chain: Infinity },
    hard: { size: 8, pairs: 6, chain: Infinity },
  },
  rules: [
    'Connect each pair of equal numbers with a path.',
    'Paths move up, down, left or right, and never cross or share a square.',
    'Every square of the grid must be used.',
  ],
  made: 'The grid is covered with random paths and only their ends are shown. Most coverings turn out to have several answers, so the program throws away dozens of them for each one you see.',
  generate(rng, { size, pairs, chain }) {
    const grid = createGrid<Dot>(size);
    const lattice = createLattice(grid);
    const { links, linksAt } = lattice;
    const start = allUnsure(links);
    return retry(() => {
      const paths = coverWithPaths(grid, rng, Math.round(size * 2.2));
      if (!paths || paths.length < 3 || paths.length > pairs) return null;
      const numbers = rng.shuffle(range(paths.length));
      const labelAt = grid.cells.map((dot) => {
        const path = paths.findIndex((other) => other[0] === dot || other.at(-1) === dot);
        return path < 0 ? NO_LABEL : at(numbers, path) + 1;
      });
      const solver = createSolver(links, [
        ...grid.cells.map((dot) => {
          const label = at(labelAt, dot);
          return label === NO_LABEL
            ? exactly(2, at(linksAt, dot), `a path must pass through ${grid.name(dot)}`)
            : exactly(1, at(linksAt, dot), `the ${label} at ${grid.name(dot)} is the end of a path`);
        }),
        keepPairsApart(lattice, labelAt),
      ]);
      const verdict = solver.solve(start, { chain });
      if (verdict.status !== 'solved') return null;
      return deduced(verdict, {
        view: {
          width: size,
          height: size,
          look: 'line',
          most: 1,
          squares: true,
          links: lattice.ends,
          nodes: drawDots(grid, (dot) => {
            const label = at(labelAt, dot);
            return label === NO_LABEL ? { look: 'none' } : { look: 'end', text: String(label) };
          }),
        },
        answer: { links: verdict.answer.map(toCount) },
        steps: lineSteps(verdict, drawOrSkip(lattice)),
      });
    }, 60_000);
  },
});
