import assert from 'node:assert/strict';
import { groupsIn, isDifferent, must, permutations, range, sum, upTo } from '../support/basics.ts';
import { checkFamily, on } from '../support/family.ts';
import { fewestMoves } from '../support/moves.ts';
import { type Values, isOnlySolution, solutionsOf } from '../support/search.ts';

const mentions = (text: string, word: string): boolean => new RegExp(`\\b${word}\\b`).test(text);

// ---- Zebra ----

interface Item {
  readonly word: string;
  readonly row: number;
  readonly choice: number;
}
/** What a clue says about the houses of the two things it mentions, in the order in which they are mentioned. */
const RELATIONS: readonly (readonly [words: RegExp, isTrue: (a: number, b: number) => boolean])[] = [
  [/lives next door to/, (a, b) => Math.abs(a - b) === 1],
  [/lives immediately to the left of/, (a, b) => b - a === 1],
  [/lives somewhere to the left of/, (a, b) => a < b],
  [/./, (a, b) => a === b],
];
const PLACES = ['first', 'second', 'third', 'fourth', 'fifth'];

// ---- Knights and knaves ----

const NUMBERS = ['None', 'Exactly one', 'Exactly two', 'Exactly three', 'Exactly four'];
/** Is this sentence true, if these are the knights? */
function isTrue(sentence: string, names: readonly string[], isKnight: readonly boolean[]): boolean {
  const said = names.flatMap((name, i) => (mentions(sentence, name) ? [must(isKnight[i])] : []));
  if (sentence.endsWith('is a knave.”') && said.length === 1) return !said[0];
  if (sentence.endsWith('is a knight.”') && said.length === 1) return must(said[0]);
  if (/are the same kind/.test(sentence)) return said[0] === said[1];
  if (/are different kinds/.test(sentence)) return said[0] !== said[1];
  if (/At least one of .* is a knave/.test(sentence)) return !said[0] || !said[1];
  const count = NUMBERS.findIndex((words) => sentence.startsWith(`“${words} of us`));
  assert.ok(count >= 0, `understands ${sentence}`);
  return isKnight.filter(Boolean).length === count;
}

// ---- Number and letter series: the explanation is read as a text and carried out again ----

const termsIn = (stage: string): string[] =>
  [...stage.matchAll(/<span[^>]*>([^<]+)<\/span>/g)]
    .map(([, term = '']) => term)
    .filter((term) => term !== '?');
/** "add 3" is 3, "subtract 3" is -3. */
function amountIn(words: string): number {
  const [verb, n] = groupsIn(words, /(add|subtract) (\d+)/);
  return verb === 'add' ? Number(n) : -Number(n);
}
const isPrime = (n: number): boolean => n > 1 && upTo(n).filter((d) => n % d === 0).length === 2;

/** Hands back the number that comes after this list. */
type NextNumber = (list: readonly number[]) => number;
const last = (list: readonly number[], back = 1): number => must(list.at(-back));
/** Every way in which a rule can be put into words, and what it means. */
const RULES: readonly (readonly [words: RegExp, read: (...groups: readonly string[]) => NextNumber])[] = [
  [
    /^Each step is the same: (.*)\.$/,
    (step = '') =>
      (list) =>
        last(list) + amountIn(step),
  ],
  [/^Each number is (\d+) times the one before\.$/, (by) => (list) => last(list) * Number(by)],
  [/^Each number is the one before divided by (\d+)\.$/, (by) => (list) => last(list) / Number(by)],
  [
    /^The gaps start at (\d+) and grow by (\d+) each time\.$/,
    (first, by) => (list) => last(list) + Number(first) + (list.length - 1) * Number(by),
  ],
  [
    /^(Square|Cube) the whole numbers from (\d+) upwards(?:, then (.*))?\.$/,
    (power, from, extra) => (list) =>
      (Number(from) + list.length) ** (power === 'Cube' ? 3 : 2) + (extra ? amountIn(extra) : 0),
  ],
  [/^Each number is the sum of the two before it\.$/, () => (list) => last(list) + last(list, 2)],
  [
    /^Multiply by (\d+), then (.*)\.$/,
    (by, extra = '') =>
      (list) =>
        last(list) * Number(by) + amountIn(extra),
  ],
  [
    /^Two steps take turns: (.*), then (.*)\.$/,
    (one = '', two = '') =>
      (list) => {
        const step = list.length % 2 === 1 ? one : two;
        return step === 'multiply by 2' ? last(list) * 2 : last(list) + amountIn(step);
      },
  ],
  [
    /^Two sequences are woven together: one goes (.*) and so on, the other (.*) and so on\.$/,
    (one = '', other = '') =>
      (list) => {
        const [a = 0, b = 0] = (list.length % 2 === 0 ? one : other).split(', ').map(Number);
        return a + (b - a) * Math.floor(list.length / 2);
      },
  ],
  [
    /^These are prime numbers in order/,
    () => (list) => must(upTo(400).find((n) => n > last(list) && isPrime(n))),
  ],
];
/** Carries out a rule given in words, starting from the first numbers, until there are `count` of them. */
function follow(text: string, start: readonly number[], count: number): number[] {
  const [words, read] = must(
    RULES.find(([pattern]) => pattern.test(text)),
    `a way to read “${text}”`,
  );
  const next = read(...groupsIn(text, words));
  const list = start.slice(0, /sum of the two/.test(text) ? 2 : 1);
  while (list.length < count) list.push(next(list));
  return list;
}

