// The rules of every board, on boards so small that you can follow them.
//
// What all machines have in common is tested in support/laws.ts, with real puzzles.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Cell, Dot, Link } from '../src/core/address.ts';
import { createGrid } from '../src/core/grid.ts';
import { NO, YES } from '../src/logic/options.ts';
import { areaBetween, areasMachine, areasOn, drawArea } from '../src/machines/areas.ts';
import { type OptionId, choiceMachine, pick } from '../src/machines/choice.ts';
import { cipherMachine } from '../src/machines/cipher.ts';
import type { CodeSymbol, LinesContent, Slot } from '../src/machines/content.ts';
import { groupsMachine } from '../src/machines/groups.ts';
import { fewestMoves, hanoiMachine } from '../src/machines/hanoi.ts';
import { jugsMachine } from '../src/machines/jugs.ts';
import { type Rung, ladderMachine, problemWith } from '../src/machines/ladder.ts';
import { CROSSED, type LineValue, crossOut, linesMachine, nextLine } from '../src/machines/lines.ts';
import { loopoverMachine } from '../src/machines/loopover.ts';
import { replay } from '../src/machines/machine.ts';
import {
  EMPTY,
  type MarkValue,
  crossOff,
  litSquares,
  marksMachine,
  nextMark,
} from '../src/machines/marks.ts';
import { dragPath, mazeMachine, pressPath, writePath } from '../src/machines/maze.ts';
import { eraseNumber, numbersMachine, typeDigit, writeNumber } from '../src/machines/numbers.ts';
import { riverMachine } from '../src/machines/river.ts';
import { cellsOnLine, searchMachine } from '../src/machines/search.ts';
import { slideMachine, stepsTo } from '../src/machines/slide.ts';
import { lettersOf, usedTiles } from '../src/machines/spelling.ts';
import { chipLook, pressChip, ruleOut, tableMachine } from '../src/machines/table.ts';
import {
  PIECE_IDS,
  flipPose,
  homePose,
  placePiece,
  sceneFor,
  snap,
  tangramMachine,
} from '../src/machines/tangram.ts';
import { readPuzzleId } from '../src/puzzles/catalog.ts';
import { makePuzzle } from '../src/puzzles/make.ts';
import { must, range } from './support/basics.ts';
import { EXAMPLES, after, place, refusal } from './support/examples.ts';
import { withMachine } from './support/machines.ts';
import { leavesIn, replaceIn } from './support/spoil.ts';

