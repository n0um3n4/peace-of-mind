// The goal of puzzles that can be solved in many ways: some position has to be reached, and any way there will do.
import type { Journey } from './journey.ts';
import type { Goal } from './machine.ts';

export function routeGoal<Position, Step>(rules: {
  readonly isDone: (position: Position) => boolean;
  /** The steps that lead from here to the goal. */
  readonly route: (position: Position) => readonly Step[];
  /** Words for the next step, given how many are left after it. */
  readonly say: (step: Step, position: Position, left: number) => string;
  /** Words for the end, given how many steps were taken. */
  readonly summary: (count: number) => string;
}): Goal<Journey<Position, Step>, Step, never> {
  return {
    isSolved: ({ position }) => rules.isDone(position),
    finish: ({ position }) => rules.route(position),
    hint({ position }) {
      const route = rules.route(position);
      const [next] = route;
      return next === undefined
        ? null
        : { text: rules.say(next, position, route.length - 1), program: [next] };
    },
    summary: ({ taken }) => rules.summary(taken.length),
  };
}
