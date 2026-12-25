import { range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import type { Point, Segment } from '../../drawing/polygon.ts';

// Everything is drawn on a small lattice of points, as unit pieces of line. A shape is hidden in a drawing exactly
// when all its pieces are there. Written as text, a piece can simply be looked up in a set.
type Corner = `${number},${number}`;
/** The two ends of a piece in a fixed order, such as "0,1 1,2". */
type Piece = `${Corner} ${Corner}`;

const corner = ([x, y]: Point): Corner => `${x},${y}`;
function piece(a: Point, b: Point): Piece {
  const [p, q] = [corner(a), corner(b)];
  return p < q ? `${p} ${q}` : `${q} ${p}`;
}
function ends(of: Piece): Segment {
  const [x1 = 0, y1 = 0, x2 = 0, y2 = 0] = of.split(/[ ,]/).map(Number);
  return [
    [x1, y1],
    [x2, y2],
  ];
}
const cornersOf = (pieces: readonly Piece[]): readonly Point[] => pieces.flatMap(ends);
const move = (pieces: readonly Piece[], to: (point: Point) => Point): readonly Piece[] =>
  pieces.map(ends).map(([a, b]) => piece(to(a), to(b)));

type Triangle = readonly [Point, Point, Point];
/** A square of the lattice, cut along one of its diagonals. */
const halves = (x: number, y: number, slash: boolean): readonly Triangle[] => {
  const [a, b, c, d]: readonly [Point, Point, Point, Point] = [
    [x, y],
    [x + 1, y],
    [x + 1, y + 1],
    [x, y + 1],
  ];
  return slash
    ? [
        [a, b, d],
        [b, c, d],
      ]
    : [
        [a, b, c],
        [a, c, d],
      ];
};
const edges = ([a, b, c]: Triangle): readonly Piece[] => [piece(a, b), piece(b, c), piece(c, a)];

/** A random closed shape: join half squares, then keep only the pieces of line on the outside. */
export function randomShape(rng: Rng, parts: number): readonly Piece[] | null {
  const triangles = range(9).flatMap((n) => halves(n % 3, Math.floor(n / 3), rng.chance(0.5)));
  const joined = [rng.pick(triangles)];
  while (joined.length < parts) {
    const border = new Set(joined.flatMap(edges));
    const touching = triangles.filter(
      (triangle) => !joined.includes(triangle) && edges(triangle).some((edge) => border.has(edge)),
    );
    if (touching.length === 0) return null;
    joined.push(rng.pick(touching));
  }
  // An edge that two half squares have in common is inside the shape.
  const uses = new Map<Piece, number>();
  for (const edge of joined.flatMap(edges)) uses.set(edge, (uses.get(edge) ?? 0) + 1);
  const outline = [...uses].filter(([, count]) => count === 1).map(([edge]) => edge);
  // Exactly two pieces at every corner means one closed loop that never touches itself.
  const corners = cornersOf(outline).map(corner);
  return corners.every((name) => corners.filter((other) => other === name).length === 2) ? outline : null;
}

function shiftToOrigin(pieces: readonly Piece[]): readonly Piece[] {
  const points = cornersOf(pieces);
  const left = Math.min(...points.map(([x]) => x));
  const top = Math.min(...points.map(([, y]) => y));
  return move(pieces, ([x, y]) => [x - left, y - top]);
}
/** The width and height of a shape that has been shifted to the origin. */
const sizeOf = (pieces: readonly Piece[]): readonly [width: number, height: number] => {
  const points = cornersOf(pieces);
  return [Math.max(...points.map(([x]) => x)), Math.max(...points.map(([, y]) => y))];
};

const QUARTER_TURNS: readonly ((point: Point) => Point)[] = [
  ([x, y]) => [x, y],
  ([x, y]) => [-y, x],
  ([x, y]) => [-x, -y],
  ([x, y]) => [y, -x],
];
/** The shape turned and flipped in all 8 ways. */
const poses = (shape: readonly Piece[]): readonly (readonly Piece[])[] =>
  [shape, move(shape, ([x, y]) => [-x, y])].flatMap((side) =>
    QUARTER_TURNS.map((turn) => shiftToOrigin(move(side, turn))),
  );
/** Everywhere a pose fits on the lattice. */
function placements(pose: readonly Piece[], size: number): readonly (readonly Piece[])[] {
  const [width, height] = sizeOf(pose);
  return range(Math.max(0, size - width + 1)).flatMap((dx) =>
    range(Math.max(0, size - height + 1)).map((dy) => move(pose, ([x, y]) => [x + dx, y + dy])),
  );
}
/** How many pieces of the shape are missing where it comes closest to being in the drawing. 0: it is there. */
export function missingFrom(drawing: readonly Piece[], shape: readonly Piece[], size: number): number {
  const drawn = new Set(drawing);
  const everywhere = poses(shape).flatMap((pose) => placements(pose, size));
  return Math.min(...everywhere.map((placed) => placed.filter((part) => !drawn.has(part)).length));
}

/** The straight line right across the lattice that runs through one piece. */
export function extend(part: Piece, size: number): readonly Piece[] {
  const [[x1, y1], [x2, y2]] = ends(part);
  const stop = (n: number): Point => [x1 + (x2 - x1) * n, y1 + (y2 - y1) * n];
  const isInside = ([x, y]: Point): boolean => x >= 0 && y >= 0 && x <= size && y <= size;
  return range(2 * size + 1)
    .map((i) => [stop(i - size), stop(i - size + 1)] as const)
    .filter(([a, b]) => isInside(a) && isInside(b))
    .map(([a, b]) => piece(a, b));
}
