// Is the brand in one piece? The logo and its colors are in many files, and all of them have to agree.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DRAWINGS, colorOf } from '../tools/brand/pictures.ts';
import { groupsIn, must } from './support/basics.ts';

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
