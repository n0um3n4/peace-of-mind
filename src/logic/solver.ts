// The deduction engine that every logic puzzle here shares.
//
// A puzzle is a list of places: squares, lines between dots, symbols of a code. Each holds the set of values
// it could still take. A rule looks at some places and crosses out what can no longer be true. The engine
// derives every move from that:
//
//   forced move    the rules alone leave only this
//   what-if move   suppose this were true: after a few forced moves a rule breaks, so it is not
//
// Both are arguments a person can follow, so finishing a puzzle this way proves it needs no guessing. It also
// proves that the answer is unique: every crossing-out was compulsory, so nothing else can fit. (The tests
// check that claim with separate brute-force solvers that share none of this code.)
import { type Address, type Table, at } from '../core/address.ts';
import type { Rng } from '../core/random.ts';
import { type Bits, type Options, bitsAt, isSingle, lowestOf, valueOf } from './options.ts';
import { type Finding, type Proof, prove } from './proof.ts';

/** Reasons are only worked out when somebody is going to read them. */
export type Reason = string | (() => string);
/** Keep only these options of a place. Without a reason, the text of the rule is used. */
export type Cut<A extends Address> = (place: A, keep: Bits, why?: Reason) => void;

/** A rule about a few places. */
export interface LocalRule<A extends Address> {
  readonly whole?: undefined;
  readonly places: readonly A[];
  readonly text: string;
  readonly prune: (options: Options<A>, cut: Cut<A>) => void;
}

/** A rule about the board as a whole ("one loop", "all joined"). Checked last, because it costs the most. */
export interface BoardRule<A extends Address> {
  readonly whole: true;
  readonly text: string;
  /** False when all is well. True, or a more exact sentence, when the rule can no longer be kept. */
  readonly broken: (options: Options<A>) => boolean | string;
}

export type Rule<A extends Address> = LocalRule<A> | BoardRule<A>;

/** Some places are still open: there may be several answers, or the arguments got too long. */
export interface Stuck<A extends Address> {
  readonly status: 'stuck';
  readonly options: Options<A>;
  readonly unclear: readonly A[];
}
/** The clues contradict each other. */
export interface Impossible {
  readonly status: 'impossible';
}
export const IMPOSSIBLE: Impossible = { status: 'impossible' };

export type Verdict<A extends Address> = Proof<A> | Stuck<A> | Impossible;

export interface SolveSettings<A extends Address> {
  /** The longest what-if argument allowed; 0 means forced moves only. This is the difficulty dial. */
  readonly chain?: number;
  /**
   * The engine reports what it finds out, so a place with one option from the start is never mentioned.
   * Usually that is right: it is a printed clue. But if the player has to fill it in, hints would run dry
   * just before the end. For such a place this returns the reason, which then becomes one of the first steps.
   */
  readonly obvious?: (place: A) => string | null;
}

export interface BuildSettings<A extends Address> {
  /** The bit to try first, if there is a favorite. */
  readonly prefer?: (place: A) => Bits;
  readonly budget?: number;
}

export interface Solver<A extends Address> {
  readonly solve: (start: Table<A, Bits>, settings?: SolveSettings<A>) => Verdict<A>;
  /**
   * Run the engine as a builder: fill the board at random while obeying every rule. This is how answers are
   * made for puzzles whose rules random filling would almost never satisfy. Null when the budget runs out.
   */
  readonly build: (start: Table<A, Bits>, rng: Rng, settings?: BuildSettings<A>) => Options<A> | null;
}

interface Clash {
  readonly why: Reason;
  readonly decided: number;
}
/** The argument got too long for a person to follow. */
const TOO_LONG = Symbol('too long');
type OnCut<A extends Address> = (place: A, why: Reason) => void;

const inWords = (why: Reason): string => (typeof why === 'function' ? why() : why);