describe('numbers', () => {
  // A Latin square of two by two, with its first number printed.
  const machine = numbersMachine({
    view: { width: 2, height: 2, max: 2, given: ['1', null, null, null] },
    answer: [1, 2, 2, 1],
    steps: [],
  });
  const [printed, open] = [place<Cell>(0), place<Cell>(1)];

  test('a program is carried out as a whole, or not at all', () => {
    const program = [...writeNumber(open, 2), ...writeNumber(printed, 2)];
    assert.match(refusal(machine, program), /printed/);
    assert.equal(machine.start.number[open], null, 'the first half has not been done either');
  });

  test('writing what is already there makes no difference', () => {
    const once = after(machine, writeNumber(open, 2));
    assert.equal(after(machine, writeNumber(open, 2), once), once, 'it is even the same state');
  });

  test('a square holds a number or notes, never both', () => {
    const noted = after(machine, [{ bank: 'note', at: open, value: 0b11 }]);
    assert.match(refusal(machine, [{ bank: 'number', at: open, value: 2 }], noted), /does not fit/);
    // Only the end of a program counts, so the order of its instructions does not matter.
    const swapped = after(machine, writeNumber(open, 2).toReversed(), noted);
    assert.deepEqual([swapped.number[open], swapped.note[open]], [2, 0]);
  });

  test('typing the same digit again takes it away, and notes replace a number', () => {
    const typing = { max: 9, isNote: false, isFresh: false };
    const one = after(machine, typeDigit(machine.start, open, 1, typing));
    assert.equal(one.number[open], 1);
    assert.equal(after(machine, typeDigit(one, open, 1, typing), one).number[open], null);
    assert.deepEqual(typeDigit(one, open, 0, typing), [], 'there is no 0');
    const noted = after(machine, typeDigit(one, open, 2, { ...typing, isNote: true }), one);
    assert.deepEqual([noted.number[open], noted.note[open]], [null, 0b10]);
  });

  test('numbers with two digits grow while you type', () => {
    const wide = numbersMachine({ view: { width: 2, height: 1, max: 25 }, answer: [12, 7], steps: [] });
    let state = wide.start;
    const type = (digit: number, isFresh = false): number | null | undefined => {
      const typing = { max: 25, isNote: false, isFresh };
      state = after(wide, typeDigit(state, printed, digit, typing), state);
      return state.number[printed];
    };
    assert.deepEqual([type(1), type(2), type(3)], [1, 12, 3], '123 is too much, so 3 starts again');
    assert.deepEqual([type(0), type(4, true), type(5)], [null, 4, 5], 'so does a cursor that just arrived');
    state = after(wide, [{ bank: 'number', at: printed, value: 12 }], state);
    assert.equal(after(wide, eraseNumber(state, printed, 25), state).number[printed], 1);
  });

  test('a hint points out a mistake before it goes on', () => {
    const wrong = after(machine, writeNumber(open, 1));
    assert.deepEqual(machine.mistakes?.(wrong), [{ bank: 'number', at: open, value: 1 }]);
    const hint = must(machine.hint(wrong));
    assert.ok(hint.isMistake && hint.program.length === 0);
    assert.match(hint.text, /^R1C2 is not right yet/);
  });
});

describe('marks', () => {
  const [a, b, c] = [place<Cell>(0), place<Cell>(1), place<Cell>(2)];

  test('presses go round in a circle', () => {
    const presses = (isBinary: boolean): MarkValue[] => {
      let value: MarkValue = EMPTY;
      return range(3).map(() => (value = nextMark(value, isBinary)));
    };
    assert.deepEqual(presses(false), [YES, NO, EMPTY], 'shaded, crossed off, nothing');
    assert.deepEqual(presses(true), [NO, YES, EMPTY], '0, 1, nothing');
    assert.deepEqual([crossOff(EMPTY), crossOff(YES), crossOff(NO)], [NO, NO, EMPTY]);
  });

  test('where nothing belongs, an empty square is as good as a cross', () => {
    const view = { width: 3, height: 1, mark: 'shade' } as const;
    const machine = marksMachine({ view, answer: [YES, NO, NO], steps: [] });
    const shaded = after(machine, [{ bank: 'mark', at: a, value: YES }]);
    assert.ok(machine.isSolved(shaded));
    assert.ok(machine.isSolved(after(machine, [{ bank: 'mark', at: b, value: NO }], shaded)));
    assert.ok(!machine.isSolved(after(machine, [{ bank: 'mark', at: c, value: YES }], shaded)));
  });

  test('light stops at a wall', () => {
    const lit = (blocks: Readonly<Record<number, string>>): number => {
      const view = { width: 3, height: 1, mark: 'bulb', blocks } as const;
      return litSquares({ view, answer: [YES, NO, NO], steps: [] }, [YES, EMPTY, EMPTY]).size;
    };
    assert.deepEqual([lit({}), lit({ 1: '' })], [3, 1]);
  });
});

