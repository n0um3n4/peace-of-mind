// The plan of the program, checked against what its files really import.
//
//   core ◂── logic, drawing, data ◂── machines ◂── puzzles ◂── game ◂── page
//                                                     ▴────── worker
//
// Everything points to the left. So the rules of a puzzle can be read, tested and changed without knowing how they
// are drawn, and the page cannot make a puzzle by itself: it has to ask the worker.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { posix } from 'node:path';
import { describe, test } from 'node:test';
import { must } from './support/basics.ts';

/**
 * What each folder may use from the others. A folder stands for everything in it, a file only for itself. With "type"
 * in front, just its types may be used, which leaves nothing behind in the finished program.
 */
const PLAN: Readonly<Record<string, readonly string[]>> = {
  core: [],
  data: ['core'],
  drawing: ['core'],
  logic: ['core'],
  // Playing a puzzle takes no solver.
  machines: ['core', 'data/dictionary.ts', 'drawing/polygon.ts', 'logic/options.ts', 'type logic/proof.ts'],
  puzzles: ['core', 'data', 'drawing', 'logic', 'machines'],
  // A game knows what a machine is, but not a single one of them.
  game: ['core', 'machines/machine.ts', 'puzzles/catalog.ts', 'puzzles/code.ts'],
  worker: ['puzzles/code.ts', 'puzzles/make.ts'],
  page: [
    'core',
    'drawing/logo.ts',
    'drawing/polygon.ts',
    'game',
    'logic/options.ts',
    'machines',
    'puzzles/catalog.ts',
    'puzzles/code.ts',
    'type puzzles/make.ts',
    'worker/generate.ts',
  ],
};

const ROOT = new URL('../', import.meta.url);
const read = (file: string): string => readFileSync(new URL(file, ROOT), 'utf8');
const files = readdirSync(new URL('src/', ROOT), { recursive: true, encoding: 'utf8' })
  .map((name) => name.replaceAll('\\', '/'))
  .filter((name) => name.endsWith('.ts'));

interface Import {
  readonly from: string;
  readonly to: string;
  readonly isType: boolean;
}
const IMPORTS = [
  /^(?:import|export) (?<type>type )?(?:[^'";]* from )?'(?<path>[^']+)'/gm,
  /\bimport\('(?<path>[^']+)'\)/g,
  /\bnew URL\('(?<path>[^']+)', import\.meta\.url\)/g,
];
const importsOf = (from: string): Import[] =>
  IMPORTS.flatMap((pattern) => [...read(`src/${from}`).matchAll(pattern)]).map(({ groups }) => {
    const path = must(groups?.['path']);
    // Anything that is not one of our own files keeps its name, so that it stands out.
    const to = path.startsWith('.') ? posix.join(posix.dirname(from), path) : path;
    return { from, to, isType: groups?.['type'] !== undefined };
  });
const imports = files.flatMap(importsOf);
const folderOf = (file: string): string => must(file.split('/')[0]);

test('the imports were found', () => {
  assert.ok(files.length > 150 && imports.length > 500, `${imports.length} imports in ${files.length} files`);
  assert.deepEqual([...new Set(files.map(folderOf))].toSorted(), Object.keys(PLAN).toSorted());
});

test('every import follows the plan', () => {
  const isPlanned = ({ from, to, isType }: Import): boolean => {
    const [here, there] = [folderOf(from), folderOf(to)];
    const allowed = must(PLAN[here]);
    return (
      here === there ||
      allowed.includes(there) ||
      allowed.includes(to) ||
      (isType && allowed.includes(`type ${to}`))
    );
  };
  assert.deepEqual(
    imports.filter((entry) => !isPlanned(entry)).map(({ from, to }) => `${from} uses ${to}`),
    [],
  );
});

test('the plan allows nothing that nobody needs', () => {
  const unused = Object.entries(PLAN).flatMap(([folder, allowed]) =>
    allowed
      .filter((entry) => {
        const name = entry.replace('type ', '');
        return !imports.some(({ from, to }) => folderOf(from) === folder && `${to}/`.startsWith(`${name}/`));
      })
      .map((entry) => `${folder}: ${entry}`),
  );
  assert.deepEqual(unused, []);
});

test('every file is used', () => {
  const used = new Set(['page/main.ts', 'worker/offline.ts']);
  // A set can grow while we walk through it.
  for (const file of used) for (const { to } of importsOf(file)) used.add(to);
  assert.deepEqual(
    files.filter((file) => !used.has(file)),
    [],
  );
});

describe('what the README promises', () => {
  test('nothing but our own code runs in the browser', () => {
    assert.ok(!read('package.json').includes('"dependencies"'), 'packages are only used for development');
  });

  test('the program does not know the address of any other computer', () => {
    // This one is not an address. It is the name of the SVG language, and nothing is ever loaded from it.
    const SVG = 'http://www.w3.org/2000/svg';
    const styles = readdirSync(new URL('src/page/styles/', ROOT)).map((name) => `src/page/styles/${name}`);
    for (const file of [...files.map((name) => `src/${name}`), ...styles, 'index.html'])
      assert.doesNotMatch(read(file).replaceAll(SVG, ''), /\w:\/\/|url\(\s*['"]?\/\//, file);
  });
});
