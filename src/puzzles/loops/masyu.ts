import { type Dot, type Link, at } from '../../core/address.ts';
import { SIDES, createGrid } from '../../core/grid.ts';
import {
  type Lattice,
  type Loop,
  createLattice,
  nudgeBlob,
  outline,
  randomBlob,
} from '../../core/lattice.ts';
import { retry } from '../../core/random.ts';
import { listsWhere } from '../../core/sums.ts';
import { repair, strip } from '../../logic/craft.ts';
import { YES } from '../../logic/options.ts';
import { matchesOne, passThrough, singleLoop } from '../../logic/rules.ts';
import { type LocalRule, type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { allUnsure } from '../shading/shared.ts';
import { drawDots, drawOrSkip, lineSteps, toCount } from './shared.ts';

const COLORS = ['white', 'black'] as const;
type Color = (typeof COLORS)[number];
interface Circle {
  readonly dot: Dot;
  readonly color: Color;
}

/** What a circle sees in one direction: the link leaving it, and the next link straight on. */
interface Arm {
  readonly near: Link | null;
  readonly far: Link | null;
}
const armsOf = ({ points, linkBetween }: Lattice, dot: Dot): readonly Arm[] =>
  SIDES.map((direction) => {
    const [first, second] = points.ray(dot, direction);
    return {
      near: first === undefined ? null : linkBetween(dot, first),
      far: first === undefined || second === undefined ? null : linkBetween(first, second),
    };
  });

/** Does the line around this circle behave as its color demands? */
function obeys(color: Color, arms: readonly Arm[], isDrawn: (link: Link) => boolean): boolean {
  const used = arms.flatMap(({ near, far }, side) => (near !== null && isDrawn(near) ? [{ side, far }] : []));
  const [first, second, ...more] = used;
  if (!first || !second || more.length > 0) return false;
  const isStraight = second.side - first.side === 2; // opposite sides are two apart
  const carriesOn = used.filter(({ far }) => far !== null && isDrawn(far)).length;
  return color === 'white' ? isStraight && carriesOn < 2 : !isStraight && carriesOn === 2;
}

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { size: 6, chain: 6, keep: 0.8 },
    medium: { size: 8, chain: 12, keep: 0.4 },
    hard: { size: 10, chain: Infinity, keep: 0 },
  },
  rules: [
    'Draw one closed loop through the centers of squares. It passes through every circle.',
    'At a white circle the loop goes straight, and turns in the square just before it, just after it, or both.',
    'At a black circle the loop turns, and goes straight through the squares before and after it.',
    'The loop may skip squares that have no circle.',
  ],
  made: 'A random loop is drawn, and every place where it happens to obey the white or black rule gets a circle. Fewer than 1 loop in 100 can be recovered from its circles, so the program nudges the loop wherever it is unclear until it can. Spare circles are then removed.',
  generate(rng, { size, chain, keep }) {
    const grid = createGrid<Dot>(size);
    const lattice = createLattice(grid);
    const { links, linksAt } = lattice;
    const arms = grid.cells.map((dot) => armsOf(lattice, dot));
    const start = allUnsure(links);

    // The rule for a circle depends only on its place and color, so each one is built once.
    const known = new Map<string, LocalRule<Link>>();
    const circleRule = ({ dot, color }: Circle): LocalRule<Link> => {
      const key = `${dot}${color}`;
      const ready = known.get(key);
      if (ready) return ready;
      const around = at(arms, dot).flatMap(({ near, far }) => [near, far]);
      const near = [...new Set(around)].filter((link) => link !== null);
      const legal = listsWhere(near.length, 2, (list) =>
        obeys(color, at(arms, dot), (link) => list[near.indexOf(link)] === YES),
      );
      const text =
        color === 'white'
          ? `the white circle at ${grid.name(dot)} is crossed straight, with a turn right before or after`
          : `the black circle at ${grid.name(dot)} is a turn with a straight square on each side`;
      const rule = matchesOne(near, legal, text);
      known.set(key, rule);
      return rule;
    };

    const flow = grid.cells.map((dot) => passThrough(at(linksAt, dot)));
    const solverFor = (shown: Iterable<Circle>): Solver<Link> => {
      const circles = [...shown];
      return createSolver(links, [
        ...circles.map(circleRule),
        ...flow,
        singleLoop(lattice, (_, onLoop) => circles.some(({ dot }) => !onLoop(dot))),
      ]);
    };
    const circlesOn = (loop: Loop): Circle[] =>
      grid.cells.flatMap((dot) =>
        COLORS.filter((color) => obeys(color, at(arms, dot), (link) => at(loop, link) === 1)).map(
          (color) => ({
            dot,
            color,
          }),
        ),
      );
    return retry(() => {
      const fill = rng.pick([0.6, 0.8, 1]);
      const settled = repair(randomBlob(lattice, rng, { fill, branching: 0.2 }), {
        tries: 300,
        prove: (blob) => solverFor(circlesOn(outline(lattice, blob))).solve(start, { chain }),
        change: (blob, verdict) =>
          verdict.status === 'impossible' ? null : nudgeBlob(lattice, blob, rng.pick(verdict.unclear), rng),
      });
      if (!settled) return null;
      const circles = circlesOn(outline(lattice, settled.candidate));
      if (circles.length < size) return null;
      const least = Math.ceil(circles.length * keep);
      const proven = strip(circles, rng, (shown) => solverFor(shown).solve(start, { chain }), least);
      if (!proven) return null;
      const { clues: shown, proof } = proven;
      const colorAt = new Map(Array.from(shown, ({ dot, color }) => [dot, color]));
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          look: 'line',
          most: 1,
          squares: true,
          links: lattice.ends,
          nodes: drawDots(grid, (dot) => ({ look: colorAt.get(dot) ?? 'none' })),
        },
        answer: { links: proof.answer.map(toCount) },
        steps: lineSteps(proof, drawOrSkip(lattice)),
      });
    });
  },
});
