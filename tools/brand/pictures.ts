// The logo and everything that is made from it, as SVG.
import { readFileSync } from 'node:fs';
import { EYES, type Eye, PIECE } from '../../src/drawing/logo.ts';
import { drawBoard } from './board.ts';
import { drawName } from './name.ts';

const css = readFileSync(new URL('../../src/page/styles/colors.css', import.meta.url), 'utf8');
/** A color as the page has it. There is one list of colors for everything, and that is colors.css. */
export function colorOf(name: string, mode: 'light' | 'dark' = 'light'): string {
  const [, light, dark] = new RegExp(`--${name}: light-dark\\((#\\w{6}), (#\\w{6})\\)`).exec(css) ?? [];
  const color = mode === 'light' ? light : dark;
  if (color === undefined) throw new Error(`colors.css has no --${name}`);
  return color;
}
const [TABLE, LAMP, ON_LAMP] = [colorOf('table'), colorOf('lamp'), colorOf('on-lamp')];

const svg = (box: string, ...parts: readonly string[]): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">\n  ${parts.join('\n  ')}\n</svg>\n`;
const move = (x: number, y: number, scale: number, content: string): string =>
  `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;

/** 20 by 30. */
const drawPiece = (eye: Eye, color: string): string =>
  `<path fill="${color}" d="${PIECE}"/><path fill="none" stroke="${ON_LAMP}" stroke-width="${EYES[eye].pen}" stroke-linecap="round" d="${EYES[eye].path}"/>`;
/** The piece on a table of its own, 32 by 32. Its edges lie on whole numbers, which keeps them sharp when it is small. */
const TILE = `<rect width="32" height="32" rx="7" fill="${TABLE}"/>${move(8, 4, 0.8, drawPiece('closed', LAMP))}`;

const ICON = svg('0 0 32 32', TILE);
/** Phones cut icons into circles and other shapes. So here the green goes all the way, and there is more of it. */
export const FULL_ICON = svg('-3 -3 38 38', `<path fill="${TABLE}" d="M-3 -3h38v38h-38z"/>`, TILE);

/** For the green of the table. */
function drawLogo(): string {
  const name = drawName(colorOf('on-table'));
  return svg(
    `0 0 ${194 + name.width} 216`,
    move(0, 0, 7.2, drawPiece('closed', LAMP)),
    move(194, 183, 1, name.svg),
  );
}
/** For any other background. The yellow piece never leaves the table, so it brings a table of its own. */
function drawLogoWithTile(mode: 'light' | 'dark'): string {
  const name = drawName(colorOf('ink', mode));
  return svg(`0 0 ${304 + name.width} 256`, move(0, 0, 8, TILE), move(304, 203, 1, name.svg));
}
const LOGO = drawLogo();
const BOARD_PICTURE = svg('0 0 100 60', drawBoard(LAMP, ON_LAMP));

/** From five squares to the logo: apart, joined, with an open eye and with a closed one. */
function drawSteps(): string {
  const plain = colorOf('on-table-soft');
  const squares = [
    [0, 0],
    [10, 0],
    [0, 10],
    [10, 10],
    [0, 20],
  ].map(([x, y]) => `<rect x="${x}.5" y="${y}.5" width="9" height="9" rx="2" fill="${plain}"/>`);
  const steps = [
    squares.join(''),
    `<path fill="${plain}" d="${PIECE}"/>`,
    drawPiece('open', plain),
    drawPiece('closed', LAMP),
  ];
  return svg(
    '0 0 170 50',
    `<rect width="170" height="50" rx="6" fill="${TABLE}"/>`,
    ...steps.map((step, i) => move(15 + i * 40, 10, 1, step)),
  );
}

/** Every drawing that is kept as a file, by its place in the project. test/brand.test.ts compares the two. */
export const DRAWINGS: ReadonlyMap<string, string> = new Map([
  ['public/icon.svg', ICON],
  ['public/logo.svg', LOGO],
  ['public/board.svg', BOARD_PICTURE],
  ['docs/brand/logo-on-light.svg', drawLogoWithTile('light')],
  ['docs/brand/logo-on-dark.svg', drawLogoWithTile('dark')],
  ['docs/brand/steps.svg', drawSteps()],
]);

/** The table with everything on it, as a web page, for places that only take a picture. A flat one has no small print. */
export const POSTER = `
  <style>
    body { margin: 0; height: 100vh; box-sizing: border-box; padding: 0 6vw; display: grid; align-items: center;
      grid-template-columns: 1fr 1fr; gap: 6vw; background: ${TABLE}; color: ${colorOf('on-table')};
      font: 700 5.2vw/1.1 system-ui, sans-serif; letter-spacing: -0.02em }
    svg { display: block; width: 100% }
    p { margin: 0.9em 0 0 }
    p + p { color: ${colorOf('on-table-soft')}; font: 400 2.1vw/1.4 system-ui, sans-serif; letter-spacing: 0 }
    @media (max-height: 500px) { p + p { display: none } }
  </style>
  <div>${LOGO}<p>Everything falls into place.</p><p>63 kinds of logic puzzle.<br>No account, no ads, no clock.</p></div>
  ${BOARD_PICTURE}`;
