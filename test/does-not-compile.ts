// Mistakes that the compiler has to catch.
//
// Nobody runs this file: `npm run typecheck` is the test. `@ts-expect-error` turns the compiler around, so that it
// complains when the next line is fine. There is no other way to notice that a type has become too generous. The
// program still compiles then, and every other test still passes.
//
// Next to each mistake stands the same thing done right. Otherwise a slip in this file, such as a name that does not
// exist, would look like a success.
import { type Cell, type Dot, type Link, type Table, at } from '../src/core/address.ts';
import type { Memory } from '../src/game/memory.ts';
import {
  type Playing,
  type SavedGame,
  type Shown,
  type Solved,
  play,
  reveal,
  takeHint,
} from '../src/game/session.ts';
import type { Proof } from '../src/logic/proof.ts';
import type { SheetMachine } from '../src/machines/answer.ts';
import type { ChoiceContent, NumbersContent } from '../src/machines/content.ts';
import type { Carry, Discs } from '../src/machines/hanoi.ts';
import type { Journey } from '../src/machines/journey.ts';
import type { LineBanks } from '../src/machines/lines.ts';
import { type Machine, replay } from '../src/machines/machine.ts';
import type { NumberBanks } from '../src/machines/numbers.ts';
import { linkTo } from '../src/page/address.ts';
import type { PuzzleCode } from '../src/puzzles/code.ts';
import { type Fair, deduced } from '../src/puzzles/fair.ts';
import { definePuzzle } from '../src/puzzles/recipe.ts';

/** Does nothing. What matters is whether a value may go in. */
const accept = <T>(_value: NoInfer<T>): void => undefined;

export function addresses(cell: Cell, link: Link, perCell: Table<Cell, string>): void {
  at(perCell, cell);
  // @ts-expect-error -- a line is not a square
  at(perCell, link);
  // @ts-expect-error -- and a number that happens to be around is not one either
  at(perCell, 7);
}

// ---- Typestate: from clues to a fair puzzle ----

export function proofs(proof: Proof<Cell>, answer: Table<Cell, number>): void {
  accept<Proof<Cell>>(proof);
  // @ts-expect-error -- a proof cannot be written down, it has to come from a solver
  accept<Proof<Cell>>({ status: 'solved', answer, findings: () => [] });
  // @ts-expect-error -- and it does not prove a different answer
  accept<Proof<Cell>>({ ...proof, answer });
}

export function gates(proof: Proof<Cell>, content: NumbersContent, checked: Fair<NumbersContent>): void {
  accept<Fair<NumbersContent>>(deduced(proof, content));
  // @ts-expect-error -- nobody has checked this one
  accept<Fair<NumbersContent>>(content);
  accept<Fair<NumbersContent>>(checked);
  // @ts-expect-error -- this is not the puzzle any more that was checked
  accept<Fair<NumbersContent>>({ ...checked, answer: [] });
}

export function recipes(unchecked: ChoiceContent, checked: Fair<ChoiceContent>): void {
  const about = { board: 'choice', levels: { easy: 1, medium: 2, hard: 3 }, rules: [], made: '' } as const;
  definePuzzle({ ...about, generate: () => checked });
  // @ts-expect-error -- so a generator that skips the check cannot be published
  definePuzzle({ ...about, generate: () => unchecked });
}

// ---- Typestate: from the first move to the end ----

type Tower = Journey<Discs, Carry>;
interface Games {
  readonly playing: Playing<Tower>;
  readonly solved: Solved<Tower>;
  readonly shown: Shown<Tower>;
}

export function games(machine: Machine<Tower, Carry, never>, { playing, solved, shown }: Games): void {
  takeHint(machine, playing);
  // @ts-expect-error -- there is no hint for a puzzle that is solved
  takeHint(machine, solved);
  play(machine, playing, []);
  // @ts-expect-error -- nobody goes on playing after looking at the solution
  play(machine, shown, []);
  reveal(machine, playing);
  // @ts-expect-error -- and it cannot be shown twice
  reveal(machine, shown);
}

export function forgeries({ playing, solved }: Games, code: PuzzleCode, memory: Memory): void {
  memory.addSolved(code, solved);
  // @ts-expect-error -- only solved puzzles are counted
  memory.addSolved(code, playing);
  // @ts-expect-error -- and a game does not get solved by saying so
  memory.addSolved(code, { ...playing, status: 'solved' });
  // @ts-expect-error -- nor by exchanging its state
  accept<Solved<Tower>>({ ...solved, state: playing.state });
}

// ---- One instruction, many places ----

export function sudokus({ start, run }: SheetMachine<NumberBanks>, cell: Cell): void {
  run(start, [{ bank: 'number', at: cell, value: 7 }]);
  // @ts-expect-error -- letters do not go into a bank of numbers
  run(start, [{ bank: 'number', at: cell, value: 'G' }]);
  // @ts-expect-error -- a sudoku has no lines
  run(start, [{ bank: 'link', at: cell, value: 1 }]);
}
export function loops({ start, run }: SheetMachine<LineBanks>, link: Link, dot: Dot): void {
  run(start, [{ bank: 'link', at: link, value: 1 }]);
  run(start, [{ bank: 'shade', at: dot, value: 1 }]);
  // @ts-expect-error -- lines are drawn between dots, not on them
  run(start, [{ bank: 'link', at: dot, value: 1 }]);
}

// ---- Nothing from outside is trusted ----

export function saves(machine: Machine<Tower, Carry, never>, { program }: SavedGame): void {
  replay(machine, program);
  // @ts-expect-error -- a saved program has to be read before it can be carried out
  machine.run(machine.start, program);
}
export function links(): void {
  linkTo({ id: 'sudoku' });
  // @ts-expect-error -- there is no such puzzle
  linkTo({ id: 'chess' });
}
