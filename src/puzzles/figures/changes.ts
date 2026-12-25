// "What changes from one figure to the next": the rules behind series, matrix, analogy and pattern completion.
//
// A rule controls one property of the figure. It also knows the slips a person might make at a given step, and those
// become the wrong options.
import { at } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { count } from '../../core/text.ts';
import { BY_SIDES, type Figure, POINTED, type Shape, sideCount } from '../../drawing/figure.ts';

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

/** Eight directions, going round and round. */
const wrap = (eighths: number): number => ((eighths % 8) + 8) % 8;
const direction = (by: number): string => (by > 0 ? 'clockwise' : 'counterclockwise');

type Kind = 'turn' | 'spot' | 'dots' | 'size' | 'sides';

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
};
const EVERY_KIND: readonly Kind[] = ['turn', 'spot', 'dots', 'size', 'sides'];

/** Two rules can share a figure unless they fight over the same property or space. The first clashes with the rest. */
const CLASHES: readonly (readonly [Kind, ...Kind[]])[] = [
  ['turn', 'sides'],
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
