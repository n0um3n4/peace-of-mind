# ![Peace of Mind: 63 kinds of logic puzzle. No account, no ads, no clock.](docs/brand/banner.png)

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

63 kinds of logic puzzle, from sudoku to tangram. Each one is made in your browser the moment you open it, and checked
before you see it: it has exactly one solution, and you can find it without guessing. (Where many ways lead to the goal,
as with sliding tiles, it is certain that there is one.)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/boards-dark.png">
  <img src="docs/boards-light.png" alt="Eight of the puzzles, some solved and some half done: Killer Sudoku, Number Link, Nonogram, Tangram, Word Search, Bridges, Star Battle and Slitherlink">
</picture>

- **Nothing to sign in to, nothing sent.** There is no server behind the page, and it never connects to any other place.
  Your progress stays in your browser.
- **Works offline** after the first visit, and can be installed like an app.
- **Every puzzle is a link.** Send it to a friend, and both of you get exactly the same one.
- **Hints that explain themselves**, such as “R9C8 is 7: row 9 already has 5.”

## Start

You need [Node](https://nodejs.org) 22.18 or later.

```
make dev        # installs the tools if they are missing. Then open the address it prints
```

`make` alone lists everything else that you can do here. If you have no `make`, as on most Windows computers, run
`npm ci` once. After that, `npm run dev`, `npm run build` and the others in [CONTRIBUTING.md](CONTRIBUTING.md) do the
same.

`npm run build` writes the finished page to `dist/`. That is nothing but files, so any web host can serve them, in any
folder. To see the result on your own computer, use `npm run preview`. Opening `dist/index.html` with a double click
does not work, because browsers do not load JavaScript modules straight from a disk.

It runs in Chrome and Edge from version 123, Firefox from 121 and Safari from 17.5, all of them from 2024 or earlier.

### Put your own copy online, for free

GitHub Pages serves such files at no cost, and the workflow is already here:

1. Push the project to a public repository on GitHub.
2. Open **Settings → Pages** and choose **GitHub Actions** as the source.
3. Open the **Actions** tab and run the workflow again.

From then on, every push to the default branch is tested, and goes online if all is well.

Two things make links to it look good. They are optional:

- **An address of your own**, such as `https://puzzles.example.org`: save it as the variable `SITE_URL` under
  **Settings → Secrets and variables → Actions → Variables**. Messengers and social networks show a picture next to a
  link, and they need its full address.
- **Links to the repository itself** have a picture as well. Upload [public/social.png](public/social.png) under
  **Settings → General → Social preview**.

## How a puzzle is made

No AI makes these puzzles, and there is no collection of finished ones. Every kind has a _generator_, a small program
that builds a new puzzle when you ask for one. The trick is the same nearly everywhere: **start with the answer and work
backwards.** Sudoku shows it best:

1. **A code becomes randomness.** The address of a puzzle ends in something like `#/sudoku?level=hard&seed=k3v9xq2`.
   That text feeds a formula that produces a long row of random-looking numbers, and the same text always gives the
   same row. So a link rebuilds the same puzzle, in any browser.
2. **The answer comes first.** The program fills a complete, correct grid.
3. **Clues are taken away**, one at a time and in random order. A number stays away only if the puzzle can still be
   solved without it.
4. **A solver has the last word.** It may only use deduction, never trial and error. If deduction alone reaches the
   end, every step was forced. So there is exactly one solution, and you never have to guess.

The solver does two more jobs. Its notes are the hints you get, and the reasoning it may use sets the difficulty: forced
moves only on easy levels, longer and longer “suppose this were a 5…” arguments on hard ones.

The other families vary the recipe:

| Kind                       | What comes first                       | What keeps it fair                                                              |
| -------------------------- | -------------------------------------- | ------------------------------------------------------------------------------- |
| Numbers, shading, loops    | a finished grid or loop                | the solver must finish by deduction alone                                       |
| Words                      | words from hand-picked lists           | a dictionary of 44,887 words rules out accidental second answers                |
| Series and figures         | a rule, such as “turns 45° every time” | each wrong option contains one named mistake, and no two options may look alike |
| Sliding tiles, Loopover    | the finished position                  | it is mixed up with legal moves, so there is always a way back                  |
| Tangram                    | the seven pieces, joined at random     | only their outline is shown, so there is a way to fill it                       |
| Water jugs, river crossing | a random task                          | the program explores every position, so it knows the shortest way               |

Every puzzle page has a section “How this puzzle was made” with the recipe for that kind.

## How it is built

TypeScript, without a framework, and without a single foreign package in the browser. Two ideas hold it together:

- **Typestate.** Every stage of something has a type of its own. A puzzle that nobody has checked cannot be published,
  and a game that is not solved cannot be counted as solved: neither compiles.
- **An orthogonal instruction set.** A tap, a hint, the whole solution and a saved game are all lists of the same few
  instructions. So undo, hints, checking and saving are written once, for all kinds of puzzle.

[docs/architecture.md](docs/architecture.md) explains both from the beginning, with examples from the code, and says
where they are deliberately not used. [docs/brand.md](docs/brand.md) is about the other side, what you see: why the logo
has an eye, why your own numbers are blue, and how the page talks. [CONTRIBUTING.md](CONTRIBUTING.md) shows how to add a
kind of puzzle.

| Command            | What it does                                                                       |
| ------------------ | ---------------------------------------------------------------------------------- |
| `npm run check`    | everything except browsers: format, lint, types, tests, build. About half a minute |
| `npm test`         | only the tests: makes puzzles of every kind and level and solves them a second way |
| `npm run test:e2e` | plays every kind in Chromium, Firefox and WebKit (first `npx playwright install`)  |

The tests never ask the program's own solver whether a puzzle is right. A solver with a mistake would happily approve
its own wrong puzzles. So they bring separate, simpler solvers and judge what the player sees.

## Good to know

- **Your progress** is stored by your browser, for this address only. Another browser starts empty.
- **The levels** follow from size and from the reasoning that the solver needs. Nobody was timed.
- **What no program can check** is whether a category is fair to people, or whether a phrase is well known. The word
  groups, picture phrases and themed lists were written by an AI (Claude). If one seems off, please say so or correct it
  in `src/data/`. The tests check the rest, such as a word that fits two categories by accident.

## License

[The Unlicense](LICENSE): this project is in the public domain. Use it, change it, sell it. You do not have to ask, or to
name anybody.

One part is not ours to give away. The dictionary in `src/data/word-list.ts` comes from
[SCOWL](http://wordlist.aspell.net/) by Kevin Atkinson and others. You can use, change and sell it as well, but
[its own license](public/dictionary-license.txt) has to stay with it.

The idea comes from [puzzletype.com](https://www.puzzletype.com). The code, the wording and the drawings here are this
project's own, and the two have nothing else to do with each other.
