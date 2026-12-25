// The rules of every board, on boards so small that you can follow them.
//
// What all machines have in common is tested in support/laws.ts, with real puzzles.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fewestMoves, hanoiMachine } from '../src/machines/hanoi.ts';
import { range } from './support/basics.ts';
import { refusal } from './support/examples.ts';

test('tower of Hanoi: 2ⁿ - 1 moves, and never a large disc on a small one', () => {
  for (const discs of range(8))
    assert.equal(
      fewestMoves(
        range(discs).map(() => 0),
        2,
      ),
      2 ** discs - 1,
    );
  const machine = hanoiMachine({ view: { pegs: [0, 0, 0], goal: 2, best: 7 } });
  assert.equal(machine.finish(machine.start).length, 7);
  assert.equal(refusal(machine, [{ from: 1, to: 2 }]), 'The middle peg is empty.');
  const twice = [
    { from: 0, to: 2 },
    { from: 0, to: 2 },
  ] as const;
  assert.equal(refusal(machine, twice), 'A larger disc cannot go on a smaller one.');
});
