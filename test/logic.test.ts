// The solver engine, on puzzles so small that you can check them in your head.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Address, createAddresses } from '../src/core/address.ts';
import { createGrid } from '../src/core/grid.ts';
import { createRng } from '../src/core/random.ts';
import { solveChain } from '../src/logic/chain-solver.ts';
import { repair, reveal, strip } from '../src/logic/craft.ts';
import { solveMagic } from '../src/logic/magic-solver.ts';
import { NO, UNSURE, YES, bitOf, upTo } from '../src/logic/options.ts';
import { explain } from '../src/logic/proof.ts';
import { eachOnce, exactly, lessThan, matchesOne } from '../src/logic/rules.ts';
import { type Rule, type Verdict, createSolver } from '../src/logic/solver.ts';
import { ascending, must, permutations, range } from './support/basics.ts';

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

  test('has a rule for sizes and one for lists of what is allowed', () => {
    const [a, b, c] = [must(row[0]), must(row[1]), must(row[2])];
    const chain = createSolver(row, [lessThan(a, b, 'a < b'), lessThan(b, c, 'b < c')]);
    assert.deepEqual(answerOf(chain.solve([ANY, ANY, ANY])), [1, 2, 3]);
    const sums = range(27)
      .map((n) => [(n % 3) + 1, (Math.floor(n / 3) % 3) + 1, Math.floor(n / 9) + 1])
      .filter(([x = 0, y = 0, z = 0]) => x * y * z === 27);
    assert.deepEqual(
      answerOf(createSolver(row, [matchesOne(row, sums, '×27')]).solve([ANY, ANY, ANY])),
      [3, 3, 3],
    );
  });

  test('never claims more than a plain search finds', () => {
    // 300 random little puzzles: a row of five with some signs between them. If the solver proves an answer, trial
    // and error has to find that one and no other.
    const places = spots(5);
    let proven = 0;
    for (const seed of range(300)) {
      const rng = createRng(`tiny ${seed}`);
      const pairs = rng.sample(
        places.flatMap((a) => places.filter((b) => b > a).map((b) => [a, b] as const)),
        5,
      );
      const signs = pairs.map(([a, b]) => (rng.chance(0.5) ? ([a, b] as const) : ([b, a] as const)));
      const verdict = createSolver(places, [
        eachOnce(places, 'the row'),
        ...signs.map(([small, large]) => lessThan(small, large, 'a sign')),
      ]).solve(places.map(() => upTo(5)));
      const isRight = (row5: readonly number[]): boolean =>
        signs.every(([small, large]) => must(row5[small]) < must(row5[large]));
      const all = permutations([1, 2, 3, 4, 5]).filter(isRight);
      if (verdict.status === 'solved') {
        proven++;
        assert.deepEqual(all, [verdict.answer]);
      } else {
        assert.equal(verdict.status === 'impossible', all.length === 0);
        assert.notEqual(all.length, 1, 'an answer that is unique gets found');
      }
    }
    assert.ok(proven > 10, `${proven} of them had one answer`);
  });
});

describe('making a puzzle out of an answer', () => {
  const places = spots(4);
  const answer = [2, 4, 1, 3];
  const { solve } = createSolver(places, [eachOnce(places, 'the row')]);
  const prove = (shown: ReadonlySet<Spot>): Verdict<Spot> =>
    solve(places.map((place) => (shown.has(place) ? bitOf(must(answer[place])) : upTo(4))));

  test('strip leaves only clues that are needed', () => {
    const made = must(strip(places, createRng('strip'), prove));
    assert.equal(made.clues.size, 3, 'with three of four given, the last one follows');
    assert.deepEqual(made.proof.answer, answer);
    assert.equal(
      must(strip(places, createRng('strip'), prove, 4)).clues.size,
      4,
      'but it can be told to stop',
    );
    assert.equal(strip([], createRng('strip'), prove), null, 'nothing can be proven without clues');
  });

  test('reveal adds clues until they are enough', () => {
    const made = reveal([], createRng('reveal'), prove);
    assert.equal(made.clues.size, 3);
    assert.deepEqual(made.proof.answer, answer);
  });

  test('repair changes a candidate until it can be proven', () => {
    const made = repair(new Set<Spot>(), {
      tries: 20,
      prove,
      change: (shown, verdict) =>
        verdict.status === 'stuck' ? new Set([...shown, must(verdict.unclear[0])]) : null,
    });
    assert.equal(made?.candidate.size, 3);
    assert.equal(repair(new Set<Spot>(), { tries: 20, prove, change: () => null }), null);
  });
});

test('the chain solver fills a corridor and leaves an open field open', () => {
  const corridor = createGrid(5, 1);
  const [first, last] = [corridor.cellAt(0, 0), corridor.cellAt(4, 0)];
  const ranks = createAddresses<Address<'rank'>>(25);
  const ends = new Map([
    [must(ranks[0]), first],
    [must(ranks[4]), last],
  ]);
  assert.deepEqual(answerOf(solveChain(corridor, ends)), [1, 2, 3, 4, 5]);
  assert.equal(solveChain(createGrid(5), new Map()).status, 'stuck');
});

test('the magic square solver completes the oldest one of all', () => {
  // The Lo Shu, known in China for more than two thousand years.
  const LO_SHU = [4, 9, 2, 3, 5, 7, 8, 1, 6];
  const shown = LO_SHU.map((value) => ([4, 9, 5].includes(value) ? value : null));
  const verdict = solveMagic(createGrid(3), shown);
  assert.deepEqual(answerOf(verdict), LO_SHU);
  assert.equal(
    solveMagic(
      createGrid(3),
      LO_SHU.map(() => null),
    ).status,
    'stuck',
  );
});
