// The laws that every machine obeys, whatever the puzzle.
//
// The page relies on these without looking at the puzzle: undo, saving, hints and "Show solution" are written once
// for all boards. So they are tested once for all boards as well.
import assert from 'node:assert/strict';
import { type Machine, replay } from '../../src/machines/machine.ts';

/** What storage does to a program: out to text, and back as data without any types. */
const throughStorage = (program: unknown): unknown => JSON.parse(JSON.stringify(program));

export function obeysTheLaws<State, Instruction, Place>(machine: Machine<State, Instruction, Place>): void {
  const { start, run, record, isSolved, finish, hint, mistakes } = machine;
  const isSaved = (state: State): void =>
    assert.deepEqual(
      replay(machine, throughStorage(record(state))),
      state,
      'a saved game comes back as it was',
    );
  const isFinishedFrom = (state: State): void => {
    const end = run(state, finish(state));
    assert.ok(end.ok, 'the solution is legal');
    assert.ok(isSolved(end.state), 'and it solves the puzzle');
    assert.deepEqual(mistakes?.(end.state) ?? [], [], 'without mistakes');
    isSaved(end.state);
  };

  assert.ok(!isSolved(start), 'a new game is not solved');
  assert.deepEqual(record(start), [], 'nothing has been done yet');
  assert.deepEqual(mistakes?.(start) ?? [], [], 'so nothing is wrong');
  const nothing = run(start, []);
  assert.ok(nothing.ok && nothing.state === start, 'an empty program changes nothing');
  isFinishedFrom(start);

  // Follow the hints, the way a player who asks for nothing else would.
  let state = start;
  let steps = 0;
  for (; !isSolved(state); steps++) {
    assert.ok(steps < 2000, 'hints lead somewhere');
    const next = hint(state);
    assert.ok(next, 'there is a hint as long as the puzzle is not solved');
    assert.ok(next.text.length > 12, 'which says something');
    assert.ok(!next.isMistake, 'and never complains about what earlier hints have done');
    if (next.program.length === 0) break; // it only points something out; the rest is up to the player
    const outcome = run(state, next.program);
    assert.ok(outcome.ok, `“${next.text}” is a legal move`);
    assert.notEqual(outcome.state, state, `“${next.text}” makes a difference`);
    state = outcome.state;
    if (steps % 7 === 3) {
      isSaved(state);
      isFinishedFrom(state);
    }
  }
  isSaved(state);
}
