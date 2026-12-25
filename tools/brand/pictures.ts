// The logo and everything that is made from it, as SVG.
import { readFileSync } from 'node:fs';
import { EYES, type Eye, PIECE } from '../../src/drawing/logo.ts';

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

/** Every drawing that is kept as a file, by its place in the project. test/brand.test.ts compares the two. */
export const DRAWINGS: ReadonlyMap<string, string> = new Map([['public/icon.svg', ICON]]);