describe('areas', () => {
  const grid = createGrid(2);
  const machine = areasMachine({
    view: { width: 2, height: 2, given: ['2', '2', null, null] },
    answer: [0, 1, 0, 1],
    steps: [],
  });
  const area = (from: readonly [number, number], to: readonly [number, number]) =>
    areaBetween(grid, grid.cellAt(...from), grid.cellAt(...to));

  test('any two opposite corners will do', () => {
    assert.deepEqual(area([1, 0], [0, 1]), area([0, 0], [1, 1]));
    assert.deepEqual(area([1, 1], [0, 0]), area([0, 0], [1, 1]));
  });

  test('a new rectangle rubs out what it runs into', () => {
    const [top, left, right] = [area([0, 0], [1, 0]), area([0, 0], [0, 1]), area([1, 0], [1, 1])];
    let state = after(machine, drawArea(grid, machine.start, top));
    state = after(machine, drawArea(grid, state, right), state);
    assert.deepEqual(areasOn(grid, state), [right]);
    state = after(machine, drawArea(grid, state, left), state);
    assert.ok(machine.isSolved(state));
  });

  test('two rectangles never lie on top of each other', () => {
    const { topLeft, bottomRight } = area([0, 0], [1, 1]);
    const everything = { bank: 'area', at: topLeft, value: bottomRight } as const;
    const oneSquare = { bank: 'area', at: bottomRight, value: bottomRight } as const;
    const upsideDown = { bank: 'area', at: bottomRight, value: topLeft } as const;
    assert.match(refusal(machine, [everything, oneSquare]), /does not fit/);
    assert.match(refusal(machine, [upsideDown]), /does not fit/);
  });
});

describe('lines', () => {
  // Three dots in a row, and a line belongs between the first two.
  const dot = place<Dot>;
  const view: LinesContent['view'] = {
    width: 3,
    height: 1,
    look: 'line',
    most: 1,
    links: [
      [dot(0), dot(1)],
      [dot(1), dot(2)],
    ],
    nodes: [0, 1, 2].map((x) => ({ x, y: 0, look: 'dot' }) as const),
  };
  const machine = linesMachine({ view, answer: { links: [1, 0] }, steps: [] });
  const draw = (n: number, value: LineValue) => ({ bank: 'link', at: place<Link>(n), value }) as const;

  test('presses draw, cross out and clear, and bridges are counted up', () => {
    const presses = (look: 'line' | 'bridge', most: 1 | 2): LineValue[] => {
      let value: LineValue = 0;
      return range(3).map(() => (value = nextLine(value, { ...view, look, most })));
    };
    assert.deepEqual(presses('line', 1), [1, CROSSED, 0]);
    assert.deepEqual(presses('bridge', 2), [1, 2, 0]);
    assert.deepEqual([crossOut(1), crossOut(CROSSED)], [CROSSED, 0]);
  });

  test('a cross is right where no line belongs, and wrong where one does', () => {
    const drawn = after(machine, [draw(0, 1)]);
    assert.ok(machine.isSolved(drawn));
    assert.ok(machine.isSolved(after(machine, [draw(1, CROSSED)], drawn)));
    assert.equal(machine.mistakes?.(after(machine, [draw(0, CROSSED)])).length, 1);
  });

  test('squares can only be shaded where the puzzle has any to shade', () => {
    assert.match(refusal(machine, [{ bank: 'shade', at: dot(0), value: 1 }]), /printed/);
  });
});

test('codes: a letter that is given away cannot be changed', () => {
  const machine = cipherMachine({
    view: { layout: 'text', words: [], names: ['1', '2', '3'], shown: [place<CodeSymbol>(0)] },
    answer: ['C', 'A', 'T'],
    steps: [],
  });
  const write = (n: number, value: string) => ({ bank: 'letter', at: place<CodeSymbol>(n), value }) as const;
  assert.deepEqual(machine.start.letter, ['C', '', '']);
  assert.match(refusal(machine, [write(0, 'X')]), /printed/);
  assert.match(must(machine.hint(after(machine, [write(1, 'X')]))).text, /^2 is not X\./);
});

