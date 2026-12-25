// A cube you can fold from paper, turn in your hands, and look at from one corner.
//
// Every face is described by three directions: `out` of the cube, and where the `right` and `down` of the paper end
// up. Keeping all three is what makes the symbols come out the right way up.
import { type Address, type Table, at, createAddresses } from '../core/address.ts';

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

export const cross = ([a, b, c]: Vector, [x, y, z]: Vector): Vector => [
  b * z - c * y,
  c * x - a * z,
  a * y - b * x,
];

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
