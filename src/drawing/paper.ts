// A sheet of paper as a stack of flat layers.
//
// Folding cuts every layer along the crease and flips the part on the moving side over. Each layer remembers which
// folds have moved it, so anything on the stack can be traced back to where it was on the open sheet. Nothing about
// symmetry is assumed, which is why off-center folds work as well.
import { at } from '../core/address.ts';
import { hypot } from '../core/steady.ts';
import type { Ink } from './figure.ts';
import { type Point, type Polygon, center, crossingPoint, sidesOf, signedArea } from './polygon.ts';

type Move = (point: Point) => Point;

/** A line to fold along, through the point `at`. The paper on the side that `toward` points to is what moves. */
export interface Crease {
  readonly at: Point;
  readonly toward: Point;
}
export interface Fold extends Crease {
  /** The middle of the part that moves. */
  readonly flapAt: Point;
  /** A real fold is a reflection. It is its own opposite: folding back uses the same formula. */
  readonly flip: Move;
  /**
   * The usual mistake is to move the flap across without turning it over: by sliding it, or, where the flap would
   * then stick out, by turning it around.
   */
  readonly mistake: { readonly word: 'slid' | 'turned'; readonly there: Move; readonly back: Move };
}
export interface Layer {
  readonly points: Polygon;
  /** The numbers of the folds that have moved it. */
  readonly folds: readonly number[];
}
export interface Paper {
  readonly folds: readonly Fold[];
  /** From the bottom to the top. */
  readonly layers: readonly Layer[];
}

export const SHEET: Polygon = [
  [8, 8],
  [92, 8],
  [92, 92],
  [8, 92],
];
export const OPEN_SHEET: Paper = { folds: [], layers: [{ points: SHEET, folds: [] }] };
/** The layer at the bottom, which every fold leaves where it is. */
export const baseOf = ({ layers }: Paper): Polygon => at(layers, 0).points;

const unit = ([x, y]: Point): Point => [x / hypot(x, y), y / hypot(x, y)];
/** How far a point is on the moving side of a crease. Negative means that it stays where it is. */
const depth = ({ at: [x0, y0], toward }: Crease, [x, y]: Point): number =>
  (x - x0) * toward[0] + (y - y0) * toward[1];
const flipOver =
  (crease: Crease): Move =>
  (point) => {
    const twice = 2 * depth(crease, point);
    return [point[0] - twice * crease.toward[0], point[1] - twice * crease.toward[1]];
  };

/** The part of a shape on one side of a crease: 1 for the side that moves, -1 for the side that stays. */
function cut(points: Polygon, crease: Crease, side: 1 | -1): Polygon | null {
  const kept: Point[] = [];
  for (const edge of sidesOf(points)) {
    const [here, there] = [depth(crease, edge[0]) * side, depth(crease, edge[1]) * side];
    if (here >= -1e-9) kept.push(edge[0]);
    if ((here > 1e-9 && there < -1e-9) || (here < -1e-9 && there > 1e-9)) {
      kept.push(crossingPoint(edge, here, there));
    }
  }
  return kept.length > 2 && Math.abs(signedArea(kept)) > 1 ? kept : null;
}

function mistakeOf(crease: Crease, flapAt: Point, flap: Polygon, base: Polygon): Fold['mistake'] {
  const landsAt = flipOver(crease)(flapAt);
  const [dx, dy] = [landsAt[0] - flapAt[0], landsAt[1] - flapAt[1]];
  const slide: Move = ([x, y]) => [x + dx, y + dy];
  if (flap.every((point) => clearance(base, slide(point)) > -0.01)) {
    return { word: 'slid', there: slide, back: ([x, y]) => [x - dx, y - dy] };
  }
  const [middleX, middleY] = center(flap.filter((point) => Math.abs(depth(crease, point)) < 0.01));
  const turn: Move = ([x, y]) => [2 * middleX - x, 2 * middleY - y];
  return { word: 'turned', there: turn, back: turn };
}

