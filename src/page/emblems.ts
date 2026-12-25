// A sign for every family of puzzles. Each one shows something on the green table, like the logo, and one part of it is
// yellow: that is the part you have to find.
import type { FAMILIES } from '../puzzles/catalog.ts';
import { svgEl } from './dom.ts';

export type FamilyId = (typeof FAMILIES)[number]['id'];
/** Shapes are filled. Lines are drawn with a round pen. */
type Look = 'shape' | 'faint shape' | 'yellow shape' | 'line' | 'yellow line';

/** In a square of 40 by 40. What comes later lies on top. */
const EMBLEMS: Readonly<Record<FamilyId, readonly (readonly [look: Look, path: string])[]>> = {
  numbers: [
    ['line', 'M8.5 16.5l3-3v13M17 16.2a3.2 3.2 0 0 1 6.2 1c0 3-6.4 5.5-6.4 9.3h6.7'],
    ['yellow line', 'M28.3 14.2a3.1 3.1 0 1 1 2.2 5.6a3.3 3.3 0 1 1-2.7 5.5'],
  ],
  shading: [
    ['shape', 'M16.5 8h7v7h-7zM25 8h7v7h-7zM8 16.5h7v7h-7zM8 25h7v7h-7zM25 25h7v7h-7z'],
    ['faint shape', 'M8 8h7v7h-7zM25 16.5h7v7h-7zM16.5 25h7v7h-7z'],
    ['yellow shape', 'M16.5 16.5h7v7h-7z'],
  ],
  loops: [
    ['line', 'M30 13V17a3 3 0 0 1-3 3H23a3 3 0 0 0-3 3V27a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3'],
    ['yellow line', 'M13 10H27a3 3 0 0 1 3 3'],
  ],
  words: [
    ['line', 'M11 30l9-20l9 20'],
    ['yellow line', 'M14.8 23.5h10.4'],
  ],
  reasoning: [
    ['yellow shape', 'M20 12.8a8.5 8.5 0 0 1 0 14.4a8.5 8.5 0 0 1 0-14.4z'],
    ['line', 'M23.5 20a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0M33.5 20a8.5 8.5 0 1 1-17 0a8.5 8.5 0 1 1 17 0'],
  ],
  figures: [
    ['shape', 'M8.5 23h9v9h-9zM31.8 27.5a4.9 4.9 0 1 1-9.8 0a4.9 4.9 0 1 1 9.8 0'],
    ['yellow shape', 'M20 7.5l6.2 10.5h-12.4z'],
  ],
  tiles: [
    ['shape', 'M8 8h11v11h-11zM8 21h11v11h-11zM21 21h11v11h-11z'],
    ['yellow shape', 'M24 5h11v11h-11z'],
  ],
};

export const createEmblem = (family: FamilyId): SVGSVGElement =>
  svgEl(
    'svg',
    { class: 'emblem', viewBox: '0 0 40 40', 'aria-hidden': true },
    EMBLEMS[family].map(([look, path]) => svgEl('path', { class: look, d: path })),
  );