/** The next number by each of the plainest rules that anyone would try, as far as they fit. */
function plainlyNext(list: readonly number[]): number[] {
  const gapsIn = (l: readonly number[]): number[] => l.slice(1).map((n, i) => n - must(l[i]));
  const isSteady = (l: readonly number[]): boolean => l.every((n) => n === l[0]);
  const everyOther = (from: number): number[] => list.filter((_, i) => i % 2 === from);
  const [first, second] = [gapsIn(list), gapsIn(gapsIn(list))];
  const [a, b] = [must(list[0]), must(list[1])];
  const own = everyOther(list.length % 2);
  return [
    isSteady(first) ? [last(list) + last(first)] : [],
    isSteady(second) ? [last(list) + last(first) + last(second)] : [],
    list.every((n, i) => i === 0 || n * a === must(list[i - 1]) * b) ? [(last(list) * b) / a] : [],
    list.every((n, i) => i < 2 || n === must(list[i - 1]) + must(list[i - 2]))
      ? [last(list) + last(list, 2)]
      : [],
    [0, 1].every((from) => everyOther(from).length > 2 && isSteady(gapsIn(everyOther(from))))
      ? [2 * last(own) - last(own, 2)]
      : [],
  ].flat();
}

checkFamily('reasoning', {
  zebra: on('table', ({ view, answer }) => {
    // Read the clues as a person would: which two things does it mention, and what does it say about them?
    const houses = view.columns.length;
    const items = view.rows.flatMap(({ choices }, row) =>
      choices.map((word, choice): Item => ({ word, row, choice })),
    );
    const clues = view.clues.map(({ text }) => {
      const where = (item: Item): number => text.search(new RegExp(`\\b${item.word}\\b`));
      const named = items.filter((item) => where(item) >= 0).toSorted((a, b) => where(a) - where(b));
      const place = PLACES.findIndex((word) => text.includes(`lives in the ${word} house`));
      const [a, b] = named;
      assert.equal(named.length, place >= 0 ? 1 : 2, `“${text}” mentions the right number of things`);
      const [, relation] = must(RELATIONS.find(([words]) => words.test(text)));
      const holds = (house: (item: Item) => number): boolean =>
        place >= 0 ? house(must(a)) === place : relation(house(must(a)), house(must(b)));
      return { text, named, holds };
    });
    assert.ok(isDifferent(clues.map(({ text }) => text)));

    /** For every row: which choice lives in which house. Null if that is not decided yet. */
    type Rows = readonly (readonly number[] | null)[];
    const orders = permutations(range(houses));
    const solutions: number[][] = [];
    const fits = (rows: Rows): boolean =>
      clues.every(
        ({ named, holds }) =>
          named.some((item) => !rows[item.row]) || holds((item) => must(rows[item.row]).indexOf(item.choice)),
      );
    // Fill in one row after the other, always the one with the fewest orders that agree with the clues so far.
    const fill = (rows: Rows): void => {
      const [best] = rows
        .flatMap((order, row) => (order ? [] : [row]))
        .map((row) => ({ row, fitting: orders.filter((order) => fits(rows.with(row, order))) }))
        .toSorted((a, b) => a.fitting.length - b.fitting.length);
      if (!best) solutions.push(rows.flatMap((order) => must(order)));
      else for (const order of best.fitting) fill(rows.with(best.row, order));
    };
    fill(view.rows.map(() => null));
    isOnlySolution(solutions, answer);
  }),

  'knights-and-knaves': on('table', ({ view, answer }) => {
    const names = view.rows.map(({ label }) => label);
    const worlds = range(2 ** names.length).map((n) => names.map((_, i) => ((n >> i) & 1) === 1));
    // A knight only says what is true, a knave only what is false.
    const possible = worlds.filter((isKnight) =>
      view.clues.every(
        ({ who, text }) => isTrue(text, names, isKnight) === isKnight[names.indexOf(must(who))],
      ),
    );
    isOnlySolution(
      possible.map((isKnight) => isKnight.map((is) => (is ? 0 : 1))),
      answer,
    );
  }),

  'number-series': on('choice', ({ view, answer, explain }) => {
    const shown = termsIn(view.stage).map(Number);
    const right = Number(must(view.options[answer]).html);
    const [rule = ''] = explain;
    assert.deepEqual(follow(rule, shown, shown.length + 1), [...shown, right], rule);
    assert.ok(
      plainlyNext(shown).every((next) => next === right),
      'no other plain rule leads somewhere else',
    );
  }),

  'wrong-number': on('choice', ({ view, answer, explain }) => {
    const shown = termsIn(view.stage).map(Number);
    assert.deepEqual(
      view.options.map(({ html }) => Number(html)),
      shown,
    );
    const [rule = '', correction = ''] = explain;
    const [list = '', wrong, right] = groupsIn(
      correction,
      /^The list should read (.*), so (\d+) should be (\d+)\.$/,
    );
    const mended = list.split(', ').map(Number);
    assert.deepEqual(follow(rule, mended, mended.length), mended, rule);
    const different = shown.flatMap((n, i) => (n === mended[i] ? [] : [i]));
    assert.deepEqual(different, [answer], 'exactly one number is wrong');
    assert.deepEqual([shown[answer], mended[answer]], [Number(wrong), Number(right)]);
    // Could another number be to blame instead? Try to mend the list at every other place.
    const others = shown.flatMap((_, i) => (i === answer ? [] : [i]));
    const isMendable = others.some((i) =>
      upTo(2 * Math.max(...shown)).some((n) => plainlyNext(shown.with(i, n)).length > 0),
    );
    assert.ok(!isMendable, 'only one number can be to blame');
  }),

  'letter-series': on('choice', ({ view, answer, explain }) => {
    const shown = termsIn(view.stage);
    const [rule = ''] = explain;
    const steps = [...rule.matchAll(/(?:moves )?(\d+) (forward|back)|stays the same/g)].map(
      ([, n = 0, way]) => Number(n) * (way === 'back' ? -1 : 1),
    );
    const [first = 0, second = 0] =
      /^The jumps grow: (.*) and so on\.$/.exec(rule)?.[1]?.split(', ').map(Number) ?? [];
    /** How far the letter at this place jumps in step `i`. */
    const jump = (place: number, i: number): number => {
      if (first !== 0) return first + (second - first) * i;
      return must(steps[/take turns/.test(rule) ? i % 2 : place]);
    };
    const list = [must(shown[0])];
    while (list.length <= shown.length) {
      const move = (letter: string, place: number): string => {
        const next = letter.charCodeAt(0) - 65 + jump(place, list.length - 1);
        return String.fromCharCode(65 + ((next + 4 * 26) % 26));
      };
      list.push(Array.from(must(list.at(-1)), move).join(''));
    }
    assert.deepEqual(list, [...shown, must(view.options[answer]).html], rule);
  }),

  'magic-square': on('numbers', ({ view, answer }) => {
    const n = view.width;
    const squares = range(n * n);
    const lines = [
      ...range(n).map((y) => range(n).map((x) => y * n + x)),
      ...range(n).map((x) => range(n).map((y) => y * n + x)),
      range(n).map((i) => i * (n + 1)),
      range(n).map((i) => (i + 1) * (n - 1)),
    ];
    const domains = must(view.given).map((text) => (text === null ? upTo(view.max) : [Number(text)]));
    // Nobody says what the total is, so try every total that is possible at all.
    const totals = range(n * view.max + 1).slice(n);
    const solutions = totals.flatMap((total) => {
      const canReach = (values: Values, line: readonly number[]): boolean => {
        const have = line.flatMap((j) => values[j] ?? []);
        const [gaps, missing] = [n - have.length, total - sum(have)];
        return gaps === 0 ? missing === 0 : missing >= gaps && missing <= view.max * gaps;
      };
      const broken = (values: Values, i: number): boolean =>
        squares.some((j) => j !== i && values[j] === values[i]) ||
        lines.some((line) => line.includes(i) && !canReach(values, line));
      return solutionsOf(domains, { broken });
    });
    isOnlySolution(solutions, answer);
  }),

  'clock-angles': on('choice', ({ view: { prompt, options }, answer }) => {
    const time = /at (\d+):(\d+)\?$/.exec(prompt);
    if (time) {
      // In half degrees, so that everything stays a whole number.
      const [hour, minute] = [Number(time[1]) % 12, Number(time[2])];
      const apart = Math.abs(hour * 60 + minute - minute * 12) % 720;
      const angle = Math.min(apart, 720 - apart) / 2;
      const fitting = options.flatMap(({ html }, i) => (Number.parseFloat(html) === angle ? [i] : []));
      assert.deepEqual(fitting, [answer]);
      return;
    }
    // In elevenths of a minute, during which the hands turn by 1/22 and 12/22 of a degree.
    const [hour] = groupsIn(prompt, /^Between (\d+) o’clock/);
    const wanted = prompt.includes('opposite') ? 180 * 22 : 0;
    const fitting = options.flatMap(({ html }, i) => {
      const [whole, part, past] = groupsIn(
        html,
        /^(\d+)(?: <sup>(\d+)<\/sup>⁄<sub>11<\/sub>)? minutes past (\d+)$/,
      );
      assert.equal(past, hour);
      const minutes = Number(whole) * 11 + Number(part);
      const [hourHand, minuteHand] = [30 * Number(hour) * 22 + minutes, minutes * 12];
      const apart = (((hourHand - minuteHand) % (360 * 22)) + 360 * 22) % (360 * 22);
      return minutes < 60 * 11 && apart === wanted ? [i] : [];
    });
    assert.deepEqual(fitting, [answer]);
  }),

  'water-jug': on('jugs', ({ view: { capacity, target, best } }) => {
    const [a, b] = [must(capacity[0]), must(capacity[1])];
    const next = ([x = 0, y = 0]: readonly number[]): number[][] => {
      const [toB, toA] = [Math.min(x, b - y), Math.min(y, a - x)];
      return [
        [a, y],
        [x, b],
        [0, y],
        [x, 0],
        [x - toB, y + toB],
        [x + toA, y - toA],
      ];
    };
    assert.equal(
      fewestMoves([0, 0], next, (jugs) => jugs.includes(target)),
      best,
    );
  }),

  'river-crossing': on('river', ({ view: { items, eats, seats, best } }) => {
    // A position lists who is still on the near side, the farmer included.
    const everyone = ['farmer', ...items];
    const eaten = eats.map(([hunter, prey]) => [must(items[hunter]), must(items[prey])]);
    const others = (side: readonly string[]): string[] => everyone.filter((who) => !side.includes(who));
    const isSafe = (side: readonly string[]): boolean =>
      side.includes('farmer') || !eaten.some((pair) => pair.every((who) => side.includes(who)));
    const next = (near: readonly string[]): string[][] => {
      const here = near.includes('farmer') ? near : others(near);
      const passengers = here.filter((who) => who !== 'farmer');
      return range(2 ** passengers.length)
        .map((n) => ['farmer', ...passengers.filter((_, i) => ((n >> i) & 1) === 1)])
        .filter((load) => load.length <= seats + 1)
        .map((load) => everyone.filter((who) => near.includes(who) !== load.includes(who)))
        .filter((side) => isSafe(side) && isSafe(others(side)));
    };
    assert.equal(
      fewestMoves(everyone, next, (near) => near.length === 0),
      best,
    );
  }),
});
