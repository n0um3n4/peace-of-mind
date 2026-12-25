import { at, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import { joined } from '../../core/text.ts';
import { type Drawing, type Ink, type Shape, shapeInk, svg } from '../../drawing/figure.ts';
import { type Point, sidesOf, signedArea } from '../../drawing/polygon.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const SHAPES: readonly Shape[] = ['circle', 'square', 'triangle', 'hexagon'];
const DOT = 3.2;
/** A dot needs a little air around it. */
const ENOUGH_ROOM = DOT + 1.8;

/** A function telling how far a point is inside a shape; negative when it is outside. */
function depthIn(ink: Ink): (x: number, y: number) => number {
  if (ink.kind === 'disc') return (x, y) => ink.radius - hypot(x - ink.x, y - ink.y);
  // Each edge becomes "distance = a * x + b * y + c". Prepared once, because it is asked thousands of times.
  const turning = Math.sign(signedArea(ink.points));
  const sides = sidesOf(ink.points).map(([[x1, y1], [x2, y2]]) => {
    const scale = turning / hypot(x2 - x1, y2 - y1);
    return [(y1 - y2) * scale, (x2 - x1) * scale, (x1 * y2 - x2 * y1) * scale] as const;
  });
  return (x, y) => sides.reduce((least, [a, b, c]) => Math.min(least, a * x + b * y + c), Infinity);
}

/** Which shapes a point is inside of: bit 0 for the first shape, bit 1 for the second, and so on. */
type Situation = number;
const isInside = (situation: Situation, shape: number): boolean => (situation & (1 << shape)) !== 0;
interface Spot {
  readonly at: Point;
  /** The distance to the nearest line. */
  readonly room: number;
}

/** Scans a drawing point by point for every situation that occurs in it, with the roomiest spot for each. */
function situationsIn(drawing: Drawing, step: number): ReadonlyMap<Situation, Spot> {
  const found = new Map<Situation, Spot>();
  const depths = drawing.map(depthIn);
  for (let x = 2; x < 100; x += step) {
    for (let y = 2; y < 100; y += step) {
      let situation = 0;
      let room = Infinity;
      depths.forEach((depthAt, i) => {
        const depth = depthAt(x, y);
        if (depth > 0) situation |= 1 << i;
        room = Math.min(room, Math.abs(depth));
      });
      if (room > (found.get(situation)?.room ?? -1)) found.set(situation, { room, at: [x, y] });
    }
  }
  return found;
}

/** "inside the circle and the square but outside the triangle" */
function describe(situation: Situation, names: readonly string[]): string {
  const those = (test: (shape: number) => boolean): string =>
    joined(names.filter((_, i) => test(i)).map((name) => `the ${name}`));
  const outside = those((i) => !isInside(situation, i));
  return `inside ${those((i) => isInside(situation, i))}${outside === '' ? '' : ` but outside ${outside}`}`;
}

const scatter = (rng: Rng, names: readonly Shape[]): Drawing =>
  names.map((name) => {
    const [x, y] = [rng.between(30, 70), rng.between(30, 70)];
    return name === 'circle'
      ? shapeInk(name, { x, y, radius: rng.between(15, 28) })
      : shapeInk(name, { x, y, radius: rng.between(18, 32), turn: rng.pick([0, 0, 180]) });
  });

const drawDot = ({ at: [x, y] }: Spot): Ink => ({
  kind: 'disc',
  x,
  y,
  radius: DOT,
  fill: 'solid',
  look: 'accent',
});

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { shapes: 2, dots: 1 },
    medium: { shapes: 3, dots: 1 },
    hard: { shapes: 4, dots: 2 },
  },
  rules: [
    'Say in words where the dot is, for example “inside the circle and the square, but outside the triangle”.',
    'Choose the only option that has a space like that, so a dot could be placed in the same situation.',
  ],
  made: 'The program scans each drawing point by point and notes which shapes every point is inside. The right option contains the dot’s combination with room to spare. In the wrong ones that combination does not exist anywhere.',
  generate(rng, { shapes, dots }) {
    return retry(() => {
      const names = rng.sample(SHAPES, shapes);
      // Scatter the shapes many times first, then ask a question that this batch can answer. Choosing the question
      // first and hoping for drawings that suit it takes dozens of times longer.
      const batch = range(60)
        .map(() => scatter(rng, names))
        .map((drawing) => ({ drawing, situations: situationsIn(drawing, 4) }));
      const shown = at(batch, 0);
      const others = batch.slice(1);
      const hasRoom = (spot: Spot | undefined): boolean => spot !== undefined && spot.room > ENOUGH_ROOM;
      const wanted = rng.sample(
        [...shown.situations].filter(([situation, spot]) => situation !== 0 && hasRoom(spot)),
        dots,
      );
      // At least one dot must be inside two shapes, or there would be nothing to think about.
      const isInsideTwo = (situation: Situation): boolean => (situation & (situation - 1)) !== 0;
      if (wanted.length < dots || !wanted.some(([situation]) => isInsideTwo(situation))) return null;

      const right = others.find(({ situations }) =>
        wanted.every(([situation]) => hasRoom(situations.get(situation))),
      )?.drawing;
      if (!right) return null;
      const wrong: { readonly drawing: Drawing; readonly missing: Situation }[] = [];
      for (const { drawing, situations } of others) {
        if (wrong.length === 3) break;
        const hasAll = wanted.every(([situation]) => situations.has(situation));
        if (situations.size <= shapes || hasAll) continue;
        // A thin sliver that the quick scan jumped over would be unfair, so look again closely.
        const careful = situationsIn(drawing, 0.6);
        const missing = wanted.find(([situation]) => !careful.has(situation));
        if (missing) wrong.push({ drawing, missing: missing[0] });
      }
      if (wrong.length < 3) return null;

      const places = wanted.map(([situation]) => describe(situation, names));
      const roomiest = situationsIn(right, 2);
      const solution = wanted
        .map(([situation]) => roomiest.get(situation))
        .filter((spot) => spot !== undefined);
      return question(rng, {
        prompt:
          dots === 1
            ? 'In which figure could a dot be placed in the same situation?'
            : 'In which figure could both dots be placed in the same situations?',
        layout: 'figures',
        stage: svg([...shown.drawing, ...wanted.map(([, spot]) => drawDot(spot))]),
        right: pictureOption(right),
        wrong: wrong.map(({ drawing, missing }) => ({
          ...pictureOption(drawing),
          why: `Nowhere in this figure is a point ${describe(missing, names)}.`,
        })),
        explain: [
          dots === 1
            ? `The dot is ${at(places, 0)}.`
            : `One dot is ${at(places, 0)}. The other is ${at(places, 1)}.`,
          'Only the answer has room for that:',
          svg([...right, ...solution.map(drawDot)]),
        ],
      });
    });
  },
});
