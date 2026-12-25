// What the tests of the machines have in common.
import assert from 'node:assert/strict';
import type { BoardName } from '../../src/machines/content.ts';
import type { Machine } from '../../src/machines/machine.ts';
import type { PuzzleId } from '../../src/puzzles/catalog.ts';

/** One kind of puzzle for every board. A board that is missing here does not compile. */
export const EXAMPLES: Readonly<Record<BoardName, PuzzleId>> = {
  hanoi: 'tower-of-hanoi',
};

/** Where a program leads. It has to be a legal one. */
export function after<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  program: readonly NoInfer<Instruction>[],
  state: State = machine.start,
): State {
  const outcome = machine.run(state, program);
  assert.ok(outcome.ok, outcome.ok ? '' : `is refused: ${outcome.why}`);
  return outcome.state;
}
/** Why a program is refused. */
export function refusal<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  program: readonly NoInfer<Instruction>[],
  state: State = machine.start,
): string {
  const outcome = machine.run(state, program);
  assert.ok(!outcome.ok, 'is refused');
  return outcome.why;
}
