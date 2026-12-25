import { type Dot, type Link, at } from '../../core/address.ts';
import { createGrid } from '../../core/grid.ts';
import { type Tile, createLattice, outline, randomBlob } from '../../core/lattice.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { YES, bitsAt } from '../../logic/options.ts';
import { exactly, passThrough, singleLoop } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure } from '../shading/shared.ts';
import { lineSteps, toCount } from './shared.ts';

const SIDE_NAMES = ['top', 'right', 'bottom', 'left'] as const;

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { size: 5, chain: 3, keep: 0.7 },
    medium: { size: 7, chain: 8, keep: 0.5 },
    hard: { size: 10, chain: Infinity, keep: 0 },
  },
  rules: [
    'Draw lines between dots to make one closed loop that never crosses or branches.',
    'A number says how many of the four sides around it belong to the loop.',
    'Squares without a number can have any number of sides drawn.',
  ],
  made: 'A blob of tiles is grown at random and its outline becomes the loop, which guarantees there is exactly one. Every square then gets its number, and numbers are removed while the loop can still be deduced.',
  generate(rng, { size, chain, keep }) {
    const lattice = createLattice(createGrid<Dot>(size + 1));
    const { points, tiles, links, linksAt, linkBetween } = lattice;
    const sidesOf = tiles.cells.map((tile) => {
      const corner = (dx: number, dy: number): Dot =>
        points.cellAt(tiles.xOf(tile) + dx, tiles.yOf(tile) + dy);
      return [
        linkBetween(corner(0, 0), corner(1, 0)),
        linkBetween(corner(1, 0), corner(1, 1)),
        linkBetween(corner(0, 1), corner(1, 1)),
        linkBetween(corner(0, 0), corner(0, 1)),
      ];
    });
    const flow = points.cells.map((point) => passThrough(at(linksAt, point)));
    const start = allUnsure(links);
    return retry(() => {
      const loop = outline(lattice, randomBlob(lattice, rng, { fill: 0.55, branching: 0.25 }));
      const number = sidesOf.map((sides) => sides.filter((link) => at(loop, link) === 1).length);
      const solverFor = (shown: ReadonlySet<Tile>): Solver<Link> => {
        const drawnAround = (tile: Tile, options: Int32Array): number =>
          at(sidesOf, tile).filter((link) => bitsAt(options, link) === YES).length;
        return createSolver(links, [
          ...Array.from(shown, (tile) => {
            const count = at(number, tile);
            const text = `the ${count} at ${tiles.name(tile)} needs exactly ${count} of its sides`;
            return exactly(count, at(sidesOf, tile), text);
          }),
          ...flow,
          singleLoop(lattice, (options) =>
            [...shown].some((tile) => drawnAround(tile, options) !== at(number, tile)),
          ),
        ]);
      };
      const proven = strip(
        tiles.cells,
        rng,
        (shown) => solverFor(shown).solve(start, { chain }),
        Math.ceil(tiles.size * keep),
      );
      if (!proven) return null;
      const { clues: shown, proof } = proven;
      const nameOf = (link: Link): string => {
        const tile = tiles.cells.find((cell) => at(sidesOf, cell).includes(link)) ?? at(tiles.cells, 0);
        return `the ${at(SIDE_NAMES, at(sidesOf, tile).indexOf(link))} side of ${tiles.name(tile)}`;
      };
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          look: 'line',
          most: 1,
          links: lattice.ends,
          // The dots are the corners of the squares, half a step away from their centers.
          nodes: points.cells.map((dot) => ({
            x: points.xOf(dot) - 0.5,
            y: points.yOf(dot) - 0.5,
            look: 'dot',
          })),
          texts: Array.from(shown, (tile) => ({
            x: tiles.xOf(tile),
            y: tiles.yOf(tile),
            text: String(at(number, tile)),
          })),
        },
        answer: { links: proof.answer.map(toCount) },
        steps: lineSteps(proof, (link, value) => `${value === YES ? 'Draw' : 'Leave out'} ${nameOf(link)}`),
      });
    });
  },
});
