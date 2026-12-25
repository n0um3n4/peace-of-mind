import { at, createAddresses, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import {
  PIECES,
  type Polygon,
  type TangramPiece,
  boundsOf,
  cornerFits,
  moveBy,
  overlap,
  sharedBorder,
  turnBy,
} from '../../drawing/polygon.ts';
import { type PieceId, tangramMachine } from '../../machines/tangram.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const WIDEST = 6.5;

/** Every way to add this piece so that it touches the shape along an edge and overlaps nothing. */
function waysToAttach(
  piece: TangramPiece,
  placed: readonly Polygon[],
): { points: Polygon; border: number }[] {
  const corners = placed.flat();
  const candidates = (piece.canFlip ? [false, true] : [false]).flatMap((flip) =>
    range(8).flatMap((turn) => cornerFits(turnBy(piece.points, turn, flip), corners)),
  );
  // A square looks the same after a quarter turn, so many of these are doubles.
  const roughly = (points: Polygon): string =>
    points
      .map((point) => point.map((n) => Math.round(n * 100)).join())
      .toSorted()
      .join(' ');
  const different = new Map<string, Polygon>();
  for (const points of candidates) {
    const key = roughly(points);
    if (!different.has(key)) different.set(key, points);
  }
  return [...different.values()]
    .filter((points) => !placed.some((other) => overlap(points, other) > 1e-6))
    .map((points) => ({
      points,
      border: placed.reduce((sum, other) => sum + sharedBorder(points, other), 0),
    }))
    .filter(({ border }) => border > 0.9);
}

/** Joins the seven pieces edge to edge. Low `compact` tucks each one in where it shares the most border. */
function joinPieces(rng: Rng, compact: number): readonly Polygon[] | null {
  const [first, ...others] = createAddresses<PieceId>(PIECES.length);
  if (first === undefined) return null;
  const placed = new Map<PieceId, Polygon>();
  const order = rng.shuffle(others);
  placed.set(first, turnBy(at(PIECES, first).points, rng.int(8)));
  for (const id of order) {
    const shapes = [...placed].toSorted(([a], [b]) => a - b).map(([, points]) => points);
    const ways = waysToAttach(at(PIECES, id), shapes).toSorted((a, b) => b.border - a.border);
    if (ways.length === 0) return null;
    placed.set(id, rng.pick(ways.slice(0, Math.max(1, Math.ceil(ways.length * compact)))).points);
  }
  return [...placed].toSorted(([a], [b]) => a - b).map(([, points]) => points);
}

export default definePuzzle({
  board: 'tangram',
  levels: {
    easy: { compact: 0.5, placed: 3 },
    medium: { compact: 0.25, placed: 1 },
    hard: { compact: 0.06, placed: 0 },
  },
  rules: [
    'Cover the gray shape exactly with the seven pieces. No overlaps, nothing sticking out.',
    'Drag a piece into the shape. Turn it with a double press or the R key. The parallelogram can also be flipped.',
    'Your arrangement does not have to match the program’s. Anything that fills the shape counts.',
  ],
  made: 'The seven pieces are joined edge to edge at random, and only the outline is shown. For harder shapes each piece is tucked in where it shares the most border, because a compact outline gives away the least.',
  generate(rng, { compact, placed }) {
    return retry(() => {
      const shapes = joinPieces(rng, compact);
      if (!shapes) return null;
      const { min, max } = boundsOf(shapes.flat());
      const [width, height] = [max[0] - min[0], max[1] - min[1]];
      if (width > WIDEST || height > WIDEST) return null; // too stretched out to draw well
      const target = shapes.map((points) => moveBy(points, -min[0], -min[1]));
      const fixed = rng.sample(range(PIECES.length), placed);
      const content = { view: { target, width, height, fixed } };
      return playable(tangramMachine(content), content);
    });
  },
});
