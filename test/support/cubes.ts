// Turning cubes with matrices, for the checkers. (The app does it in another way: src/drawing/cube.ts.)
import { must, sum } from './basics.ts';

export type Vector = readonly [x: number, y: number, z: number];
/** Three rows. Moving a vector with it turns the cube. */
export type Matrix = readonly [Vector, Vector, Vector];

export const isSame = (a: Vector, b: Vector): boolean => a.every((n, i) => n === b[i]);
export const opposite = ([x, y, z]: Vector): Vector => [0 - x, 0 - y, 0 - z];
const dot = (a: Vector, b: Vector): number => sum(a.map((n, i) => n * must(b[i])));
export const apply = ([a, b, c]: Matrix, v: Vector): Vector => [dot(a, v), dot(b, v), dot(c, v)];
/** Rows become columns. For a turn, that is also the turn back. */
export const turnBack = ([[a, b, c], [d, e, f], [g, h, i]]: Matrix): Matrix => [
  [a, d, g],
  [b, e, h],
  [c, f, i],
];
/** First `second`, then `first`. */
export function combine(first: Matrix, second: Matrix): Matrix {
  const columns = turnBack(second);
  const row = (v: Vector): Vector => [dot(v, columns[0]), dot(v, columns[1]), dot(v, columns[2])];
  return [row(first[0]), row(first[1]), row(first[2])];
}
const determinant = ([[a, b, c], [d, e, f], [g, h, i]]: Matrix): number =>
  a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);

export const NO_TURN: Matrix = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
const AXES: readonly Vector[] = [...NO_TURN, ...NO_TURN.map(opposite)];
/** Every way to hold a cube. Of all matrices made of whole axes, these are the ones that do not mirror it. */
export const EVERY_TURN: readonly Matrix[] = AXES.flatMap((x) =>
  AXES.flatMap((y) => AXES.map((z): Matrix => [x, y, z])),
).filter((matrix) => determinant(matrix) === 1);
