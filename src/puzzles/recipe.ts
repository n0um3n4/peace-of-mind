// How to add a kind of puzzle: say which board it uses, describe the three levels, and write a generator that
// ends at one of the gates in fair.ts.
import type { Level } from '../core/level.ts';
import type { Rng } from '../core/random.ts';
import type { BoardName, Contents } from '../machines/content.ts';
import type { Fair } from './fair.ts';

export interface Recipe<Board extends BoardName, Settings> {
  readonly board: Board;
  /** The dials of the generator, one set per level. */
  readonly levels: Readonly<Record<Level, Settings>>;
  /** How to play, one line each. */
  readonly rules: readonly string[];
  /** How such a puzzle is made, for the curious. */
  readonly made: string;
  /** Must depend on nothing but its arguments: the same seed has to give the same puzzle everywhere. */
  readonly generate: (rng: Rng, settings: Settings) => Fair<Contents[Board]>;
}

/** A finished puzzle: a `Setup` that has been checked, and what there is to say about it. */
export type Made<Board extends BoardName = BoardName> = {
  readonly [B in Board]: {
    readonly board: B;
    readonly content: Fair<Contents[B]>;
    readonly rules: readonly string[];
    readonly made: string;
  };
}[Board];

/** A recipe with its dials built in. This is all that the rest of the program needs to know about it. */
export interface PuzzleType<Board extends BoardName = BoardName> {
  readonly make: (rng: Rng, level: Level) => Made<Board>;
}

export const definePuzzle = <Board extends BoardName, Settings>({
  board,
  levels,
  rules,
  made,
  generate,
}: Recipe<Board, Settings>): PuzzleType<Board> => ({
  make: (rng, level) => ({ board, rules, made, content: generate(rng, levels[level]) }),
});
