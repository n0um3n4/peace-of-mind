import { at, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import { type Drawing, looksSame, mirror, rotate, svg } from '../../drawing/figure.ts';
import { type Point, center } from '../../drawing/polygon.ts';
import { type WrongOption, pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

/** The top left corner of a unit square. A figure is a list of them. */
type Square = Point;
const isSame = ([x1, y1]: Square, [x2, y2]: Square): boolean => x1 === x2 && y1 === y2;
const cornersOf = ([x, y]: Square): Point[] => [
  [x, y],
  [x + 1, y],
  [x + 1, y + 1],
  [x, y + 1],
];

const beside = ([x, y]: Square): Square[] => [
  [x + 1, y],
  [x - 1, y],
  [x, y + 1],
  [x, y - 1],
];
/** The free places next to a figure. */
const freeBeside = (squares: readonly Square[]): Square[] =>
  squares
    .flatMap(beside)
    .filter((spot) => !squares.some((square) => isSame(square, spot)))
    .filter((spot, i, all) => all.findIndex((other) => isSame(other, spot)) === i);

function isConnected(squares: readonly Square[]): boolean {
  const reached = squares.slice(0, 1);
  // The list grows while we walk along it.
  for (const from of reached) {
    const near = beside(from);
    reached.push(
      ...squares.filter((square) => !reached.includes(square) && near.some((spot) => isSame(spot, square))),
    );
  }
  return reached.length === squares.length;
}

/** Draws the squares around their center of gravity, so that turning keeps the figure in place. */
function drawSquares(squares: readonly Square[], marked: readonly number[]): Drawing {
  const [middleX, middleY] = center(squares.map(([x, y]) => [x + 0.5, y + 0.5] as const));
  const reach = Math.max(...squares.flatMap(cornersOf).map(([x, y]) => hypot(x - middleX, y - middleY)));
  const unit = Math.min(17, 46 / reach);
  return squares.map((square, i) => ({
    kind: 'polygon',
    points: cornersOf(square).map(
      ([x, y]) => [50 + (x - middleX) * unit, 50 + (y - middleY) * unit] as const,
    ),
    fill: marked.includes(i) ? 'solid' : 'none',
  }));
}

const EIGHTHS = range(8).map((n) => n * 45);
/** Is one drawing the other one turned? Tried for every eighth of a turn. */
const isTurned = (a: Drawing, b: Drawing): boolean => EIGHTHS.some((angle) => looksSame(rotate(a, angle), b));

interface Original {
  readonly squares: readonly Square[];
  readonly marked: readonly number[];
  readonly drawing: Drawing;
}
interface Mistake {
  readonly drawing: Drawing;
  readonly why: string;
}
type MakeMistake = (rng: Rng, original: Original) => Mistake;

const flipped: MakeMistake = (_, { drawing }) => ({
  drawing: mirror(drawing),
  why: 'This is the mirror image. Turning it never makes it match.',
});
const otherMarks: MakeMistake = (rng, { squares, marked }) => ({
  drawing: drawSquares(squares, rng.sample(squares.keys(), marked.length)),
  why: 'The outline is right, but the solid squares are in a different place.',
});
const movedSquare: MakeMistake = (rng, { squares, marked, drawing }) => {
  const moved = rng.int(squares.length);
  const place = rng.pick(freeBeside(squares.toSpliced(moved, 1)));
  const changed = squares.with(moved, place);
  return {
    drawing: isConnected(changed) ? drawSquares(changed, marked) : drawing,
    why: 'One square is in a different place, so the outline has changed.',
  };
};

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { count: 4, marks: 1, angles: [90, 180, 270], mistakes: [flipped, otherMarks, movedSquare] },
    medium: {
      count: 5,
      marks: 1,
      angles: [90, 180, 270],
      mistakes: [flipped, otherMarks, flipped, movedSquare],
    },
    hard: {
      count: 6,
      marks: 2,
      angles: [45, 135, 225, 315],
      mistakes: [flipped, movedSquare, flipped, otherMarks],
    },
  },
  rules: [
    'One option is the figure above, simply turned. The others can never be turned into it.',
    'Pick a corner that stands out and follow the figure clockwise from there. In a mirror image the same parts come counterclockwise.',
  ],
  made: 'A random figure is built from squares and checked to have no symmetry at all. Otherwise a mirror image could also be a turned one. Every wrong option is then compared with the figure in all eight directions.',
  generate(rng, { count, marks, angles, mistakes }) {
    return retry(() => {
      const squares: Square[] = [[0, 0]];
      while (squares.length < count) squares.push(rng.pick(freeBeside(squares)));
      const marked = rng.sample(range(count), marks);
      const drawing = drawSquares(squares, marked);
      const looksTheSameTurned = EIGHTHS.slice(1).some((angle) => looksSame(drawing, rotate(drawing, angle)));
      if (isTurned(drawing, mirror(drawing)) || looksTheSameTurned) return null;

      const turns = rng.shuffle(angles);
      const wrong = [...mistakes, ...mistakes, ...mistakes].flatMap((make, i): WrongOption[] => {
        const mistake = make(rng, { squares, marked, drawing });
        if (isTurned(drawing, mistake.drawing)) return [];
        const angle = at(turns, (i + 1) % turns.length);
        return [{ ...pictureOption(rotate(mistake.drawing, angle)), why: mistake.why }];
      });
      const angle = at(turns, 0);
      const way =
        angle === 180 ? '180°' : angle < 180 ? `${angle}° clockwise` : `${360 - angle}° counterclockwise`;
      return question(rng, {
        prompt: 'Which option is this figure after turning it?',
        layout: 'figures',
        stage: svg(drawing),
        right: pictureOption(rotate(drawing, angle)),
        wrong,
        explain: [`The figure was turned ${way}. The other three cannot be made by turning it.`],
      });
    });
  },
});
