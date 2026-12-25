// Figures for the non-verbal puzzles.
//
// A figure is described by its properties ({ shape: 'arrow', turn: 2, fill: 'solid' ... }), turned into ink (exact
// shapes in a 100 x 100 box), and only then drawn. Options are compared by their ink, never by their properties,
// because different properties can look the same: a square turned by 90 degrees is still the same square, and a
// question with two identical options would have no fair answer.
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
