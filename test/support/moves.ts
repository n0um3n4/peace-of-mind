/** The fewest moves from here to a finished position. It tries everything, one move at a time. */
export function fewestMoves<Position>(
  start: Position,
  next: (position: Position) => readonly Position[],
  isDone: (position: Position) => boolean,
): number | null {
  const seen = new Set([JSON.stringify(start)]);
  const isNew = (position: Position): boolean => {
    const key = JSON.stringify(position);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  };
  let now: readonly Position[] = [start];
  for (let moves = 0; now.length > 0; moves++) {
    if (now.some(isDone)) return moves;
    now = now.flatMap(next).filter(isNew);
  }
  return null;
}
