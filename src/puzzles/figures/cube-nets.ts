import { type Table, at } from '../../core/address.ts';
import { FACES, type FaceId, type Net } from '../../drawing/cube.ts';
import {
  type Drawing,
  type Fill,
  type Shape,
  letterInk,
  placeAt,
  project,
  shapeInk,
  svg,
  textBox,
} from '../../drawing/figure.ts';
import { boundsOf } from '../../drawing/polygon.ts';

interface Emblem {
  readonly name: string;
  readonly drawing: Drawing;
}
const shape = (name: string, outline: Shape, fill: Fill = 'none', radius = 26): Emblem => ({
  name,
  drawing: [shapeInk(outline, { radius, fill })],
});
const withDot = ({ name, drawing }: Emblem): Emblem => ({
  name: `${name} with a dot`,
  drawing: [...drawing, shapeInk('circle', { radius: 9, fill: 'solid' })],
});
const letter = (name: string): Emblem => {
  const { width, height } = textBox(1);
  const enlarge = project(letterInk(name).flat(), ([x, y]) => [
    50 + (x - width / 2) * 1.5,
    50 + (y - height / 2) * 1.5,
  ]);
  return { name, drawing: enlarge };
};

/**
 * Symbols that look the same after a quarter turn, so that only their place on the cube matters. They must also stay
 * recognizable on a slanted face: there, a diamond looks like a rectangle and an X like a plus sign.
 */
export const EVEN: readonly Emblem[] = [
  shape('solid circle', 'circle', 'solid'),
  shape('empty circle', 'circle'),
  shape('striped circle', 'circle', 'stripe'),
  withDot(shape('circle', 'circle')),
  shape('solid square', 'square', 'solid', 32),
  shape('empty square', 'square', 'none', 32),
  withDot(shape('square', 'square', 'none', 32)),
  shape('plus sign', 'cross', 'solid'),
];
/** Symbols with a clear top, so that the way they are turned matters too. */
export const TURNED: readonly Emblem[] = [
  ...['4', '7', 'F', 'G', 'J', 'K', 'L', 'P', 'R'].map(letter),
  shape('arrow', 'arrow', 'solid', 32),
  shape('triangle', 'triangle', 'none', 32),
  shape('half circle', 'half circle', 'solid', 30),
];

const CELL = 30;
const MARGIN = 3;
export function drawNet(net: Net, symbols: Table<FaceId, Emblem>, marked?: FaceId): string {
  const { max } = boundsOf(net);
  const squares = FACES.flatMap((id): Drawing => {
    const [x, y] = at(net, id);
    const corner = (dx: number, dy: number) => [MARGIN + (x + dx) * CELL, MARGIN + (y + dy) * CELL] as const;
    const [middleX, middleY] = corner(0.5, 0.5);
    return [
      {
        kind: 'polygon',
        points: [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)],
        fill: 'none',
        ...(id === marked && { look: 'marked' }),
      },
      ...placeAt(at(symbols, id).drawing, middleX, middleY, CELL / 100),
    ];
  });
  return svg(squares, {
    width: (max[0] + 1) * CELL + 2 * MARGIN,
    height: (max[1] + 1) * CELL + 2 * MARGIN,
    className: 'net',
  });
}
