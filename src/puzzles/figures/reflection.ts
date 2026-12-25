// Text reflected in a mirror or in water. The two differ in what changes places, and in nothing else.
import { at, range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import {
  type Drawing,
  type Ink,
  LETTERS,
  letterInk,
  looksSame,
  mirror,
  svg,
  textBox,
  waterImage,
} from '../../drawing/figure.ts';
import type { ChoiceContent } from '../../machines/content.ts';
import { type Fair, type WrongOption, pictureOption, question } from '../fair.ts';

type TextBox = ReturnType<typeof textBox>;
interface Surface {
  readonly reflect: (drawing: Drawing, box: TextBox) => Drawing;
  /** Does the last letter end up first? */
  readonly reversesOrder: boolean;
  readonly prompt: string;
  readonly explain: string;
  /** The dashed line where the mirror or the water is, and the room it needs. */
  readonly line: (box: TextBox) => Ink;
  readonly room: { readonly width: number; readonly height: number };
  /** What is wrong when somebody uses the other kind of reflection. */
  readonly otherWhy: string;
  /** What is wrong when the order is wrong but every letter is right, and when both are wrong. */
  readonly orderWhy: string;
  readonly lettersWhy: string;
}

const SURFACES = {
  mirror: {
    reflect: (drawing, { width }) => mirror(drawing, width),
    reversesOrder: true,
    prompt: 'A mirror stands beside this text, on the dashed line. What does its reflection look like?',
    explain:
      'A mirror at the side swaps left and right. The last letter ends up first, and every letter is flipped.',
    line: ({ width, height }) => ({
      kind: 'line',
      look: 'crease',
      points: [
        [width + 4, 4],
        [width + 4, height - 4],
      ],
    }),
    room: { width: 8, height: 0 },
    otherWhy: 'That is a reflection in water: top and bottom changed places instead of left and right.',
    orderWhy: 'Each letter is flipped, but the order should be reversed too.',
    lettersWhy: 'The order is reversed, but the letters themselves are not flipped.',
  },
  water: {
    reflect: (drawing, { height }) => waterImage(drawing, height),
    reversesOrder: false,
    prompt: 'This text is reflected in the water below it. What does the reflection look like?',
    explain:
      'Water swaps top and bottom. The letters stay in the same order, and every letter is turned on its head.',
    line: ({ width, height }) => ({
      kind: 'line',
      look: 'crease',
      points: [
        [8, height + 2],
        [width - 8, height + 2],
      ],
    }),
    room: { width: 0, height: 6 },
    otherWhy: 'That is a mirror at the side: left and right changed places instead of top and bottom.',
    orderWhy: 'The order is reversed. Water keeps the letters in order.',
    lettersWhy: 'Each letter is flipped left to right. Water flips top to bottom.',
  },
} as const satisfies Record<string, Surface>;

export interface ReflectionSettings {
  readonly length: number;
  /** At least this many letters have to look different in the reflection. */
  readonly changing: number;
  /** Prefer wrong options that differ in a single letter. */
  readonly subtle: boolean;
}

export function reflectedText(
  rng: Rng,
  name: keyof typeof SURFACES,
  { length, changing, subtle }: ReflectionSettings,
): Fair<ChoiceContent> | null {
  const surface: Surface = SURFACES[name];
  const other: Surface = SURFACES[name === 'mirror' ? 'water' : 'mirror'];
  const box = textBox(length);
  const reflect = (drawing: Drawing): Drawing => surface.reflect(drawing, box);
  const reflectOther = (drawing: Drawing): Drawing => other.reflect(drawing, box);
  /** The order in which the letters of a text appear in the reflection. */
  const inOrder = <T>(list: readonly T[]): readonly T[] => (surface.reversesOrder ? list.toReversed() : list);
  const write = (letters: readonly string[]): Drawing => letterInk(letters.join('')).flat();

  const letters = rng.sample(LETTERS, length);
  const changes = (letter: string): boolean => {
    const alone = write([letter]);
    return !looksSame(alone, surface.reflect(alone, textBox(1)));
  };
  if (letters.filter(changes).length < changing) return null;

  const text = write(letters);
  const backwards = write(letters.toReversed());
  const option = (drawing: Drawing, why: string): WrongOption => ({ ...pictureOption(drawing, box), why });

  // What stands at each place of the reflection: first the right way round, then as the reflection shows it.
  const seen = inOrder(letters);
  const upright = letterInk(seen.join(''));
  const flipped = inOrder(letterInk(letters.join(''))).map(reflect);
  const notFlipped = seen.flatMap((letter, place) =>
    changes(letter)
      ? [option(flipped.with(place, at(upright, place)).flat(), `The ${letter} has not been flipped.`)]
      : [],
  );
  const swapped = range(length - 1).map((place) => {
    const [a, b] = [at(seen, place), at(seen, place + 1)];
    const changed = seen.with(place, b).with(place + 1, a);
    // Write the text that would give this reflection, and reflect that.
    return option(reflect(write(inOrder(changed))), `The ${a} and the ${b} have changed places.`);
  });
  const whole = [
    option(reflectOther(text), surface.otherWhy),
    option(
      reflect(reflectOther(text)),
      'That is the text turned upside down. A reflection flips it instead.',
    ),
    option(surface.reversesOrder ? backwards : reflectOther(backwards), surface.lettersWhy),
    option(reflect(backwards), surface.orderWhy),
  ];
  const small = rng.shuffle([...rng.sample(notFlipped, 2), rng.pick(swapped)]);
  return question(rng, {
    prompt: surface.prompt,
    layout: 'figures wide',
    stage: svg([...text, surface.line(box)], {
      ...box,
      width: box.width + surface.room.width,
      height: box.height + surface.room.height,
    }),
    right: pictureOption(flipped.flat(), box),
    wrong: subtle ? [...small, ...notFlipped, ...whole] : [...rng.sample(whole, 2), ...small, ...whole],
    explain: [surface.explain],
  });
}
