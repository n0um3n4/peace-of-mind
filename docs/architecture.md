# How Peace of Mind is built

You do not need this page to play, or to correct a word. It is for everyone who wants to change more than that, and for
the curious: what the parts are, which two ideas hold them together, and why things are the way they are.

- [The program in one picture](#the-program-in-one-picture)
- [Idea 1: typestate](#idea-1-typestate)
- [Idea 2: an orthogonal instruction set](#idea-2-an-orthogonal-instruction-set)
- [From a code to a puzzle](#from-a-code-to-a-puzzle)
- [Everything without a server](#everything-without-a-server)
- [How it is tested](#how-it-is-tested)
- [Decisions, and what they cost](#decisions-and-what-they-cost)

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
| `drawing/`       | figures, folded paper, cubes, the logo, as plain data     | `core`                                                                      |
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

## Idea 2: an orthogonal instruction set

**In plain words.** _Orthogonal_ means that choices do not depend on each other. The term comes from processors. In an
orthogonal instruction set, every instruction works with every kind of operand. So there is little to learn, and there
are no special cases. Here it means: very few instructions, and everything that happens on a board is written in them.

**A picture for it.** Three dials instead of a wall of buttons. With a dial for _what_, one for _where_ and one for
_which value_, a new place is one more mark on one dial. With buttons, it is a whole new row of them.

### The small example: two jugs

You can fill a jug, empty it, or pour one into the other. That sounds like three instructions. It is one
(`src/machines/jugs.ts`):

```ts
{ from: 'tap', to: 0 }     // fill the first jug
{ from: 0, to: 'drain' }   // empty it
{ from: 0, to: 1 }         // pour it into the second
```

The tap never runs dry and the drain is never full. With that, one line of arithmetic covers all three.

### The large example: everything that is written down

Digits, pencil notes, lines, letters, even the pieces of a tangram: 11 of the 18 boards are _sheets_, and a sheet has one
instruction (`src/machines/sheet.ts`). The word _bank_ comes from processors as well, where it is a group of places of
the same kind.

```ts
{ bank: 'number', at: cell, value: 7 }     // a digit in a sudoku
{ bank: 'number', at: cell, value: null }  // take it away again
{ bank: 'note', at: cell, value: 0b101 }   // pencil in 1 and 3
{ bank: 'link', at: link, value: 1 }       // one piece of a loop
```

There is no “write number”, “erase number”, “add note” and “erase note”. They are all `put(bank, at, value)`.

### What it is good for: everything is a program

A list of instructions is called a _program_, and there is one function that carries it out, `run`.

| What happens    | Who writes the program                                       |
| --------------- | ------------------------------------------------------------ |
| a tap or a key  | the board on the page                                        |
| a hint          | the solver, which noted every step when it proved the puzzle |
| “Show solution” | what is still missing on the sheet, or a way to the goal     |
| a saved game    | the steps that lead from the start to where you were         |

This has consequences that nobody has to remember, because they cannot be otherwise:

- A hint cannot do anything that you could not do yourself.
- A damaged save cannot bring back a board that breaks the rules. It is replayed, not copied.
- Undo, Check, saving and “Show solution” are written once, not once for each of the 18 boards.
- What has to be true of every board can be tested once for all of them (`test/support/laws.ts`).

### Two halves that do not know each other

A _machine_ is the rules of one board. It is put together from two independent halves (`src/machines/machine.ts`):

|                                       | one known answer (`answer.ts`)              | any way that gets there (`route.ts`) | a goal of its own                       |
| ------------------------------------- | ------------------------------------------- | ------------------------------------ | --------------------------------------- |
| **write things down** (`sheet.ts`)    | numbers, marks, areas, lines, cipher, table |                                      | choice, spelling, ladder, maze, tangram |
| **move things around** (`journey.ts`) |                                             | slide, loopover, hanoi, jugs, river  | search, groups                          |

The left column is about _what can be done_, the top row about _what should be done_. The right-most column shows the
benefit. Those seven boards needed a goal that nobody else has, and they only had to write that half.

### Independent does not mean that anything goes

- **What makes no sense does not compile.** Every kind of place has its own type of number (`src/core/address.ts`). A
  square, a dot and a line between two dots are all small whole numbers, but one is not accepted for another. Neither is
  a letter in a bank of numbers.
- **What is against the rules is refused.** `run` carries out a whole program or nothing at all. If a step is not
  allowed, it says why, and nothing has changed.

### Where it is not used

There is no virtual machine, no bytecode and no clever encoding: an instruction is a small object that you can read. And
every board draws itself in its own way, because that is where they really are different.

The way of thinking turns up in smaller places too. Memory has one way to read and one way to write, for every drawer
(`src/game/memory.ts`). And in `src/page/styles/colors.css`, every ink can be read on every surface, so whoever styles a
board can choose the two independently. What each color is for is explained in [brand.md](brand.md).

## From a code to a puzzle

**The same code gives the same puzzle, on every machine.** Links, saved games and repeatable tests all depend on that. It
takes some care:

- All randomness comes from one generator of random numbers that starts from the code (`src/core/random.ts`).
- Browsers do not agree on the last digit of `Math.cos` and its relatives. That digit can tip a choice, so generators
  use versions that round it away (`src/core/steady.ts`).
- Nothing may depend on the clock, the language or the speed of the computer. A generator that gives up counts its
  attempts, never the time.

The compiler and the linter know these rules, so breaking one by accident is hard. `test/golden.json` keeps a
fingerprint of one puzzle for every kind and level, and the browser tests compare what Node, Chromium, Firefox and
WebKit make of the same code, byte by byte.

**How the solver thinks** (`src/logic/solver.ts`). For every place it keeps the set of values that are still possible. A
rule looks at a few places and crosses out what can no longer be true. When a place has one value left, that is a step,
and the rule that did it is the explanation. If the rules alone get no further, the solver may ask “suppose this were
true”, follow the consequences for a few steps, and cross the value out if they lead to a contradiction. How many steps it
may follow is called `chain`, and that is the dial for the difficulty.

If the solver reaches the end like this, two things are certain at once. Nobody has to guess, because every step had a
reason. And there is only one solution, because everything else has been crossed out.

**Three ways to a good puzzle** (`src/logic/craft.ts`). `strip` starts with too many clues and takes away what is not
needed. `reveal` starts with too few and adds some. `repair` changes a small part of the answer where the solver got
stuck. Each of them hands back the clues _together with_ the proof about them, so the two cannot get mixed up.

## Everything without a server

| What is needed                     | What the browser offers   | Why this one                                                                                                                      |
| ---------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| building a puzzle without freezing | a worker                  | hard ones take up to a second. If you leave early, the worker is stopped                                                          |
| one address for every puzzle       | the part after `#`        | a file server knows files, not puzzles. Browsers keep this part to themselves, so any server will do                              |
| remembering your games             | `localStorage`            | it is little text, and it is needed at once. IndexedDB is made for much more, and would make every reader wait                    |
| starting without a connection      | a service worker          | it stores every file of the app at the first visit. Each version gets a store of its own, so a page never mixes two of them       |
| making sure that nothing is sent   | a content security policy | a list of what the page may load, enforced by the browser. If a mistake ever made the page connect elsewhere, it would be refused |

The last row has a gap that is easy to miss. The policy is a line in the page, so it binds the page, but not the workers
behind it. Those obey the headers that come with their own files, and GitHub Pages does not let us add any. So here the
tools have to be strict instead. The generators are compiled without the functions of a browser, so for them there is no
`fetch`. The linter forbids it in the page and in the worker that runs the generators. And a test makes sure that no file
contains the address of another computer.

Storage is outside our control. It can be full, damaged, switched off, or shared with other pages of the same address. So
whatever comes out of it is read with care, and if nothing can be stored, the page works all the same and only forgets.

## How it is tested

One principle comes before all others: **the tests never ask the program whether the program is right.**

| Question                                       | How it is answered                                                                          | Where                            |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------- |
| Does every puzzle have exactly one solution?   | separate, simpler solvers that share no code with `src/logic/` look at what the player sees | `test/puzzles/`, `test/support/` |
| Would those solvers notice a mistake?          | every puzzle is spoiled on purpose, and then they have to complain                          | `test/support/spoil.ts`          |
| Do undo, saving and hints work on every board? | a list of laws that every machine has to obey, such as “a saved game comes back as it was”  | `test/support/laws.ts`           |
| Do the types still forbid what they should?    | mistakes that must not compile                                                              | `test/does-not-compile.ts`       |
| Is the plan of the folders kept?               | every import is compared with it                                                            | `test/architecture.test.ts`      |
| Do old links still work?                       | fingerprints                                                                                | `test/golden.json`               |
| Can it be played?                              | in three browsers, every puzzle is opened and solved by hand: clicked, typed, dragged       | `e2e/puzzles.spec.ts`            |
| Can everybody read and use it?                 | contrast of all colors, names for all buttons                                               | `test/colors.test.ts`, `e2e/`    |

The normal tests always make the same puzzles, so that they never fail by chance. Once a week, a second workflow makes
thousands of new ones. That is no formality. The first runs of this kind found two generators that, now and then, made
a puzzle with a second solution.

## Decisions, and what they cost

- **No framework, and no foreign code in the browser.** The page is small, and nearly everything on it is a board that is
  drawn in a special way. What a framework would do for the rest is in `src/page/dom.ts`, in under 100 lines. The price:
  a view has to update what it shows by itself. In return, there is nothing to keep up to date and nothing to trust.
- **Plain data between worker and page.** Classes cannot be sent. So a puzzle is data without methods, and its mark
  `Fair` exists only for the compiler.
- **Node runs the TypeScript files as they are.** The tests need no build step. The price: only syntax that can simply be
  erased is allowed, so there is no `enum`. A list with `as const` does the same job.
- **The word ladder carries the whole dictionary** (138 KB compressed), because it has to answer at once whether a word
  exists. No other board loads it.
- **No fallback without a worker.** All browsers that can show the page have workers. A second way to do the same thing
  would hardly ever run, and so nobody would notice when it breaks.
