// Which machine runs which board.
//
// The page has no need for this list: there, each board brings its own machine (page/views/). The tests go through
// all boards without drawing any of them.
import { areasMachine } from '../../src/machines/areas.ts';
import { choiceMachine } from '../../src/machines/choice.ts';
import { cipherMachine } from '../../src/machines/cipher.ts';
import type { BoardName, Contents, Setup } from '../../src/machines/content.ts';
import { groupsMachine } from '../../src/machines/groups.ts';
import { hanoiMachine } from '../../src/machines/hanoi.ts';
import { jugsMachine } from '../../src/machines/jugs.ts';
import { ladderMachine } from '../../src/machines/ladder.ts';
import { linesMachine } from '../../src/machines/lines.ts';
import { loopoverMachine } from '../../src/machines/loopover.ts';
import type { Machine } from '../../src/machines/machine.ts';
import { marksMachine } from '../../src/machines/marks.ts';
import { mazeMachine } from '../../src/machines/maze.ts';
import { numbersMachine } from '../../src/machines/numbers.ts';
import { riverMachine } from '../../src/machines/river.ts';
import { searchMachine } from '../../src/machines/search.ts';
import { slideMachine } from '../../src/machines/slide.ts';
import { spellingMachine } from '../../src/machines/spelling.ts';
import { tableMachine } from '../../src/machines/table.ts';
import { tangramMachine } from '../../src/machines/tangram.ts';

/** Something that can be done with every machine, whatever its states, instructions and places are. */
export type WithMachine<Result> = <State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
) => Result;

type Opener<Content> = <Result>(content: Content, use: WithMachine<Result>) => Result;
const opener =
  <Content, State, Instruction, Place>(
    machineFor: (content: Content) => Machine<State, Instruction, Place>,
  ): Opener<Content> =>
  (content, use) =>
    use(machineFor(content));

const OPENERS: { readonly [Board in BoardName]: Opener<Contents[Board]> } = {
  marks: opener(marksMachine),
  numbers: opener(numbersMachine),
  areas: opener(areasMachine),
  lines: opener(linesMachine),
  cipher: opener(cipherMachine),
  search: opener(searchMachine),
  maze: opener(mazeMachine),
  spelling: opener(spellingMachine),
  ladder: opener(ladderMachine),
  groups: opener(groupsMachine),
  table: opener(tableMachine),
  choice: opener(choiceMachine),
  slide: opener(slideMachine),
  loopover: opener(loopoverMachine),
  hanoi: opener(hanoiMachine),
  jugs: opener(jugsMachine),
  river: opener(riverMachine),
  tangram: opener(tangramMachine),
};

/**
 * Hands the right machine to `use`.
 *
 * The machine is not returned, because its type could not be written down: a sudoku and a tangram have nothing in
 * common but the shape of their rules. Inside `use` that does not matter. There the types are unknown, but they
 * are the same three all the way through, so a state of one machine cannot end up in another.
 */
export const withMachine = <Board extends BoardName, Result>(
  { board, content }: Setup<Board>,
  use: WithMachine<Result>,
): Result => OPENERS[board](content, use);
