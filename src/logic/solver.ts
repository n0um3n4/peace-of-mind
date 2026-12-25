// The deduction engine that every logic puzzle here shares.
//
// A puzzle is a list of places: squares, lines between dots, symbols of a code. Each holds the set of values
// it could still take. A rule looks at some places and crosses out what can no longer be true. When only one value
// is left for a place, that is a forced move.
//
// This is an argument a person can follow, so finishing a puzzle this way proves it needs no guessing. It also
// proves that the answer is unique: every crossing-out was compulsory, so nothing else can fit.
import { type Address, type Table, at } from '../core/address.ts';
import { type Bits, type Options, bitsAt, isSingle, valueOf } from './options.ts';
import { type Finding, type Proof, prove } from './proof.ts';

/** Reasons are only worked out when somebody is going to read them. */
export type Reason = string | (() => string);
/** Keep only these options of a place. Without a reason, the text of the rule is used. */
export type Cut<A extends Address> = (place: A, keep: Bits, why?: Reason) => void;

/** A rule about a few places. */
export interface LocalRule<A extends Address> {
  readonly places: readonly A[];
  readonly text: string;
  readonly prune: (options: Options<A>, cut: Cut<A>) => void;
}

export type Rule<A extends Address> = LocalRule<A>;

/** Some places are still open: there may be several answers. */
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

export interface Solver<A extends Address> {
  readonly solve: (start: Table<A, Bits>) => Verdict<A>;
}

type OnCut<A extends Address> = (place: A, why: Reason) => void;

const inWords = (why: Reason): string => (typeof why === 'function' ? why() : why);

export function createSolver<A extends Address>(places: readonly A[], rules: readonly Rule<A>[]): Solver<A> {
  const rulesAt: Table<A, number[]> = places.map(() => []);
  rules.forEach((rule, id) => {
    for (const place of rule.places) at(rulesAt, place).push(id);
  });

  /** Apply forced moves until nothing changes. False if some rule can no longer be kept. */
  function settle(options: Options<A>, onCut: OnCut<A> | null): boolean {
    const queue = rules.map((_, id) => id);
    const waiting = new Set(queue);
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
      onCut?.(place, why ?? text);
      for (const id of at(rulesAt, place)) {
        if (waiting.has(id)) continue;
        waiting.add(id);
        queue.push(id);
      }
    };
    // First in, first out. The queue grows as we go.
    for (const id of queue) {
      waiting.delete(id);
      const rule = at(rules, id);
      text = rule.text;
      rule.prune(options, cut);
      // oxlint-disable-next-line typescript/no-unnecessary-condition -- `cut` may just have set it
      if (failed) return false;
    }
    return true;
  }

  /** Deduce as much as possible. Returns null if the clues contradict each other. */
  function deduce(start: Table<A, Bits>, found: Finding<A>[] | null): Options<A> | null {
    const options: Options<A> = Int32Array.from(start);
    const note = (place: A, why: Reason): void => {
      const bits = bitsAt(options, place);
      if (found && isSingle(bits)) found.push({ place, value: valueOf(bits), why: inWords(why) });
    };
    return settle(options, found && note) ? options : null;
  }

  return {
    solve(start) {
      const options = deduce(start, null);
      if (!options) return IMPOSSIBLE;
      const unclear = places.filter((place) => !isSingle(bitsAt(options, place)));
      if (unclear.length > 0) return { status: 'stuck', options, unclear };
      return prove<A>(Array.from(options, valueOf), () => {
        const found: Finding<A>[] = [];
        deduce(start, found);
        return found;
      });
    },
  };
}
