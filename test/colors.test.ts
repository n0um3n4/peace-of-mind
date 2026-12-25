// Can everything be read? Every ink has to stand out from every surface, in light and in dark.
//
// axe, which looks for such problems in the finished page (e2e/accessibility.spec.ts), is not enough here. It skips
// single characters and everything that lies under a drawing, and that is most of a puzzle.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ascending, must, range, sum } from './support/basics.ts';

const css = readFileSync(new URL('../src/page/styles/colors.css', import.meta.url), 'utf8');
/** Every color as it is in light and in dark. `--tone` and `--tint` have one value per class, such as `.tone-3`. */
const COLORS = new Map<string, readonly [light: string, dark: string]>();
for (const [, selector = '', rules = ''] of css.matchAll(/^([^\s{]+) \{([^}]*)\}/gm))
  for (const [, name = '', light = '', dark = ''] of rules.matchAll(
    /--([\w-]+): light-dark\((#\w{6}), (#\w{6})\)/g,
  ))
    COLORS.set(selector.startsWith('.') ? selector.slice(1) : name, [light, dark]);

const TONES = range(10).map((n) => `tone-${n}`);
const TINTS = range(6).map((n) => `tint-${n}`);
const INKS = ['ink', 'soft', 'accent', 'pen', 'amber', 'bad'];
const SOFT = ['accent-soft', 'pen-soft', 'amber-soft', 'bad-soft'];
const SURFACES = ['paper', 'card', 'clear', 'clue', ...SOFT, ...TINTS];
/** Solid areas go with one ink only. */
const SOLID: Readonly<Record<string, readonly string[]>> = {
  'on-block': ['block', 'block-hinted', 'wood'],
  'on-accent': ['accent', 'bad'],
  'on-pen': ['pen'],
  'on-tone': TONES,
  'on-table': ['table'],
  'on-table-soft': ['table'],
  'on-lamp': ['lamp', 'on-table-soft'],
  paper: ['strong'],
  ink: ['water'],
};
const WITHOUT_TEXT = ['line', 'table-line', 'raster', 'lit', 'river', 'silhouette'];

/** How much red, green and blue light a color is made of, from 0 to 1. */
const lightOf = (color: string): number[] =>
  [1, 3, 5].map((i) => {
    const part = parseInt(color.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
type Rows = readonly (readonly number[])[];
const mix = (rows: Rows, light: readonly number[]): number[] =>
  rows.map((row) => sum(row.map((share, i) => share * must(light[i]))));

/** How bright the eye finds a color, from 0 to 1. This and `contrast` are the formulas of the WCAG guidelines. */
const brightness = (color: string): number => must(mix([[0.2126, 0.7152, 0.0722]], lightOf(color))[0]);
function contrast(a: string, b: string): number {
  const [darker, brighter] = [brightness(a), brightness(b)].toSorted(ascending);
  return (must(brighter) + 0.05) / (must(darker) + 0.05);
}
/** The pairs that are closer to each other than they may be. */
function tooClose(names: readonly string[], others: readonly string[], least: number): string[] {
  return names.flatMap((name) =>
    others.flatMap((other) =>
      (['light', 'dark'] as const).flatMap((mode, i) => {
        const ratio = contrast(must(COLORS.get(name)?.[i]), must(COLORS.get(other)?.[i]));
        return ratio < least ? [`${name} on ${other}, ${mode}: ${ratio.toFixed(2)}`] : [];
      }),
    ),
  );
}

test('text can be read wherever it stands', () => {
  assert.deepEqual(tooClose(INKS, SURFACES, 4.5), []);
  for (const [ink, areas] of Object.entries(SOLID)) assert.deepEqual(tooClose([ink], areas, 4.5), []);
});

test('lines and shapes stand out from the board', () => {
  assert.deepEqual(tooClose([...TONES, 'strong'], ['paper', 'card', 'clear'], 3), []);
});

/**
 * About one man in twelve has trouble telling red from green. This is what reaches the eyes of those who cannot see
 * red light, or green light, at all (Machado, Oliveira and Fernandes, 2009).
 */
const EYES: Readonly<Record<string, Rows>> = {
  'without red': [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  'without green': [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
};
/** The color space OKLab, by Björn Ottosson. The distance between two of its points is how different they look. */
const lookOf = (light: readonly number[]): number[] => {
  const cones = mix(
    [
      [0.4122214708, 0.5363325363, 0.0514459929],
      [0.2119034982, 0.6806995451, 0.1073969566],
      [0.0883024619, 0.2817188376, 0.6299787005],
    ],
    light.map((part) => Math.max(0, part)),
  );
  return mix(
    [
      [0.2104542553, 0.793617785, -0.0040720468],
      [1.9779984951, -2.428592205, 0.4505937099],
      [0.0259040371, 0.7827717662, -0.808675766],
    ],
    cones.map(Math.cbrt),
  );
};

test('what the player writes looks different from mistakes and from print, for every eye', () => {
  const alike = Object.entries(EYES).flatMap(([eyes, rows]) =>
    ['bad', 'ink'].flatMap((other) =>
      (['light', 'dark'] as const).flatMap((mode, i) => {
        const [mine, theirs] = ['pen', other].map((name) =>
          lookOf(mix(rows, lightOf(must(COLORS.get(name)?.[i])))),
        );
        const distance = Math.hypot(...must(mine).map((value, n) => value - must(theirs?.[n])));
        return distance < 0.14 ? [`pen and ${other}, ${mode}, ${eyes}: ${distance.toFixed(2)}`] : [];
      }),
    ),
  );
  assert.deepEqual(alike, []);
});

test('every color has a purpose, and with it a rule', () => {
  const known = [
    ...INKS,
    ...SURFACES,
    ...Object.keys(SOLID),
    ...Object.values(SOLID).flat(),
    ...WITHOUT_TEXT,
  ];
  assert.deepEqual([...COLORS.keys()].toSorted(), [...new Set(known)].toSorted());
});
