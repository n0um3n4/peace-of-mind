// Three ways to turn an answer into a good puzzle.
//
//   strip    has too many clues: take some away while the puzzle can still be proven
//   reveal   has too few: add clues until it can be proven
//   repair   has no answer that can be proven: change a little and see whether that helps
//
// Each of them hands back the proof together with the puzzle it is about. That matters: it would be easy to
// prove one set of clues and publish another, and nobody would notice until a player got stuck.
import type { Address } from '../core/address.ts';
import type { Rng } from '../core/random.ts';
import type { Proof } from './proof.ts';
import type { Verdict } from './solver.ts';

/** Clues, and the proof that these clues are enough. */
export interface Proven<Clue, A extends Address> {
  readonly clues: ReadonlySet<Clue>;
  readonly proof: Proof<A>;
}

/**
 * Remove clues one at a time, in random order, keeping each removal only if the puzzle can still be proven.
 * What survives is a set where every clue earns its place (down to `least`). Null if even all of them together
 * are not enough.
 */
export function strip<Clue, A extends Address>(
  clues: Iterable<Clue>,
  rng: Rng,
  prove: (clues: ReadonlySet<Clue>) => Verdict<A>,
  least = 0,
): Proven<Clue, A> | null {
  const all = new Set(clues);
  const verdict = prove(all);
  if (verdict.status !== 'solved') return null;
  let best: Proven<Clue, A> = { clues: all, proof: verdict };
  for (const clue of rng.shuffle(all)) {
    if (best.clues.size <= least) break;
    const fewer = new Set(best.clues);
    fewer.delete(clue);
    const proof = prove(fewer);
    if (proof.status === 'solved') best = { clues: fewer, proof };
  }
  return best;
}

/** Give away one more unclear place at a time until the rest can be proven. */
export function reveal<A extends Address>(
  shown: Iterable<A>,
  rng: Rng,
  prove: (shown: ReadonlySet<A>) => Verdict<A>,
): Proven<A, A> {
  const clues = new Set(shown);
  for (;;) {
    const verdict = prove(clues);
    if (verdict.status === 'solved') return { clues, proof: verdict };
    // The clues all come from one true answer, so they cannot contradict each other.
    if (verdict.status === 'impossible') throw new Error('The clues contradict each other');
    clues.add(rng.pick(verdict.unclear));
  }
}

/** How far from done? */
const distance = <A extends Address>(verdict: Verdict<A>): number =>
  verdict.status === 'solved' ? 0 : verdict.status === 'stuck' ? verdict.unclear.length : Infinity;

/**
 * Repair instead of retry. For many puzzles almost no random answer is unique, so starting over wastes nearly
 * all the work. Instead: change a small part of the answer where the solver got stuck, and keep the change if
 * no more places are left open than before. `change` may return null if an idea was no good.
 */
export function repair<Candidate, A extends Address>(
  first: Candidate,
  steps: {
    readonly tries: number;
    readonly prove: (candidate: Candidate) => Verdict<A>;
    readonly change: (candidate: Candidate, verdict: Exclude<Verdict<A>, Proof<A>>) => Candidate | null;
  },
): { readonly candidate: Candidate; readonly proof: Proof<A> } | null {
  let candidate = first;
  let verdict = steps.prove(first);
  for (let i = 0; i < steps.tries && verdict.status !== 'solved'; i++) {
    const changed = steps.change(candidate, verdict);
    if (changed === null) continue;
    const next = steps.prove(changed);
    if (next.status !== 'impossible' && distance(next) <= distance(verdict)) {
      [candidate, verdict] = [changed, next];
    }
  }
  return verdict.status === 'solved' ? { candidate, proof: verdict } : null;
}
