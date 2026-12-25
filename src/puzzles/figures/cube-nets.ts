import { type Table, at } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import {
  type Cube,
  FACES,
  type FaceId,
  type Net,
  TURNS,
  type View,
  drawCube,
  lookAt,
  oppositeOf,
  oppositePairs,
  randomNet,
  showOpposite,
  swapFaces,
  turnFace,
} from '../../drawing/cube.ts';
import {
  type Drawing,
  type Fill,
  type Shape,
  letterInk,
  looksSame,
  placeAt,
  project,
  shapeInk,
  svg,
  textBox,
} from '../../drawing/figure.ts';
import { boundsOf } from '../../drawing/polygon.ts';
import type { ChoiceContent } from '../../machines/content.ts';
import { type Fair, pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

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
const EVEN: readonly Emblem[] = [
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
const TURNED: readonly Emblem[] = [
  ...['4', '7', 'F', 'G', 'J', 'K', 'L', 'P', 'R'].map(letter),
  shape('arrow', 'arrow', 'solid', 32),
  shape('triangle', 'triangle', 'none', 32),
  shape('half circle', 'half circle', 'solid', 30),
];

const CELL = 30;
const MARGIN = 3;
function drawNet(net: Net, symbols: Table<FaceId, Emblem>, marked?: FaceId): string {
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

const pairsInWords = (cube: Cube, symbols: Table<FaceId, Emblem>): string =>
  oppositePairs(cube)
    .map(([a, b]) => `${at(symbols, a).name} and ${at(symbols, b).name}`)
    .join('; ');

type Folded = NonNullable<ReturnType<typeof randomNet>>;

function askOpposite(rng: Rng, { net, cube }: Folded): Fair<ChoiceContent> | null {
  const symbols = rng.sample(EVEN, FACES.length);
  const asked = rng.pick(FACES);
  const answer = oppositeOf(cube, asked);
  const beside = FACES.filter((id) => id !== asked && id !== answer).map((id) => at(symbols, id));
  return question(rng, {
    prompt: 'This net is folded into a cube. Which symbol is opposite the marked one?',
    layout: 'figures small',
    stage: drawNet(net, symbols, asked),
    right: pictureOption(at(symbols, answer).drawing),
    wrong: rng.shuffle(beside).map(({ name, drawing }) => ({
      ...pictureOption(drawing),
      why: `The ${name} shares an edge with the ${at(symbols, asked).name} once the cube is folded, so they are neighbors.`,
    })),
    explain: [
      'In a straight row, squares with exactly one square between them end up opposite each other.',
      `The opposite pairs are: ${pairsInWords(cube, symbols)}.`,
    ],
  });
}

function askCube(
  rng: Rng,
  { net, cube }: Folded,
  { from, turned }: { readonly from: readonly Emblem[]; readonly turned: boolean },
): Fair<ChoiceContent> | null {
  const symbols = rng.sample(from, FACES.length);
  const drawings = symbols.map(({ drawing }) => drawing);
  const views = TURNS.map((turn) => lookAt(cube, turn));
  const right = rng.pick(views);
  const nameAt = (view: View, place: number): string => at(symbols, at(view, place).face).name;

  const wrong: { readonly view: View; readonly why: string }[] = [];
  for (let i = 0; i < 12; i++) {
    const view = rng.pick(views);
    const [a = 0, b = 1] = rng.shuffle([0, 1, 2]);
    if (turned && i % 2 === 0) {
      wrong.push({
        view: turnFace(view, a, rng.between(1, 3)),
        why: `The three faces are right, but the ${nameAt(view, a)} is turned the wrong way.`,
      });
    } else if (i % 4 < 2) {
      wrong.push({
        view: swapFaces(view, a, b),
        why: `These three faces do meet at a corner, but the ${nameAt(view, a)} and the ${nameAt(view, b)} have changed places.`,
      });
    } else {
      const changed = showOpposite(cube, view, a, b);
      wrong.push({
        view: changed,
        why: `The ${nameAt(view, a)} and the ${nameAt(changed, b)} are on opposite sides, so you can never see both at once.`,
      });
    }
  }
  // Every wrong cube is compared with all 24 ways of holding the right one.
  const possible = views.map((view) => drawCube(view, drawings));
  const isPossible = (drawing: Drawing): boolean => possible.some((other) => looksSame(other, drawing));
  return question(rng, {
    prompt: `Which cube can be folded from this net?${turned ? ' Look at how each symbol is turned.' : ''}`,
    layout: 'figures',
    stage: drawNet(net, symbols),
    right: pictureOption(drawCube(right, drawings)),
    wrong: wrong
      .map(({ view, why }) => ({ drawing: drawCube(view, drawings), why }))
      .filter(({ drawing }) => !isPossible(drawing))
      .map(({ drawing, why }) => ({ ...pictureOption(drawing), why })),
    explain: [
      `The cube shows the ${right.map((_, place) => nameAt(right, place)).join(', the ')}. Those three faces meet at one corner of the folded net.`,
      `Never visible together: ${pairsInWords(cube, symbols)}.`,
    ],
  });
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { ask: askOpposite },
    medium: { ask: (rng: Rng, folded: Folded) => askCube(rng, folded, { from: EVEN, turned: false }) },
    hard: { ask: (rng: Rng, folded: Folded) => askCube(rng, folded, { from: TURNED, turned: true }) },
  },
  rules: [
    'Fold the net into a cube with the symbols on the outside.',
    'First find the faces that end up opposite each other. They can never be seen at the same time.',
  ],
  made: 'Six squares are joined at random until they fold into a cube. The program folds the net in three dimensions, keeping track of which way up every symbol is, and compares each wrong cube with all 24 ways of holding the real one.',
  generate(rng, { ask }) {
    return retry(() => {
      const folded = randomNet(rng);
      return folded && ask(rng, folded);
    });
  },
});
