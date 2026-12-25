// The rules of every board, on boards so small that you can follow them.
//
// What all machines have in common is tested in support/laws.ts, with real puzzles.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { fewestMoves, hanoiMachine } from '../src/machines/hanoi.ts';
import { replay } from '../src/machines/machine.ts';
import { readPuzzleId } from '../src/puzzles/catalog.ts';
import { makePuzzle } from '../src/puzzles/make.ts';
import { must, range } from './support/basics.ts';
import { EXAMPLES, after, refusal } from './support/examples.ts';
import { withMachine } from './support/machines.ts';
import { leavesIn, replaceIn } from './support/spoil.ts';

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

describe('a damaged save never brings back a damaged board', () => {
  const JUNK = [null, -1, 1e9, 1.5, 'nonsense', '__proto__', true, [], {}];
  for (const [board, name] of Object.entries(EXAMPLES)) {
    test(board, async () => {
      const puzzle = await makePuzzle({ id: must(readPuzzleId(name)), level: 'easy', seed: 'damage' });
      withMachine(puzzle, (machine) => {
        const { start, finish, record } = machine;
        const good: unknown = JSON.parse(JSON.stringify(record(after(machine, finish(start)))));
        assert.notEqual(replay(machine, good), null);
        for (const data of [undefined, null, 5, 'text', {}, [null], [{}], [[[]]]])
          assert.equal(replay(machine, data), null);
        // Exchange one thing at a time. Either that is noticed, or what comes back is a proper game all the same.
        for (const { path } of leavesIn(good).slice(0, 40)) {
          for (const junk of JUNK) {
            const state = replay(machine, replaceIn(good, path, junk));
            if (state !== null) assert.deepEqual(replay(machine, record(state)), state);
          }
        }
      });
    });
  }
});
