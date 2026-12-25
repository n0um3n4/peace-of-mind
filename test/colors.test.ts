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
const INKS = ['ink', 'soft', 'accent', 'amber', 'bad'];
const SURFACES = ['paper', 'card', 'clear', 'clue', 'accent-soft', 'amber-soft', 'bad-soft', ...TINTS];
/** Solid areas go with one ink only. */
const SOLID: Readonly<Record<string, readonly string[]>> = {
  'on-block': ['block', 'block-hinted', 'wood'],
  'on-accent': ['accent', 'bad'],
  'on-tone': TONES,
  paper: ['strong'],
  ink: ['water'],
};
const WITHOUT_TEXT = ['line', 'raster', 'lit', 'river', 'silhouette'];

/** How bright the eye finds a color, from 0 to 1. This and `contrast` are the formulas of the WCAG guidelines. */
function brightness(color: string): number {
  const [red, green, blue] = [1, 3, 5].map((i) => {
    const part = parseInt(color.slice(i, i + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return sum([0.2126 * must(red), 0.7152 * must(green), 0.0722 * must(blue)]);
}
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
