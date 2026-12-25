# Contributing

Thank you for looking in here. Reports, corrections of a single word and new kinds of puzzle are all welcome.

## A puzzle is wrong

Open an issue with its link. The link contains everything that is needed to build exactly the same puzzle again, so you
do not have to describe it.

## Getting started

You need [Node](https://nodejs.org) 22.18 or later.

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

[docs/architecture.md](docs/architecture.md) explains how they belong together, and why.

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
