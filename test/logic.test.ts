// The solver engine, on puzzles so small that you can check them in your head.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Address, createAddresses } from '../src/core/address.ts';
import { bitOf, upTo } from '../src/logic/options.ts';
import { eachOnce } from '../src/logic/rules.ts';
import { type Verdict, createSolver } from '../src/logic/solver.ts';

type Spot = Address<'spot'>;
const spots = (count: number): readonly Spot[] => createAddresses<Spot>(count);
const ANY = upTo(3);

/** The answer, where the verdict is that there is one. */
const answerOf = <A extends Address>(verdict: Verdict<A>): readonly number[] | null =>
  verdict.status === 'solved' ? verdict.answer : null;

describe('the solver', () => {
  // Three squares with one of each value.
  const row = spots(3);
  const line = createSolver(row, [eachOnce(row, 'the row')]);

  test('follows what is forced', () => {
    // The first square is not 3 and the second one is 2, so everything follows.
    assert.deepEqual(answerOf(line.solve([bitOf(1) | bitOf(2), bitOf(2), ANY])), [1, 2, 3]);
  });

  test('says so when it cannot know', () => {
    const verdict = line.solve([ANY, ANY, ANY]);
    assert.ok(verdict.status === 'stuck');
    assert.deepEqual(verdict.unclear, row);
  });

  test('notices contradictions', () => {
    assert.equal(line.solve([bitOf(1), bitOf(1), ANY]).status, 'impossible');
  });
});
