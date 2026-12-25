// A game in progress.
//
// A game is in one of three states, and each state has its own type:
//
//      begin ──▶ Playing ──play, takeHint──▶ Playing, or Solved
//                Playing ──reveal──────────▶ Shown
//                any ──undo────────────────▶ the game before
//                any ──restart─────────────▶ Playing
//
// This is called typestate. What can be done next depends on the type, so `takeHint(machine, solvedGame)` is not a
// case that has to be handled somewhere: it does not compile. And because `Solved` can only come out of this file,
// whatever asks for a `Solved` game (such as the counter of solved puzzles) knows that it really is one.
//
// Games never change. Every step makes a new one that remembers the one before, and undo simply goes back to it.
// (In Rust, using up the old value would even be enforced. TypeScript cannot do that, but as a game never changes,
// holding on to an old one does no harm.)
import type { Hint, Machine } from '../machines/machine.ts';
import { replay } from '../machines/machine.ts';

type Status = 'playing' | 'solved' | 'shown';

interface Progress<State> {
  readonly state: State;
  /** Hints taken since the beginning. */
  readonly hints: number;
  /** Has this puzzle been solved before, or its solution been shown? Then solving it is not news any more. */
  readonly isOld: boolean;
  /** Where Undo leads. */
  readonly before: Game<State> | null;
}

/** Not exported, so other files can hold a game but not make one. */
class Stage<State, Now extends Status> implements Progress<State> {
  readonly status: Now;
  readonly state: State;
  readonly hints: number;
  readonly isOld: boolean;
  readonly before: Game<State> | null;
  /**
   * Only there for the compiler. Because of this member, which is not public, an object that merely looks the same
   * is not good enough, and neither is a copy: `{ ...playing, status: 'solved' }` is not a `Solved` game.
   */
  declare protected readonly sealed: true;

  constructor(status: Now, { state, hints, isOld, before }: Progress<State>) {
    this.status = status;
    this.state = state;
    this.hints = hints;
    this.isOld = isOld;
    this.before = before;
  }
}
export type Playing<State> = Stage<State, 'playing'>;
export type Solved<State> = Stage<State, 'solved'>;
export type Shown<State> = Stage<State, 'shown'>;
export type Game<State> = Playing<State> | Solved<State> | Shown<State>;

export const begin = <State>({ start }: Pick<Machine<State, never, never>, 'start'>): Playing<State> =>
  new Stage('playing', { state: start, hints: 0, isOld: false, before: null });

export type Played<State> =
  | { readonly ok: true; readonly game: Playing<State> | Solved<State>; readonly remark?: string }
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
  const progress = { state, hints: game.hints, isOld: game.isOld || isSolved, before: game };
  return { ...rest, game: isSolved ? new Stage('solved', progress) : new Stage('playing', progress) };
}

/** Null when there is nothing left to give a hint about. */
export function takeHint<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  game: Playing<State>,
): { readonly game: Playing<State> | Solved<State>; readonly hint: Hint<Instruction, Place> } | null {
  const { state, hints, isOld, before } = game;
  const hint = machine.hint(state);
  if (!hint) return null;
  const counted = new Stage('playing', { state, hints: hints + 1, isOld, before });
  const played = play(machine, counted, hint.program);
  if (!played.ok) throw new Error(`This hint breaks the rules: ${hint.text}`);
  return { game: played.game, hint };
}

/** Gives up and shows how it is done. */
export function reveal<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  game: Playing<State>,
): Shown<State> {
  const outcome = machine.run(game.state, machine.finish(game.state));
  if (!outcome.ok) throw new Error(`The solution breaks the rules: ${outcome.why}`);
  return new Stage('shown', { state: outcome.state, hints: game.hints, isOld: true, before: game });
}

/** Back to the game before, if there is one. What has been learned since then still counts. */
export function undo<State>({ before, hints, isOld }: Game<State>): Game<State> | null {
  if (!before) return null;
  const { status, state } = before;
  return new Stage(status, { state, hints: Math.max(before.hints, hints), isOld, before: before.before });
}

/** Back to an empty board. This can be undone too. */
export const restart = <State>(
  { start }: Pick<Machine<State, never, never>, 'start'>,
  game: Game<State>,
): Game<State> =>
  game.state === start
    ? game
    : new Stage('playing', { state: start, hints: 0, isOld: game.isOld, before: game });

// ---- Saving ----

/** All that has to be written down to continue another day. */
export interface SavedGame {
  /** The program that leads from the start to where the player got. */
  readonly program: unknown;
  readonly hints: number;
  readonly isOld: boolean;
  readonly isShown: boolean;
}
export const save = <State, Instruction>(
  { record }: Pick<Machine<State, Instruction, never>, 'record'>,
  { state, hints, isOld, status }: Game<State>,
): SavedGame => ({ program: record(state), hints, isOld, isShown: status === 'shown' });

/**
 * Brings a saved game back, or null if its program cannot be carried out.
 *
 * Whether the puzzle is solved is not looked up in the save. It is worked out again, so a save cannot claim it.
 */
export function resume<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  { program, hints, isOld, isShown }: SavedGame,
): Game<State> | null {
  const state = replay(machine, program);
  if (state === null) return null;
  const isSolved = machine.isSolved(state);
  const progress = { state, hints, isOld: isOld || isSolved, before: null };
  if (!isSolved) return new Stage('playing', progress);
  return isShown ? new Stage('shown', progress) : new Stage('solved', progress);
}
