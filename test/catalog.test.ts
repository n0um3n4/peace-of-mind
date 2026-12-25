// The list of puzzles.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PUZZLE_IDS, entryOf } from '../src/puzzles/catalog.ts';
import { isDifferent } from './support/basics.ts';

test('every puzzle has its own name, a title and a description', () => {
  assert.ok(isDifferent(PUZZLE_IDS) && isDifferent(PUZZLE_IDS.map((id) => entryOf(id).title)));
  for (const id of PUZZLE_IDS) {
    assert.match(id, /^[a-z]+(-[a-z]+)*$/, 'can be part of an address');
    assert.match(entryOf(id).blurb, /[.?…]$/, id);
  }
});
