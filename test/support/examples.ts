// What the tests of the machines have in common.
import assert from 'node:assert/strict';
import type { Machine } from '../../src/machines/machine.ts';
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