/** Folds the whole stack. Null if there is no paper on one side of the crease. */
export function fold({ folds, layers }: Paper, { at: through, toward }: Crease): Paper | null {
  const crease = { at: through, toward: unit(toward) };
  const partsOn = (side: 1 | -1): Layer[] =>
    layers.flatMap((layer) => {
      const points = cut(layer.points, crease, side);
      return points ? [{ ...layer, points }] : [];
    });
  const [moving, staying] = [partsOn(1), partsOn(-1)];
  const [flap, base] = [moving[0], staying[0]];
  if (!flap || !base) return null;
  const flapAt = center(flap.points);
  const flip = flipOver(crease);
  const number = folds.length;
  return {
    folds: [
      ...folds,
      { ...crease, flapAt, flip, mistake: mistakeOf(crease, flapAt, flap.points, base.points) },
    ],
    layers: [
      ...staying,
      // Turned over, the layers that move lie in the opposite order.
      ...moving
        .toReversed()
        .map((layer) => ({ points: layer.points.map(flip), folds: [...layer.folds, number] })),
    ],
  };
}

/**
 * Where a point of a folded layer was on the open sheet, or after the first `until` folds. `slipped` names one fold
 * to get wrong on purpose.
 */
export const unfoldPoint = (
  { folds }: Paper,
  layer: Layer,
  point: Point,
  { until = 0, slipped }: { readonly until?: number; readonly slipped?: number } = {},
): Point =>
  layer.folds
    .filter((number) => number >= until)
    .reduceRight((spot, number) => {
      const { flip, mistake } = at(folds, number);
      return number === slipped ? mistake.back(spot) : flip(spot);
    }, point);
/** The other direction: where a point of the open sheet ends up. */
export const foldPoint = ({ folds }: Paper, layer: Layer, point: Point, slipped?: number): Point =>
  layer.folds.reduce((spot, number) => {
    const { flip, mistake } = at(folds, number);
    return number === slipped ? mistake.there(spot) : flip(spot);
  }, point);

/** Creases that fold a shape exactly in half: the lines it is symmetrical about, each in both directions. */
export function halfway(points: Polygon): (Crease & { readonly flip: Move })[] {
  // The corners and the middles of the sides, in order. A line of symmetry joins two that are opposite.
  const spots = sidesOf(points).flatMap((side) => [side[0], center(side)]);
  return points.flatMap((_, i) => {
    const [a, b] = [at(spots, i), at(spots, i + points.length)];
    const toward = unit([b[1] - a[1], a[0] - b[0]]);
    const flip = flipOver({ at: a, toward });
    const lands = ([x, y]: Point): boolean =>
      points.some((other) => hypot(x - other[0], y - other[1]) < 0.01);
    if (!points.every((point) => lands(flip(point)))) return [];
    return [
      { at: a, toward, flip },
      { at: a, toward: [0 - toward[0], 0 - toward[1]] as const, flip },
    ];
  });
}

/** Distance from a point to the nearest edge of a shape; negative when the point is outside it. */
export function clearance(points: Polygon, [x, y]: Point): number {
  const turning = Math.sign(signedArea(points));
  return Math.min(
    ...sidesOf(points).map(
      ([[x1, y1], [x2, y2]]) =>
        (turning * ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1))) / hypot(x2 - x1, y2 - y1),
    ),
  );
}

// ---- Drawing ----

export const paperInk = ({ layers }: Pick<Paper, 'layers'>): Ink[] =>
  layers.map(({ points }) => ({ kind: 'polygon', points, fill: 'paper' }));
/** Where the open sheet was. */
export const GHOST: Ink = { kind: 'polygon', points: SHEET, fill: 'none', look: 'faint' };

/** The crease as a dashed line across the paper, and an arrow showing which way the flap goes. */
export function foldInk(crease: Fold, points: Polygon): Ink[] {
  const {
    at: [x0, y0],
    toward,
    flapAt,
    flip,
  } = crease;
  if (points.every((point) => depth(crease, point) <= 0)) return [];
  const along: Point = [-toward[1], toward[0]];
  const reach = points.map(([x, y]) => (x - x0) * along[0] + (y - y0) * along[1]);
  const end = (distance: number): Point => [x0 + along[0] * distance, y0 + along[1] * distance];
  const tip = flip(flapAt);
  const barb = (side: number): Point => [
    tip[0] + (toward[0] + along[0] * side) * 7,
    tip[1] + (toward[1] + along[1] * side) * 7,
  ];
  return [
    { kind: 'line', points: [end(Math.min(...reach)), end(Math.max(...reach))], look: 'crease' },
    { kind: 'line', points: [flapAt, tip], look: 'accent' },
    { kind: 'line', points: [barb(-0.5), tip, barb(0.5)], look: 'accent' },
  ];
}
