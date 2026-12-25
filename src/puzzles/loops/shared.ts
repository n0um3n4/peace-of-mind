// What the puzzles drawn with lines have in common.
import { type Address, type Dot, type Link, at } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import type { Lattice } from '../../core/lattice.ts';
import { YES } from '../../logic/options.ts';
import { type Proof, explain } from '../../logic/proof.ts';
import type { DotLook, LineCount, LineStep, LinesContent } from '../../machines/content.ts';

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

/** Words for a line between two squares. */
export const drawOrSkip =
  <A extends Address>({ points, ends }: Lattice<A>) =>
  (link: Link, value: number): string => {
    const [a, b] = at(ends, link);
    return value === YES
      ? `Draw ${points.name(a)} to ${points.name(b)}`
      : `No line from ${points.name(a)} to ${points.name(b)}`;
  };

/** Puts something on every square that lines can run through. */
export const drawDots = (grid: Grid<Dot>, look: (dot: Dot) => DotLook): LinesContent['view']['nodes'] =>
  grid.cells.map((dot) => ({ x: grid.xOf(dot), y: grid.yOf(dot), ...look(dot) }));
