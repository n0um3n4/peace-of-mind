import { at, lastOf, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { letterFor } from '../../core/text.ts';
import { letteredSvg } from '../../drawing/figure.ts';
import {
  cornersOf,
  isSamePoint,
  isSquare,
  labelSpot,
  rectanglesIn,
  trianglesIn,
} from '../../drawing/line-art.ts';
import { type Point, type Polygon, type Segment, signedArea } from '../../drawing/polygon.ts';
import { question, textOption } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const COUNTED = {
  triangles: trianglesIn,
  rectangles: rectanglesIn,
  squares: (lines: readonly Segment[]) => rectanglesIn(lines).filter(isSquare),
};
/** A drawing, and what to count in it. */
interface Sketch {
  readonly lines: readonly Segment[];
  readonly what: keyof typeof COUNTED;
}

const line = (x1: number, y1: number, x2: number, y2: number): Segment => [
  [x1, y1],
  [x2, y2],
];
const between = (a: Point, b: Point, t: number): Point => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
];

/** One triangle, cut by lines from the top and by lines across. */
function fan({ feet, bars }: { readonly feet: number; readonly bars: number }): Sketch {
  const [top, left, right]: readonly [Point, Point, Point] = [
    [50, 6],
    [6, 92],
    [94, 92],
  ];
  const inner = range(feet).map((n): Segment => [top, between(left, right, (n + 1) / (feet + 1))]);
  const across = range(bars).map((n): Segment => {
    const t = (n + 1) / (bars + 1) + 0.06;
    return [between(top, left, t), between(top, right, t)];
  });
  return { lines: [[top, left], [top, right], [left, right], ...inner, ...across], what: 'triangles' };
}

/** A square with some of its diagonals, middle lines and the lines joining the middles of its sides. */
function crossed(rng: Rng, extra: number): Sketch {
  const border = [line(8, 8, 92, 8), line(92, 8, 92, 92), line(92, 92, 8, 92), line(8, 92, 8, 8)];
  const diagonals = [line(8, 8, 92, 92), line(92, 8, 8, 92)];
  const middles = [line(50, 8, 50, 92), line(8, 50, 92, 50)];
  const slants = [line(50, 8, 92, 50), line(92, 50, 50, 92), line(50, 92, 8, 50), line(8, 50, 50, 8)];
  return {
    lines: [...border, ...rng.sample([...diagonals, ...middles, ...slants], extra)],
    what: 'triangles',
  };
}

/** A big triangle divided into rows of small ones. */
function triangular(rows: number): Sketch {
  const [top, left, right]: readonly [Point, Point, Point] = [
    [50, 6],
    [4, 86],
    [96, 86],
  ];
  const cuts = range(rows - 1).map((n) => (n + 1) / rows);
  const inner = cuts.flatMap((t): Segment[] => [
    [between(top, left, t), between(top, right, t)],
    [between(left, top, t), between(left, right, t)],
    [between(right, top, t), between(right, left, t)],
  ]);
  return { lines: [[top, left], [top, right], [left, right], ...inner], what: 'triangles' };
}

/** A sheet of squares. */
function sheet(columns: number, rows: number, what: Sketch['what']): Sketch {
  const unit = 84 / Math.max(columns, rows);
  const x = (n: number): number => 50 + (n - columns / 2) * unit;
  const y = (n: number): number => 50 + (n - rows / 2) * unit;
  return {
    lines: [
      ...range(rows + 1).map((n) => line(x(0), y(n), x(columns), y(n))),
      ...range(columns + 1).map((n) => line(x(n), y(0), x(n), y(rows))),
    ],
    what,
  };
}
/** One of the inner lines across stops a square short, so that the answer cannot be had from a formula. */
function shortened(rng: Rng, { lines, what }: Sketch, columns: number, rows: number): Sketch {
  const cut = rng.between(1, rows - 1);
  const [from, to] = at(lines, cut);
  const square = (to[0] - from[0]) / columns;
  return {
    lines: lines.with(
      cut,
      rng.chance(0.5) ? [from, [to[0] - square, to[1]]] : [[from[0] + square, from[1]], to],
    ),
    what,
  };
}

