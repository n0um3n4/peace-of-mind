// "What do these figures have in common?" The ideas behind odd one out and figure classification.
//
// Each idea can judge a figure (`fits`) and say why it does or does not belong (`say`). Figures are drawn at random
// from the idea's `pool` until enough of them fit and enough do not.
import { at } from '../../core/address.ts';
import type { Level } from '../../core/level.ts';
import type { Rng } from '../../core/random.ts';
import { count } from '../../core/text.ts';
import { type Figure, HANDED, type Shape, plainFigure, sideCount } from '../../drawing/figure.ts';
import { SHADINGS, SHADING_WORDS } from './changes.ts';

type Pool = (rng: Rng) => Figure;
export interface Idea {
  /** Draws a random figure for which the question makes sense. */
  readonly pool: Pool;
  /** What the figures have in common, as a full sentence. */
  readonly text: string;
  readonly fits: (figure: Figure) => boolean;
  /** Why one figure does or does not belong, as half a sentence. */
  readonly say: (figure: Figure) => string;
}
type MakeIdea = (rng: Rng) => Idea;

const SIMPLE: readonly Shape[] = ['circle', 'triangle', 'square', 'pentagon', 'hexagon'];
const SMALL: readonly Shape[] = ['circle', 'triangle', 'square', 'cross'];

const mixed: Pool = (rng) => ({
  ...plainFigure(rng.pick(SIMPLE)),
  fill: rng.pick(SHADINGS),
  inner: rng.pick(SMALL),
  dots: rng.between(1, 4),
});
const sided: Pool = (rng) => ({
  ...plainFigure(rng.pick(SIMPLE.slice(1))),
  fill: rng.pick(SHADINGS),
  dots: rng.between(2, 7),
});
const pointing: Pool = (rng) => ({
  ...plainFigure('arrow'),
  fill: rng.pick(SHADINGS),
  size: 2,
  turn: rng.int(8),
  spot: rng.int(8),
});

/** Where the dot is, as seen by the figure itself: 0 is straight ahead, 4 is behind. */
const dotAhead = ({ turn, spot }: Figure): number | null => (spot === null ? null : (spot - turn + 8) % 8);

/** One property with one fixed value: the simplest kind of thing to have in common. */
const oneValue =
  <Prop extends keyof Figure>(
    prop: Prop,
    values: readonly Figure[Prop][],
    text: (value: Figure[Prop]) => string,
    say: (value: Figure[Prop]) => string,
  ): MakeIdea =>
  (rng) => {
    const value = rng.pick<Figure[Prop]>(values);
    return {
      pool: mixed,
      text: text(value),
      fits: (figure) => figure[prop] === value,
      say: (figure) => say(figure[prop]),
    };
  };

const sameShading = oneValue(
  'fill',
  SHADINGS,
  (fill) => `The outline is ${SHADING_WORDS[fill]}.`,
  (fill) => `the outline is ${SHADING_WORDS[fill]}`,
);
const sameOutline = oneValue(
  'shape',
  SIMPLE,
  (shape) => `The outline is a ${shape}.`,
  (shape) => `the outline is a ${shape}`,
);
const sameInner = oneValue(
  'inner',
  SMALL,
  (inner) => `The small shape inside is a ${inner}.`,
  (inner) => `the small shape inside is a ${inner}`,
);
const sameDots = oneValue(
  'dots',
  [1, 2, 3, 4],
  (dots) => `There ${dots === 1 ? 'is' : 'are'} ${count(dots, 'dot')} underneath.`,
  (dots) => `it has ${count(dots, 'dot')}`,
);

const innerMatchesOutline: MakeIdea = () => ({
  pool: (rng) => ({
    ...mixed(rng),
    shape: rng.pick(['circle', 'triangle', 'square']),
    inner: rng.pick(['circle', 'triangle', 'square']),
  }),
  text: 'The small shape inside matches the outline.',
  fits: ({ shape, inner }) => shape === inner,
  say: ({ shape, inner }) => `it has a ${inner} inside a ${shape}`,
});
const evenOrOddDots: MakeIdea = (rng) => {
  const isEven = rng.chance(0.5);
  return {
    pool: (other) => ({ ...mixed(other), dots: other.between(1, 6) }),
    text: `The number of dots is ${isEven ? 'even' : 'odd'}.`,
    fits: ({ dots }) => (dots % 2 === 0) === isEven,
    say: ({ dots }) => `it has ${count(dots, 'dot')}`,
  };
};
const evenOrOddSides: MakeIdea = (rng) => {
  const isEven = rng.chance(0.5);
  return {
    pool: sided,
    text: `The outline has an ${isEven ? 'even' : 'odd'} number of sides.`,
    fits: ({ shape }) => (sideCount(shape) % 2 === 0) === isEven,
    say: ({ shape }) => `its outline has ${sideCount(shape)} sides`,
  };
};
const isCurved = ({ shape }: Figure): boolean => sideCount(shape) === 0;
const curvedOutline: MakeIdea = () => ({
  pool: (rng) => ({
    ...mixed(rng),
    shape: rng.pick(['circle', 'half circle', 'teardrop', 'square', 'triangle', 'hexagon']),
    inner: null,
  }),
  text: 'Part of the outline is curved.',
  fits: isCurved,
  say: (figure) => `a ${figure.shape} has ${isCurved(figure) ? 'a curved edge' : 'only straight sides'}`,
});

