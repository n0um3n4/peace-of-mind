// What the puzzles with yes/no squares have in common.
import { NO, YES } from '../../logic/options.ts';
import type { Mark } from '../../machines/content.ts';

/** What the solver proved, as the marks of the board. */
export const toMark = (value: number): Mark => (value === YES ? YES : NO);