describe('word search', () => {
  const machine = searchMachine({
    // prettier-ignore
    view: { width: 4, height: 2, theme: 'Pets', words: ['CAT', 'DOG'], letters: Array.from('CATXGODX') },
    answer: [
      { word: 'CAT', cells: [0, 1, 2].map(place<Cell>) },
      { word: 'DOG', cells: [6, 5, 4].map(place<Cell>) },
    ],
  });
  const line = (from: number, to: number) => ({ from: place<Cell>(from), to: place<Cell>(to) });

  test('words count in both directions, but only once and only from the list', () => {
    const cat = after(machine, [line(2, 0)]);
    assert.deepEqual(cat.position, ['CAT']);
    assert.equal(refusal(machine, [line(0, 2)], cat), 'CAT is already marked.');
    assert.equal(refusal(machine, [line(0, 1)]), 'CA is not on the list.');
    assert.ok(machine.isSolved(after(machine, [line(4, 6)], cat)));
  });

  test('a crooked line is bent to the nearest direction', () => {
    const grid = createGrid(5);
    const names = (from: number, to: number): string =>
      cellsOnLine(grid, line(from, to)).map(grid.name).join(' ');
    assert.equal(names(0, 9), 'R1C1 R1C2 R1C3 R1C4 R1C5', 'four across and one down is still across');
    assert.equal(names(0, 19), 'R1C1 R2C2 R3C3 R4C4 R5C5', 'four across and three down is a diagonal');
    assert.equal(names(7, 7), 'R2C3');
  });
});

describe('word maze', () => {
  const grid = createGrid(3);
  const cells = (...numbers: readonly number[]): Cell[] => numbers.map((n) => place<Cell>(n));

  test('dragging adds a square or takes one back, and nothing else', () => {
    const drag = (path: readonly Cell[], to: number) => dragPath(grid, path, place<Cell>(to), 4);
    assert.deepEqual(drag(cells(0, 1), 4), cells(0, 1, 4));
    assert.deepEqual(drag(cells(0, 1, 4), 1), cells(0, 1), 'back');
    assert.deepEqual(drag(cells(0, 1), 8), cells(0, 1), 'too far away');
    assert.deepEqual(drag(cells(0, 1, 4, 3), 6), cells(0, 1, 4, 3), 'long enough');
  });

  test('a press can cut the path back, or start again somewhere else', () => {
    const press = (path: readonly Cell[], to: number) => pressPath(grid, path, place<Cell>(to), 4);
    assert.deepEqual(press(cells(0, 1, 4), 0), cells(0));
    assert.deepEqual(press(cells(0, 1, 4), 4), cells(0, 1));
    assert.deepEqual(press(cells(0, 1), 8), cells(8));
  });

  test('a path that jumps or crosses itself is refused', () => {
    const machine = mazeMachine({
      view: { width: 3, height: 3, theme: 'Pets', length: 4, letters: Array.from('GOAXTXXXX') },
      answer: { word: 'GOAT', cells: cells(0, 1, 2, 5) },
    });
    for (const path of [cells(0, 4), cells(0, 1, 0), cells(0, 1, 2, 5, 8)])
      assert.match(refusal(machine, writePath(path)), /does not fit/);
  });
});

test('spelling: every letter tile counts once', () => {
  assert.deepEqual(usedTiles(['A', 'B', 'A'], 'A'), [true, false, false]);
  assert.deepEqual(usedTiles(['A', 'B', 'A'], 'AA'), [true, false, true]);
  assert.equal(lettersOf("don't 4get"), 'DONTGET');
});

