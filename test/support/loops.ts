// Lines between dots, for the checkers of loop puzzles.
import assert from 'node:assert/strict';
import type { LinesContent } from '../../src/machines/content.ts';
import { must, range } from './basics.ts';
import type { Values } from './search.ts';

const DRAWN = 1;

/** A line, followed from one of its links both ways. */
interface Line {
  readonly isClosed: boolean;
  readonly length: number;
  readonly ends: readonly number[];
}

/** A net of dots and links. A link is 1 (drawn), 0 (left out) or null (not known yet). */
export interface Net {
  readonly linksAt: (dot: number) => readonly number[];
  readonly otherEnd: (link: number, dot: number) => number;
  /** The link that leaves a dot in one direction. Undefined at the edge. */
  readonly toward: (dot: number, dx: number, dy: number) => number | undefined;
  readonly drawnAt: (values: Values, dot: number) => number;
  readonly openAt: (values: Values, dot: number) => number;
  /** Only for lines that do not branch. */
  readonly follow: (values: Values, link: number) => Line;
  /** True for a loop that is closed while something is drawn outside of it. */
  readonly closesEarly: (values: Values, link: number) => boolean;
  /** Can this dot not be part of a loop any more? Every dot of a loop has two lines, every other dot none. */
  readonly isLoose: (values: Values, dot: number) => boolean;
  /** Guess where a line is waiting to be continued. That is where a wrong guess is found out soonest. */
  readonly first: (values: Values, link: number) => number;
  readonly hasLoop: (values: Values) => boolean;
}

const nameOf = (a: number, b: number): string => `${Math.min(a, b)}-${Math.max(a, b)}`;

export function netOf({ links, nodes }: LinesContent['view']): Net {
  const linksAt = nodes.map((_, dot) =>
    links.flatMap((ends, link) => (ends.some((end) => end === dot) ? [link] : [])),
  );
  const names = new Map(links.map(([a, b], link) => [nameOf(a, b), link]));
  const byPlace = new Map(nodes.map(({ x, y }, dot) => [`${x},${y}`, dot]));
  const at = (dot: number): readonly number[] => must(linksAt[dot]);
  const count = (values: Values, dot: number, value: number | null): number =>
    at(dot).filter((link) => values[link] === value).length;
  const net: Net = {
    linksAt: at,
    otherEnd(link, dot) {
      const [a, b] = must(links[link]);
      return a === dot ? b : a;
    },
    toward(dot, dx, dy) {
      const { x, y } = must(nodes[dot]);
      const next = byPlace.get(`${x + dx},${y + dy}`);
      return next === undefined ? undefined : names.get(nameOf(dot, next));
    },
    drawnAt: (values, dot) => count(values, dot, DRAWN),
    openAt: (values, dot) => count(values, dot, null),
    follow(values, link) {
      const ends: number[] = [];
      let length = 1;
      for (const from of must(links[link])) {
        let [dot, last]: [number, number] = [from, link];
        for (;;) {
          const next = at(dot).find((other) => other !== last && values[other] === DRAWN);
          if (next === undefined) break;
          if (next === link) return { isClosed: true, length, ends: [] };
          assert.ok(++length <= links.length, 'the line branches, so it cannot be followed');
          [dot, last] = [net.otherEnd(next, dot), next];
        }
        ends.push(dot);
      }
      return { isClosed: false, length, ends };
    },
    closesEarly(values, link) {
      if (values[link] !== DRAWN) return false;
      const { isClosed, length } = net.follow(values, link);
      return isClosed && length < links.filter((_, other) => values[other] === DRAWN).length;
    },
    isLoose(values, dot) {
      const drawn = net.drawnAt(values, dot);
      return drawn > 2 || (drawn === 1 && net.openAt(values, dot) === 0);
    },
    first: (values, link) =>
      Math.max(0, ...(links[link] ?? []).map((dot) => 5 * (net.drawnAt(values, dot) % 2))),
    hasLoop: (values) => links.some((_, link) => values[link] === DRAWN),
  };
  return net;
}

/** In most puzzles every two dots side by side can be joined. If one of these links were missing, that would show. */
export function isComplete({ nodes, links }: LinesContent['view']): void {
  const places = new Set(nodes.map(({ x, y }) => `${x},${y}`));
  const neighbors = nodes.flatMap(({ x, y }) => [`${x + 1},${y}`, `${x},${y + 1}`]);
  assert.equal(
    new Set(links.map(([a, b]) => nameOf(a, b))).size,
    neighbors.filter((place) => places.has(place)).length,
    'every pair of neighbors can be joined',
  );
}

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
