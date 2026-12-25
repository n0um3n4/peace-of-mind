// What the tests of the machines have in common.
import assert from 'node:assert/strict';
import { type Address, createAddresses } from '../../src/core/address.ts';
import type { BoardName } from '../../src/machines/content.ts';
import type { Machine } from '../../src/machines/machine.ts';
import type { PuzzleId } from '../../src/puzzles/catalog.ts';
import { must } from './basics.ts';

/** One kind of puzzle for every board. A board that is missing here does not compile. */
export const EXAMPLES: Readonly<Record<BoardName, PuzzleId>> = {
  marks: 'binary',
  numbers: 'sudoku',
  areas: 'shikaku',
  lines: 'yajilin',
  cipher: 'cryptogram',
  search: 'word-search',
  maze: 'word-maze',
  spelling: 'word-wheel',
  ladder: 'word-ladder',
  groups: 'grouping',
  table: 'zebra',
  choice: 'dice',
  slide: 'sliding-puzzle',
  loopover: 'loopover',
  hanoi: 'tower-of-hanoi',
  jugs: 'water-jug',
  river: 'river-crossing',
  tangram: 'tangram-puzzle',
};

/** A place in a small example: `place<Cell>(3)` is square 3. */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- the caller says what kind of place it is
export const place = <A extends Address>(n: number): A => must(createAddresses<A>(n + 1)[n]);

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