const drawOneOf =
  (...ideas: readonly ((rng: Rng) => Sketch)[]) =>
  (rng: Rng): Sketch =>
    rng.pick(ideas)(rng);

const areaOf = (corners: Polygon): number => Math.round(Math.abs(signedArea(corners)));
/** Shapes of the same size together, the smallest first. */
function bySize(shapes: readonly Polygon[]): readonly (readonly Polygon[])[] {
  const groups = new Map<number, Polygon[]>();
  for (const shape of shapes) groups.set(areaOf(shape), [...(groups.get(areaOf(shape)) ?? []), shape]);
  return [...groups].toSorted(([a], [b]) => a - b).map(([, group]) => group);
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: {
      draw: drawOneOf(
        (rng) => fan({ feet: rng.between(1, 3), bars: 0 }),
        (rng) => crossed(rng, rng.between(2, 3)),
        () => triangular(2),
        (rng) => sheet(rng.between(2, 3), 2, 'squares'),
      ),
    },
    medium: {
      draw: drawOneOf(
        (rng) => fan({ feet: rng.between(1, 3), bars: 1 }),
        (rng) => crossed(rng, rng.between(3, 4)),
        () => triangular(3),
        (rng) => {
          const rows = rng.between(2, 3);
          return shortened(rng, sheet(3, rows, rng.pick(['squares', 'rectangles'])), 3, rows);
        },
      ),
    },
    hard: {
      draw: drawOneOf(
        (rng) => fan({ feet: rng.between(2, 3), bars: 2 }),
        (rng) => crossed(rng, rng.between(5, 8)),
        () => triangular(4),
        (rng) => {
          const rows = rng.between(3, 4);
          const whole = sheet(4, rows, rng.pick(['squares', 'rectangles']));
          return rng.chance(0.7) ? shortened(rng, whole, 4, rows) : whole;
        },
      ),
    },
  },
  rules: [
    'Count every one, whatever its size. Big ones made of several pieces count too.',
    'Work by size: first all the smallest, then those made of two pieces, and so on.',
  ],
  made: 'A drawing is put together from straight lines and the program counts the shapes itself. For triangles it takes every group of three lines and checks whether they meet in three different points. The wrong options are typical miscounts, such as forgetting the big outline.',
  generate(rng, { draw }) {
    return retry(() => {
      const { lines, what } = draw(rng);
      const found = COUNTED[what](lines);
      const total = found.length;
      if (total < 3) return null;
      const sizes = bySize(found);

      const miscounts = [
        {
          count: at(sizes, 0).length,
          why: `That counts only the smallest ${what}. Larger ones made of several pieces count too.`,
        },
        { count: total - lastOf(sizes).length, why: `That leaves out the largest ${what}.` },
        ...rng.shuffle([
          { count: total - 1, why: 'One is missing from that count.' },
          { count: total + 1, why: 'One has been counted twice.' },
          { count: total - 2, why: 'Two are missing from that count.' },
          { count: total + 2, why: 'Two have been counted twice.' },
        ]),
      ];
      const corners = cornersOf(lines);
      const nameOf = (shape: Polygon): string =>
        shape
          .map((point) => letterFor(corners.findIndex((corner) => isSamePoint(corner, point))))
          .toSorted()
          .join('');
      const names = sizes.map((group) => group.map(nameOf).toSorted().join(', '));
      const sum = `${sizes.map((group) => group.length).join(' + ')}${sizes.length > 1 ? ` = ${total}` : ''}`;
      return question(rng, {
        prompt: `How many ${what} are there in this figure?`,
        stage: letteredSvg(
          lines.map((points) => ({ kind: 'line', points })),
          corners.map((corner, i) => ({ at: labelSpot(corner, lines, 5), text: letterFor(i) })),
        ),
        right: textOption(String(total)),
        wrong: miscounts
          .filter(({ count }) => count > 1)
          .map(({ count, why }) => ({ ...textOption(String(count)), why })),
        explain: [
          `By size, smallest first: ${sum}.`,
          ...(total <= 24 ? [`They are ${names.join('; then ')}.`] : []),
        ],
      });
    });
  },
});
