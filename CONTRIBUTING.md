# Contributing

Thank you for looking in here. Reports, corrections of a single word and new kinds of puzzle are all welcome.

## A puzzle is wrong

Open an issue with its link. The link contains everything that is needed to build exactly the same puzzle again, so you
do not have to describe it.

## Getting started

You need [Node](https://nodejs.org) 22.18 or later. With `make`, that is all: `make dev` installs the tools and shows
the page, and `make` alone lists everything else. Whatever a command needs is installed or built first.

Two things are easier with it. `make -j check` does all checks at the same time, and `make -k check` does not stop at
the first problem, so you see all of them at once.

WebKit does not start on every Linux. `make all IN="chromium firefox"` leaves it out, and CI plays in it anyway.

Without `make`, as on most Windows computers, these commands do the same:

```
npm ci
npm run dev
```

| Command                                      | What it does                                                          |
| -------------------------------------------- | --------------------------------------------------------------------- |
| `npm run check`                              | everything except browsers. Run it before you send a change           |
| `npm test`                                   | makes 6 puzzles of every kind and level, and solves them a second way |
| `SEEDS=40 npm test`                          | the same with 40, for when you have changed a generator               |
| `npx playwright install`                     | once, to get the three browsers                                       |
| `npm run test:e2e`                           | plays every kind of puzzle in all three                               |
| `npm run test:e2e -- --project=firefox page` | one browser, and only the files whose name contains “page”            |
| `npm run format`                             | puts spaces and line breaks where they belong                         |

To look at a single puzzle from a link, on all three levels:

```
SEED=k3v9xq2 node --test --test-name-pattern=zebra "test/puzzles/*.test.ts"
```

## Finding your way around

Three files show most of what there is to know:

1. `src/puzzles/numbers/futoshiki.ts`, a complete generator
2. `src/machines/jugs.ts`, the rules of a board
3. `src/game/session.ts`, a game from the first move to the last

[docs/architecture.md](docs/architecture.md) explains how they belong together, and why. If you change something that
people see or read, [docs/brand.md](docs/brand.md) is the page for you: what each color is for, how the pictures are made,
and how the page talks.

## Adding a kind of puzzle

A Latin square is a sudoku without the boxes. It makes a good first example, because the board, the hints, saving and
links are already there. What is missing are four small pieces, and the compiler tells you which one is next.

**1. A place on the shelf.** Add this line to the family `numbers` in `src/puzzles/catalog.ts`:

```ts
{ id: 'latin-square', title: 'Latin Square', blurb: 'Every number once in each row and column.' },
```

Now `npm run typecheck` complains twice: `latin-square` has no recipe, and nobody checks it. (It says the first thing
several times, because every part of the program is checked on its own.) The next steps take care of both.

**2. The generator.** Save this as `src/puzzles/numbers/latin-square.ts`:

```ts
import { createGrid } from '../../core/grid.ts';
import { randomLatin } from '../../core/latin.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { upTo } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { latinRules, printed, sayNumber, startWith } from './shared.ts';

export default definePuzzle({
  board: 'numbers',
  // `chain` is how many steps a “suppose this were true” argument may take.
  levels: { easy: { size: 4, chain: 0 }, medium: { size: 5, chain: 0 }, hard: { size: 6, chain: 4 } },
  rules: ['Fill the grid so that every row and column contains each number once.'],
  made: 'A finished square is made first. Then numbers are removed, one at a time, for as long as the rest can still be worked out.',
  generate(rng, { size, chain }) {
    const grid = createGrid(size);
    const solver = createSolver(grid.cells, latinRules(grid));
    return retry(() => {
      const answer = randomLatin(size, rng);
      const proven = strip(grid.cells, rng, (shown) =>
        solver.solve(startWith(answer, grid.cells, shown, upTo(size)), { chain }),
      );
      if (!proven) return null;
      return deduced(proven.proof, {
        view: { width: size, height: size, max: size, given: printed(answer, grid.cells, proven.clues) },
        answer: proven.proof.answer,
        steps: explain(proven.proof, sayNumber(grid)),
      });
    });
  },
});
```

Try to return the puzzle without `deduced(proven.proof, …)` around it: it does not compile. That is the point of it. A
puzzle can only be published together with the proof that it is fair.

**3. The way to the generator.** Add this line to `src/puzzles/recipes.ts`:

```ts
'latin-square': () => import('./numbers/latin-square.ts'),
```

**4. A second opinion.** Add this to the checks in `test/puzzles/numbers.test.ts`. It solves the puzzle by plain trial
and error, and insists on exactly one solution:

```ts
'latin-square': on('numbers', ({ view, answer }) => {
  const grid = squaresOf(view);
  const broken = (values: Values, i: number): boolean => repeats(values, i, [...grid.row(i), ...grid.column(i)]);
  isOnlySolution(solutionsOf(domainsOf(view), { broken }), answer);
}),
```

**5. The finishing touches.** `npm test` now reminds you of the places that say how many kinds there are. The last test
to fail is the one with the fingerprints, because it has none for the new puzzle yet. `UPDATE_GOLDEN=1 npm test` adds
them. Then run `npm run dev` and play it.

The browser tests need no change. They find the new puzzle in the catalog and play it like all the others.

## Changing a generator

People share links, and saved games are kept under the code of their puzzle. After most changes to a generator, the same
code gives a different puzzle, and `npm test` says so. If that is what you want:

1. Write it down in [CHANGELOG.md](CHANGELOG.md).
2. Take new fingerprints with `UPDATE_GOLDEN=1 npm test`. Only the puzzles that you meant to change may differ.
3. Run `SEEDS=40 npm test` once. Some mistakes are rare.

## What the tools insist on

- **Generators depend on nothing but their arguments**: no `Math.random`, no clock, no `Math.cos`. The message of the
  linter tells you what to use instead.
- **The compiler is not overruled.** If there is really no other way, a comment has to say why it is safe.
- **No packages in the browser.** Tools for development are fine, with an exact version.
- **Folders keep their distance.** `test/architecture.test.ts` contains the plan of who may use whom.

Two things no tool can check:

- **Comments say why, not what.** The reason for a decision, a trap that is not obvious, a rule that always holds. What
  the code does should be clear from the code.
- **Patterns are tools, not decoration.** If an ordinary type gives the same safety, take the ordinary type.

## Sending a change

One pull request for one purpose is easiest to read. Start the title with the kind of change, as in
`feat: add latin squares` or `fix: codeword could have two solutions`
([Conventional Commits](https://www.conventionalcommits.org)).

Everything here belongs to everybody: the project is in the public domain ([LICENSE](LICENSE)), and so is what you add to
it. So please send only what is yours to give. Code from elsewhere keeps its own license, however generous that is.

If the page looks out of date after `npm run preview`: that is the offline store. It keeps serving the version it knows
until every tab with the page has been closed.
