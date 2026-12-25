// The name, as it is drawn in the logo.
//
// The page brings no fonts of its own. It uses the one that the reader's computer already has, so text looks a little
// different everywhere. The name should not. That is why it is drawn, letter by letter, with one round pen.

/** How thick the pen is. The paths below are the way of its middle, so every edge is half a pen further out. */
const PEN = 24;

interface Letter {
  readonly width: number;
  readonly path: string;
}
/** Letters stand on the line y = 0. Small ones are 100 high, tall ones 150. */
const LETTERS = {
  P: { width: 102, path: 'M12 -12V-138H52A38 38 0 0 1 52 -62H12' },
  M: { width: 120, path: 'M12 -12V-138L60 -60L108 -138V-12' },
  a: { width: 100, path: 'M88 -50A38 38 0 1 0 12 -50A38 38 0 1 0 88 -50M88 -88V-12' },
  c: { width: 87, path: 'M74.5 -79A38 38 0 1 0 74.5 -21' },
  d: { width: 100, path: 'M88 -50A38 38 0 1 0 12 -50A38 38 0 1 0 88 -50M88 -138V-12' },
  e: { width: 100, path: 'M12 -52H88A38 38 0 1 0 71 -18' },
  f: { width: 68, path: 'M30 -12V-110A28 28 0 0 1 58 -138M12 -86H54' },
  i: { width: 24, path: 'M12 -88V-12M12 -136v.01' },
  n: { width: 92, path: 'M12 -88V-12M12 -54A34 34 0 0 1 80 -54V-12' },
  o: { width: 100, path: 'M88 -50A38 38 0 1 0 12 -50A38 38 0 1 0 88 -50' },
} satisfies Readonly<Record<string, Letter>>;

/** Each letter, and how far it stands from the one before. Round letters stand closer, so that it looks the same. */
const NAME: readonly (readonly [letter: keyof typeof LETTERS, gap: number])[] = [
  ['P', 0],
  ['e', 4],
  ['a', 8],
  ['c', 15],
  ['e', 7],
  ['o', 46],
  ['f', 9],
  ['M', 46],
  ['i', 24],
  ['n', 24],
  ['d', 17],
];

/** The name in one color. Its lower left corner is at 0, 0. */
export function drawName(color: string): { readonly svg: string; readonly width: number } {
  let width = 0;
  const letters = NAME.map(([name, gap]) => {
    const [letter, left] = [LETTERS[name], width + gap];
    width = left + letter.width;
    return `<path transform="translate(${left})" d="${letter.path}"/>`;
  });
  const pen = `fill="none" stroke="${color}" stroke-width="${PEN}" stroke-linecap="round" stroke-linejoin="round"`;
  return { svg: `<g ${pen}>${letters.join('')}</g>`, width };
}
