// "What changes from one figure to the next": the rules behind series, matrix, analogy and pattern completion.
//
// A rule controls one property of the figure. It also knows the slips a person might make at a given step, and those
// become the wrong options.
import { at, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { count } from '../../core/text.ts';
import {
  BY_SIDES,
  type Figure,
  HANDED,
  POINTED,
  ROOMY,
  type Shading,
  type Shape,
  inkOf,
  looksSame,
  plainFigure,
  sideCount,
} from '../../drawing/figure.ts';
import { type WrongOption, pictureOption } from '../fair.ts';

/** New values for some properties of a figure. */
type Change = Partial<Figure>;
interface Slip {
  readonly change: Change;
  readonly why: string;
}

export interface ChangeRule {
  /** The property that this rule controls. */
  readonly prop: keyof Figure;
  /** Its value in step i. */
  readonly at: (i: number) => Change;
  /** The rule in words, for a whole row of figures. */
  readonly text: string;
  /** The same for the step from the first figure to the second. */
  readonly once: string;
  readonly slips: (i: number) => readonly Slip[];
  /** The only shapes on which this change can be seen. */
  readonly shapes?: readonly Shape[];
}
const eachTime = (words: string): Pick<ChangeRule, 'text' | 'once'> => ({
  text: `${words} each time.`,
  once: `${words}.`,
});

export const SHADINGS: readonly Shading[] = ['none', 'stripe', 'solid'];
export const SHADING_WORDS: Readonly<Record<Shading, string>> = {
  none: 'empty',
  stripe: 'striped',
  solid: 'solid',
};
const INNER_SHAPES: readonly Shape[] = ['circle', 'square', 'triangle', 'cross'];

/** Eight directions, going round and round. */
const wrap = (eighths: number): number => ((eighths % 8) + 8) % 8;
const direction = (by: number): string => (by > 0 ? 'clockwise' : 'counterclockwise');

/** A property that repeats a short list of values: A, B, A, B or A, B, C, A. */
function cycle<V>(
  rng: Rng,
  values: readonly V[],
  look: {
    readonly prop: keyof Figure;
    readonly set: (value: V) => Change;
    readonly noun: string;
    readonly word: (value: V) => string;
  },
): ChangeRule {
  const { prop, set, noun, word } = look;
  const list = rng.sample(values, rng.pick([2, 3]));
  const valueAt = (i: number): V => at(list, i % list.length);
  const end = list.length === 3 ? ', and then starts again' : ' and back again';
  return {
    prop,
    at: (i) => set(valueAt(i)),
    text: `The ${noun} goes ${list.map(word).join(', ')}${end}.`,
    once: `The ${noun} changes from ${word(valueAt(0))} to ${word(valueAt(1))}.`,
    slips: (i) =>
      values
        .filter((value) => value !== valueAt(i))
        .map((value) => ({
          change: set(value),
          why: `The ${noun} should be ${word(valueAt(i))} here, not ${word(value)}.`,
        })),
  };
}
const aShape = (shape: Shape): string => `a ${shape}`;

type Kind = 'turn' | 'spot' | 'dots' | 'size' | 'sides' | 'shape' | 'fill' | 'inner' | 'flip';

/** `steps` is how many figures in a row the rule has to cover. */
const MAKERS: Readonly<Record<Kind, (rng: Rng, steps: number) => ChangeRule>> = {
  turn(rng) {
    const by = rng.pick([1, 2, 3, -1, -2, -3]);
    const start = rng.int(8);
    const turnAt = (i: number): number => wrap(start + by * i);
    const angle = `${Math.abs(by) * 45}°`;
    return {
      prop: 'turn',
      shapes: POINTED,
      at: (i) => ({ turn: turnAt(i) }),
      ...eachTime(`The figure turns ${angle} ${direction(by)}`),
      slips: (i) => [
        {
          change: { turn: wrap(start - by * i) },
          why: `It turned the wrong way. It should go ${direction(by)}.`,
        },
        { change: { turn: turnAt(i + 1) }, why: `It turned too far: ${angle} more than it should.` },
        {
          change: { turn: turnAt(i - 1) },
          why: 'It did not turn. This is still the direction of the figure before.',
        },
      ],
    };
  },
  spot(rng) {
    const by = rng.pick([1, 2, 3, -1, -2, -3]);
    const start = rng.int(8);
    const spotAt = (i: number): number => wrap(start + by * i);
    return {
      prop: 'spot',
      at: (i) => ({ spot: spotAt(i) }),
      ...eachTime(`The outer dot moves ${count(Math.abs(by), 'place')} ${direction(by)} around the figure`),
      slips: (i) => [
        {
          change: { spot: wrap(start - by * i) },
          why: `The outer dot went the wrong way round. It moves ${direction(by)}.`,
        },
        { change: { spot: spotAt(i + 1) }, why: 'The outer dot moved twice instead of once.' },
        { change: { spot: spotAt(i - 1) }, why: 'The outer dot did not move.' },
      ],
    };
  },
  dots(rng, steps) {
    const by = rng.pick([1, -1]);
    const start = by > 0 ? rng.between(1, Math.max(1, 6 - steps)) : rng.between(steps, 6);
    const dotsAt = (i: number): number => start + by * i;
    return {
      prop: 'dots',
      at: (i) => ({ dots: dotsAt(i) }),
      ...eachTime(by > 0 ? 'One dot is added underneath' : 'One dot is taken away underneath'),
      slips: (i) =>
        [dotsAt(i) - 1, dotsAt(i) + 1, dotsAt(i) - 2]
          .filter((dots) => dots >= 0)
          .map((dots) => ({
            change: { dots },
            why: `There should be ${count(dotsAt(i), 'dot')} underneath, not ${dots}.`,
          })),
    };
  },
  size(rng, steps) {
    const by = rng.pick([1, -1]);
    const sizeAt = (i: number): number => (by > 0 ? 5 - steps + i : steps - 1 - i);
    return {
      prop: 'size',
      at: (i) => ({ size: sizeAt(i) }),
      ...eachTime(`The figure ${by > 0 ? 'grows' : 'shrinks'} by the same amount`),
      slips: (i) =>
        [sizeAt(i) - by, sizeAt(i) - 2 * by]
          .filter((size) => size >= 0 && size < 5)
          .map((size) => ({
            change: { size },
            why: `The size is wrong. It should have ${by > 0 ? 'grown' : 'shrunk'} further.`,
          })),
    };
  },
  sides(rng, steps) {
    const by = rng.pick([1, -1]);
    const offset = rng.int(BY_SIDES.length - steps + 1);
    const start = by > 0 ? offset : BY_SIDES.length - 1 - offset;
    const shapeAt = (i: number): Shape => at(BY_SIDES, start + by * i);
    return {
      prop: 'shape',
      at: (i) => ({ shape: shapeAt(i) }),
      ...eachTime(`The outline ${by > 0 ? 'gains' : 'loses'} one side`),
      slips: (i) =>
        [i - 1, i + 1, i - 2]
          .map((step) => BY_SIDES[start + by * step])
          .filter((shape) => shape !== undefined)
          .map((shape) => ({
            change: { shape },
            why: `The outline should have ${sideCount(shapeAt(i))} sides, not ${sideCount(shape)}.`,
          })),
    };
  },
  shape: (rng) =>
    cycle<Shape>(rng, ['circle', 'square', 'triangle', 'hexagon', 'star', 'cross'], {
      prop: 'shape',
      set: (shape) => ({ shape }),
      noun: 'outline',
      word: aShape,
    }),
  fill: (rng) =>
    cycle(rng, SHADINGS, {
      prop: 'fill',
      set: (fill) => ({ fill }),
      noun: 'shading',
      word: (fill) => SHADING_WORDS[fill],
    }),
  inner: (rng) => ({
    ...cycle(rng, INNER_SHAPES, {
      prop: 'inner',
      set: (inner) => ({ inner }),
      noun: 'small shape inside',
      word: aShape,
    }),
    shapes: ROOMY,
  }),
  flip(rng) {
    const first = rng.chance(0.5);
    const flipAt = (i: number): boolean => (i % 2 === 0) === first;
    return {
      prop: 'flip',
      shapes: HANDED,
      at: (i) => ({ flip: flipAt(i) }),
      ...eachTime('The figure flips to its mirror image'),
      slips: (i) => [
        {
          change: { flip: !flipAt(i) },
          why: 'It did not flip. Here it should be the mirror image of the one before.',
        },
      ],
    };
  },
};
const EVERY_KIND: readonly Kind[] = [
  'turn',
  'spot',
  'dots',
  'size',
  'sides',
  'shape',
  'fill',
  'inner',
  'flip',
];

/** Two rules can share a figure unless they fight over the same property or space. The first clashes with the rest. */
const CLASHES: readonly (readonly [Kind, ...Kind[]])[] = [
  ['turn', 'flip', 'sides', 'shape', 'inner'],
  ['flip', 'sides', 'shape', 'inner'],
  ['sides', 'shape'],
  ['dots', 'spot'],
];
const clash = (a: Kind, b: Kind): boolean =>
  CLASHES.some(([first, ...rest]) => (first === a && rest.includes(b)) || (first === b && rest.includes(a)));

/** Picks a number of rules that work together. Null if that did not work out. */
export function pickRules(
  rng: Rng,
  wanted: number,
  steps: number,
  kinds: readonly Kind[] = EVERY_KIND,
): readonly ChangeRule[] | null {
  const picked: Kind[] = [];
  for (const kind of rng.shuffle(kinds)) {
    if (picked.length < wanted && !picked.some((other) => clash(kind, other))) picked.push(kind);
  }
  return picked.length === wanted ? picked.map((kind) => MAKERS[kind](rng, steps)) : null;
}

/** Everything the rules leave alone, chosen so that the rules are easy to see. */
export function baseFigure(rng: Rng, rules: readonly ChangeRule[]): Figure {
  const shapes = rules.find((rule) => rule.shapes)?.shapes ?? [...ROOMY, 'star', 'cross'];
  const shape = rng.pick(shapes);
  const hasRoom = ROOMY.includes(shape) && !rules.some(({ prop }) => prop === 'shape');
  return {
    ...plainFigure(shape),
    fill: rng.pick(SHADINGS),
    inner: hasRoom && rng.chance(0.4) ? rng.pick(INNER_SHAPES.filter((other) => other !== shape)) : null,
  };
}

/** The figure after every rule has come to its own step. */
export const figureAt = (
  base: Figure,
  rules: readonly ChangeRule[],
  stepOf: (rule: ChangeRule, index: number) => number,
): Figure => rules.reduce((figure, rule, index) => ({ ...figure, ...rule.at(stepOf(rule, index)) }), base);

/** A rule nobody can see would make the question unfair, so check that every step of every rule shows. */
export const allVisible = (base: Figure, rules: readonly ChangeRule[], steps: number): boolean =>
  rules.every((rule) => {
    const looks = range(steps).map((i) => inkOf(figureAt(base, rules, (other) => (other === rule ? i : 0))));
    return looks.slice(1).every((look, i) => !looksSame(look, at(looks, i)));
  });

/** Changes to things that should have stayed the same: the most tempting mistakes of all. */
function strayChanges(rng: Rng, figure: Figure, rules: readonly ChangeRule[]): Slip[] {
  const isFree = (prop: keyof Figure): boolean => !rules.some((rule) => rule.prop === prop);
  const slips: Slip[] = [];
  if (isFree('fill')) {
    const fill = rng.pick(SHADINGS.filter((other) => other !== figure.fill));
    slips.push({
      change: { fill },
      why: `The shading never changes here, but this one is ${SHADING_WORDS[fill]}.`,
    });
  }
  if (isFree('shape') && ROOMY.includes(figure.shape)) {
    const shape = rng.pick(ROOMY.filter((other) => other !== figure.shape));
    slips.push({ change: { shape }, why: `The outline should stay ${aShape(figure.shape)}.` });
  }
  if (isFree('inner') && figure.inner) {
    const inner = rng.pick(INNER_SHAPES.filter((other) => other !== figure.inner));
    slips.push({ change: { inner }, why: `The small shape inside should stay ${aShape(figure.inner)}.` });
  }
  if (isFree('size')) {
    slips.push({
      change: { size: figure.size - 2 },
      why: 'The size never changes here, but this one is smaller.',
    });
  }
  return rng.shuffle(slips);
}

/**
 * Candidates for the wrong options, most useful first. One slip from every rule comes before a second slip from any of
 * them, so that the options test different things. `special` is a mistake that only one kind of puzzle has.
 */
export function wrongFigures(
  rng: Rng,
  answer: Figure,
  rules: readonly ChangeRule[],
  step: number,
  special?: WrongOption,
): WrongOption[] {
  const option = ({ change, why }: Slip): WrongOption => ({
    ...pictureOption(inkOf({ ...answer, ...change })),
    why,
  });
  const slips = rules.map((rule) => rule.slips(step).map(option));
  const stray = strayChanges(rng, answer, rules).map(option);
  return [
    ...slips.flatMap((list) => list.slice(0, 1)),
    ...(special ? [special] : stray.splice(0, 1)),
    ...slips.flatMap((list) => list.slice(1)),
    ...stray,
  ];
}
