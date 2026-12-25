import { type Table, at } from '../../core/address.ts';
import {
  type Cube,
  FACES,
  type FaceId,
  type Vector,
  type View,
  cross,
  drawCube,
  isSameVector,
} from '../../drawing/cube.ts';
import { type Drawing, frames, svg } from '../../drawing/figure.ts';
import type { Point } from '../../drawing/polygon.ts';
import type { Markup } from '../../machines/content.ts';
const numberOn = (face: FaceId): number => face + 1;
const faceOf = (number: number): FaceId => at(FACES, number - 1);

const [LOW, MID, HIGH] = [25, 50, 75];
const PIPS: readonly (readonly Point[])[] = [
  [[MID, MID]],
  [
    [LOW, LOW],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [MID, MID],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [HIGH, LOW],
    [LOW, HIGH],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [HIGH, LOW],
    [MID, MID],
    [LOW, HIGH],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [LOW, MID],
    [LOW, HIGH],
    [HIGH, LOW],
    [HIGH, MID],
    [HIGH, HIGH],
  ],
];
const SYMBOLS: Table<FaceId, Drawing> = PIPS.map((pips) =>
  pips.map(([x, y]) => ({ kind: 'disc', x, y, radius: 9, fill: 'solid' })),
);

/** The six sides of a die, with the way the paper lies on them. */
const SIDES: readonly { readonly out: Vector; readonly right: Vector }[] = [
  { out: [0, 1, 0], right: [1, 0, 0] },
  { out: [0, -1, 0], right: [1, 0, 0] },
  { out: [0, 0, 1], right: [1, 0, 0] },
  { out: [0, 0, -1], right: [1, 0, 0] },
  { out: [1, 0, 0], right: [0, 0, 1] },
  { out: [-1, 0, 0], right: [0, 0, 1] },
];
const inEveryOrder = <T>(list: readonly T[]): T[][] =>
  list.length < 2
    ? [[...list]]
    : list.flatMap((item, i) => inEveryOrder(list.toSpliced(i, 1)).map((rest) => [item, ...rest]));
/** All 720 ways to put six numbers on a die. */
export const ALL_DICE: readonly Cube[] = inEveryOrder(SIDES).map((sides) =>
  sides.map(({ out, right }) => ({ out, right, down: cross(right, out) })),
);

/** The numbers on top, on the left and on the right. */
type Corner = readonly [top: number, left: number, right: number];
export const numbersOf = (view: View): Corner => {
  const read = (place: number): number => numberOn(at(view, place).face);
  return [read(0), read(1), read(2)];
};
/** Can this die show these three numbers in these places? Two faces fix the third. */
export const shows = (die: Cube, [top, left, right]: Corner): boolean => {
  const out = (number: number): Vector => at(die, faceOf(number)).out;
  return isSameVector(cross(out(left), out(right)), out(top));
};
/** Read around the corner, the order never changes, whichever face happens to be on top. */
const around = ([top, left, right]: Corner): readonly Corner[] => [
  [top, right, left],
  [right, left, top],
  [left, top, right],
];
export const isSameCorner = (a: Corner, b: Corner): boolean =>
  around(a).some((order) => order.join() === at(around(b), 0).join());

export const showViews = (views: readonly View[]): Markup =>
  frames(views.map((view) => svg(drawCube(view, SYMBOLS), { className: 'die' })));