describe('word ladder', () => {
  const content = {
    view: { rungs: ['COLD', null, null, null, 'WARM'] },
    answer: ['COLD', 'CORD', 'CARD', 'WARD', 'WARM'],
  };
  const machine = ladderMachine(content);
  const write = (n: number, value: string) => ({ bank: 'rung', at: place<Rung>(n), value }) as const;

  test('any real words that work are accepted', () => {
    const other = ['CORD', 'WORD', 'WORM'].map((word, i) => write(i + 1, word));
    assert.ok(machine.isSolved(after(machine, other)));
  });

  test('it says what is wrong with a rung', () => {
    const problem = (word: string) => problemWith(content, after(machine, [write(1, word)]), place<Rung>(1));
    assert.equal(problem('CORD'), null);
    assert.equal(problem('CO'), null, 'not finished yet');
    assert.equal(problem('CXLD'), 'not in the word list');
    assert.equal(problem('CARD'), '2 letters changed from the rung above');
  });

  test('hints go on from the words of the player', () => {
    const state = after(machine, [write(1, 'CORD'), write(2, 'WORD')]);
    const { program } = must(machine.hint(state));
    assert.ok(machine.isSolved(after(machine, program, state)), 'WORD is not in its own solution');
  });

  test('a hint says so when the player has run into a dead end', () => {
    const hint = must(machine.hint(after(machine, [write(1, 'BOLD')])));
    assert.ok(hint.isMistake);
    assert.equal(hint.text, 'There is no way from BOLD to WARM in 3 steps. Change BOLD first.');
  });
});

describe('groups', () => {
  const groups = {
    Pets: ['CAT', 'DOG', 'HEN'],
    Metals: ['TIN', 'ZINC', 'GOLD'],
    Trees: ['OAK', 'ELM', 'FIR'],
  };
  const machine = groupsMachine({
    view: { size: 3, words: Object.values(groups).flat() },
    answer: Object.entries(groups).map(([name, words]) => ({ name, words })),
  });

  test('a near miss is still a miss, but the player hears about it', () => {
    const near = machine.run(machine.start, [{ guess: ['CAT', 'DOG', 'TIN'] }]);
    assert.ok(near.ok);
    assert.match(must(near.remark), /^So close/);
    assert.equal(near.state.position.misses, 1);
    assert.equal(refusal(machine, [{ guess: ['CAT', 'CAT', 'DOG'] }]), 'Choose 3 words first.');
  });

  test('the last group is what is left over', () => {
    const state = after(machine, [{ guess: groups.Trees }, { guess: groups.Pets }]);
    assert.deepEqual(state.position.found, ['Trees', 'Pets', 'Metals']);
    assert.ok(machine.isSolved(state));
  });

  test('the first hint tells the name of a group, the second one two of its words', () => {
    const first = must(machine.hint(machine.start));
    assert.equal(first.text, 'One of the groups is “Pets”.');
    const second = must(machine.hint(after(machine, first.program)));
    assert.deepEqual(second.place, ['CAT', 'DOG']);
  });
});

describe('tables', () => {
  // Two houses and one category. Every value is used once.
  const content = {
    view: {
      clues: [{ text: 'The first house is red.' }],
      columns: ['1', '2'],
      rows: [{ label: 'Color', choices: ['red', 'blue'] }],
      once: true,
    },
    answer: [0, 1],
    steps: [],
  } as const;
  const machine = tableMachine(content);
  const [first, second] = [place<Slot>(0), place<Slot>(1)];

  test('presses choose, rule out and clear', () => {
    let state = machine.start;
    const looks = range(3).map(() => {
      state = after(machine, pressChip(state, first, 0), state);
      return chipLook(content, state, first, 0);
    });
    assert.deepEqual(looks, ['chosen', 'out', 'possible']);
  });

  test('what is chosen in one house is out everywhere else', () => {
    const state = after(machine, pressChip(machine.start, first, 0));
    assert.deepEqual(
      [chipLook(content, state, first, 1), chipLook(content, state, second, 0)],
      ['out', 'out'],
    );
    assert.equal(chipLook(content, state, second, 1), 'possible');
  });

  test('nothing is chosen and ruled out at the same time', () => {
    const out = after(machine, ruleOut(machine.start, first, 0));
    assert.match(refusal(machine, [{ bank: 'choice', at: first, value: 0 }], out), /does not fit/);
    assert.equal(machine.mistakes?.(out).length, 1, 'red is what belongs there');
  });
});

