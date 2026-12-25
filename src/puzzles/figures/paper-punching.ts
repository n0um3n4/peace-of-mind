import { lastOf, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import { type Ink, frames, svg } from '../../drawing/figure.ts';
import {
  type Crease,
  GHOST,
  type Layer,
  OPEN_SHEET,
  type Paper,
  SHEET,
  baseOf,
  clearance,
  fold,
  foldInk,
  halfway,
  paperInk,
  unfoldPoint,
} from '../../drawing/paper.ts';
import type { Point } from '../../drawing/polygon.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const HOLE = 4.5;
const hole = ([x, y]: Point): Ink => ({ kind: 'disc', x, y, radius: HOLE, fill: 'solid' });
const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x2 - x1, y2 - y1);
const allApart = (points: readonly Point[], least: number): boolean =>
  points.every((a, i) => points.slice(i + 1).every((b) => distance(a, b) > least));
/** Two layers folded exactly onto each other give the same hole. */
const unique = (points: readonly Point[]): readonly Point[] =>
  points.filter((point, i) => points.findIndex((other) => distance(point, other) < 1) === i);

/** Creases that do not split the sheet in half: a strip along one side, or a corner. */
function offCenter(rng: Rng): Crease {
  const [near, far, middle] = [8, 92, 50];
  const strip = rng.pick([29, 34]);
  return rng.pick<Crease>([
    { at: [near + strip, 0], toward: [-1, 0] },
    { at: [far - strip, 0], toward: [1, 0] },
    { at: [0, near + strip], toward: [0, -1] },
    { at: [0, far - strip], toward: [0, 1] },
    { at: [middle, near], toward: [-1, -1] },
    { at: [middle, near], toward: [1, -1] },
    { at: [middle, far], toward: [-1, 1] },
    { at: [middle, far], toward: [1, 1] },
  ]);
}

/** Places for the holes, clearly on or off every layer. One that clips an edge would be impossible to judge. */
function findHoles(rng: Rng, paper: Paper, wanted: number): readonly Point[] | null {
  const isClear = (spot: Point): boolean =>
    paper.layers.every(({ points }) => Math.abs(clearance(points, spot)) > HOLE + 2.5);
  const holes: Point[] = [];
  for (const n of rng.shuffle(range(21 * 21))) {
    const spot: Point = [10 + (n % 21) * 4, 10 + Math.floor(n / 21) * 4];
    const isFree = holes.every((other) => distance(other, spot) > 3 * HOLE);
    if (holes.length < wanted && clearance(baseOf(paper), spot) > 0 && isClear(spot) && isFree)
      holes.push(spot);
  }
  return holes.length === wanted ? holes : null;
}

/** An unfolded sheet, and what is wrong with it. */
interface Result {
  readonly points: readonly Point[];
  readonly why: string;
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { folds: 1, holes: 2, startsOffCenter: false },
    medium: { folds: 2, holes: 1, startsOffCenter: false },
    hard: { folds: 2, holes: 2, startsOffCenter: true },
  },
  rules: [
    'The sheet is folded as shown and holes are punched through every layer. Where are the holes once it is open again?',
    'Unfold in your head one step at a time. Each hole in a flap appears again on the other side of the fold, at the same distance.',
  ],
  made: 'The sheet is treated as a stack of layers, and every layer remembers how it was folded. A hole goes through each layer that lies under it, and is traced back to where that layer came from. The wrong options skip a fold, or slide a flap where it should flip.',
  generate(rng, { folds, holes, startsOffCenter }) {
    return retry(() => {
      const papers: Paper[] = [OPEN_SHEET];
      while (papers.length <= folds) {
        const before = lastOf(papers);
        const isFirst = papers.length === 1;
        const crease = startsOffCenter && isFirst ? offCenter(rng) : rng.pick(halfway(baseOf(before)));
        const next = fold(before, crease);
        if (!next) return null;
        papers.push(next);
      }
      const paper = lastOf(papers);
      const punched = findHoles(rng, paper, holes);
      if (!punched) return null;
      const holesIn = punched.flatMap((spot) =>
        paper.layers.filter(({ points }) => clearance(points, spot) > 0).map((layer) => ({ spot, layer })),
      );
      /** Where the holes are after unfolding, for some of the layers or with one fold done wrong. */
      const trace = (
        options: { readonly until?: number; readonly slipped?: number } = {},
        test: (layer: Layer) => boolean = () => true,
      ): readonly Point[] =>
        unique(
          holesIn
            .filter(({ layer }) => test(layer))
            .map(({ spot, layer }) => unfoldPoint(paper, layer, spot, options)),
        );
      const answer = trace();
      if (answer.length <= holes || !allApart(answer, 2.6 * HOLE)) return null;
      // Every fold has to matter, or the picture would show a step that changes nothing.
      if (!range(folds).every((n) => holesIn.some(({ layer }) => layer.folds.includes(n)))) return null;

      const slips = paper.folds.flatMap(({ flip, mistake }, n): Result[] => {
        const which = folds > 1 ? ` in step ${n + 1}` : '';
        return [
          {
            points: trace({}, (layer) => !layer.folds.includes(n)),
            why: `The holes in the part that was folded over${which} are missing.`,
          },
          {
            points: trace({ slipped: n }),
            why: `Unfolding${which} should flip the holes across the fold. Here they were ${mistake.word} over instead.`,
          },
          {
            points: unique([...answer, ...answer.map(flip)]),
            why: `There are holes too many. The flap${which} did not reach that far, so nothing was punched there.`,
          },
        ];
      });
      const whole: Result[] = [
        {
          points: answer.map(([x, y]) => [100 - x, y]),
          why: 'This is the mirror image, as if the sheet had been folded from the other side.',
        },
        {
          points: answer.map(([x, y]) => [x, 100 - y]),
          why: 'This is upside down, as if the sheet had been folded from the other side.',
        },
        {
          points: answer.map(([x, y]) => [y, 100 - x]),
          why: 'The pattern is right, but the sheet has been given a quarter turn.',
        },
      ];
      const looksPlausible = ({ points }: Result): boolean =>
        points.every((point) => clearance(SHEET, point) > HOLE) && allApart(points, 2 * HOLE);

      const sheet = (points: readonly Point[]) =>
        pictureOption([{ kind: 'polygon', points: SHEET, fill: 'paper' }, ...points.map(hole)]);
      const steps = papers.map((before, i) => {
        const next = paper.folds[i];
        return svg([
          GHOST,
          ...paperInk(before),
          ...(next ? foldInk(next, baseOf(before)) : punched.map(hole)),
        ]);
      });
      const undone = papers.map((before, until) =>
        svg([GHOST, ...paperInk(before), ...trace({ until }).map(hole)]),
      );
      return question(rng, {
        prompt: 'Which sheet do you get when it is unfolded?',
        layout: 'figures',
        stage: frames(steps),
        right: sheet(answer),
        wrong: [...rng.shuffle(slips), ...rng.shuffle(whole)]
          .filter(looksPlausible)
          .map(({ points, why }) => ({ ...sheet(points), why })),
        explain: [
          'Unfolded one step at a time, each hole in a flap appears on both sides of its fold:',
          frames(undone.toReversed()),
        ],
      });
    });
  },
});
