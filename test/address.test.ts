import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LEVELS } from '../src/core/level.ts';
import { linkTo, newSeed, readAddress, seedOfTheDay } from '../src/page/address.ts';
import { PUZZLE_IDS } from '../src/puzzles/catalog.ts';
import { readSeed } from '../src/puzzles/code.ts';
import { isDifferent, range } from './support/basics.ts';

test('a link leads back to the puzzle it was made for', () => {
  for (const id of PUZZLE_IDS) {
    for (const level of LEVELS) {
      const seed = newSeed();
      assert.deepEqual(readAddress(linkTo({ id, level, seed })), { page: 'puzzle', id, level, seed });
    }
    assert.deepEqual(readAddress(linkTo({ id })), { page: 'puzzle', id, level: null, seed: null });
  }
});

test('whatever makes no sense leads to the shelf, or to a new puzzle', () => {
  for (const hash of [
    '',
    '#',
    '#/',
    '#/chess',
    '#/__proto__',
    '#/tower-of-hanoi/extra',
    '#/TOWER-OF-HANOI',
    '#/%E0%A4%A',
  ])
    assert.deepEqual(readAddress(hash), { page: 'shelf' }, hash);
  const tower = { page: 'puzzle', id: 'tower-of-hanoi', level: null, seed: null };
  for (const query of [
    '?',
    '?level=insane',
    '?seed=',
    '?seed=<script>',
    `?seed=${'x'.repeat(41)}`,
    '?seed=%00',
  ])
    assert.deepEqual(readAddress(`#/tower-of-hanoi${query}`), tower, query);
});

test('new seeds are short, different and easy to read out', () => {
  const seeds = range(500).map(newSeed);
  assert.ok(seeds.every((seed) => /^[2-9a-z]{7}$/.test(seed) && !/[01ilo]/.test(seed)));
  assert.ok(isDifferent(seeds));
});

test('the seed of the day is the date on the player’s own calendar', () => {
  const seed = seedOfTheDay(new Date(2026, 0, 5, 23, 59));
  assert.equal(seed, '2026-01-05');
  assert.equal(readSeed(seed), seed, 'it works in a link');
});