test('multiple choice: a wrong pick says so, and the game goes on', () => {
  const options = ['3', '4', '5', '22'].map((html) => ({ html, why: html === '4' ? 'Correct.' : 'No.' }));
  const machine = choiceMachine({
    view: { prompt: '2 + 2?', stage: '', layout: 'text', options },
    answer: 1,
    explain: [],
  });
  const wrong = machine.run(machine.start, pick(place<OptionId>(0)));
  assert.ok(wrong.ok);
  assert.match(must(wrong.remark), /^Not that one/);
  assert.ok(!machine.isSolved(wrong.state));
  assert.ok(machine.isSolved(after(machine, pick(place<OptionId>(1)), wrong.state)));
  // Hints rule options out until only the right one is left. That one is for the player to pick.
  let state = wrong.state;
  for (let hint = must(machine.hint(state)); hint.program.length > 0; hint = must(machine.hint(state)))
    state = after(machine, hint.program, state);
  assert.deepEqual(state.option, ['picked', 'open', 'out', 'out']);
});

describe('sliding tiles', () => {
  const grid = createGrid(3);
  // The gap went from its home at the bottom right to the left and then up.
  const tiles = [1, 2, 3, 4, 0, 6, 7, 5, 8];
  const machine = slideMachine({ view: { size: 3, tiles, trail: [8, 7, 4], best: 2 } });

  test('only a tile next to the gap can move', () => {
    assert.equal(refusal(machine, [place<Cell>(0)]), 'That tile is not next to the gap.');
    assert.ok(machine.isSolved(after(machine, [7, 8].map(place<Cell>))));
  });

  test('pressing a tile further away pushes the whole row', () => {
    const start = [0, 1, 2, 3, 4, 5, 6, 7, 8];
    assert.deepEqual(stepsTo(grid, start, place<Cell>(2)), [1, 2]);
    assert.deepEqual(stepsTo(grid, start, place<Cell>(6)), [3, 6]);
    assert.deepEqual(stepsTo(grid, start, place<Cell>(4)), [], 'not in line with the gap');
  });

  test('hints are the shortest way, also after a detour', () => {
    const lost = after(machine, [place<Cell>(1)]);
    assert.equal(machine.finish(lost).length, 3);
  });
});

test('loopover: a slide and its opposite cancel out', () => {
  const machine = loopoverMachine({ view: { size: 3, tiles: range(9), scramble: [], best: 0 } });
  const right = { line: 'row', index: 0, by: 1 } as const;
  const once = after(machine, [right]);
  assert.deepEqual(once.position.tiles, [2, 0, 1, 3, 4, 5, 6, 7, 8]);
  assert.equal(machine.finish(once).length, 1);
  const back = after(machine, [{ ...right, by: -1 }], once);
  assert.deepEqual([back.position.tiles, back.position.history], [range(9), []]);
  assert.deepEqual(
    after(machine, [right, right, right]).position.tiles,
    range(9),
    'three times is all the way round',
  );
});

test('tower of Hanoi: 2ⁿ - 1 moves, and never a large disc on a small one', () => {
  for (const discs of range(8))
    assert.equal(
      fewestMoves(
        range(discs).map(() => 0),
        2,
      ),
      2 ** discs - 1,
    );
  const machine = hanoiMachine({ view: { pegs: [0, 0, 0], goal: 2, best: 7 } });
  assert.equal(machine.finish(machine.start).length, 7);
  assert.equal(refusal(machine, [{ from: 1, to: 2 }]), 'The middle peg is empty.');
  const twice = [
    { from: 0, to: 2 },
    { from: 0, to: 2 },
  ] as const;
  assert.equal(refusal(machine, twice), 'A larger disc cannot go on a smaller one.');
});

