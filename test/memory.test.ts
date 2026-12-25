// Storage is outside our control, so most of this is about what happens when it does not behave.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type Cupboard, createTemporaryCupboard, openMemory } from '../src/game/memory.ts';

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
  };
}

test('a new visitor starts with sensible values', () => {
  const memory = openMemory(createTemporaryCupboard());
  assert.deepEqual([memory.theme(), memory.lastLevel('sudoku')], ['auto', 'easy']);
});

test('everything is still there on the next visit', () => {
  const cupboard = createTemporaryCupboard();
  const first = openMemory(cupboard);
  first.setTheme('dark');
  first.setLastLevel('tower-of-hanoi', 'hard');

  const second = openMemory(cupboard);
  assert.equal(second.theme(), 'dark');
  assert.deepEqual([second.lastLevel('tower-of-hanoi'), second.lastLevel('sudoku')], ['hard', 'easy']);
});

test('without any room at all, the game goes on unsaved', () => {
  const memory = openMemory(createCupboard(0));
  memory.setTheme('dark');
  assert.equal(memory.theme(), 'auto');
});

describe('damaged storage', () => {
  const NONSENSE = ['', '{', 'null', '5', '"text"', '[]', '{}', '[null]', '{"sudoku":"?"}'];

  test('every drawer falls back to its first value, and none affects another', () => {
    const { contents, ...cupboard } = createCupboard();
    const memory = openMemory(cupboard);
    const fill = (): void => {
      memory.setTheme('dark');
      memory.setLastLevel('sudoku', 'hard');
    };
    const look = () => [memory.theme(), memory.lastLevel('sudoku')];
    const FULL = ['dark', 'hard'];
    const EMPTY = ['auto', 'easy'];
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
    contents.set('peace-of-mind:1:levels', '{"chess":"hard","sudoku":"medium","__proto__":"hard"}');
    const memory = openMemory(cupboard);
    assert.deepEqual([memory.lastLevel('sudoku'), memory.lastLevel('tower-of-hanoi')], ['medium', 'easy']);
  });
});
