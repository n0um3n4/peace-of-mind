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

/**
 * Breadth-first search: looks at everything reachable in 1 step, then 2, and so on. The first time it meets the
 * goal is therefore the shortest way there. Null if there is no way.
 */
export function shortestRoute<Position, Step>(
  start: Position,
  rules: {
    readonly isDone: (position: Position) => boolean;
    /** Every legal step from here, with where it leads. */
    readonly steps: (position: Position) => readonly { readonly step: Step; readonly to: Position }[];
    /** A text that is the same only for equal positions. */
    readonly key: (position: Position) => string;
  },
): readonly Step[] | null {
  const seen = new Set([rules.key(start)]);
  let layer = [{ position: start, route: [] as readonly Step[] }];
  while (layer.length > 0) {
    const goal = layer.find(({ position }) => rules.isDone(position));
    if (goal) return goal.route;
    const next: typeof layer = [];
    for (const { position, route } of layer) {
      for (const { step, to } of rules.steps(position)) {
        if (seen.has(rules.key(to))) continue;
        seen.add(rules.key(to));
        next.push({ position: to, route: [...route, step] });
      }
    }
    layer = next;
  }
  return null;
}
