// Figures for the non-verbal puzzles.
//
// A figure is described by its properties ({ shape: 'arrow', turn: 2, fill: 'solid' ... }), turned into ink (exact
// shapes in a 100 x 100 box), and only then drawn. Options are compared by their ink, never by their properties,
// because different properties can look the same: a square turned by 90 degrees is still the same square, and a
// question with two identical options would have no fair answer.
import { at } from '../core/address.ts';
import { cos, sin } from '../core/steady.ts';
import type { Point } from './polygon.ts';

export type Shading = 'none' | 'stripe' | 'solid';
/** `paper` covers what is behind it. */
export type Fill = Shading | 'paper';
/** One piece of a drawing. `look` is an extra style, such as a dashed line. */
export type Ink =
  | {
      readonly kind: 'disc';
      readonly x: number;
      readonly y: number;
      readonly radius: number;
      readonly fill: Fill;
      readonly look?: string;
    }
  | {
      readonly kind: 'polygon';
      readonly points: readonly Point[];
      readonly fill: Fill;
      readonly look?: string;
    }
  | { readonly kind: 'line'; readonly points: readonly Point[]; readonly look?: string };
export type Drawing = readonly Ink[];

const point = (angle: number, radius = 1): Point => [cos(angle) * radius, sin(angle) * radius];
const arc = (from: number, to: number, steps: number, radius: number, dx: number, dy: number): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => point(from + ((to - from) * i) / steps, radius)).map(
    ([x, y]) => [x + dx, y + dy] as const,
  );
const regular = (sides: number, start = -90): Point[] =>
  Array.from({ length: sides }, (_, i) => point(start + (360 / sides) * i));

/** Outlines around (0, 0), about 1 unit in radius. The circle is drawn as a disc, so it has no points. */
const OUTLINES = {
  circle: null,
  triangle: regular(3),
  square: regular(4, -45),
  pentagon: regular(5),
  hexagon: regular(6),
  heptagon: regular(7),
  octagon: regular(8, -67.5),
  star: Array.from({ length: 10 }, (_, i) => point(-90 + i * 36, i % 2 ? 0.42 : 1.05)),
  // prettier-ignore
  cross: [[-0.33, -1], [0.33, -1], [0.33, -0.33], [1, -0.33], [1, 0.33], [0.33, 0.33], [0.33, 1], [-0.33, 1], [-0.33, 0.33], [-1, 0.33], [-1, -0.33], [-0.33, -0.33]],
  // prettier-ignore
  arrow: [[0, -1.05], [0.8, -0.15], [0.32, -0.15], [0.32, 1], [-0.32, 1], [-0.32, -0.15], [-0.8, -0.15]],
  teardrop: [[0, -1.15], ...arc(-28, 208, 14, 0.68, 0, 0.34)],
  'half circle': arc(180, 360, 14, 1, 0, 0.45),
  // prettier-ignore
  flag: [[-0.55, -1.05], [0.85, -0.5], [-0.25, 0.05], [-0.25, 1.05], [-0.55, 1.05]],
  // prettier-ignore
  'L-shape': [[-0.65, -1], [-0.1, -1], [-0.1, 0.45], [0.75, 0.45], [0.75, 1], [-0.65, 1]],
} as const satisfies Record<string, readonly Point[] | null>;
export type Shape = keyof typeof OUTLINES;

/** Shapes with straight sides of equal length. Each has one side more than the one before. */
export const BY_SIDES: readonly Shape[] = [
  'triangle',
  'square',
  'pentagon',
  'hexagon',
  'heptagon',
  'octagon',
];
/** How many sides these shapes have. For all others that would not be a fair question, so they get 0. */
export const sideCount = (shape: Shape): number =>
  BY_SIDES.includes(shape) ? BY_SIDES.indexOf(shape) + 3 : 0;
/** Shapes that clearly point somewhere, so turning them shows. */
export const POINTED: readonly Shape[] = ['arrow', 'flag', 'L-shape', 'half circle', 'teardrop'];
/** Shapes that differ from their own mirror image. */
export const HANDED: readonly Shape[] = ['flag', 'L-shape'];
/** Shapes with room in the middle for a second one. */
export const ROOMY: readonly Shape[] = ['circle', 'triangle', 'square', 'pentagon', 'hexagon'];

interface Placement {
  readonly x?: number;
  readonly y?: number;
  readonly radius: number;
  readonly turn?: number;
  readonly flip?: boolean;
}

const place = (
  points: readonly Point[],
  { x = 50, y = 50, radius, turn = 0, flip = false }: Placement,
): Point[] => {
  const [c, s] = point(turn);
  return points
    .map(([px, py]) => [flip ? -px : px, py] as const)
    .map(([px, py]) => [x + (px * c - py * s) * radius, y + (px * s + py * c) * radius] as const);
};

/** One shape anywhere in the box. */
export function shapeInk(shape: Shape, placement: Placement & { readonly fill?: Fill }): Ink {
  const { x = 50, y = 50, radius, fill = 'none' } = placement;
  const outline = OUTLINES[shape];
  return outline === null
    ? { kind: 'disc', x, y, radius, fill }
    : { kind: 'polygon', points: place(outline, placement), fill };
}

