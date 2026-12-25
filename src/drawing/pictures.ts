// Pictures for the sliding puzzle, drawn by code. Each scene is a function of the random generator, so a seed fixes
// the colors, positions and details, and no two boards look quite the same.
//
// Every scene fills a square of 300 x 300 and returns the inside of an SVG.
import { range } from '../core/address.ts';
import type { Rng } from '../core/random.ts';

type Scene = (rng: Rng) => string;

/** One digit after the point is plenty, and keeps the text short. */
const n = (value: number): number => Math.round(value * 10) / 10;
const circle = (x: number, y: number, radius: number, fill: string, extra = ''): string =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(radius)}" fill="${fill}"${extra}/>`;
const oval = (x: number, y: number, rx: number, ry: number, fill: string, extra = ''): string =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${extra}/>`;
const rect = (x: number, y: number, width: number, height: number, fill: string): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" fill="${fill}"/>`;
const path = (d: string, fill: string, extra = ''): string => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d: string, color: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
/** Draw something several times. */
const many = (count: number, draw: (i: number) => string): string => range(count).map(draw).join('');

/** Bands of color from top to bottom, so that even empty tiles can be told apart. */
const sky = (colors: readonly string[], bottom = 300): string =>
  colors
    .map((color, i) => rect(0, (bottom / colors.length) * i, 300, bottom / colors.length + 1, color))
    .join('');
const DAWN = ['#fbd5b5', '#f9c49a', '#f4ab86', '#e98f7c'];
const DAY = ['#8fc7e8', '#a6d4ee', '#bfe1f3', '#d9eef7'];
const DUSK = ['#2f3e6b', '#54508a', '#8a5f93', '#c9788a'];
const NIGHT = ['#12193a', '#1a2450', '#243066', '#30407c'];

const hills: Scene = (rng) => {
  const [far, middle, near] = rng.pick([
    ['#8fb56a', '#6d9a50', '#4c7a3b'],
    ['#c9b458', '#a99240', '#7d6d2d'],
    ['#7fb39a', '#5a957b', '#3b7159'],
  ]);
  const trees = many(9, () => {
    const [x, y, size] = [rng.between(8, 292), rng.between(205, 280), rng.between(14, 26)];
    const crown = `M${x - size * 0.55} ${y} L${x} ${n(y - size * 1.5)} L${n(x + size * 0.55)} ${y}Z`;
    return (
      rect(x - 2, y, 4, size * 0.5, '#5b4031') + path(crown, rng.pick(['#2f5d3a', '#3c7247', '#27502f']))
    );
  });
  const home = rng.between(60, 220);
  return [
    sky(rng.pick([DAWN, DAY])),
    circle(rng.between(50, 250), rng.between(45, 90), 26, '#fff3c4'),
    path(`M0 190 Q75 ${rng.between(110, 150)} 150 180 T300 160 V300 H0Z`, far),
    path(`M0 220 Q90 ${rng.between(160, 200)} 180 222 T300 205 V300 H0Z`, middle),
    rect(home, 196, 38, 28, '#f3e6d0'),
    path(`M${home - 6} 198 L${home + 19} 176 L${home + 44} 198Z`, '#b04a3a'),
    rect(home + 14, 208, 10, 16, '#7a4b34'),
    path(`M0 262 Q110 ${rng.between(215, 240)} 210 256 T300 246 V300 H0Z`, near),
    trees,
  ].join('');
};

