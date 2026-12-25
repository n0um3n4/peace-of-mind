// Storage is outside our control, so most of this is about what happens when it does not behave.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Cupboard, GAMES_KEPT, createTemporaryCupboard, openMemory } from '../src/game/memory.ts';
import { type SavedGame, type Solved, begin, play } from '../src/game/session.ts';
import { hanoiMachine } from '../src/machines/hanoi.ts';
import { type PuzzleCode, writeCode } from '../src/puzzles/code.ts';
import { upTo } from './support/basics.ts';

const code = (n: number): PuzzleCode => ({ id: 'sudoku', level: 'easy', seed: `s${n}` });
const saved = (n: number): SavedGame => ({ program: [n], hints: 0, isOld: false, isShown: false });

/** `addSolved` only takes a game that has really been solved, so here is one. */
function solvedGame(): Solved<unknown> {
  const machine = hanoiMachine({ view: { pegs: [0], goal: 2, best: 1 } });
  const played = play(machine, begin(machine), machine.finish(machine.start));
  assert.ok(played.ok && played.game.status === 'solved');
  return played.game;
}

/** A cupboard that we can look into. `room` is the number of characters that fit. */
function createCupboard(room = Infinity): Cupboard & { readonly contents: Map<string, string> } {
  const contents = new Map<string, string>();
  return {
    contents,
    getItem: (key) => contents.get(key) ?? null,
    setItem(key, value) {
      const others = [...contents].filter(([name]) => name !== key);
      const used = others.reduce((sum, [name, text]) => sum + name.length + text.length, 0);
      if (used + key.length + value.length > room) throw new Error('QuotaExceededError');
      contents.set(key, value);
    },
    removeItem: (key) => void contents.delete(key),
  };
}

test('a new visitor starts with sensible values', () => {
  const memory = openMemory(createTemporaryCupboard());
  assert.deepEqual(
    [memory.theme(), memory.lastLevel('sudoku'), memory.timesSolved('sudoku')],
    ['auto', 'easy', 0],
  );
  assert.equal(memory.loadGame(code(1)), null);
  assert.deepEqual(memory.unfinished(), []);
});

test('everything is still there on the next visit', () => {
  const cupboard = createTemporaryCupboard();
  const first = openMemory(cupboard);
  first.setTheme('dark');
  first.setLastLevel('akari', 'hard');
  first.addSolved(code(1), solvedGame());
  first.addSolved({ ...code(2), level: 'hard' }, solvedGame());
  first.saveGame(code(1), saved(1), 'playing');

  const second = openMemory(cupboard);
  assert.equal(second.theme(), 'dark');
  assert.deepEqual([second.lastLevel('akari'), second.lastLevel('sudoku')], ['hard', 'easy']);
  assert.equal(second.timesSolved('sudoku'), 2, 'on all levels together');
  assert.deepEqual(second.loadGame(code(1)), saved(1));
});

test('the shelf offers games that are not finished, the latest first', () => {
  const memory = openMemory(createTemporaryCupboard());
  memory.saveGame(code(1), saved(1), 'playing');
  memory.saveGame(code(2), saved(2), 'playing');
  memory.saveGame(code(3), saved(3), 'playing');
  memory.saveGame(code(2), saved(2), 'solved');
  memory.saveGame(code(1), saved(1), 'playing');
  assert.deepEqual(memory.unfinished().map(writeCode), [code(1), code(3)].map(writeCode));
});

test('a puzzle counts as solved until it is started over, and not if the solution was shown', () => {
  const memory = openMemory(createTemporaryCupboard());
  assert.equal(memory.isSolved(code(1)), false, 'never opened');
  memory.saveGame(code(1), saved(1), 'playing');
  assert.equal(memory.isSolved(code(1)), false);
  memory.saveGame(code(1), saved(1), 'solved');
  assert.equal(memory.isSolved(code(1)), true);
  assert.equal(memory.isSolved(code(2)), false, 'another puzzle');
  memory.saveGame(code(1), { ...saved(1), isOld: true }, 'playing');
  assert.equal(memory.isSolved(code(1)), false, 'started over');
  memory.saveGame(code(1), { ...saved(1), isShown: true }, 'shown');
  assert.equal(memory.isSolved(code(1)), false, 'only looked at');
});