test('water jugs: 4 liters from jugs of 3 and 5 take six moves', () => {
  const machine = jugsMachine({ view: { capacity: [3, 5], target: 4, best: 6 } });
  const solution = machine.finish(machine.start);
  assert.equal(solution.length, 6);
  assert.deepEqual(after(machine, solution).position, [3, 4]);
  // Filling, emptying and pouring over are one and the same instruction.
  const amounts = after(machine, [
    { from: 'tap', to: 1 },
    { from: 1, to: 0 },
    { from: 0, to: 'drain' },
  ]).position;
  assert.deepEqual(amounts, [0, 2]);
  assert.equal(refusal(machine, [{ from: 0, to: 'drain' }]), 'Nothing would flow.');
});

test('river crossing: the wolf, the goat and the cabbage take seven crossings', () => {
  const [wolf, goat, cabbage] = [0, 1, 2];
  const machine = riverMachine({
    view: {
      items: ['wolf', 'goat', 'cabbage'],
      eats: [
        [wolf, goat],
        [goat, cabbage],
      ],
      seats: 1,
      best: 7,
    },
  });
  assert.equal(machine.finish(machine.start).length, 7);
  assert.equal(refusal(machine, [[wolf]]), 'Stop! If you leave now, the goat eats the cabbage.');
  assert.equal(refusal(machine, [[wolf, goat]]), 'The boat only holds 1 passenger.');
  assert.equal(refusal(machine, [[goat], [], [goat]]), 'They are on the other bank.');
});

describe('tangram', async () => {
  const puzzle = await makePuzzle({ id: 'tangram-puzzle', level: 'hard', seed: 'snap' });
  assert.ok(puzzle.board === 'tangram');
  const machine = tangramMachine(puzzle.content);
  const scene = sceneFor(puzzle.content);
  const solution = new Map(machine.finish(machine.start).map((put) => [put.at, put.value]));
  const [first = must(PIECE_IDS[0]), second = first] = solution.keys();

  test('a piece that is dropped close to its place snaps into it', () => {
    const goal = must(solution.get(first));
    const near = { ...goal, x: goal.x + 0.2, y: goal.y - 0.15 };
    const { x, y } = snap(scene, machine.start, first, near);
    assert.ok(Math.hypot(x - goal.x, y - goal.y) < 1e-6);
    const home = homePose(scene, first);
    assert.equal(snap(scene, machine.start, first, home), home, 'in the tray it stays where it is');
  });

  test('two pieces on top of each other are a mistake', () => {
    const goal = must(solution.get(first));
    const state = after(machine, [placePiece(first, goal), placePiece(second, { ...goal, turn: 0 })]);
    const wrong = must(machine.mistakes)(state).map(({ at }) => at);
    assert.ok(wrong.includes(first) && wrong.includes(second));
  });

  test('only the parallelogram can be flipped', () => {
    const flipped = PIECE_IDS.filter((id) => flipPose(id, homePose(scene, id)).flip);
    assert.deepEqual(flipped, [6]);
  });
});

describe('a damaged save never brings back a damaged board', () => {
  const JUNK = [null, -1, 1e9, 1.5, 'nonsense', '__proto__', true, [], {}];
  for (const [board, name] of Object.entries(EXAMPLES)) {
    test(board, async () => {
      const puzzle = await makePuzzle({ id: must(readPuzzleId(name)), level: 'easy', seed: 'damage' });
      withMachine(puzzle, (machine) => {
        const { start, finish, record } = machine;
        const good: unknown = JSON.parse(JSON.stringify(record(after(machine, finish(start)))));
        assert.notEqual(replay(machine, good), null);
        for (const data of [undefined, null, 5, 'text', {}, [null], [{}], [[[]]]])
          assert.equal(replay(machine, data), null);
        // Exchange one thing at a time. Either that is noticed, or what comes back is a proper game all the same.
        for (const { path } of leavesIn(good).slice(0, 40)) {
          for (const junk of JUNK) {
            const state = replay(machine, replaceIn(good, path, junk));
            if (state !== null) assert.deepEqual(replay(machine, record(state)), state);
          }
        }
      });
    });
  }
});
