// Is the brand in one piece? The logo and its colors are in many files, and all of them have to agree.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOARD, GREENS } from '../tools/brand/board.ts';
import { DRAWINGS, colorOf } from '../tools/brand/pictures.ts';
import { ascending, groupsIn, isDifferent, must } from './support/basics.ts';

const fileAt = (name: string): Buffer => readFileSync(new URL(`../${name}`, import.meta.url));
const page = fileAt('index.html').toString();
const manifest = fileAt('public/manifest.webmanifest').toString();

test('the files are what the tool draws: after a change, run node tools/make-brand.ts', () => {
  for (const [name, drawing] of DRAWINGS) assert.equal(fileAt(name).toString(), drawing, name);
});

test('around the page, everything has the green of the table', () => {
  const table = colorOf('table');
  assert.deepEqual(groupsIn(page, /name="theme-color" content="(#\w{6})"/), [table]);
  assert.deepEqual(groupsIn(manifest, /"background_color": "(.*)",\s*"theme_color": "(.*)"/), [table, table]);
});

test('docs/brand.md shows the colors that the page really has', () => {
  const rows = [
    ...fileAt('docs/brand.md')
      .toString()
      .matchAll(/^\| `--([\w-]+)` +\| `(#\w{6})` \| `(#\w{6})` \|/gm),
  ];
  assert.equal(rows.length, 8);
  for (const [, name = '', light, dark] of rows)
    assert.deepEqual([light, dark], [colorOf(name, 'light'), colorOf(name, 'dark')], name);
});

test('every icon is there, in the size that it is said to have', () => {
  const icons = [
    ...manifest.matchAll(/"src": "(?<name>.*\.png)", "sizes": "(?<size>\d+)x/g),
    ...page.matchAll(/href="\/(?<name>.*\.png)" sizes="(?<size>\d+)x/g),
  ].map(({ groups }) => [must(groups?.['name']), Number(groups?.['size'])] as const);
  assert.equal(icons.length, 4);
  for (const [name, size] of [...icons, ['apple-touch-icon.png', 180] as const]) {
    const png = fileAt(`public/${name}`);
    // The width and the height are the first things that a PNG file says about itself.
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size], name);
  }
});

test('the picture of the front page is a real puzzle, and it is solved', () => {
  assert.deepEqual(
    BOARD.map((row) => row.length),
    [10, 10, 10, 10, 10, 10],
  );
  const squares = BOARD.flatMap((row, y) => [...row].map((name, x) => ({ name, x, y })));
  type Square = (typeof squares)[number];
  /** The square of the distance, which is always a whole number. */
  const between = (a: Square, b: Square): number => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

  const shapes = [...new Set(squares.map(({ name }) => name))].map((name) => {
    const own = squares.filter((square) => square.name === name);
    const joined = own.slice(0, 1);
    // A list can grow while we walk through it.
    for (const here of joined)
      joined.push(...own.filter((other) => between(here, other) === 1 && !joined.includes(other)));
    assert.deepEqual([own.length, joined.length], [5, 5], `${name} is five squares in one piece`);
    // Turning or flipping a piece does not change how far each square is from the others. So where that differs, the
    // shapes differ as well.
    const views = own.map((a) =>
      own
        .map((b) => between(a, b))
        .toSorted(ascending)
        .join(),
    );
    return views.toSorted().join(' ');
  });
  assert.ok(shapes.length === 12 && isDifferent(shapes), 'each of the twelve shapes is there once');

  const greenOf = ({ name }: Square): string | undefined =>
    Object.keys(GREENS).find((green) => GREENS[green]?.includes(name));
  for (const a of squares)
    for (const b of squares)
      if (between(a, b) === 1 && a.name !== b.name)
        assert.notEqual(greenOf(a), greenOf(b), `${a.name} and ${b.name} can be told apart`);
});
