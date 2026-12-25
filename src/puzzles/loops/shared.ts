// What the puzzles drawn with lines have in common.
import { type Link, at } from '../../core/address.ts';
import { type Proof, explain } from '../../logic/proof.ts';
import type { LineCount, LineStep } from '../../machines/content.ts';

const COUNTS = [0, 1, 2] as const;
/** The solver numbers its options from 1, and option 1 means "no line here". */
export const toCount = (value: number): LineCount => at(COUNTS, value - 1);

/** The hints of a puzzle in which only lines have to be found. */
export const lineSteps = (proof: Proof<Link>, say: (link: Link, value: number) => string): LineStep[] =>
  explain(proof, say).map(({ at: link, value, text }) => ({
    bank: 'link',
    at: link,
    value: toCount(value),
    text,
  }));
