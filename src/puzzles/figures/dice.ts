import { type Table, at } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { joined } from '../../core/text.ts';
import {
  type Cube,
  FACES,
  type FaceId,
  TURNS,
  type Vector,
  type View,
  cross,
  drawCube,
  isSameVector,
  lookAt,
  oppositeOf,
  oppositePairs,
  showOpposite,
  swapFaces,
} from '../../drawing/cube.ts';
import { type Drawing, frames, svg } from '../../drawing/figure.ts';
import type { Point } from '../../drawing/polygon.ts';
import type { ChoiceContent, Markup } from '../../machines/content.ts';
import { type Fair, pictureOption, question, textOption } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

// Face 0 carries the number 1, and so on.
const NUMBERS = [1, 2, 3, 4, 5, 6];
const numberOn = (face: FaceId): number => face + 1;
const faceOf = (number: number): FaceId => at(FACES, number - 1);
const oppositeNumber = (die: Cube, number: number): number => numberOn(oppositeOf(die, faceOf(number)));

const [LOW, MID, HIGH] = [25, 50, 75];
const PIPS: readonly (readonly Point[])[] = [
  [[MID, MID]],
  [
    [LOW, LOW],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [MID, MID],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [HIGH, LOW],
    [LOW, HIGH],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [HIGH, LOW],
    [MID, MID],
    [LOW, HIGH],
    [HIGH, HIGH],
  ],
  [
    [LOW, LOW],
    [LOW, MID],
    [LOW, HIGH],
    [HIGH, LOW],
    [HIGH, MID],
    [HIGH, HIGH],
  ],
];
const SYMBOLS: Table<FaceId, Drawing> = PIPS.map((pips) =>
  pips.map(([x, y]) => ({ kind: 'disc', x, y, radius: 9, fill: 'solid' })),
);

/** The six sides of a die, with the way the paper lies on them. */
const SIDES: readonly { readonly out: Vector; readonly right: Vector }[] = [
  { out: [0, 1, 0], right: [1, 0, 0] },
  { out: [0, -1, 0], right: [1, 0, 0] },
  { out: [0, 0, 1], right: [1, 0, 0] },
  { out: [0, 0, -1], right: [1, 0, 0] },
  { out: [1, 0, 0], right: [0, 0, 1] },
  { out: [-1, 0, 0], right: [0, 0, 1] },
];
const inEveryOrder = <T>(list: readonly T[]): T[][] =>
  list.length < 2
    ? [[...list]]
    : list.flatMap((item, i) => inEveryOrder(list.toSpliced(i, 1)).map((rest) => [item, ...rest]));
/** All 720 ways to put six numbers on a die. */
const ALL_DICE: readonly Cube[] = inEveryOrder(SIDES).map((sides) =>
  sides.map(({ out, right }) => ({ out, right, down: cross(right, out) })),
);

/** The numbers on top, on the left and on the right. */
type Corner = readonly [top: number, left: number, right: number];
const numbersOf = (view: View): Corner => {
  const read = (place: number): number => numberOn(at(view, place).face);
  return [read(0), read(1), read(2)];
};
/** Can this die show these three numbers in these places? Two faces fix the third. */
const shows = (die: Cube, [top, left, right]: Corner): boolean => {
  const out = (number: number): Vector => at(die, faceOf(number)).out;
  return isSameVector(cross(out(left), out(right)), out(top));
};
/** Read around the corner, the order never changes, whichever face happens to be on top. */
const around = ([top, left, right]: Corner): readonly Corner[] => [
  [top, right, left],
  [right, left, top],
  [left, top, right],
];
const isSameCorner = (a: Corner, b: Corner): boolean =>
  around(a).some((order) => order.join() === at(around(b), 0).join());

/** Explains the opposite of `asked`, using only what the pictures show. Null if no simple argument works. */
function argue(corners: readonly Corner[], asked: number, answer: number): string[] | null {
  const together = corners.filter((corner) => corner.includes(asked)).flat();
  const seenWith = NUMBERS.filter((n) => n !== asked && together.includes(n));
  if (seenWith.length === 4) {
    return [
      `In these pictures ${asked} is seen next to ${joined(seenWith.map(String))}, so none of those can be opposite.`,
      `That leaves only ${answer}.`,
    ];
  }
  for (const [i, a] of corners.entries()) {
    for (const b of corners.slice(i + 1)) {
      const common = a.filter((n) => b.includes(n));
      if (common.length === 2) {
        const onlyA = a.find((n) => !b.includes(n));
        const onlyB = b.find((n) => !a.includes(n));
        if (asked !== onlyA && asked !== onlyB) continue;
        const both = joined(common.map(String));
        return [
          `Two pictures both show ${both}. The third face is ${onlyA} in one and ${onlyB} in the other.`,
          `Only two faces touch both ${both}, and they are on opposite sides. So ${onlyA} is opposite ${onlyB}.`,
        ];
      }
      if (common.length === 1) {
        const from = (corner: Corner): Corner =>
          around(corner).find(([first]) => common.includes(first)) ?? corner;
        const [first, second] = [from(a), from(b)];
        const pairs = `${first[1]} is opposite ${second[1]}, and ${first[2]} is opposite ${second[2]}`;
        const last = common.includes(asked)
          ? ` The only number left for the side opposite ${asked} is ${answer}.`
          : '';
        return [
          `Both pictures show ${first[0]}. Go clockwise around the corner from there: ${first.join(', ')} in one and ${second.join(', ')} in the other.`,
          `Numbers in the same place are opposite each other: ${pairs}.${last}`,
        ];
      }
    }
  }
  return null;
}

