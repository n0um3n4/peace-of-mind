// Reads drawings back from their SVG, so that the checkers judge what a player really sees, and not what the
// generator believes it has drawn.
import { type Shape, shapeInk } from '../../src/drawing/figure.ts';
import { groupsIn, must, range } from './basics.ts';

export type Point = readonly [x: number, y: number];
interface Style {
  readonly fill: string;
  readonly look: string;
}
export interface Disc extends Style {
  readonly kind: 'disc';
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}
export interface Path extends Style {
  readonly kind: 'path';
  readonly points: readonly Point[];
  readonly isClosed: boolean;
}
export type Mark = Disc | Path;
export type Marks = readonly Mark[];

export const isDisc = (mark: Mark): mark is Disc => mark.kind === 'disc';

const DRAWING = /<svg class="figure[^"]*"[^>]*>(.*?)<\/svg>/gs;
const MARK = /<(?:circle|path) [^>]*\/>/g;
const pointFrom = (text: string): Point => {
  const [x, y] = text.split(' ').map(Number);
  return [must(x), must(y)];
};
function readMark(text: string): Mark {
  const [fill = '', look = ''] = groupsIn(text, /class="ink-(\w+) ?([^"]*)"/);
  if (text.startsWith('<circle')) {
    const [x, y, radius] = groupsIn(text, /cx="([^"]*)" cy="([^"]*)" r="([^"]*)"/).map(Number);
    return { kind: 'disc', fill, look, x: must(x), y: must(y), radius: must(radius) };
  }
  const [d = ''] = groupsIn(text, / d="M([^"]*)"/);
  const points = d.replace(/Z$/, '').split('L').map(pointFrom);
  return { kind: 'path', fill, look, points, isClosed: d.endsWith('Z') };
}
/** Every drawing in a piece of HTML. */
export const drawingsIn = (html: string): Marks[] =>
  [...html.matchAll(DRAWING)].map(([, inside = '']) =>
    [...inside.matchAll(MARK)].map(([mark]) => readMark(mark)),
  );
export const firstDrawing = (html: string): Marks => must(drawingsIn(html)[0], 'a drawing');

// ---- Comparing ----

export const distance = ([x1, y1]: Point, [x2, y2]: Point): number => Math.hypot(x2 - x1, y2 - y1);

// ---- Reading one figure: which outline, how large, turned how far? ----

export interface Reading {
  readonly shape: Shape;
  readonly fill: string;
  readonly size: number;
  /** In eighths of a full turn. */
  readonly turn: number;
  readonly flip: boolean;
  /** The small shape inside. */
  readonly inner: Shape | null;
  readonly dots: number;
  /** The dot outside: 0 is above, then clockwise. */
  readonly spot: number | null;
}
const SHAPES: readonly Shape[] = [
  'triangle',
  'square',
  'pentagon',
  'hexagon',
  'heptagon',
  'octagon',
  'star',
  'cross',
  'arrow',
  'teardrop',
  'half circle',
  'flag',
  'L-shape',
];
export const SIDE_COUNT: ReadonlyMap<Shape, number> = new Map([
  ['triangle', 3],
  ['square', 4],
  ['pentagon', 5],
  ['hexagon', 6],
  ['heptagon', 7],
  ['octagon', 8],
]);
const reach = (points: readonly Point[]): number =>
  Math.max(...points.map((point) => distance([0, 0], point)));
/** Every shape in every position, to compare with. */
const POSES = SHAPES.flatMap((shape) =>
  [false, true].flatMap((flip) =>
    range(8).flatMap((turn) => {
      const ink = shapeInk(shape, { x: 0, y: 0, radius: 1, turn: turn * 45, flip });
      return ink.kind === 'polygon'
        ? [{ shape, flip, turn, points: ink.points, reach: reach(ink.points) }]
        : [];
    }),
  ),
);
function readShape(mark: Mark): Pick<Reading, 'shape' | 'size' | 'turn' | 'flip'> {
  if (mark.kind === 'disc') return { shape: 'circle', size: Math.round(mark.radius), turn: 0, flip: false };
  const points = mark.points.map(([x, y]): Point => [x - 50, y - 50]);
  const pose = POSES.find((known) => {
    const scale = reach(points) / known.reach;
    const isThere = ([x, y]: Point): boolean =>
      points.some((point) => distance(point, [x * scale, y * scale]) < 0.15);
    return known.points.length === points.length && known.points.every(isThere);
  });
  const { shape, turn, flip, reach: far } = must(pose, 'a known shape');
  return { shape, turn, flip, size: Math.round(reach(points) / far) };
}
/** Everything you can say about a figure. */
export function readFigure([outline, ...rest]: Marks): Reading {
  const isDot = (mark: Mark): boolean => mark.kind === 'disc' && mark.radius === 3.4;
  const spot = rest.filter(isDisc).find(({ radius }) => radius === 4.6);
  const inner = rest.find((mark) => !isDot(mark) && mark !== spot);
  const frame = must(outline, 'an outline');
  return {
    ...readShape(frame),
    fill: frame.fill,
    inner: inner ? readShape(inner).shape : null,
    dots: rest.filter(isDot).length,
    spot: spot ? (Math.round(Math.atan2(spot.y - 50, spot.x - 50) / (Math.PI / 4)) + 10) % 8 : null,
  };
}