const sailing: Scene = (rng) => {
  const x = rng.between(110, 180);
  const sail = rng.pick(['#e4572e', '#f2b134', '#3d7ea6', '#8a4f7d']);
  const gulls = many(5, () =>
    line(`M${rng.between(20, 270)} ${rng.between(20, 100)} q5 -6 9 0 q5 -6 9 0`, '#39424e', 2),
  );
  const wave = (y: number, height: number, count: number): string =>
    `M0 ${y} ${range(count)
      .map((i) => `q${n(150 / count)} ${i % 2 ? height : -height} ${n(300 / count)} 0`)
      .join(' ')}`;
  const waves = many(6, (i) =>
    line(wave(205 + i * 17, 6 + i, 6 + (i % 3) * 2), i % 2 ? '#8fd0dd' : '#e4f6f8', 2.5),
  );
  return [
    sky(rng.pick([DAY, DAWN]), 190),
    circle(rng.between(40, 260), 60, 24, '#fff0b8'),
    rect(0, 185, 300, 60, '#3c93ab'),
    rect(0, 240, 300, 60, '#2b7489'),
    gulls,
    rect(x - 2, 70, 5, 132, '#5a3d2b'),
    path(`M${x + 6} 76 Q${x + 78} 140 ${x + 70} 190 L${x + 6} 190Z`, sail),
    path(`M${x - 6} 92 Q${x - 52} 145 ${x - 50} 190 L${x - 6} 190Z`, '#fbf4e4'),
    path(`M${x - 70} 200 H${x + 82} L${x + 58} 232 H${x - 48}Z`, '#6d3f2a'),
    rect(x - 60, 208, 130, 5, '#d9a066'),
    waves,
  ].join('');
};

const city: Scene = (rng) => {
  const lamp = (): string => (rng.chance(0.55) ? rng.pick(['#ffe28a', '#ffd257', '#fff2c2']) : '#39456b');
  const house = (x: number, width: number, height: number, color: string): string =>
    rect(x, 300 - height, width, height, color) +
    many(Math.floor(height / 17), (row) =>
      many(Math.floor(width / 13), (column) =>
        rect(x + 5 + column * 13, 308 - height + row * 17, 6, 9, lamp()),
      ),
    );
  let street = '';
  for (let x = -4; x < 300;) {
    const width = rng.between(34, 58);
    street += house(x, width, rng.between(90, 215), rng.pick(['#1b2340', '#222c4f', '#2a355e']));
    x += width + rng.int(4);
  }
  const stars = many(45, () => circle(rng.int(300), rng.int(170), rng.between(5, 14) / 10, '#f4f2dc'));
  const [moonX, moonY] = [rng.between(50, 250), rng.between(35, 65)];
  return [
    sky(rng.pick([NIGHT, DUSK])),
    stars,
    circle(moonX, moonY, 24, '#f6efcf'),
    circle(moonX + 9, moonY - 6, 21, '#1a2450'),
    street,
  ].join('');
};

const balloons: Scene = (rng) => {
  const balloon = (x: number, y: number, r: number): string => {
    const [main, stripe] = rng.pick([
      ['#e4572e', '#ffc914'],
      ['#2e86ab', '#f6f5ae'],
      ['#a23b72', '#f1a7c5'],
      ['#3a7d44', '#d8f3a0'],
    ]);
    const rope = (side: 1 | -1): string =>
      `M${n(x + side * r * 0.42)} ${n(y + r * 0.85)} L${n(x + side * r * 0.16)} ${n(y + r * 1.45)}`;
    const skin = [
      `M${n(x - r)} ${n(y)} A${r} ${r} 0 0 1 ${n(x + r)} ${n(y)}`,
      `Q${n(x + r * 0.8)} ${n(y + r * 0.8)} ${n(x + r * 0.25)} ${n(y + r * 1.15)} H${n(x - r * 0.25)}`,
      `Q${n(x - r * 0.8)} ${n(y + r * 0.8)} ${n(x - r)} ${n(y)}Z`,
    ].join(' ');
    return [
      line(`${rope(-1)} ${rope(1)}`, '#5b4636', 1.6),
      path(skin, main),
      oval(x, y + r * 0.05, r * 0.55, r * 1.05, stripe),
      oval(x, y + r * 0.05, r * 0.22, r * 1.05, main),
      rect(x - r * 0.2, y + r * 1.42, r * 0.4, r * 0.3, '#8a5a34'),
    ].join('');
  };
  const cloud = (): string => {
    const [x, y, size] = [rng.between(20, 270), rng.between(20, 270), rng.between(10, 20)];
    return (
      circle(x, y, size, '#fff') +
      circle(x + size, y + 3, size * 0.8, '#fff') +
      circle(x - size, y + 4, size * 0.7, '#fff')
    );
  };
  return [
    sky(rng.pick([DAY, DAWN])),
    many(7, cloud),
    balloon(rng.between(85, 115), rng.between(85, 110), 54),
    balloon(rng.between(205, 235), rng.between(65, 160), 38),
    balloon(rng.between(150, 185), 222, 24),
  ].join('');
};

