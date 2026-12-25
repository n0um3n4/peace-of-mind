import { range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { type Ink, svg } from '../../drawing/figure.ts';
import type { Point, Segment } from '../../drawing/polygon.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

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
function randomShape(rng: Rng, parts: number): readonly Piece[] | null {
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
function missingFrom(drawing: readonly Piece[], shape: readonly Piece[], size: number): number {
  const drawn = new Set(drawing);
  const everywhere = poses(shape).flatMap((pose) => placements(pose, size));
  return Math.min(...everywhere.map((placed) => placed.filter((part) => !drawn.has(part)).length));
}

/** The straight line right across the lattice that runs through one piece. */
function extend(part: Piece, size: number): readonly Piece[] {
  const [[x1, y1], [x2, y2]] = ends(part);
  const stop = (n: number): Point => [x1 + (x2 - x1) * n, y1 + (y2 - y1) * n];
  const isInside = ([x, y]: Point): boolean => x >= 0 && y >= 0 && x <= size && y <= size;
  return range(2 * size + 1)
    .map((i) => [stop(i - size), stop(i - size + 1)] as const)
    .filter(([a, b]) => isInside(a) && isInside(b))
    .map(([a, b]) => piece(a, b));
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { size: 3, widest: 3, parts: 3, lines: 2, turned: false },
    medium: { size: 4, widest: 3, parts: 4, lines: 4, turned: false },
    hard: { size: 4, widest: 3, parts: 5, lines: 5, turned: true },
  },
  rules: [
    'The figure above is hidden in one of the options, at the same size. Extra lines may cross it.',
    'Pick its most unusual corner, look for that corner in each option, and follow the outline from there.',
  ],
  made: 'All drawings are built from short pieces of line on a small lattice, so “is it hidden here?” becomes “are all its pieces here?”. The program checks every position, all four directions and both mirror images, so a wrong option never contains the figure in any form.',
  generate(rng, { size, widest, parts, lines, turned }) {
    return retry(() => {
      const outline = randomShape(rng, parts);
      if (!outline) return null;
      const shape = shiftToOrigin(outline);
      const isSlanted = (part: Piece): boolean => {
        const [[x1, y1], [x2, y2]] = ends(part);
        return x1 !== x2 && y1 !== y2;
      };
      const isPlain = shape.every(isSlanted) || !shape.some(isSlanted);
      if (shape.length < parts + 1 || isPlain || Math.max(...sizeOf(shape)) > widest) return null;

      const frame = range(size).flatMap((n) => [
        piece([n, 0], [n + 1, 0]),
        piece([n, size], [n + 1, size]),
        piece([0, n], [0, n + 1]),
        piece([size, n], [size, n + 1]),
      ]);
      const everywhere = range(size * size).flatMap((n) => {
        const [x, y] = [n % size, Math.floor(n / size)];
        return [
          piece([x, y], [x + 1, y]),
          piece([x, y], [x, y + 1]),
          piece([x, y], [x + 1, y + 1]),
          piece([x + 1, y], [x, y + 1]),
        ];
      });
      /** Hide some pieces among full-length lines, so that no outline stands out. */
      const disguise = (pieces: readonly Piece[]): readonly Piece[] => {
        const through = rng.sample(pieces, Math.ceil(lines / 2));
        const others = rng.sample(everywhere, Math.floor(lines / 2));
        return [
          ...new Set([...frame, ...pieces, ...[...through, ...others].flatMap((part) => extend(part, size))]),
        ];
      };
      const placed = rng.pick(placements(turned ? rng.pick(poses(shape)) : shape, size));
      const right = disguise(placed);
      const wrong: { readonly drawing: readonly Piece[]; readonly missing: number }[] = [];
      for (let i = 0; i < 60 && wrong.length < 3; i++) {
        // Start from the figure with one or two pieces taken away, so the wrong options look related.
        const near = rng.pick(placements(rng.pick(poses(shape)), size));
        const drawing = disguise(rng.shuffle(near).slice(rng.between(1, 2)));
        const missing = missingFrom(drawing, shape, size);
        if (missing > 0 && Math.abs(drawing.length - right.length) < 7) wrong.push({ drawing, missing });
      }
      if (wrong.length < 3) return null;

      const unit = 84 / size;
      const inkOf = (pieces: readonly Piece[], look = '', [dx, dy]: Point = [0, 0]): Ink[] =>
        pieces.map((part) => ({
          kind: 'line',
          points: ends(part).map(([x, y]) => [8 + (x + dx) * unit, 8 + (y + dy) * unit] as const),
          look,
        }));
      const [width, height] = sizeOf(shape);
      return question(rng, {
        prompt: `Which option has this figure hidden in it?${turned ? ' It may have been turned or flipped.' : ''}`,
        layout: 'figures',
        stage: svg(inkOf(shape, 'bold', [(size - width) / 2, (size - height) / 2])),
        right: pictureOption(inkOf(right)),
        wrong: wrong.map(({ drawing, missing }) => ({
          ...pictureOption(inkOf(drawing)),
          why: `Wherever you look in this one, at least ${missing} ${missing === 1 ? 'piece of the outline is' : 'pieces of the outline are'} missing.`,
        })),
        explain: ['Here it is:', svg([...inkOf(right), ...inkOf(placed, 'accent bold')])],
      });
    });
  },
});
