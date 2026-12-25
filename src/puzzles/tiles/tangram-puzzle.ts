import { at, createAddresses, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import {
  PIECES,
  type Polygon,
  type TangramPiece,
  cornerFits,
  overlap,
  sharedBorder,
  turnBy,
} from '../../drawing/polygon.ts';
import type { PieceId } from '../../machines/tangram.ts';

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
export function joinPieces(rng: Rng, compact: number): readonly Polygon[] | null {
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