const showViews = (views: readonly View[]): Markup =>
  frames(views.map((view) => svg(drawCube(view, SYMBOLS), { className: 'die' })));

function askOpposite(rng: Rng, count: 2 | 3): Fair<ChoiceContent> | null {
  const die = rng.pick(ALL_DICE);
  const views = rng.sample(TURNS, count).map((turn) => lookAt(die, turn));
  const corners = views.map(numbersOf);
  if (corners.some((a, i) => corners.slice(i + 1).some((b) => isSameCorner(a, b)))) return null;
  // Ask only what every die that fits the pictures agrees on.
  const fitting = ALL_DICE.filter((other) => corners.every((corner) => shows(other, corner)));
  const certain = NUMBERS.filter((n) => new Set(fitting.map((other) => oppositeNumber(other, n))).size === 1);
  if (certain.length === 0) return null;
  const asked = rng.pick(certain);
  const answer = oppositeNumber(die, asked);
  const reasons = argue(corners, asked, answer);
  if (!reasons) return null;
  // Seen next to the asked number: provably not opposite, and an easy trap.
  const beside = NUMBERS.filter((n) => n !== asked && n !== answer);
  const isSeenTogether = (n: number): boolean =>
    corners.some((corner) => corner.includes(n) && corner.includes(asked));
  return question(rng, {
    prompt: `These are ${count === 2 ? 'two' : 'three'} views of one die. Its numbers are not in the usual places. Which number is opposite ${asked}?`,
    stage: showViews(views),
    right: textOption(String(answer)),
    wrong: rng.shuffle(beside).map((n) => ({
      ...textOption(String(n)),
      why: isSeenTogether(n)
        ? `${n} is next to ${asked} in one of the pictures, so it cannot be opposite.`
        : `${n} turns out to be next to ${asked}. It is opposite ${oppositeNumber(die, n)}.`,
    })),
    explain: reasons,
  });
}

function askView(rng: Rng): Fair<ChoiceContent> | null {
  const die = rng.pick(ALL_DICE);
  const views = rng.sample(TURNS, 2).map((turn) => lookAt(die, turn));
  const corners = views.map(numbersOf);
  const fitting = ALL_DICE.filter((other) => corners.every((corner) => shows(other, corner)));
  // The same die can be held in 24 ways. If more dice than that fit, the pictures leave something open.
  if (fitting.length !== TURNS.length) return null;
  const right = lookAt(die, rng.pick(TURNS));
  if (corners.some((corner) => isSameCorner(corner, numbersOf(right)))) return null;
  const wrong = rng
    .sample(TURNS, 12)
    .map((turn, i) => {
      const view = lookAt(die, turn);
      const [a = 0, b = 1] = rng.shuffle([0, 1, 2]);
      const [first, second] = [at(numbersOf(view), a), at(numbersOf(view), b)];
      if (i % 2 === 1) {
        return {
          view: swapFaces(view, a, b),
          why: `These three numbers do meet at a corner, but ${first} and ${second} have changed places.`,
        };
      }
      return {
        view: showOpposite(die, view, a, b),
        why: `${first} and ${oppositeNumber(die, first)} are on opposite sides, so they are never seen together.`,
      };
    })
    .filter(({ view }) => !shows(die, numbersOf(view)));
  const pairs = oppositePairs(die).map(([a, b]) => `${numberOn(a)} and ${numberOn(b)}`);
  return question(rng, {
    prompt:
      'Two views of one die are shown. Its numbers are not in the usual places. Which option can be the same die?',
    layout: 'figures',
    stage: showViews(views),
    right: pictureOption(drawCube(right, SYMBOLS)),
    wrong: wrong.map(({ view, why }) => ({ ...pictureOption(drawCube(view, SYMBOLS)), why })),
    explain: [
      `Together the two views fix every face. The opposite pairs are ${joined(pairs)}.`,
      `Going clockwise around its corner, the answer reads ${at(around(numbersOf(right)), 0).join(', ')}, just as on the die.`,
    ],
  });
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { ask: (rng: Rng) => askOpposite(rng, 3) },
    medium: { ask: (rng: Rng) => askOpposite(rng, 2) },
    hard: { ask: askView },
  },
  rules: [
    'Every picture shows the same die from a different side. Only the numbers matter, not which way the dots are turned.',
    'Two numbers that are visible in the same picture are neighbors, so they cannot be opposite each other.',
  ],
  made: 'The numbers are placed on a die at random. The program then tries all 720 ways to place six numbers and keeps the question only if every die that fits the pictures gives the same answer.',
  generate: (rng, { ask }) => retry(() => ask(rng)),
});