const mountains: Scene = (rng) => {
  const peak = (x: number, height: number, width: number, color: string): string => {
    // Points of the snow line: a share of the width, and of the height above the ground.
    const at = (across: number, up: number): string => `${n(x + width * across)} ${n(200 - height * up)}`;
    const snow = [
      at(-0.28, 0.72),
      `${x} ${200 - height}`,
      at(0.28, 0.72),
      at(0.1, 0.78),
      at(0, 0.66),
      at(-0.12, 0.78),
    ];
    return (
      path(`M${x - width} 200 L${x} ${200 - height} L${x + width} 200Z`, color) +
      path(`M${snow.join(' L')}Z`, '#f8fafc')
    );
  };
  const peaks =
    peak(rng.between(55, 85), rng.between(105, 130), 85, '#7088a8') +
    peak(rng.between(215, 245), rng.between(110, 140), 95, '#61789a') +
    peak(rng.between(140, 165), rng.between(140, 165), 105, '#4f6687');
  const pines = many(16, (i) => {
    const [x, height] = [i * 20 + rng.int(12) - 4, rng.between(20, 38)];
    return path(`M${x - 8} 206 L${x} ${206 - height} L${x + 8} 206Z`, rng.pick(['#1f4a3a', '#2a5d47']));
  });
  const ripple = (): string => {
    const [x, y] = [rng.int(260), rng.between(214, 294)];
    return line(`M${x} ${y} h${rng.between(20, 60)}`, '#cfe3ef', 2);
  };
  return [
    sky(rng.pick([DAWN, DAY, DUSK]), 200),
    circle(rng.between(30, 270), 45, 18, '#fff4cf'),
    peaks,
    pines,
    rect(0, 204, 300, 96, '#5d86a6'),
    `<g transform="translate(0 408) scale(1 -1)" opacity=".38">${peaks}${pines}</g>`,
    many(9, ripple),
  ].join('');
};

const lighthouse: Scene = (rng) => {
  const x = rng.between(95, 200);
  const color = rng.pick(['#d1495b', '#2e6f95', '#2a9d8f']);
  const stripes = many(4, (i) => {
    const [top, bottom] = [17 + i * 3.4, 18.7 + i * 3.4];
    return path(
      `M${n(x - top)} ${88 + i * 36} H${n(x + top)} L${n(x + bottom)} ${106 + i * 36} H${n(x - bottom)}Z`,
      color,
    );
  });
  const foam = many(7, (i) => circle(i * 48 + rng.int(20), 262 + rng.int(12), rng.between(8, 15), '#e9f5f9'));
  return [
    sky(rng.pick([DUSK, NIGHT])),
    many(30, () => circle(rng.int(300), rng.int(150), 1, '#fff')),
    path(`M${x} 62 L300 ${rng.between(10, 40)} V${rng.between(90, 120)}Z`, '#fff1b0', ' opacity=".55"'),
    path(`M${x} 62 L0 ${rng.between(20, 50)} V${rng.between(95, 125)}Z`, '#fff1b0', ' opacity=".4"'),
    rect(0, 238, 300, 62, '#1d5068'),
    path(`M${x - 85} 262 Q${x - 40} 208 ${x + 10} 222 T${x + 95} 262Z`, '#4a4e57'),
    path(`M${x - 16} 78 H${x + 16} L${x + 32} 232 H${x - 32}Z`, '#f7f3e9'),
    stripes,
    rect(x - 21, 72, 42, 7, '#3b3f46'),
    rect(x - 12, 50, 24, 22, '#ffe58a'),
    path(`M${x - 16} 51 L${x} 32 L${x + 16} 51Z`, color),
    foam,
  ].join('');
};

