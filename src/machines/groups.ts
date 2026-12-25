// Sixteen words, four hidden groups of four.
import { at } from '../core/address.ts';
import { type Reader, listOf, oneOf, shapeOf } from '../core/parse.ts';
import { count } from '../core/text.ts';
import type { GroupsContent } from './content.ts';
import { type Journey, journeyMoves } from './journey.ts';
import { type Machine, done, refuse } from './machine.ts';

/** Put these words together, or have the name of a group told to you. */
export type GroupStep = { readonly guess: readonly string[] } | { readonly tell: string };
export interface Sorted {
  /** Names of the groups that were found, in that order. */
  readonly found: readonly string[];
  /** Names of the groups that a hint has given away. */
  readonly told: readonly string[];
  readonly misses: number;
}

export function groupsMachine({
  view,
  answer,
}: GroupsContent): Machine<Journey<Sorted, GroupStep>, GroupStep, readonly string[]> {
  const names = answer.map(({ name }) => name);
  const wordsIn = (name: string): readonly string[] =>
    answer.find((group) => group.name === name)?.words ?? [];
  const guess: Reader<GroupStep> = shapeOf({ guess: listOf(oneOf(view.words)) });
  const tell: Reader<GroupStep> = shapeOf({ tell: oneOf(names) });
  const missing = ({ found }: Sorted): readonly string[] => names.filter((name) => !found.includes(name));
  return {
    ...journeyMoves<Sorted, GroupStep>({
      start: { found: [], told: [], misses: 0 },
      take(sorted, step) {
        if ('tell' in step) return done({ ...sorted, told: [...sorted.told, step.tell] });
        const words = new Set(step.guess);
        if (words.size !== view.size) return refuse(`Choose ${view.size} words first.`);
        const open = missing(sorted);
        const hits = (name: string): number => wordsIn(name).filter((word) => words.has(word)).length;
        const name = open.find((other) => hits(other) === view.size);
        if (name !== undefined) {
          // The last group is what is left over, so there is nothing to find any more.
          const rest = open.filter((other) => other !== name);
          return done({ ...sorted, found: [...sorted.found, name, ...(rest.length === 1 ? rest : [])] });
        }
        const isClose = open.some((other) => hits(other) === view.size - 1);
        return done(
          { ...sorted, misses: sorted.misses + 1 },
          isClose ? 'So close: three of these belong together.' : 'These four are not a group.',
        );
      },
      parse: (data) => guess(data) ?? tell(data),
    }),
    isSolved: ({ position }) => missing(position).length === 0,
    finish: ({ position }) =>
      missing(position)
        .slice(0, -1)
        .map((name) => ({ guess: wordsIn(name) })),
    hint({ position }) {
      const [name] = missing(position);
      if (name === undefined) return null;
      if (!position.told.includes(name))
        return { text: `One of the groups is “${name}”.`, program: [{ tell: name }] };
      const two = wordsIn(name).slice(0, 2);
      return { text: `Two of them are ${at(two, 0)} and ${at(two, 1)}: ${name}.`, program: [], place: two };
    },
    summary: ({ position: { misses } }) =>
      misses === 0 ? 'Without a single wrong try.' : `${count(misses, 'wrong try', 'wrong tries')}.`,
  };
}
