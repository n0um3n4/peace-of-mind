// Lines between dots, for the checkers of loop puzzles.
import { must, range } from './basics.ts';

/**
 * Counts the loops that fit all numbers of a slitherlink, without any trial and error.
 *
 * Walk through the dots in reading order, and remember only what the rest of the grid has to know: which ends of
 * lines stick out of the finished part, which two of them belong to the same line, and how many sides each number
 * still needs. Millions of drawings share a few hundred of these situations, so it is enough to keep count of how
 * many drawings lead to each of them.
 *
 * A situation is a text: one character per column for the ends that hang down ('.' is none, equal letters are the
 * two ends of one line), one for the end that sticks out to the right, then what each number still needs ('-' is no
 * number).
 */
export function countLoops(
  width: number,
  height: number,
  numberAt: (x: number, y: number) => number | null,
): number {
  const beside = width + 1; // where the end that sticks out to the right is written
  const squares = range(width * height);
  /** After this one, no number needs a line any more. (A 0 never does.) */
  const lastNumber = squares.findLast((i) => (numberAt(i % width, Math.floor(i / width)) ?? 0) > 0) ?? -1;
  let situations = new Map([['.'.repeat(width + 2) + '-'.repeat(width), 1]]);
  let loops = 0;
  for (const dot of range((width + 1) * (height + 1))) {
    const [x, y] = [dot % (width + 1), Math.floor(dot / (width + 1))];
    const nothingToCome = lastNumber <= y * width + Math.min(x, width - 1);
    const following = new Map<string, number>();
    for (const [situation, ways] of situations) {
      const [above, left] = [must(situation[x]), must(situation[beside])];
      const arriving = [above, left].filter((end) => end !== '.');
      // No line arrives: pass by, or start one. One arrives: it goes on, right or down. Two arrive: they join.
      const choices = must(
        [
          [
            { right: 0, down: 0 },
            { right: 1, down: 1 },
          ],
          [
            { right: 1, down: 0 },
            { right: 0, down: 1 },
          ],
          [{ right: 0, down: 0 }],
        ][arriving.length],
      );
      for (const { right, down } of choices) {
        if ((right === 1 && x === width) || (down === 1 && y === height)) continue;

        const needs = Array.from(situation.slice(width + 2));
        /** Gives drawn sides to the number in this column. `later` is how many of its sides are still to come. */
        const give = (column: number, sides: number, later: number): boolean => {
          if (needs[column] === '-') return true;
          const rest = Number(needs[column]) - sides;
          needs[column] = String(rest);
          return rest >= 0 && rest <= later;
        };
        if (x < width && y > 0 && !give(x, right, 0)) continue; // the bottom of the square above
        if (x < width && y < height) needs[x] = String(numberAt(x, y) ?? '-');
        if (x < width && y < height && !give(x, right + down, 2)) continue; // the top and left of the one below
        if (x > 0 && y < height && !give(x - 1, down, 1)) continue; // the right of the one before that

        const ends = Array.from(situation.slice(0, width + 2));
        const goesOn = arriving[0] ?? '*';
        ends[x] = down === 1 ? goesOn : '.';
        ends[beside] = right === 1 ? goesOn : '.';
        if (arriving.length === 2 && above === left) {
          // The loop closes, so nothing may be left over.
          const isDone =
            ends.every((end) => end === '.') && needs.every((need) => need === '-' || need === '0');
          if (nothingToCome && isDone) loops += ways;
          continue;
        }
        if (arriving.length === 2) ends[ends.indexOf(above)] = left; // two lines have become one
        // New letters in order of appearance, so that equal situations have equal texts.
        const letters = [...new Set(ends)].filter((end) => end !== '.');
        const renamed = ends.map((end) =>
          end === '.' ? end : String.fromCharCode(97 + letters.indexOf(end)),
        );
        const next = [...renamed, ...needs].join('');
        following.set(next, (following.get(next) ?? 0) + ways);
      }
    }
    situations = following;
  }
  return loops;
}