describe('running out of room', () => {
  test(`only the latest ${GAMES_KEPT} games are kept`, () => {
    const cupboard = createCupboard();
    const memory = openMemory(cupboard);
    for (const n of upTo(GAMES_KEPT + 5)) memory.saveGame(code(n), saved(n), 'playing');
    assert.equal(memory.unfinished().length, GAMES_KEPT);
    assert.equal(memory.loadGame(code(5)), null);
    assert.deepEqual(memory.loadGame(code(6)), saved(6));
    assert.equal(cupboard.contents.size, GAMES_KEPT + 1, 'nothing is left behind but the list of games');
  });

  test('when storage is full, the oldest games make room for the new one', () => {
    const memory = openMemory(createCupboard(1500));
    memory.setTheme('dark');
    for (const n of upTo(40)) {
      memory.saveGame(code(n), saved(n), 'playing');
      assert.deepEqual(memory.loadGame(code(n)), saved(n), 'the game that is being played is always saved');
    }
    const kept = memory.unfinished();
    assert.ok(kept.length > 3 && kept.length < 40);
    assert.ok(
      kept.every((game) => memory.loadGame(game) !== null),
      'the list only names games that are there',
    );
    assert.equal(memory.theme(), 'dark', 'settings are not thrown away for that');
  });

  test('without any room at all, the game goes on unsaved', () => {
    const memory = openMemory(createCupboard(0));
    memory.setTheme('dark');
    memory.saveGame(code(1), saved(1), 'playing');
    memory.addSolved(code(1), solvedGame());
    assert.deepEqual([memory.theme(), memory.loadGame(code(1))], ['auto', null]);
  });
});

describe('damaged storage', () => {
  const NONSENSE = [
    '',
    '{',
    'null',
    '5',
    '"text"',
    '[]',
    '{}',
    '[null]',
    '[{"id":"sudoku"}]',
    '{"sudoku":"?"}',
  ];

  test('every drawer falls back to its first value, and none affects another', () => {
    const { contents, ...cupboard } = createCupboard();
    const memory = openMemory(cupboard);
    const fill = (): void => {
      memory.setTheme('dark');
      memory.setLastLevel('sudoku', 'hard');
      memory.addSolved(code(1), solvedGame());
      memory.saveGame(code(1), saved(1), 'playing');
    };
    const look = () => [
      memory.theme(),
      memory.lastLevel('sudoku'),
      memory.timesSolved('sudoku'),
      memory.unfinished().length,
      memory.loadGame(code(1)) !== null,
    ];
    const FULL = ['dark', 'hard', 1, 1, true];
    const EMPTY = ['auto', 'easy', 0, 0, false];
    fill();
    assert.deepEqual(look(), FULL);
    const drawers = [...contents.keys()];
    assert.equal(drawers.length, FULL.length);
    for (const drawer of drawers) {
      for (const nonsense of NONSENSE) {
        contents.clear();
        fill();
        contents.set(drawer, nonsense);
        const seen = look();
        assert.equal(seen.filter((value, i) => value !== FULL[i]).length, 1, `${drawer}: ${nonsense}`);
        assert.ok(seen.every((value, i) => value === FULL[i] || value === EMPTY[i]));
      }
    }
  });

  test('puzzles that no longer exist are left out, and the rest is kept', () => {
    const { contents, ...cupboard } = createCupboard();
    contents.set('peace-of-mind:1:solved', '{"sudoku":{"easy":2,"insane":7},"chess":{"easy":1}}');
    contents.set('peace-of-mind:1:levels', '{"chess":"hard","sudoku":"medium","__proto__":"hard"}');
    const memory = openMemory(cupboard);
    assert.deepEqual([memory.timesSolved('sudoku'), memory.lastLevel('sudoku')], [2, 'medium']);
    assert.equal(memory.lastLevel('akari'), 'easy');
  });
});
