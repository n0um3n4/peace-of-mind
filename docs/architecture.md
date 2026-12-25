# How Peace of Mind is built

You do not need this page to play, or to correct a word. It is for everyone who wants to change more than that, and for
the curious: what the parts are, and which ideas hold them together.

- [The program in one picture](#the-program-in-one-picture)
- [Idea 1: typestate](#idea-1-typestate)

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

## Idea 1: typestate

**In plain words.** Many things go through stages. A game is played, then solved. A puzzle is built, then checked. Some
actions only make sense at one of the stages. The usual solution is a field called `status` and an `if` in every
function. The usual bug is the one `if` that somebody forgot. _Typestate_ gives every stage a type of its own instead. A
function says which stage it needs, and the compiler checks every call.

**A picture for it.** A boarding pass. The gate does not ask whether you have checked in. It asks for the pass, and only
the check-in desk can print one.

### Where it is used

**A game** (`src/game/session.ts`). There are three stages, and each function names the one it starts from:

```
begin ──▶ Playing ──play, takeHint──▶ Playing, or Solved
          Playing ──reveal──────────▶ Shown
```

```
takeHint(machine, game: Playing)     there are no hints for a solved game
reveal(machine, game: Playing)       gives back a game that is Shown
addSolved(code, game: Solved)        so nothing else can be counted as solved
```

Asking for a hint in a solved game is not a case that has to be handled somewhere. It does not compile.

**A puzzle** (`src/logic/proof.ts`, `src/puzzles/fair.ts`). This one keeps a promise to the player:

```
clues ──solver──▶ Proof ──gate──▶ Fair puzzle ──definePuzzle──▶ the shelf
```

Only a solver can create a `Proof`, and every generator has to return something `Fair`. If somebody writes a new
generator and forgets the check, no player ever meets the unfair puzzle. There is a red line in the editor instead.
Theorem provers have worked this way since the 1970s: a small core that is checked with care, and a type that only this
core can create.

**Data from outside** (`src/core/parse.ts`). A saved game or a link is `unknown` until a _reader_ has looked at it. What
comes out is either a proper value or nothing. After that, no other part of the program has to wonder.

### Why it can be trusted

TypeScript compares types by their shape. If an object looks like a solved game, it passes for one, and
`{ ...game, status: 'solved' }` would be a perfect forgery. So each of these classes has a member that is not public. As
soon as there is one, TypeScript insists on the original class, and that class is not exported. (There are several
solvers, so the function that creates a proof has to be exported. The linter makes sure that only `logic/` imports it.)

`test/does-not-compile.ts` tries the forgeries and the forbidden calls, one by one. `npm run typecheck` fails if any of
them is ever accepted.

### What it cannot do

- **It cannot take away the old value.** After `reveal(machine, game)`, the variable `game` still holds a game that is
  being played. In Rust, the compiler would not let you touch it again. Here it does no harm, because games never change:
  every step makes a new one, and the old one is just what Undo goes back to.
- **It cannot stop somebody who insists.** With `as`, any type can be claimed. The linter forbids claims that the
  compiler cannot confirm, and the five places in `src/` that need one say why.
- **It does not know whether the right thing was checked.** `Fair` means “went through a gate”. Whether the proof was
  about this very puzzle is what the tests are for.

### Where it is not used

A finger that draws across the board goes through stages too. But they last for a second, inside a single function, and a
small local type does the job. The pattern is worth its weight where the mistake could be made far away: in another file,
by another person, months later.
