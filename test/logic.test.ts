// The solver engine, on puzzles so small that you can check them in your head.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Address, createAddresses } from '../src/core/address.ts';
import { NO, UNSURE, YES, bitOf, upTo } from '../src/logic/options.ts';
import { explain } from '../src/logic/proof.ts';
import { eachOnce, exactly } from '../src/logic/rules.ts';
import { type Rule, type Verdict, createSolver } from '../src/logic/solver.ts';
import { ascending, must } from './support/basics.ts';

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

  test('supposes something where the rules alone settle nothing', () => {
    // One "yes" among a and b, one among b and c, and one among all three. Suppose a is "yes": then b is "no", so c
    // is "yes", and that is one too many. So a is not.
    const [a, b, c] = [must(row[0]), must(row[1]), must(row[2])];
    const rules: Rule<Spot>[] = [
      exactly(1, [a, b], 'one of the first two'),
      exactly(1, [b, c], 'one of the last two'),
      exactly(1, row, 'one of them all'),
    ];
    const { solve } = createSolver(row, rules);
    const start = [UNSURE, UNSURE, UNSURE];
    assert.equal(solve(start, { chain: 0 }).status, 'stuck', 'forced moves are not enough');
    const verdict = solve(start);
    assert.ok(verdict.status === 'solved');
    assert.deepEqual(verdict.answer, [NO, YES, NO]);
    // Every place is explained exactly once, and the first step says what would go wrong otherwise.
    const steps = explain(verdict, (place, value) => `${place} is ${value}`);
    assert.deepEqual(steps.map((step) => step.at).toSorted(ascending), row);
    assert.match(must(steps[0]).text, /^\d is \d: otherwise.* this rule would break: /);
  });
});
