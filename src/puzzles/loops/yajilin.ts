import { type Address, type Dot, type Link, type Table, at, createAddresses } from '../../core/address.ts';
import { type Direction, createGrid, touchingPairs } from '../../core/grid.ts';
import { type Blob, type Loop, createLattice, nudgeBlob, outline, randomBlob } from '../../core/lattice.ts';
import { retry } from '../../core/random.ts';
import { repair } from '../../logic/craft.ts';
import { type Bits, NO, UNSURE, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { exactly, notBoth, settleOpen, singleLoop, tally } from '../../logic/rules.ts';
import { IMPOSSIBLE, type LocalRule, type Solver, createSolver } from '../../logic/solver.ts';
import type { LineStep } from '../../machines/content.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { drawDots, drawOrSkip, toCount } from './shared.ts';

/** "This square is shaded." The solver works these out together with the lines. */
type Shade = Address<'shade'>;
type Place = Link | Shade;

const ARROWS: readonly { readonly arrow: string; readonly direction: Direction }[] = [
  { arrow: '↑', direction: [0, -1] },
  { arrow: '→', direction: [1, 0] },
  { arrow: '↓', direction: [0, 1] },
  { arrow: '←', direction: [-1, 0] },
];

/** A square is either on the loop (exactly two lines) or shaded (none). */
const loopOrShaded = (links: readonly Link[], shade: Shade, name: string): LocalRule<Place> => ({
  places: [...links, shade],
  text: `${name} is either shaded or on the loop`,
  prune(options, cut) {
    const [yes, unsure] = tally(options, links);
    const canLoop = (bitsAt(options, shade) & NO) !== 0 && yes <= 2 && yes + unsure >= 2;
    const canShade = (bitsAt(options, shade) & YES) !== 0 && yes === 0;
    cut(shade, (canLoop ? NO : 0) | (canShade ? YES : 0));
    if (canLoop && !canShade) {
      if (yes === 2) settleOpen(options, links, NO, cut);
      else if (yes + unsure === 2) settleOpen(options, links, YES, cut);
    } else if (canShade && !canLoop) {
      for (const link of links) cut(link, NO);
    }
  },
});

/** Everything about a puzzle follows from these choices. */
interface Plan {
  /** Its outline is the loop. */
  readonly blob: Blob;
  /** Squares off the loop that have to be clues. The others are shaded wherever they may be. */
  readonly mustBeClue: ReadonlySet<Dot>;
  /** Who gets to be shaded first. */
  readonly order: readonly Dot[];
  /** Small random scores that decide between arrows that say equally much. */
  readonly taste: readonly number[];
}
interface Clue {
  readonly arrow: string;
  readonly ray: readonly Dot[];
  readonly count: number;
}
interface Layout {
  readonly shaded: ReadonlySet<Dot>;
  readonly clues: ReadonlyMap<Dot, Clue>;
}

export default definePuzzle({
  board: 'lines',
  levels: {
    easy: { size: 5, chain: 6 },
    medium: { size: 7, chain: 20 },
    hard: { size: 9, chain: Infinity },
  },
  rules: [
    'Shade some squares and draw one closed loop through all the squares that are left.',
    'A clue says how many shaded squares lie in the direction of its arrow, all the way to the edge.',
    'Shaded squares never share a side. The loop does not pass through clues.',
  ],
  made: 'A random loop is drawn, and the squares it misses are shaded or turned into arrow clues. Almost no such layout has a single answer at first, so the program keeps adjusting the unclear part: it swaps a shaded square for a clue, bends the loop a little, or turns an arrow, and keeps what helps.',
  generate(rng, { size, chain }) {
    const grid = createGrid<Dot>(size);
    const lattice = createLattice(grid);
    const { links, linksAt } = lattice;
    const shades = createAddresses<Shade>(grid.size, links.length);
    const shadeOf = (dot: Dot): Shade => at(shades, dot);
    const isShade = (place: Place): place is Shade => place >= links.length;
    const mostClues = Math.floor(grid.size * 0.28);

    const apart = touchingPairs(grid).map(([a, b]) =>
      notBoth<Place>(shadeOf(a), shadeOf(b), 'shaded squares cannot share a side'),
    );
    const eitherWay = grid.cells.map((dot) => loopOrShaded(at(linksAt, dot), shadeOf(dot), grid.name(dot)));
    const keepOff = grid.cells.map((dot) =>
      exactly<Place>(0, at(linksAt, dot), 'the loop does not pass through clues'),
    );

    const isOn = (loop: Loop, dot: Dot): boolean => at(linksAt, dot).some((link) => at(loop, link) === 1);
    const layOut = ({ blob, mustBeClue, order, taste }: Plan): Layout => {
      const loop = outline(lattice, blob);
      const missed = order.filter((dot) => !isOn(loop, dot));
      const shaded = new Set<Dot>();
      for (const dot of missed) {
        if (!mustBeClue.has(dot) && !at(grid.sides, dot).some((near) => shaded.has(near))) shaded.add(dot);
      }
      /** Point the arrow where it says the most: the longest look at the most shaded squares. */
      const pointArrow = (dot: Dot): Clue =>
        ARROWS.map(({ arrow, direction }, i) => {
          const ray = grid.ray(dot, direction);
          const count = ray.filter((other) => shaded.has(other)).length;
          const score = count * 2 + ray.length * 0.3 + at(taste, (dot * 4 + i) % taste.length);
          return { arrow, ray, count, score: ray.length === 0 ? -1 : score };
        }).reduce((best, look) => (look.score > best.score ? look : best));
      const clues = missed.filter((dot) => !shaded.has(dot)).map((dot) => [dot, pointArrow(dot)] as const);
      return { shaded, clues: new Map(clues) };
    };

    const startFor = ({ clues }: Layout): Table<Place, Bits> => [
      ...links.map(() => UNSURE),
      ...grid.cells.map((dot) => (clues.has(dot) ? NO : UNSURE)),
    ];
    const solverFor = ({ clues }: Layout): Solver<Place> =>
      createSolver<Place>(
        [...links, ...shades],
        [
          ...grid.cells.map((dot) => at(clues.has(dot) ? keepOff : eitherWay, dot)),
          ...apart,
          ...Array.from(clues, ([dot, { arrow, ray, count }]) => {
            const text = `the ${count}${arrow} at ${grid.name(dot)} counts exactly ${count} shaded`;
            return exactly<Place>(count, ray.map(shadeOf), text);
          }),
          singleLoop<Dot, Place>(lattice, (options, onLoop) =>
            grid.cells.some((dot) => !clues.has(dot) && bitsAt(options, shadeOf(dot)) === NO && !onLoop(dot)),
          ),
        ],
      );

    return retry(() => {
      const first: Plan = {
        blob: randomBlob(lattice, rng, { fill: 1, branching: rng.pick([0, 0.1, 0.3]) }),
        mustBeClue: new Set(),
        order: rng.shuffle(grid.cells),
        taste: grid.cells.map(() => rng.next()),
      };
      const settled = repair<Plan, Place>(first, {
        tries: 80,
        prove(plan) {
          const layout = layOut(plan);
          // Too many clues make a dull puzzle. Calling it impossible makes the repair look elsewhere.
          return layout.clues.size > mostClues
            ? IMPOSSIBLE
            : solverFor(layout).solve(startFor(layout), { chain });
        },
        change(plan, verdict) {
          if (verdict.status === 'impossible') {
            const blob = randomBlob(lattice, rng, { fill: 1, branching: rng.pick([0, 0.1]) });
            return { ...plan, blob, mustBeClue: new Set() };
          }
          const unclear = new Set(verdict.unclear);
          const unclearShaded = [...layOut(plan).shaded].filter((dot) => unclear.has(shadeOf(dot)));
          const unclearLinks = verdict.unclear.filter((place) => !isShade(place));
          if (unclearShaded.length > 0 && rng.chance(0.5)) {
            return { ...plan, mustBeClue: new Set([...plan.mustBeClue, rng.pick(unclearShaded)]) };
          }
          if (unclearLinks.length > 0 && rng.chance(0.8)) {
            const blob = nudgeBlob(lattice, plan.blob, rng.pick(unclearLinks), rng);
            return blob && { ...plan, blob };
          }
          return { ...plan, taste: plan.taste.map((value) => (rng.chance(0.2) ? rng.next() * 3 : value)) };
        },
      });
      if (!settled) return null;
      const { candidate, proof } = settled;
      const { shaded, clues } = layOut(candidate);
      if (clues.size < 2 || shaded.size < 2) return null;

      const dotOf = (shade: Shade): Dot => at(grid.cells, shade - links.length);
      const sayLine = drawOrSkip(lattice);
      const steps = explain(proof, (place, value) => {
        if (!isShade(place)) return sayLine(place, value);
        return `${value === YES ? 'Shade' : 'The loop visits'} ${grid.name(dotOf(place))}`;
      }).map(({ at: place, value, text }): LineStep =>
        isShade(place)
          ? { bank: 'shade', at: dotOf(place), value: value === YES ? 1 : 0, text }
          : { bank: 'link', at: place, value: toCount(value), text },
      );
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          look: 'line',
          most: 1,
          squares: true,
          shadable: true,
          links: lattice.ends,
          nodes: drawDots(grid, (dot) => {
            const clue = clues.get(dot);
            return clue ? { look: 'clue', text: `${clue.count}${clue.arrow}` } : { look: 'none' };
          }),
        },
        answer: {
          links: links.map((link) => toCount(at(proof.answer, link))),
          shaded: grid.cells.map((dot) => (at(proof.answer, shadeOf(dot)) === YES ? 1 : 0)),
        },
        steps,
      });
    });
  },
});
