// Seven pieces that have to cover a shape. What is written down is the position of every piece.
//
// A dropped piece snaps to the nearest spot where it really fits: a corner on a corner, inside the shape, on top of
// nothing. Without that, no hand could place it exactly enough to say "solved".
import { type Address, type Table, at, createAddresses, range } from '../core/address.ts';
import { finiteNumber, shapeOf, trueOrFalse, wholeNumber } from '../core/parse.ts';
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
import type { SheetMachine } from './answer.ts';
import { type Put, type Sheet, sheetMoves } from './sheet.ts';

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
const isSameShape = (a: Polygon, b: Polygon): boolean =>
  a.every((point) => b.some((other) => distance(point, other) < TOUCHING));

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

/** The pose that puts a piece exactly on these points. */
function poseFor(points: Polygon, id: PieceId): Pose {
  const [x, y] = center(points);
  const pose = [false, true]
    .flatMap((flip) => range(8).map((turn): Pose => ({ x, y, turn, flip })))
    .find((candidate) => isSameShape(shapeOfPiece(id, candidate), points));
  if (!pose) throw new Error(`The ${at(PIECES, id).name} does not fit its own place`);
  return pose;
}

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

export function tangramMachine(content: TangramContent): SheetMachine<TangramBanks> {
  const scene = sceneFor(content);
  const isFixed = (id: PieceId): boolean => content.view.fixed.includes(id);
  const solution = (id: PieceId): Pose => poseFor(at(scene.goal, id), id);
  const nameOf = (id: PieceId): string => at(PIECES, id).name;
  const isOut = ({ pose }: Sheet<TangramBanks>, id: PieceId): boolean => !isInTray(scene, at(pose, id));
  const isPlaced = (sheet: Sheet<TangramBanks>, id: PieceId): boolean =>
    isOut(sheet, id) && fits(scene, sheet, id, shapeOfPiece(id, at(sheet.pose, id)));
  /** Two pieces of the same kind can stand in for each other, so ask for the kind, not the number. */
  const filledBy = ({ pose }: Sheet<TangramBanks>, slot: PieceId): PieceId | undefined =>
    PIECE_IDS.find(
      (id) =>
        nameOf(id) === nameOf(slot) && isSameShape(shapeOfPiece(id, at(pose, id)), at(scene.goal, slot)),
    );
  return {
    ...sheetMoves<TangramBanks>({
      pose: {
        blank: PIECE_IDS.map((id) => (isFixed(id) ? solution(id) : homePose(scene, id))),
        isOpen: (id) => !isFixed(id),
        parse: shapeOf<Pose>({
          x: finiteNumber,
          y: finiteNumber,
          turn: wholeNumber(0, 7),
          flip: trueOrFalse,
        }),
      },
    }),
    isSolved: (sheet) => PIECE_IDS.every((id) => isPlaced(sheet, id)),
    finish: () => PIECE_IDS.filter((id) => !isFixed(id)).map((id) => placePiece(id, solution(id))),
    mistakes: (sheet) =>
      PIECE_IDS.filter((id) => isOut(sheet, id) && !isPlaced(sheet, id)).map((id) => ({
        bank: 'pose',
        at: id,
      })),
    hint(sheet) {
      const slot = PIECE_IDS.find((id) => filledBy(sheet, id) === undefined);
      if (slot === undefined) return null;
      const settled = PIECE_IDS.map((id) => filledBy(sheet, id));
      const id =
        PIECE_IDS.find((piece) => nameOf(piece) === nameOf(slot) && !settled.includes(piece)) ?? slot;
      const goal = at(scene.goal, slot);
      const inTheWay = PIECE_IDS.filter(
        (other) =>
          other !== id &&
          isOut(sheet, other) &&
          overlap(shapeOfPiece(other, at(sheet.pose, other)), goal) > TOUCHING,
      );
      const text = `The ${nameOf(id)} goes here in the program’s own solution.`;
      return {
        text: inTheWay.length > 0 ? `${text} Pieces that were in the way are back in the tray.` : text,
        program: [
          placePiece(id, poseFor(goal, id)),
          ...inTheWay.map((other) => placePiece(other, homePose(scene, other))),
        ],
        place: { bank: 'pose', at: id },
      };
    },
  };
}
