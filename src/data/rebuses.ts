// Picture phrases. How the words are drawn is the clue, so each entry names a drawing and its words.
import type { Level } from '../core/level.ts';

export type OneWordDrawing = 'big' | 'small' | 'double' | 'split' | 'up' | 'down' | 'back' | 'top' | 'bottom';
export type TwoWordDrawing = 'over' | 'under' | 'in' | 'beside';

export interface OneWord {
  readonly word: string;
}
export interface TwoWords {
  readonly a: string;
  readonly b: string;
  /** How `b` reads in the phrase: "moon" is printed, "the moon" is said. */
  readonly bWords: string;
}
export type Rebus = {
  readonly level: Level;
  /** Only for phrases that do not read the way such a drawing usually does. */
  readonly answer?: string;
} & (
  | { readonly count: 1; readonly how: OneWordDrawing; readonly words: OneWord }
  | { readonly count: 2; readonly how: TwoWordDrawing; readonly words: TwoWords }
);

const one = (
  level: Level,
  how: OneWordDrawing,
  words: string,
  answers: Readonly<Record<string, string>> = {},
): Rebus[] =>
  words.split(' ').map((word) => {
    const answer = answers[word];
    return { level, count: 1, how, words: { word }, ...(answer !== undefined && { answer }) };
  });
const two = (level: Level, how: TwoWordDrawing, a: string, b: string, bWords = b): Rebus => ({
  level,
  count: 2,
  how,
  words: { a, b, bWords },
});

export const REBUSES: readonly Rebus[] = [
  ...one('easy', 'big', 'deal bang time shot brother'),
  ...one('easy', 'small', 'talk print world change fry'),
  ...one('easy', 'double', 'trouble agent vision take cross fault'),
  ...one('easy', 'up', 'wake grow hurry cheer stand dress speak'),
  ...one('easy', 'down', 'slow calm sit settle'),
  ...one('medium', 'split', 'second decision personality banana heart promise record', {
    banana: 'banana split',
    heart: 'broken heart',
    promise: 'broken promise',
    record: 'broken record',
  }),
  ...one('medium', 'back', 'look flash pay draw feed come paper horse', {
    flash: 'flashback',
    pay: 'payback',
    draw: 'drawback',
    feed: 'feedback',
    come: 'comeback',
    paper: 'paperback',
    horse: 'horseback',
  }),
  ...one('medium', 'top', 'secret hat drawer marks speed'),
  ...one('medium', 'bottom', 'line dollar rock', { rock: 'rock bottom' }),
  two('medium', 'over', 'mind', 'matter'),
  two('medium', 'over', 'head', 'heels'),
  two('medium', 'over', 'hand', 'fist'),
  two('medium', 'in', 'man', 'moon', 'the moon'),
  two('medium', 'in', 'jack', 'box', 'the box'),
  two('medium', 'in', 'shot', 'dark', 'the dark'),
  two('hard', 'in', 'ace', 'hole', 'the hole'),
  two('hard', 'in', 'bird', 'hand', 'the hand'),
  two('hard', 'in', 'one', 'million', 'a million'),
  two('hard', 'in', 'storm', 'teacup', 'a teacup'),
  two('hard', 'in', 'frog', 'throat', 'my throat'),
  two('hard', 'in', 'pigs', 'blankets'),
  two('hard', 'in', 'needle', 'haystack', 'a haystack'),
  two('hard', 'under', 'water', 'bridge', 'the bridge'),
  two('hard', 'under', 'grace', 'pressure'),
  two('hard', 'under', 'feeling', 'weather', 'the weather'),
  two('hard', 'under', 'everything', 'sun', 'the sun'),
  two('hard', 'over', 'crying', 'milk', 'spilt milk'),
  two('hard', 'over', 'jump', 'hurdles', 'the hurdles'),
];
