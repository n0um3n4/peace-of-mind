# How Peace of Mind is built

You do not need this page to play, or to correct a word. It is for everyone who wants to change more than that, and for
the curious: what the parts are, and what they know about each other.

## The program in one picture

```
address            #/sudoku?level=hard&seed=k3v9xq2
   │
   ▼
worker             a generator builds a puzzle,               puzzles/
   │               and a solver proves that it is fair        logic/
   ▼
plain data         what is printed, the answer, the hints
   │
   ▼
page               the rules: what can be done                machines/
   │               one game: undo, hints, the end             game/
   │               drawing, pointer and keyboard              page/
   ▼
browser storage    how far you got
```

| Folder in `src/` | What is in it                                             | What it knows about the others                                              |
| ---------------- | --------------------------------------------------------- | --------------------------------------------------------------------------- |
| `core/`          | grids, addresses, random numbers, reading unknown data    | nothing                                                                     |
| `data/`          | words, phrases, pictures                                  | `core`                                                                      |
| `drawing/`       | figures, folded paper, cubes, as plain data               | `core`                                                                      |
| `logic/`         | solvers and proofs                                        | `core`                                                                      |
| `machines/`      | the rules of every board                                  | `core`, and a few files of the three above                                  |
| `puzzles/`       | the list of all puzzles, and one generator for each       | everything above                                                            |
| `game/`          | a game in progress, and what is remembered between visits | what a machine is, but not a single real one                                |
| `worker/`        | building puzzles in the background, starting offline      | only how to make a puzzle from a code                                       |
| `page/`          | everything you can see                                    | the rules, the game and the list of puzzles, but no generator and no solver |

Two tools watch over this. `test/architecture.test.ts` compares every import with that plan. And only `page/` and
`worker/` are compiled with the types of the browser, so a generator that mentions `document` does not compile.
