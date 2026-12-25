// Seven pieces that have to cover a shape. What is written down is the position of every piece.
//
// A dropped piece snaps to the nearest spot where it really fits: a corner on a corner, inside the shape, on top of
// nothing. Without that, no hand could place it exactly enough to say "solved".
import { type Address, type Table, at, createAddresses } from '../core/address.ts';
import { hypot } from '../core/steady.ts';
import {
  PIECES,
  type Point,
  type Polygon,
  center,
  cornerFits,
  liesInside,
  moveBy,
  overlap,
  turnBy,
} from '../drawing/polygon.ts';
import type { TangramContent } from './content.ts';
import type { Put, Sheet } from './sheet.ts';

export type PieceId = Address<'piece'>;
/** Where the center of a piece is, how many eighths it is turned, and whether it is flipped over. */
export interface Pose {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly flip: boolean;
}
export type TangramBanks = { pose: { at: PieceId; value: Pose } };

const SNAP_DISTANCE = 0.42;
const TOUCHING = 1e-3; // how much two pieces may overlap before it counts
export const TRAY = { width: 8.4, height: 2.7 };
const PLACES_IN_TRAY: Table<PieceId, Point> = [
  [1.05, 1.05],
  [3.35, 1.05],
  [5.35, 0.75],
  [5.05, 2.35],
  [6.35, 2.35],
  [7.65, 2.3],
  [7.35, 0.55],
];
export const PIECE_IDS = createAddresses<PieceId>(PIECES.length);

const CENTERED: Table<PieceId, Polygon> = PIECES.map(({ points }) => {
  const [x, y] = center(points);
  return moveBy(points, -x, -y);
});
export const shapeOfPiece = (id: PieceId, { x, y, turn, flip }: Pose): Polygon =>
  moveBy(turnBy(at(CENTERED, id), turn, flip), x, y);

const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x1 - x2, y1 - y2);

/** The shape to cover with a tray for the pieces below it, all in one drawing. */
export interface Scene {
  readonly width: number;
  readonly trayTop: number;
  /** The program's own solution, which is also what the gray shape is made of. */
  readonly goal: Table<PieceId, Polygon>;
}
export function sceneFor({ view }: TangramContent): Scene {
  const width = Math.max(view.width, TRAY.width);
  return {
    width,
    trayTop: view.height + 0.9,
    goal: view.target.map((points) => moveBy(points, (width - view.width) / 2, 0)),
  };
}

export function homePose({ width, trayTop }: Scene, id: PieceId): Pose {
  const [x, y] = at(PLACES_IN_TRAY, id);
  return { x: x + (width - TRAY.width) / 2, y: trayTop + y, turn: 0, flip: false };
}
export const isInTray = ({ trayTop }: Scene, pose: Pose): boolean => pose.y > trayTop;

/** The shapes of all the other pieces that are out of the tray. */
const others = (scene: Scene, { pose }: Sheet<TangramBanks>, id: PieceId): Polygon[] =>
  PIECE_IDS.filter((other) => other !== id && !isInTray(scene, at(pose, other))).map((other) =>
    shapeOfPiece(other, at(pose, other)),
  );
const fits = (scene: Scene, sheet: Sheet<TangramBanks>, id: PieceId, points: Polygon): boolean =>
  liesInside(points, scene.goal) &&
  others(scene, sheet, id).every((other) => overlap(points, other) < TOUCHING);

/** Moves a piece to the nearest spot where it fits, if there is one close by. */
export function snap(scene: Scene, sheet: Sheet<TangramBanks>, id: PieceId, pose: Pose): Pose {
  if (isInTray(scene, pose)) return pose;
  const now = shapeOfPiece(id, pose);
  const corners = [...scene.goal, ...others(scene, sheet, id)].flat();
  const best = cornerFits(now, corners)
    .map((points) => ({ points, far: distance(at(points, 0), at(now, 0)) }))
    .filter(({ far }) => far < SNAP_DISTANCE)
    .toSorted((a, b) => a.far - b.far)
    .find(({ points }) => fits(scene, sheet, id, points));
  if (!best) return pose;
  const [x, y] = center(best.points);
  return { ...pose, x, y };
}

export const turnPose = (pose: Pose, eighths: number): Pose => ({
  ...pose,
  turn: (pose.turn + eighths + 8) % 8,
});
export const flipPose = (id: PieceId, pose: Pose): Pose =>
  at(PIECES, id).canFlip ? { ...pose, flip: !pose.flip } : pose;
export const placePiece = (id: PieceId, value: Pose): Put<TangramBanks> => ({ bank: 'pose', at: id, value });
