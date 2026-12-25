// The Makefile promises a word for everything. Nobody uses all of them every day, so it would take a while until
// somebody noticed that one is missing or leads nowhere. This notices at once.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import manifest from '../package.json' with { type: 'json' };
import { groupsIn } from './support/basics.ts';

const makefile = readFileSync(new URL('../Makefile', import.meta.url), 'utf8');

test('the Makefile has a word for every script and every tool, and none for one that is gone', () => {
  const scripts = Object.keys(manifest.scripts).map((name) =>
    name === 'test' ? 'npm test' : `npm run ${name}`,
  );
  const tools = readdirSync(new URL('../tools/', import.meta.url))
    .filter((name) => name.startsWith('make-'))
    .map((name) => `node tools/${name}`);
  const used = makefile.match(/\b(?:npm test|npm run [\w:]+|node tools\/[\w-]+\.ts)/g) ?? [];
  // `make check` runs the parts of `npm run check` one by one instead of calling it. The next test compares the two.
  assert.deepEqual([...new Set([...used, 'npm run check'])].toSorted(), [...scripts, ...tools].toSorted());
});

test('make check does the same as npm run check', () => {
  const [parts = ''] = groupsIn(makefile, /^check: (.*) ## /m);
  const commands = parts.split(' ').map((word) => {
    const [command = ''] = groupsIn(makefile, new RegExp(`^${word}:.*\\n\\t(.*)`, 'm'));
    return command;
  });
  assert.equal(commands.join(' && '), manifest.scripts.check);
});

test('make knows that its words are not files', () => {
  // Otherwise it finds the folders `test` and `e2e`, and thinks that there is nothing left to do.
  const words = [...makefile.matchAll(/^([\w-]+):.* ## /gm)].map(([, word = '']) => word);
  const [phony = ''] = groupsIn(makefile.replaceAll('\\\n', ''), /^\.PHONY: (.*)$/m);
  assert.deepEqual(phony.split(/\s+/).toSorted(), words.toSorted());
});
