// Proofs: the only evidence that a puzzle is ready for a player.
//
// Every logic puzzle here makes one promise: it has exactly one answer, and you can find it without guessing.
// The solvers in this folder can establish that. The type `Proof` makes sure nobody skips them:
//
//   a set of clues  --solve-->  Proof  --explain-->  hints  --publish-->  a puzzle
//
// The class behind it stays in this file. So no other file can write a Proof down: it has to get one from a
// solver. Theorem provers have worked this way since the 1970s: a small core you check with care, and a type only
// that core can create.
import type { Address, Table } from '../core/address.ts';

/** Something a solver found out: this place can only have this value, because... */
export interface Finding<A extends Address> {
  readonly place: A;
  readonly value: number;
  readonly why: string;
}

class Certificate<A extends Address> {
  readonly status = 'solved';
  /** The one value every place can have. */
  readonly answer: Table<A, number>;
  /**
   * Because of this private member the compiler accepts nothing but the real thing: not an object that looks the
   * same, and not a changed copy like `{ ...proof, answer: another }`.
   */
  readonly #tell: () => readonly Finding<A>[];

  constructor(answer: Table<A, number>, tell: () => readonly Finding<A>[]) {
    this.answer = answer;
    this.#tell = tell;
  }
  /** How the answer was found, step by step. */
  findings(): readonly Finding<A>[] {
    return this.#tell();
  }
}
export type Proof<A extends Address> = Certificate<A>;

/**
 * Creates a proof. For the solvers in this folder only; the linter stops everyone else from importing it.
 * The findings come as a function because telling the whole story takes longer than checking that there is
 * one, and most proofs are only stepping stones to a harder puzzle.
 */
export const prove = <A extends Address>(
  answer: Table<A, number>,
  tell: () => readonly Finding<A>[],
): Proof<A> => new Certificate(answer, tell);

/** One hint: what goes where, and the reason in words. */
export interface Step<A extends Address = Address> {
  readonly at: A;
  readonly value: number;
  readonly text: string;
}

/** Turns a proof into hints. `say` words each finding: "R1C2 is 5". */
export const explain = <A extends Address>(
  proof: Proof<A>,
  say: (place: A, value: number) => string,
): Step<A>[] =>
  proof.findings().map(({ place, value, why }) => ({
    at: place,
    value,
    text: `${say(place, value)}: ${why}.`,
  }));