export function createSolver<A extends Address>(places: readonly A[], rules: readonly Rule<A>[]): Solver<A> {
  const local = rules.filter((rule) => rule.whole !== true);
  const whole = rules.filter((rule) => rule.whole === true);
  const rulesAt: Table<A, number[]> = places.map(() => []);
  local.forEach((rule, id) => {
    for (const place of rule.places) at(rulesAt, place).push(id);
  });
  const everyRule = local.map((_, id) => id);
  const waiting = new Uint8Array(local.length);

  /** Apply forced moves until nothing changes. Returns null if all is well, or what went wrong. */
  function settle(
    options: Options<A>,
    ruleIds: readonly number[],
    limit: number,
    onCut: OnCut<A> | null,
  ): Clash | typeof TOO_LONG | null {
    const queue = [...ruleIds];
    waiting.fill(0);
    for (const id of ruleIds) waiting[id] = 1;
    let decided = 0;
    let failed = false;
    let text = '';
    const cut: Cut<A> = (place, keep, why) => {
      const had = bitsAt(options, place);
      const left = had & keep;
      if (left === had) return;
      options[place] = left;
      if (left === 0) {
        failed = true;
        return;
      }
      if (isSingle(left)) decided++;
      onCut?.(place, why ?? text);
      for (const id of at(rulesAt, place)) {
        if (waiting[id] === 1) continue;
        waiting[id] = 1;
        queue.push(id);
      }
    };
    // First in, first out, so contradictions are found by the shortest route. The queue grows as we go.
    for (const id of queue) {
      waiting[id] = 0;
      const rule = at(local, id);
      text = rule.text;
      rule.prune(options, cut);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- `cut` may just have set it
      if (failed) return { why: rule.text, decided };
      if (decided > limit) return TOO_LONG;
    }
    for (const rule of whole) {
      const problem = rule.broken(options);
      if (problem !== false) return { why: problem === true ? rule.text : problem, decided };
    }
    return null;
  }

  /**
   * Look for a value that leads to a contradiction. The shortcut that keeps this fast: if assuming A forced B
   * and nothing broke, then assuming B alone cannot break anything either, because everything B leads to was
   * already part of what A led to. So every place A settled is one test we can skip.
   */
  function findWhatIf(options: Options<A>, limit: number, cursor: number) {
    const harmless: Options<A> = new Int32Array(places.length);
    for (let n = 0; n < places.length; n++) {
      const place = at(places, (cursor + n) % places.length);
      if (isSingle(bitsAt(options, place))) continue;
      for (let rest = bitsAt(options, place); rest !== 0; rest &= rest - 1) {
        const bit = lowestOf(rest);
        if ((bitsAt(harmless, place) & bit) !== 0) continue;
        const trial: Options<A> = options.slice();
        trial[place] = bit;
        const clash = settle(trial, at(rulesAt, place), limit, null);
        if (clash === TOO_LONG) continue;
        if (clash) return { place, bit, ...clash };
        for (let other = 0; other < trial.length; other++) {
          const only = trial[other] ?? 0;
          if (isSingle(only)) harmless[other] = (harmless[other] ?? 0) | only;
        }
      }
    }
    return null;
  }

  /**
   * Deduce as much as possible. `limits` are the lengths of what-if argument to try, shortest first; after
   * every success it starts again from the shortest. Returns null if the clues contradict each other.
   */
  function deduce(start: Table<A, Bits>, limits: readonly number[], found: Finding<A>[] | null) {
    const options: Options<A> = Int32Array.from(start);
    const note = (place: A, why: Reason): void => {
      const bits = bitsAt(options, place);
      if (found && isSingle(bits)) found.push({ place, value: valueOf(bits), why: inWords(why) });
    };
    const onCut = found && note;
    if (settle(options, everyRule, Infinity, onCut)) return null;
    let cursor = 0;
    let level = 0;
    while (level < limits.length) {
      const refuted = findWhatIf(options, at(limits, level), cursor);
      if (!refuted) {
        level++;
        continue;
      }
      const { place, bit, why, decided } = refuted;
      options[place] = bitsAt(options, place) & ~bit;
      if (bitsAt(options, place) === 0) return null;
      const after = decided > 0 ? `, ${decided} forced ${decided === 1 ? 'move' : 'moves'} later,` : '';
      note(place, () => `otherwise${after} this rule would break: ${inWords(why)}`);
      if (settle(options, at(rulesAt, place), Infinity, onCut)) return null;
      cursor = place;
      level = 0;
    }
    return options;
  }

  function solve(start: Table<A, Bits>, { chain = Infinity, obvious }: SolveSettings<A> = {}): Verdict<A> {
    const options = deduce(start, chain > 0 ? [chain] : [], null);
    if (!options) return IMPOSSIBLE;
    const unclear = places.filter((place) => !isSingle(bitsAt(options, place)));
    if (unclear.length > 0) return { status: 'stuck', options, unclear };
    return prove<A>(Array.from(options, valueOf), () => {
      const found: Finding<A>[] = places.flatMap((place) => {
        const why = isSingle(at(start, place)) ? obvious?.(place) : null;
        return why ? [{ place, value: valueOf(at(start, place)), why }] : [];
      });
      // Tell it with short arguments before long ones. The last resort is deliberately not capped at `chain`:
      // which arguments fit under a cap depends on the order they are tried in, so this telling could get
      // stuck on a puzzle that the first pass finished.
      deduce(start, chain > 0 ? [1, 3, 8, 20, Infinity] : [], found);
      return found;
    });
  }

  function build(
    start: Table<A, Bits>,
    rng: Rng,
    { prefer, budget = 3000 }: BuildSettings<A> = {},
  ): Options<A> | null {
    const first: Options<A> = Int32Array.from(start);
    if (settle(first, everyRule, Infinity, null)) return null;
    const order = rng.shuffle(places);
    let left = budget;
    const extend = (options: Options<A>, from: number): Options<A> | null => {
      let position = from;
      while (position < order.length && isSingle(bitsAt(options, at(order, position)))) position++;
      if (position === order.length) return options;
      const place = at(order, position);
      const bits: Bits[] = [];
      for (let rest = bitsAt(options, place); rest !== 0; rest &= rest - 1) bits.push(lowestOf(rest));
      const favorite = prefer?.(place);
      const mixed = rng.shuffle(bits);
      const tries = [...mixed.filter((bit) => bit === favorite), ...mixed.filter((bit) => bit !== favorite)];
      for (const bit of tries) {
        if (left-- <= 0) return null;
        const trial: Options<A> = options.slice();
        trial[place] = bit;
        if (settle(trial, at(rulesAt, place), Infinity, null)) continue;
        const done = extend(trial, position + 1);
        if (done) return done;
      }
      return null;
    };
    return extend(first, 0);
  }

  return { solve, build };
}