/** The standard figure: one outline, and what goes with it. */
export interface Figure {
  readonly shape: Shape;
  readonly fill: Shading;
  /** From 0 to 4. */
  readonly size: number;
  /** In eighths of a full turn, clockwise. */
  readonly turn: number;
  /** Shown as its mirror image. */
  readonly flip: boolean;
  /** A small shape in the middle. */
  readonly inner: Shape | null;
  /** The number of dots in a row underneath. */
  readonly dots: number;
  /** A dot outside the shape, at one of eight compass positions: 0 is at the top, then clockwise. */
  readonly spot: number | null;
}
/** A shape without anything special, to start from. */
export const plainFigure = (shape: Shape): Figure => ({
  shape,
  fill: 'none',
  size: 3,
  turn: 0,
  flip: false,
  inner: null,
  dots: 0,
  spot: null,
});

const RADIUS = [15, 19, 23, 27, 31];

export function inkOf({ shape, fill, size, turn, flip, inner, dots, spot }: Figure): Ink[] {
  const radius = at(RADIUS, size);
  const ink = [shapeInk(shape, { radius, turn: turn * 45, flip, fill })];
  if (inner) ink.push(shapeInk(inner, { radius: radius * 0.4, fill: fill === 'solid' ? 'paper' : 'solid' }));
  for (let i = 0; i < dots; i++) {
    ink.push({ kind: 'disc', x: 50 + (i - (dots - 1) / 2) * 10, y: 94, radius: 3.4, fill: 'solid' });
  }
  if (spot !== null) {
    const [x, y] = point(spot * 45 - 90, 43);
    ink.push({ kind: 'disc', x: 50 + x, y: 50 + y, radius: 4.6, fill: 'solid' });
  }
  return ink;
}

// ---- Moving whole drawings ----

type Move = (point: Point) => Point;
const moveInk = (ink: Ink, move: Move): Ink => {
  if (ink.kind !== 'disc') return { ...ink, points: ink.points.map(move) };
  const [x, y] = move([ink.x, ink.y]);
  return { ...ink, x, y };
};
const moveAll = (drawing: Drawing, move: Move): Ink[] => drawing.map((ink) => moveInk(ink, move));

/** Draw on any surface. The move may slant or stretch, so discs become many-sided shapes first. */
export const project = (drawing: Drawing, move: Move): Ink[] =>
  moveAll(
    drawing.map((ink) =>
      ink.kind === 'disc'
        ? { kind: 'polygon', points: arc(0, 345, 23, ink.radius, ink.x, ink.y), fill: ink.fill }
        : ink,
    ),
    move,
  );
/** Shrink a 100 x 100 drawing and put it with its center at (x, y). */
export const placeAt = (drawing: Drawing, x: number, y: number, scale: number): Ink[] =>
  moveAll(drawing, ([px, py]) => [x + (px - 50) * scale, y + (py - 50) * scale]).map((ink) =>
    ink.kind === 'disc' ? { ...ink, radius: ink.radius * scale } : ink,
  );
/** Left and right change places, as in a mirror standing beside the figure. */
export const mirror = (drawing: Drawing, width = 100): Ink[] => moveAll(drawing, ([x, y]) => [width - x, y]);
/** Top and bottom change places, as in a reflection in water. */
export const waterImage = (drawing: Drawing, height = 100): Ink[] =>
  moveAll(drawing, ([x, y]) => [x, height - y]);
export function rotate(drawing: Drawing, degrees: number, centerX = 50, centerY = 50): Ink[] {
  const [c, s] = point(degrees);
  return moveAll(drawing, ([x, y]) => [
    centerX + (x - centerX) * c - (y - centerY) * s,
    centerY + (x - centerX) * s + (y - centerY) * c,
  ]);
}

// ---- Comparing drawings ----

const SLACK = 0.75; // closer than this, nobody could see the difference
const near = ([x1, y1]: Point, [x2, y2]: Point): boolean =>
  Math.abs(x1 - x2) < SLACK && Math.abs(y1 - y2) < SLACK;
/** The same things, in any order. */
function sameSet<T>(a: readonly T[], b: readonly T[], same: (a: T, b: T) => boolean): boolean {
  if (a.length !== b.length) return false;
  const left = [...b];
  return a.every((item) => {
    const found = left.findIndex((other) => same(item, other));
    if (found >= 0) left.splice(found, 1);
    return found >= 0;
  });
}
const sameInk = (a: Ink, b: Ink): boolean => {
  if (a.kind === 'line') return b.kind === 'line' && sameSet(a.points, b.points, near);
  if (b.kind === 'line' || a.fill !== b.fill) return false;
  if (a.kind === 'polygon') return b.kind === 'polygon' && sameSet(a.points, b.points, near);
  return b.kind === 'disc' && near([a.x, a.y], [b.x, b.y]) && Math.abs(a.radius - b.radius) < SLACK;
};
/** Lines are compared piece by piece, so it does not matter which end they were drawn from. */
const splitLines = (drawing: Drawing): Ink[] =>
  drawing.flatMap((ink): Ink[] =>
    ink.kind === 'line'
      ? ink.points.slice(1).map((end, i) => ({ ...ink, points: [at(ink.points, i), end] }))
      : [ink],
  );
