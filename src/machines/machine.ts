// The rules of a puzzle, as a small instruction set.
//
// A machine is pure functions over states that never change. It has very few instructions ("put this value
// there", "pour from here to there"), and a program is a list of them.
//
// The point is that everything is a program. A tap, a key press, a hint, the whole solution and a saved game are
// all lists of the same instructions, carried out by the same `run`. So a hint cannot do anything a player could
// not, a damaged save cannot bring back a board that breaks the rules, and undo, check, save and "show solution"
// are written once instead of once per puzzle.
//
// A machine has two halves that know nothing about each other:
//
//   Moves   what can be done        sheet.ts  (write things down)     journey.ts  (move things around)
//   Goal    what should be done     answer.ts (one known answer)      route.ts    (any way that gets there)

import { type Reader, listOf } from '../core/parse.ts';

export type Outcome<State> =
  /** Done. `remark` is something the player should hear about it ("three of these belong together"). */
  | { readonly ok: true; readonly state: State; readonly remark?: string }
  /** Not allowed, and why. Nothing has changed. */
  | { readonly ok: false; readonly why: string };

export const done = <State>(state: State, remark?: string): Outcome<State> =>
  remark === undefined ? { ok: true, state } : { ok: true, state, remark };
export const refuse = (why: string): Outcome<never> => ({ ok: false, why });

export interface Moves<State, Instruction> {
  /** Where a new game begins. */
  readonly start: State;
  /** Carry out a whole program, or nothing at all. Hands back the same state if it made no difference. */
  readonly run: (state: State, program: readonly Instruction[]) => Outcome<State>;
  /** The program that leads from the start to this state. */
  readonly record: (state: State) => readonly Instruction[];
  /** Reads one instruction from data we cannot trust, such as a saved game. */
  readonly parse: Reader<Instruction>;
}

export interface Hint<Instruction, Place> {
  readonly text: string;
  /** What to do about it. Empty when the hint only points something out. */
  readonly program: readonly Instruction[];
  /** The place it is about, so that the board can point at it. */
  readonly place?: Place;
  /** Points at a mistake rather than at the next step. */
  readonly isMistake?: true;
}

export interface Goal<State, Instruction, Place> {
  readonly isSolved: (state: State) => boolean;
  /** One step towards the goal from wherever the player is. Null when there is nothing left to say. */
  readonly hint: (state: State) => Hint<Instruction, Place> | null;
  /** The program that finishes the puzzle from here. */
  readonly finish: (state: State) => readonly Instruction[];
  /** The places that contradict the answer. Left out where no legal move can be wrong. */
  readonly mistakes?: (state: State) => readonly Place[];
  /** How it went, for the words at the end. */
  readonly summary?: (state: State) => string;
}

export type Machine<State, Instruction, Place> = Moves<State, Instruction> & Goal<State, Instruction, Place>;

/** Brings back a saved state by running its program. Null if the program is damaged or breaks a rule. */
export function replay<State, Instruction>(moves: Moves<State, Instruction>, saved: unknown): State | null {
  const program = listOf(moves.parse)(saved);
  const outcome = program && moves.run(moves.start, program);
  return outcome?.ok ? outcome.state : null;
}
