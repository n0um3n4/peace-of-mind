import type { OneWord, OneWordDrawing, TwoWordDrawing, TwoWords } from '../../data/rebuses.ts';
import type { Markup } from '../../machines/content.ts';

/** One way to draw words, how it reads, and how to describe it. */
interface Drawing<Words> {
  readonly draw: (words: Words) => Markup;
  readonly say: (words: Words) => string;
  readonly describe: (words: Words) => string;
}

const label = (text: string, x: number, y: number, size: number, turn = 0): Markup =>
  `<text x="${x}" y="${y}" font-size="${size.toFixed(1)}" text-anchor="middle" dominant-baseline="central"${turn === 0 ? '' : ` transform="rotate(${turn} ${x} ${y})"`}>${text.toUpperCase()}</text>`;
/** Shrinks long words so that they always fit the width they are given. */
const fit = (text: string, width: number, most: number): number =>
  Math.min(most, width / (text.length * 0.68));
const inHalves = (text: string): readonly [string, string] => {
  const middle = Math.ceil(text.length / 2);
  return [text.slice(0, middle), text.slice(middle)];
};

export const ONE_WORD: Readonly<Record<OneWordDrawing, Drawing<OneWord>>> = {
  big: {
    draw: ({ word }) => label(word, 100, 62, fit(word, 190, 78)),
    say: ({ word }) => `big ${word}`,
    describe: ({ word }) => `“${word}” in huge letters`,
  },
  small: {
    draw: ({ word }) => label(word, 100, 62, 8),
    say: ({ word }) => `small ${word}`,
    describe: ({ word }) => `“${word}” in tiny letters`,
  },
  double: {
    draw: ({ word }) => [38, 86].map((y) => label(word, 100, y, fit(word, 150, 32))).join(''),
    say: ({ word }) => `double ${word}`,
    describe: ({ word }) => `“${word}” twice`,
  },
  split: {
    draw({ word }) {
      const [left, right] = inHalves(word);
      const size = fit(word, 130, 34);
      return label(left, 48, 54, size, -6) + label(right, 152, 70, size, 6);
    },
    say: ({ word }) => `split ${word}`,
    describe: ({ word }) => `“${word}” broken into two pieces`,
  },
  up: {
    draw: ({ word }) => label(word, 100, 62, fit(word, 110, 30), -90),
    say: ({ word }) => `${word} up`,
    describe: ({ word }) => `“${word}” climbing from bottom to top`,
  },
  down: {
    draw({ word }) {
      const step = 104 / word.length;
      const yOf = (i: number): number => 62 + (i - (word.length - 1) / 2) * step;
      return [...word].map((letter, i) => label(letter, 100, yOf(i), Math.min(26, step))).join('');
    },
    say: ({ word }) => `${word} down`,
    describe: ({ word }) => `“${word}” running from top to bottom`,
  },
  back: {
    draw: ({ word }) => label([...word].toReversed().join(''), 100, 62, fit(word, 150, 40)),
    say: ({ word }) => `${word} back`,
    describe: ({ word }) => `“${word}” backwards`,
  },
  top: {
    draw: ({ word }) => label(word, 100, 15, fit(word, 120, 20)),
    say: ({ word }) => `top ${word}`,
    describe: ({ word }) => `“${word}” at the very top of the frame`,
  },
  bottom: {
    draw: ({ word }) => label(word, 100, 110, fit(word, 120, 20)),
    say: ({ word }) => `bottom ${word}`,
    describe: ({ word }) => `“${word}” at the very bottom of the frame`,
  },
};

const oneAbove = (upper: string, lower: string): Markup =>
  label(upper, 100, 38, fit(upper, 170, 34)) + label(lower, 100, 88, fit(lower, 170, 34));
/** All four look different, so none can be mistaken for another. */
export const TWO_WORDS: Readonly<Record<TwoWordDrawing, Drawing<TwoWords>>> = {
  over: {
    draw: ({ a, b }) => oneAbove(a, b),
    say: ({ a, bWords }) => `${a} over ${bWords}`,
    describe: ({ a, b }) => `“${a}” above “${b}”`,
  },
  under: {
    draw: ({ a, b }) => oneAbove(b, a),
    say: ({ a, bWords }) => `${a} under ${bWords}`,
    describe: ({ a, b }) => `“${a}” below “${b}”`,
  },
  in: {
    draw({ a, b }) {
      const [left, right] = inHalves(b);
      const size = fit(b, 110, 32);
      return label(left, 36, 62, size) + label(a, 100, 62, fit(a, 56, 15)) + label(right, 164, 62, size);
    },
    say: ({ a, bWords }) => `${a} in ${bWords}`,
    describe: ({ a, b }) => `“${a}” in the middle of “${b}”`,
  },
  beside: {
    draw: ({ a, b }) => label(a, 52, 62, fit(a, 90, 26)) + label(b, 150, 62, fit(b, 90, 26)),
    say: ({ a, bWords }) => `${a} beside ${bWords}`,
    describe: ({ a, b }) => `“${a}” next to “${b}”`,
  },
};

export const frame = (inner: Markup): Markup =>
  `<svg class="figure rebus" viewBox="0 0 200 124" role="img" aria-label="Picture puzzle made of words"><rect x="1.5" y="1.5" width="197" height="121" rx="8"/>${inner}</svg>`;