const space: Scene = (rng) => {
  const stars = many(80, () =>
    circle(rng.int(300), rng.int(300), rng.between(4, 16) / 10, rng.pick(['#fff', '#ffe9a8', '#bcd7ff'])),
  );
  const tilt = rng.between(20, 50);
  const [fin, body] = rng.pick([
    ['#e4572e', '#f4f1de'],
    ['#2a9d8f', '#f1faee'],
    ['#7b2cbf', '#f3e8ff'],
  ]);
  const [x, y] = [rng.between(50, 90), rng.between(190, 240)];
  const planet = [
    circle(x, y, 42, '#e9a03b'),
    path(`M${x - 40} ${y - 12} q40 14 80 0`, 'none', ' stroke="#c47c22" stroke-width="7"'),
    path(`M${x - 40} ${y + 12} q40 14 80 0`, 'none', ' stroke="#f3c26f" stroke-width="6"'),
    oval(x, y, 66, 13, 'none', ` stroke="#f6dca8" stroke-width="5" transform="rotate(-18 ${x} ${y})"`),
  ].join('');
  const rocket = [
    path('M-16 62 Q0 118 16 62Z', '#ffb703'),
    path('M-9 62 Q0 95 9 62Z', '#fff3b0'),
    path('M-24 22 L-46 66 L-22 60Z M24 22 L46 66 L22 60Z', fin),
    path('M0 -78 Q34 -30 24 62 H-24 Q-34 -30 0 -78Z', body),
    path('M0 -78 Q18 -52 22 -36 H-22 Q-18 -52 0 -78Z', fin),
    circle(0, -6, 13, '#33415c'),
    circle(0, -6, 9, '#8ecae6'),
  ].join('');
  return [
    sky(NIGHT),
    stars,
    planet,
    circle(rng.between(230, 265), rng.between(215, 260), 20, '#6fa8dc'),
    circle(rng.between(30, 90), rng.between(35, 70), 14, '#c9ccd6'),
    `<g transform="translate(182 118) rotate(${tilt})">${rocket}</g>`,
  ].join('');
};

const desert: Scene = (rng) => {
  const cactus = (x: number, y: number, size: number): string => {
    const trunk = `M${x} ${y} v${n(-70 * size)}`;
    const left = `M${x} ${n(y - 28 * size)} h${n(-20 * size)} v${n(-22 * size)}`;
    const right = `M${x} ${n(y - 40 * size)} h${n(20 * size)} v${n(-20 * size)}`;
    return line(`${trunk} ${left} ${right}`, rng.pick(['#3f7d4e', '#2f6b45']), n(13 * size));
  };
  return [
    sky(rng.pick([['#ffd9a0', '#ffc078', '#ff9f5a', '#f27f4b'], DAWN, DUSK])),
    circle(rng.between(70, 230), 92, 36, '#fff0c2'),
    path(`M0 178 L40 128 H86 L112 178Z M190 180 L214 ${rng.between(105, 130)} H262 L300 176Z`, '#b5603f'),
    path('M0 196 Q80 160 170 192 T300 180 V300 H0Z', '#e6a65d'),
    path('M0 236 Q100 196 190 232 T300 222 V300 H0Z', '#d58f45'),
    path('M0 276 Q120 238 220 268 T300 262 V300 H0Z', '#bf7834'),
    cactus(rng.between(40, 90), 250, 1.1),
    cactus(rng.between(200, 255), 268, 1.35),
    cactus(rng.between(130, 165), 224, 0.6),
    many(9, () => oval(rng.int(300), rng.between(240, 294), rng.between(3, 8), 3, '#9c5f2b')),
  ].join('');
};

/** The order matters: a seed picks a scene by its position. */
export const SCENES: Readonly<Record<string, Scene>> = {
  hills,
  sailing,
  city,
  balloons,
  mountains,
  lighthouse,
  space,
  desert,
};