export const looksSame = (a: Drawing, b: Drawing): boolean => sameSet(splitLines(a), splitLines(b), sameInk);

// ---- Drawing ----

/** The size of a drawing, when it is not the usual 100 x 100. */
export interface Box {
  readonly width?: number;
  readonly height?: number;
  readonly className?: string;
}

const f = (value: number): string => String(Math.round(value * 100) / 100);
function drawInk(ink: Ink): string {
  const fill = ink.kind === 'line' ? 'line' : ink.fill;
  const style = `class="ink-${fill}${ink.look ? ` ${ink.look}` : ''}"`;
  if (ink.kind === 'disc') return `<circle ${style} cx="${f(ink.x)}" cy="${f(ink.y)}" r="${f(ink.radius)}"/>`;
  const d = ink.points.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
  return `<path ${style} d="${d}${ink.kind === 'polygon' ? 'Z' : ''}"/>`;
}
const element = (viewBox: string, className: string, content: string): string =>
  `<svg class="figure ${className}" viewBox="${viewBox}" aria-hidden="true">${content}</svg>`;
export const svg = (drawing: Drawing, { width = 100, height = 100, className = '' }: Box = {}): string =>
  element(`0 0 ${width} ${height}`, className, drawing.map(drawInk).join(''));

export interface Label {
  readonly at: Point;
  readonly text: string;
}
/** A drawing with letters written on it, and a margin all round so that they fit. */
export const letteredSvg = (drawing: Drawing, labels: readonly Label[]): string => {
  const letters = labels.map(
    ({ at: [x, y], text }) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${text}</text>`,
  );
  return element('-6 -6 112 112', 'lettered', [...drawing.map(drawInk), ...letters].join(''));
};
export const draw = (figure: Figure): string => svg(inkOf(figure));

/** Several pictures in a row or grid, with '?' standing for the missing one. */
export const frames = (pictures: readonly string[], columns = pictures.length): string =>
  `<div class="frames${pictures.length < 4 ? ' large' : ''}" style="--columns:${columns}">${pictures.map((picture) => `<div class="frame${picture === '?' ? ' missing' : ''}">${picture}</div>`).join('')}</div>`;

// ---- Letters made of strokes ----
// A normal font would not do for mirror puzzles: we have to know whether a flipped letter really looks
// different. Built from strokes on a 4 x 6 grid, "A" is exactly symmetrical and the comparison is exact.
const ROUND_TOP: readonly Point[] = [
  [4, 1],
  [3, 0],
  [1, 0],
  [0, 1],
];
// prettier-ignore
const STROKES: ReadonlyMap<string, readonly (readonly Point[])[]> = new Map(Object.entries({
  A: [[[0, 6], [2, 0], [4, 6]], [[1, 3], [3, 3]]],
  C: [[...ROUND_TOP, [0, 5], [1, 6], [3, 6], [4, 5]]],
  D: [[[0, 0], [2.5, 0], [4, 1.5], [4, 4.5], [2.5, 6], [0, 6], [0, 0]]],
  E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
  F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
  G: [[...ROUND_TOP, [0, 5], [1, 6], [3, 6], [4, 5], [4, 3], [2.5, 3]]],
  H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
  K: [[[0, 0], [0, 6]], [[4, 0], [0, 3], [4, 6]]],
  L: [[[0, 0], [0, 6], [4, 6]]],
  M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
  N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
  P: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]]],
  R: [[[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]], [[2, 3], [4, 6]]],
  S: [[...ROUND_TOP, [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
  T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
  U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
  V: [[[0, 0], [2, 6], [4, 0]]],
  X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
  Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
  Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
  2: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 6], [4, 6]]],
  4: [[[3, 6], [3, 0], [0, 4], [4, 4]]],
  5: [[[4, 0], [0, 0], [0, 2.5], [3, 2.5], [4, 3.5], [4, 5], [3, 6], [0, 6]]],
  7: [[[0, 0], [4, 0], [1.5, 6]]],
} satisfies Record<string, readonly (readonly Point[])[]>));
export const LETTERS: readonly string[] = [...STROKES.keys()];

const UNIT = 6; // size of one stroke unit
const STEP = 36; // the distance from letter to letter
/** The box a text of this many letters is drawn in, with a small margin all round. */
export const textBox = (length: number): Required<Box> => ({
  width: length * STEP + 8,
  height: 60,
  className: 'text',
});
/** Each letter's strokes, as a separate drawing, laid out centered in its box. */
export function letterInk(text: string): Ink[][] {
  const { width, height } = textBox(text.length);
  const left = (width - (text.length * STEP - 2 * UNIT)) / 2;
  const top = (height - 6 * UNIT) / 2;
  return [...text].map((letter, i) =>
    (STROKES.get(letter) ?? []).map((points) => ({
      kind: 'line',
      points: points.map(([x, y]) => [left + i * STEP + x * UNIT, top + y * UNIT] as const),
    })),
  );
}
