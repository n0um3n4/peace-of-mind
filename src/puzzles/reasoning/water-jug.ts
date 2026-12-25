import { range } from '../../core/address.ts';
import { retry } from '../../core/random.ts';
import { jugsMachine, shortestPours } from '../../machines/jugs.ts';
import type { JugsContent } from '../../machines/content.ts';
import { playable } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const LARGEST = 13;

/** Every pair of jugs with every amount that can be measured, and how many moves it really takes. */
function everyPuzzle(): readonly JugsContent['view'][] {
  const sizes = range(LARGEST + 1);
  return sizes.slice(3).flatMap((large) =>
    sizes.slice(2, large).flatMap((small) =>
      sizes
        .slice(1, large)
        .filter((target) => target !== small)
        .flatMap((target) => {
          const puzzle = { capacity: [small, large], target };
          const route = shortestPours(puzzle, [0, 0]);
          return route ? [{ ...puzzle, best: route.length }] : [];
        }),
    ),
  );
}
let everything: readonly JugsContent['view'][] | undefined; // worked out on first use, then kept

export default definePuzzle({
  board: 'jugs',
  levels: { easy: { least: 2, most: 5 }, medium: { least: 6, most: 9 }, hard: { least: 10, most: 22 } },
  rules: [
    'Measure out the target amount in either jug.',
    'You can fill a jug to the top, empty it, or pour one jug into the other until the first is empty or the second is full.',
    'The jugs have no markings, so those are the only amounts you can be sure of.',
  ],
  made: 'The program works through every pair of jugs up to 13 liters and every target. For each one it searches all reachable positions, so the "fewest moves" it shows is measured, not estimated. The difficulty is that number.',
  generate(rng, { least, most }) {
    everything ??= everyPuzzle();
    const fitting = everything.filter(({ best }) => best >= least && best <= most);
    return retry(() => {
      const content = { view: rng.pick(fitting) };
      return playable(jugsMachine(content), content);
    });
  },
});
