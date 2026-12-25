// The picture on the front page: a puzzle in which everything has fallen into place.
//
// Five squares can be joined in twelve different ways. These shapes are called pentominoes, and each has the name of
// the letter that it looks like. All twelve together fill a board of 10 by 6, and there are 2339 ways to do it. In
// this one, the P stands upright in the middle of the others. test/brand.test.ts makes sure that it is a real solution.
import { at } from '../../src/core/address.ts';
import { EYES } from '../../src/drawing/logo.ts';
import { type Point, type Polygon, mergedOutline, moveBy } from '../../src/drawing/polygon.ts';

export const BOARD: readonly string[] = [
  'LLWWIIIIIZ',
  'LYNWWPPZZZ',
  'LYNNWPPZFF',
  'LYYNTPXFFV',
  'UYUNTXXXFV',
  'UUUTTTXVVV',
];
/** Shades of green, and the pieces that have them. Pieces that touch differ, so each can be told from the next. */
export const GREENS: Readonly<Record<string, string>> = {
  '#175a48': 'LNXZ',
  '#1e6b55': 'FUW',
  '#287c64': 'ITVY',
};
export const squaresOf = (piece: string): Point[] =>
  BOARD.flatMap((row, y) => [...row].flatMap((name, x): Point[] => (name === piece ? [[x, y]] : [])));

/** The same measures as in src/drawing/logo.ts: a square is 10 wide. Half of the gap belongs to either side. */
const [SIZE, HALF_GAP, OUTER, INNER] = [10, 0.35, 3, 1.8];
const SQUARE: Polygon = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];
const rounded = (value: number): number => Number(value.toFixed(2));

/** The way around a piece, clockwise, a little inside of its true border and with rounded corners. */
function pathAround(squares: readonly Point[]): string {
  const points = at(mergedOutline(squares.map(([x, y]) => moveBy(SQUARE, x, y))), 0);
  const parts = points.map(([x, y], i) => {
    const [[fromX, fromY], [toX, toY]] = [
      at(points, (i || points.length) - 1),
      at(points, (i + 1) % points.length),
    ];
    const [inX, inY, outX, outY] = [x - fromX, y - fromY, toX - x, toY - y];
    const turn = inX * outY - inY * outX;
    if (turn === 0) return ''; // straight on
    // Walking clockwise, the inside is on the right.
    const [cornerX, cornerY] = [x * SIZE - (inY + outY) * HALF_GAP, y * SIZE + (inX + outX) * HALF_GAP];
    const radius = turn > 0 ? OUTER : INNER;
    const [startX, startY] = [cornerX - inX * radius, cornerY - inY * radius].map(rounded);
    const [endX, endY] = [cornerX + outX * radius, cornerY + outY * radius].map(rounded);
    return `L${startX} ${startY}A${radius} ${radius} 0 0 ${turn > 0 ? 1 : 0} ${endX} ${endY}`;
  });
  return `${parts.join('').replace('L', 'M')}Z`;
}

/** The whole board, 100 by 60. */
export function drawBoard(lamp: string, eye: string): string {
  const piece = (name: string, color: string): string =>
    `<path fill="${color}" d="${pathAround(squaresOf(name))}"/>`;
  const others = Object.entries(GREENS).flatMap(([green, names]) =>
    [...names].map((name) => piece(name, green)),
  );
  const [x, y] = at(squaresOf('P'), 0);
  const { path, pen } = EYES.closed;
  const closed = `<path transform="translate(${x * SIZE} ${y * SIZE})" d="${path}" fill="none" stroke="${eye}" stroke-width="${pen}" stroke-linecap="round"/>`;
  return [...others, piece('P', lamp), closed].join('');
}
