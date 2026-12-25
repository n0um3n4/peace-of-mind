// Moves for puzzles in which things are moved around: tiles, discs, water, passengers.
//
// The state is where everything stands now, together with the steps that led there. The steps are kept because
// they are what a player wants to know at the end ("solved in 12 moves"), and because they are the shortest
// honest way to save the game: whatever can be replayed is allowed.
import type { Reader } from '../core/parse.ts';
import { type Moves, type Outcome, done } from './machine.ts';

export interface Journey<Position, Step> {
  readonly position: Position;
  readonly taken: readonly Step[];
}

export function journeyMoves<Position, Step>(rules: {
  readonly start: Position;
  /** Where one step leads, or why it is not allowed. */
  readonly take: (position: Position, step: Step) => Outcome<Position>;
  readonly parse: Reader<Step>;
}): Moves<Journey<Position, Step>, Step> {
  return {
    start: { position: rules.start, taken: [] },
    run(journey, program) {
      let { position } = journey;
      let remark: string | undefined;
      for (const step of program) {
        const outcome = rules.take(position, step);
        if (!outcome.ok) return outcome;
        ({ state: position, remark } = outcome);
      }
      return done(
        program.length === 0 ? journey : { position, taken: [...journey.taken, ...program] },
        remark,
      );
    },
    record: ({ taken }) => taken,
    parse: rules.parse,
  };
}
