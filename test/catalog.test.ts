// The list of puzzles, and the promise behind every link: the same code always gives the same puzzle.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { LEVELS } from '../src/core/level.ts';
import { PUZZLE_IDS, entryOf } from '../src/puzzles/catalog.ts';
import { makePuzzle } from '../src/puzzles/make.ts';
import { isDifferent } from './support/basics.ts';

test('every puzzle has its own name, a title and a description', () => {
  assert.ok(isDifferent(PUZZLE_IDS) && isDifferent(PUZZLE_IDS.map((id) => entryOf(id).title)));
  for (const id of PUZZLE_IDS) {
    assert.match(id, /^[a-z]+(-[a-z]+)*$/, 'can be part of an address');
    assert.match(entryOf(id).blurb, /[.?…]$/, id);
  }
});

test('texts that mention the number of puzzles are up to date', () => {
  const mentions = (name: string): boolean =>
    readFileSync(new URL(`../${name}`, import.meta.url), 'utf8').includes(
      `${PUZZLE_IDS.length} kinds of logic puzzle`,
    );
  const names = [
    'README.md',
    'docs/brand.md',
    'index.html',
    'package.json',
    'public/manifest.webmanifest',
    'tools/brand/pictures.ts',
  ];
  assert.deepEqual(
    names.filter((name) => !mentions(name)),
    [],
  );
});

/**
 * People share links, so a code has to go on giving the same puzzle. golden.json has a fingerprint of one puzzle for
 * every kind and level. If a change to a generator is meant to give other puzzles, say so in CHANGELOG.md, because old
 * links will lead somewhere else from then on, and take new fingerprints:
 *
 *   UPDATE_GOLDEN=1 npm test
 */
const GOLDEN = new URL('golden.json', import.meta.url);

test('old links still lead to the same puzzles', async () => {
  const lines: string[] = [];
  for (const id of PUZZLE_IDS) {
    const prints: string[] = [];
    for (const level of LEVELS) {
      const { content } = await makePuzzle({ id, level, seed: 'golden' });
      const answer = 'answer' in content ? content.answer : null;
      // How a reason is worded does not matter. The puzzle and its answer do.
      const text = JSON.stringify({ view: content.view, answer }, (key, value: unknown) =>
        key === 'why' ? undefined : value,
      );
      prints.push(createHash('sha256').update(text).digest('hex').slice(0, 12));
    }
    lines.push(`  ${JSON.stringify(id)}: ${JSON.stringify(prints).replaceAll(',', ', ')}`);
  }
  const now = `{\n${lines.join(',\n')}\n}\n`;
  if (process.env['UPDATE_GOLDEN'] !== undefined) writeFileSync(GOLDEN, now);
  // As text, line by line, so that a failure names the puzzles that have changed.
  assert.deepEqual(now.split('\n'), readFileSync(GOLDEN, 'utf8').split('\n'));
});
