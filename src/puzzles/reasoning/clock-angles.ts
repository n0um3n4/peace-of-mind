import { range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { clockFace, clockTime } from '../../drawing/clock.ts';
import type { ChoiceContent } from '../../machines/content.ts';
import { type Fair, question, textOption } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const degrees = (n: number): string => `${Number.isInteger(n) ? n : n.toFixed(1)}°`;
const smaller = (angle: number): number => Math.min(angle, 360 - angle);

/** What is the angle at this time? */
function askAngle(rng: Rng, minutes: readonly number[]): Fair<ChoiceContent> | null {
  const hour = rng.between(1, 12);
  const minute = rng.pick(minutes);
  const onTheHour = (hour % 12) * 30;
  const hourHand = onTheHour + minute / 2;
  const minuteHand = minute * 6;
  const difference = Math.abs(hourHand - minuteHand);
  const answer = smaller(difference);
  if (answer < 5) return null;
  const frozen = smaller(Math.abs(onTheHour - minuteHand));
  const doubled = smaller(Math.abs(onTheHour + minute - minuteHand));
  const option = (angle: number) => textOption(degrees(angle));
  return question(rng, {
    prompt: `What is the smaller angle between the hands at ${clockTime(hour, minute)}?`,
    stage: clockFace(hour, minute),
    right: option(answer),
    wrong: [
      {
        ...option(frozen),
        why: `That leaves the hour hand exactly on ${hour}. It moves too: half a degree every minute.`,
      },
      { ...option(360 - answer), why: 'That is the larger angle, going the long way round.' },
      { ...option(doubled), why: 'That moves the hour hand 1° a minute. It only moves half a degree.' },
      { ...option(smaller(answer + 30)), why: 'That is one whole hour mark (30°) out.' },
      { ...option(Math.abs(answer - 6) || 12), why: 'That is one minute mark (6°) out.' },
    ],
    explain: [
      `The minute hand moves 6° a minute, so it is at ${degrees(minuteHand)}.`,
      `The hour hand moves 30° an hour plus half a degree a minute, so it is at ${degrees(hourHand)}.`,
      `The difference is ${degrees(difference)}${difference > 180 ? `, and the smaller way round is ${degrees(answer)}` : ''}.`,
    ],
  });
}

/** Mixed numbers in elevenths, because the minute hand gains 11/2 degrees on the hour hand each minute. */
const elevenths = (n: number): string =>
  `${Math.floor(n / 11)}${n % 11 === 0 ? '' : ` <sup>${n % 11}</sup>⁄<sub>11</sub>`}`;

/** When do the hands make a given angle? */
function askTime(rng: Rng): Fair<ChoiceContent> | null {
  const hour = rng.between(1, 11);
  const [angle, words] = rng.pick([
    [0, 'exactly on top of each other'],
    [180, 'pointing in exactly opposite directions'],
  ]);
  const toGain = (30 * hour + angle) % 360;
  const answer = toGain * 2; // minutes, in elevenths
  if (answer === 0 || answer >= 660) return null;
  const naive = (toGain / 6) * 11;
  const option = (n: number) => textOption(`${elevenths(n)} minutes past ${hour}`);
  return question(rng, {
    prompt: `Between ${hour} o’clock and ${hour + 1} o’clock, when are the hands ${words}?`,
    stage: clockFace(hour, 0),
    right: option(answer),
    wrong: [
      { ...option(naive), why: `That is where the hour hand was at ${hour}:00. By then it has moved on.` },
      {
        ...option(naive + 11),
        why: 'That adds a rough minute for the moving hour hand, not the exact amount.',
      },
      { ...option(answer + 55), why: 'That is five minutes too late.' },
      { ...option(Math.abs(answer - 55)), why: 'That is five minutes out.' },
    ],
    explain: [
      `At ${hour}:00 the hour hand is ${30 * hour}° ahead of the minute hand.`,
      'Each minute the minute hand gains 6° − ½° = 5½° on it.',
      `It has to gain ${toGain}°, and ${toGain} ÷ 5½ = ${elevenths(answer)} minutes.`,
    ],
  });
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { minutes: [0, 20, 30, 40, 10, 50], askForTimes: false },
    medium: { minutes: [5, 12, 15, 18, 24, 25, 35, 36, 42, 45, 48, 54, 55], askForTimes: false },
    hard: { minutes: range(60).filter((minute) => minute % 5 !== 0), askForTimes: true },
  },
  rules: [
    'Work out where each hand really points. The minute hand moves 6° a minute.',
    'The hour hand moves as well: 30° an hour, which is half a degree a minute.',
  ],
  made: 'A random time is chosen and the angle is worked out exactly. Each wrong option is what you get from one real slip, such as leaving the hour hand parked on the hour.',
  generate: (rng, { minutes, askForTimes }) =>
    retry(() => (askForTimes && rng.chance(0.5) ? askTime(rng) : askAngle(rng, minutes))),
});
