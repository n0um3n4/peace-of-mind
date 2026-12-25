// A game in progress.
//
// A game is in one of two states, and each state has its own type:
//
//      begin ──▶ Playing ──play──▶ Playing, or Solved
//                any ──undo──────▶ the game before
//                any ──restart───▶ Playing
//
// This is called typestate. What can be done next depends on the type, so `play(machine, solvedGame, …)` is not a case
// that has to be handled somewhere: it does not compile. And because `Solved` can only come out of this file, whatever
// asks for a `Solved` game knows that it really is one.
//
// Games never change. Every step makes a new one that remembers the one before, and undo simply goes back to it.
// (In Rust, using up the old value would even be enforced. TypeScript cannot do that, but as a game never changes,
// holding on to an old one does no harm.)
import type { Machine } from '../machines/machine.ts';

type Status = 'playing' | 'solved';

interface Progress<State> {
  readonly state: State;
  /** Has this puzzle been solved before? Then solving it is not news any more. */
  readonly isOld: boolean;
  /** Where Undo leads. */
  readonly before: Game<State> | null;
}

/** Not exported, so other files can hold a game but not make one. */
class Stage<State, Now extends Status> implements Progress<State> {
  readonly status: Now;
  readonly state: State;
  readonly isOld: boolean;
  readonly before: Game<State> | null;
  /**
   * Only there for the compiler. Because of this member, which is not public, an object that merely looks the same
   * is not good enough, and neither is a copy: `{ ...playing, status: 'solved' }` is not a `Solved` game.
   */
  declare protected readonly sealed: true;

  constructor(status: Now, { state, isOld, before }: Progress<State>) {
    this.status = status;
    this.state = state;
    this.isOld = isOld;
    this.before = before;
  }
}
export type Playing<State> = Stage<State, 'playing'>;
export type Solved<State> = Stage<State, 'solved'>;
export type Game<State> = Playing<State> | Solved<State>;

export const begin = <State>({ start }: Pick<Machine<State, never, never>, 'start'>): Playing<State> =>
  new Stage('playing', { state: start, isOld: false, before: null });

export type Played<State> =
  | { readonly ok: true; readonly game: Game<State>; readonly remark?: string }
  | { readonly ok: false; readonly why: string };

/** Carry out a program. If it makes no difference, the game stays the same one and there is nothing to undo. */
export function play<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  game: Playing<State>,
  program: readonly NoInfer<Instruction>[],
): Played<State> {
  const outcome = machine.run(game.state, program);
  if (!outcome.ok) return outcome;
  const { state, ...rest } = outcome;
  if (state === game.state) return { ...rest, game };
  const isSolved = machine.isSolved(state);
  const progress = { state, isOld: game.isOld || isSolved, before: game };
  return { ...rest, game: isSolved ? new Stage('solved', progress) : new Stage('playing', progress) };
}

/** Back to the game before, if there is one. What has been learned since then still counts. */
export function undo<State>({ before, isOld }: Game<State>): Game<State> | null {
  if (!before) return null;
  const { status, state } = before;
  return new Stage(status, { state, isOld, before: before.before });
}

/** Back to an empty board. This can be undone too. */
export const restart = <State>(
  { start }: Pick<Machine<State, never, never>, 'start'>,
  game: Game<State>,
): Game<State> =>
  game.state === start ? game : new Stage('playing', { state: start, isOld: game.isOld, before: game });
