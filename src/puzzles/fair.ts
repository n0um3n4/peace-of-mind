// The gates.
//
// `Fair` is a mark that a puzzle gets for passing a check, and the functions in this file are the only ones
// that give it out. A generator has to return something `Fair`, so there is no way to publish a puzzle that
// nobody has checked: leave the check out and it does not compile.
//
//   deduced      logic alone leads to the answer, so there is only one and no need to guess
//   exactlyOne   a search through every possibility found one answer
//   playable     the program's own solution, played move by move on the real board, solves it
import type { Address } from '../core/address.ts';
import type { Proof } from '../logic/proof.ts';
import type { Machine } from '../machines/machine.ts';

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
