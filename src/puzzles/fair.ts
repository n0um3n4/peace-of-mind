// The four gates.
//
// `Fair` is a mark that a puzzle gets for passing a check, and the functions in this file are the only ones
// that give it out. A generator has to return something `Fair`, so there is no way to publish a puzzle that
// nobody has checked: leave the check out and it does not compile.
//
//   deduced      logic alone leads to the answer, so there is only one and no need to guess
//   exactlyOne   a search through every possibility found one answer
//   playable     the program's own solution, played move by move on the real board, solves it
//   question     every option looks different, and only one of them is right
import type { Address } from '../core/address.ts';
import type { Rng } from '../core/random.ts';
import { type Box, type Drawing, looksSame, svg } from '../drawing/figure.ts';
import type { Proof } from '../logic/proof.ts';
import type { Machine } from '../machines/machine.ts';
import type { ChoiceContent, ChoiceLayout, Markup } from '../machines/content.ts';

/**
 * The mark itself. It exists only while compiling, because a puzzle has to stay plain data: it travels from the
 * worker to the page. Its member is not public, so nobody can write a `Fair` puzzle down, and a changed copy
 * (`{ ...puzzle, answer: 7 }`) is not `Fair` any more.
 */
declare class Checked {
  protected readonly isChecked: true;
}
export type Fair<Content> = Content & Checked;

/** Private on purpose: only the gates below may use it. */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- this is what declares a puzzle fair
const stamp = <Content>(content: Content): Fair<Content> => content as Fair<Content>;

/** The proof is the ticket; the content should be the puzzle it is about. */
export const deduced = <A extends Address, Content>(_proof: Proof<A>, content: Content): Fair<Content> =>
  stamp(content);

/**
 * Each search lists everything that would count as an answer to one question ("where is this word?"). If one of
 * them comes back with no answer, or with two, the puzzle is no good.
 */
export function exactlyOne<Answer, Content>(
  searches: readonly (readonly Answer[])[],
  publish: (answers: readonly Answer[]) => Content,
): Fair<Content> | null {
  return searches.every((answers) => answers.length === 1) ? stamp(publish(searches.flat())) : null;
}

/** For puzzles where any way to the goal will do. */
export function playable<State, Instruction, Place, Content>(
  machine: Machine<State, Instruction, Place>,
  content: Content,
): Fair<Content> | null {
  const end = machine.run(machine.start, machine.finish(machine.start));
  return end.ok && machine.isSolved(end.state) ? stamp(content) : null;
}

// ---- Multiple choice ----
//
// A good wrong option is not random: it is the answer you get by making one particular mistake. Because each
// one is built from its mistake, the reason it is wrong is known in advance and can be shown.

/** Two options are the same if they have the same key, or if their drawings look the same. */
export type Option =
  { readonly html: Markup; readonly key: string } | { readonly html: Markup; readonly drawing: Drawing };
export type WrongOption = Option & { readonly why: string };

export const textOption = (text: string): Option => ({ html: text, key: text });
export const pictureOption = (drawing: Drawing, box?: Box): Option => ({ html: svg(drawing, box), drawing });

const same = (a: Option, b: Option): boolean =>
  'drawing' in a ? 'drawing' in b && looksSame(a.drawing, b.drawing) : 'key' in b && a.key === b.key;

export interface QuestionParts {
  readonly prompt: string;
  readonly stage?: Markup;
  readonly layout?: ChoiceLayout;
  readonly right: Option;
  /** Candidate mistakes, best ones first. */
  readonly wrong: readonly WrongOption[];
  readonly count?: number;
  readonly explain: readonly string[];
}

/** Null when too few distinct mistakes are left, so that the caller can try another question. */
export function question(
  rng: Rng,
  { prompt, stage = '', layout = 'text', right, wrong, count = 4, explain }: QuestionParts,
): Fair<ChoiceContent> | null {
  const options: WrongOption[] = [{ ...right, why: 'Correct.' }];
  for (const candidate of wrong) {
    if (options.length === count) break;
    if (!options.some((option) => same(option, candidate))) options.push(candidate);
  }
  if (options.length < count) return null;
  const order = rng.shuffle(options.entries());
  return stamp({
    view: { prompt, stage, layout, options: order.map(([, { html, why }]) => ({ html, why })) },
    answer: order.findIndex(([i]) => i === 0),
    explain,
  });
}
