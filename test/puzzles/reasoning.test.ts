import { must, range, sum, upTo } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { type Values, isOnlySolution, solutionsOf } from '../support/search.ts';

checkFamily('reasoning', {
  'magic-square': on('numbers', ({ view, answer }) => {
    const n = view.width;
    const squares = range(n * n);
    const lines = [
      ...range(n).map((y) => range(n).map((x) => y * n + x)),
      ...range(n).map((x) => range(n).map((y) => y * n + x)),
      range(n).map((i) => i * (n + 1)),
      range(n).map((i) => (i + 1) * (n - 1)),
    ];
    const domains = must(view.given).map((text) => (text === null ? upTo(view.max) : [Number(text)]));
    // Nobody says what the total is, so try every total that is possible at all.
    const totals = range(n * view.max + 1).slice(n);
    const solutions = totals.flatMap((total) => {
      const canReach = (values: Values, line: readonly number[]): boolean => {
        const have = line.flatMap((j) => values[j] ?? []);
        const [gaps, missing] = [n - have.length, total - sum(have)];
        return gaps === 0 ? missing === 0 : missing >= gaps && missing <= view.max * gaps;
      };
      const broken = (values: Values, i: number): boolean =>
        squares.some((j) => j !== i && values[j] === values[i]) ||
        lines.some((line) => line.includes(i) && !canReach(values, line));
      return solutionsOf(domains, { broken });
    });
    isOnlySolution(solutions, answer);
  }),
});
