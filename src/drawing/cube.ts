// A cube you can fold from paper, turn in your hands, and look at from one corner.
//
// Every face is described by three directions: `out` of the cube, and where the `right` and `down` of the paper end
// up. Keeping all three is what makes the symbols come out the right way up.
import { type Address, type Table, at, createAddresses } from '../core/address.ts';
import { SIDES } from '../core/grid.ts';
import type { Rng } from '../core/random.ts';
import { type Drawing, type Ink, project } from './figure.ts';
import type { Point } from './polygon.ts';

export type Vector = readonly [x: number, y: number, z: number];
/** One of the six faces, in the order in which they are listed. */
export type FaceId = Address<'face'>;
export const FACES = createAddresses<FaceId>(6);

/** How a face is held: which way it looks, and how its paper is turned. */
interface Pose {
  readonly out: Vector;
  readonly right: Vector;
  readonly down: Vector;
}
export type Cube = Table<FaceId, Pose>;

// 0 - n instead of -n, because -0 and 0 are the same number but not the same text.
export const minus = ([x, y, z]: Vector): Vector => [0 - x, 0 - y, 0 - z];
export const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];
export const isSameVector = ([a, b, c]: Vector, [x, y, z]: Vector): boolean => a === x && b === y && c === z;

/** The six ways to look out of a cube. */
const DIRECTIONS: readonly Vector[] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];
export type Turn = (vector: Vector) => Vector;
/** The 24 ways to hold a cube: choose where "x" points, then "y"; "z" follows. */
export const TURNS: readonly Turn[] = DIRECTIONS.flatMap((x) =>
  DIRECTIONS.filter((y) => x.every((n, i) => n * at(y, i) === 0)).map((y): Turn => {
    const z = cross(x, y);
    return ([a, b, c]) => [
      a * x[0] + b * y[0] + c * z[0],
      a * x[1] + b * y[1] + c * z[1],
      a * x[2] + b * y[2] + c * z[2],
    ];
  }),
);

// ---- Nets ----

/** Where each face lies on the flat sheet, in units of one square. */
export type Net = Table<FaceId, Point>;

/** Folds a flat net. Null if two squares land on the same side. */
export function foldNet(net: Net): Cube | null {
  const faces = new Map<FaceId, Pose>();
  const fold = (id: FaceId, pose: Pose): void => {
    faces.set(id, pose);
    const [x, y] = at(net, id);
    const { out, right, down } = pose;
    /** The same four directions as SIDES: up, right, down, left. */
    const beside: readonly Pose[] = [
      { out: minus(down), right, down: out },
      { out: right, right: minus(out), down },
      { out: down, right, down: minus(out) },
      { out: minus(right), right: out, down },
    ];
    SIDES.forEach(([dx, dy], side) => {
      const next = FACES.find((other) => net[other]?.[0] === x + dx && net[other][1] === y + dy);
      if (next !== undefined && !faces.has(next)) fold(next, at(beside, side));
    });
  };
  fold(at(FACES, 0), { out: [0, 0, 1], right: [1, 0, 0], down: [0, -1, 0] });
  const cube = FACES.map((id) => faces.get(id)).filter((pose) => pose !== undefined);
  return new Set(cube.map(({ out }) => out.join())).size === FACES.length ? cube : null;
}

/** Grows six squares at random and folds them. Null if that does not make a cube. */
export function randomNet(rng: Rng): { readonly net: Net; readonly cube: Cube } | null {
  const squares: Point[] = [[0, 0]];
  while (squares.length < FACES.length) {
    const [x, y] = rng.pick(squares);
    const [dx, dy] = rng.pick([
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]);
    if (!squares.some(([a, b]) => a === x + dx && b === y + dy)) squares.push([x + dx, y + dy]);
  }
  const [left, top] = [Math.min(...squares.map(([x]) => x)), Math.min(...squares.map(([, y]) => y))];
  const net = squares.map(([x, y]) => [x - left, y - top] as const);
  const cube = foldNet(net);
  return cube && { net, cube };
}

// ---- Looking at a cube ----

const faceTowards = (cube: Cube, out: Vector): FaceId => {
  const id = FACES.find((face) => isSameVector(at(cube, face).out, out));
  if (id === undefined) throw new RangeError('This cube has a hole');
  return id;
};
export const oppositeOf = (cube: Cube, id: FaceId): FaceId => faceTowards(cube, minus(at(cube, id).out));
/** The three pairs of opposite faces. */
export const oppositePairs = (cube: Cube): (readonly [FaceId, FaceId])[] =>
  FACES.map((id) => [id, oppositeOf(cube, id)] as const).filter(([a, b]) => a < b);

/** One face as it appears in a picture. */
export interface Seen {
  readonly face: FaceId;
  readonly right: Vector;
  readonly down: Vector;
}
/** What you see from one corner: the top, left and right faces, in that order. */
export type View = readonly Seen[];
const VISIBLE: readonly Vector[] = [
  [0, 1, 0],
  [0, 0, 1],
  [1, 0, 0],
];

export function lookAt(cube: Cube, turn: Turn): View {
  const turned = cube.map(({ out, right, down }) => ({
    out: turn(out),
    right: turn(right),
    down: turn(down),
  }));
  return VISIBLE.map((side) => {
    const face = faceTowards(turned, side);
    const { right, down } = at(turned, face);
    return { face, right, down };
  });
}

const SCALE = 23;
const onScreen = ([x, y, z]: Vector): Point => [
  50 + (x - z) * 0.866 * SCALE,
  50 + ((x + z) * 0.5 - y) * SCALE,
];
/** Draws a view, with a 100 x 100 drawing on every face. */
export const drawCube = (view: View, symbols: Table<FaceId, Drawing>): Ink[] =>
  view.flatMap(({ face, right, down }, place): Ink[] => {
    const [x, y, z] = at(VISIBLE, place);
    /** A point of the paper, from -1 to 1 each way. */
    const spot = (u: number, v: number): Point =>
      onScreen([
        x + u * right[0] + v * down[0],
        y + u * right[1] + v * down[1],
        z + u * right[2] + v * down[2],
      ]);
    const corners = [spot(-1, -1), spot(1, -1), spot(1, 1), spot(-1, 1)];
    const symbol = project(at(symbols, face), ([px, py]) => spot((px - 50) / 50, (py - 50) / 50));
    return [{ kind: 'polygon', points: corners, fill: 'none' }, ...symbol];
  });

// ---- Views that are wrong on purpose ----
// `a` and `b` are places in the view: 0 for the top face, 1 for the left one, 2 for the right one.

/** Two faces change places. */
export const swapFaces = (view: View, a: number, b: number): View => {
  const [first, second] = [at(view, a), at(view, b)];
  return view.with(a, { ...first, face: second.face }).with(b, { ...second, face: first.face });
};
/** The opposite of the face at `a` appears at `b`, although nobody can ever see both at once. */
export const showOpposite = (cube: Cube, view: View, a: number, b: number): View =>
  view.with(b, { ...at(view, b), face: oppositeOf(cube, at(view, a).face) });
/** One face has its paper turned, a quarter turn at a time. */
export function turnFace(view: View, a: number, quarters: number): View {
  let seen = at(view, a);
  for (let i = 0; i < quarters; i++) seen = { ...seen, right: seen.down, down: minus(seen.right) };
  return view.with(a, seen);
}