const dotsPerSide =
  (extra: number, text: string): MakeIdea =>
  () => ({
    pool: sided,
    text,
    fits: ({ shape, dots }) => dots === sideCount(shape) + extra,
    say: ({ shape, dots }) => `it has ${sideCount(shape)} sides and ${count(dots, 'dot')}`,
  });
const onlyTurned: MakeIdea = (rng) => {
  const [shape, fill, flip] = [rng.pick(HANDED), rng.pick(SHADINGS), rng.chance(0.5)];
  return {
    pool: (other) => ({ ...plainFigure(shape), fill, turn: other.int(8), flip: other.chance(0.5) }),
    text: 'They are all the same figure, only turned. Mirror images do not belong.',
    fits: (figure) => figure.flip === flip,
    say: (figure) =>
      figure.flip === flip
        ? 'it can be turned to match the others'
        : 'it is a mirror image, and no turning makes it match',
  };
};
const arrowAndDot: MakeIdea = (rng) => {
  const isAhead = rng.chance(0.5);
  return {
    pool: pointing,
    text: `The dot is straight ${isAhead ? 'ahead of' : 'behind'} the arrow.`,
    fits: (figure) => dotAhead(figure) === (isAhead ? 0 : 4),
    say(figure) {
      if (dotAhead(figure) === 0) return 'the arrow points at the dot';
      if (dotAhead(figure) === 4) return 'the arrow points straight away from the dot';
      return 'the arrow points past the dot';
    },
  };
};

export const IDEAS: Readonly<Record<Level, readonly MakeIdea[]>> = {
  easy: [sameShading, sameOutline, sameInner, sameDots],
  medium: [innerMatchesOutline, evenOrOddDots, evenOrOddSides, curvedOutline],
  hard: [
    dotsPerSide(0, 'There are as many dots as the outline has sides.'),
    dotsPerSide(1, 'There is one dot more than the outline has sides.'),
    dotsPerSide(-1, 'There is one dot fewer than the outline has sides.'),
    onlyTurned,
    arrowAndDot,
  ],
};

/** Everything a careful solver might notice about a figure. Used to rule out unintended answers. */
type Look = (figure: Figure) => Figure[keyof Figure];
const LOOKS: readonly Look[] = [
  ({ shape }) => shape,
  ({ fill }) => fill,
  ({ inner }) => inner,
  ({ dots }) => dots,
  ({ spot }) => spot,
  ({ turn }) => turn,
  ({ flip }) => flip,
  ({ shape, inner }) => shape === inner,
  isCurved,
  ({ shape }) => sideCount(shape) % 2,
  ({ dots }) => dots % 2,
  ({ shape, dots }) => sideCount(shape) - dots,
  dotAhead,
];
/** Whatever these figures all have in common, `other` has as well. */
export const sharesEverything = (figures: readonly Figure[], other: Figure): boolean =>
  LOOKS.every((look) => {
    const shared = look(at(figures, 0));
    return !figures.every((figure) => look(figure) === shared) || look(other) === shared;
  });
/** No figure stands out by itself in any way, except this one. */
export const onlyStandsOut = (figures: readonly Figure[], odd: Figure): boolean =>
  LOOKS.every((look) => {
    const alone = figures.filter(
      (figure) => figures.filter((other) => look(other) === look(figure)).length === 1,
    );
    return alone.length !== 1 || alone[0] === odd;
  });

/** Draws different figures from the pool until enough of them pass the test. Null if that takes too long. */
export function collect(
  rng: Rng,
  pool: Pool,
  wanted: number,
  test: (figure: Figure) => boolean,
): readonly Figure[] | null {
  const found = new Map<string, Figure>();
  for (let tries = 0; found.size < wanted && tries < 400; tries++) {
    const figure = pool(rng);
    if (test(figure)) found.set(JSON.stringify(figure), figure);
  }
  return found.size === wanted ? [...found.values()] : null;
}
