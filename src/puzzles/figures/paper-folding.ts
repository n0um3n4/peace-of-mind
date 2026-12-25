import { at, lastOf, range } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { hypot } from '../../core/steady.ts';
import { type Drawing, type Shape, frames, project, shapeInk, svg } from '../../drawing/figure.ts';
import {
  type Crease,
  GHOST,
  OPEN_SHEET,
  type Paper,
  baseOf,
  clearance,
  fold,
  foldInk,
  foldPoint,
  halfway,
  paperInk,
  unfoldPoint,
} from '../../drawing/paper.ts';
import { type Point, type Polygon, center } from '../../drawing/polygon.ts';
import { pictureOption, question } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const SHAPES: readonly Shape[] = ['flag', 'L-shape', 'arrow', 'half circle', 'triangle', 'teardrop'];
const isStraight = ({ toward }: Crease): boolean => toward.some((n) => Math.abs(n) < 0.01);
const distance = ([x1, y1]: Point, [x2, y2]: Point): number => hypot(x1 - x2, y1 - y2);

/** Places on the folded sheet that keep clear of the edges and of each other. */
function findSpots(rng: Rng, base: Polygon, wanted: number, radius: number): readonly Point[] | null {
  const spots: Point[] = [];
  for (const n of rng.shuffle(range(17 * 17))) {
    const spot: Point = [10 + (n % 17) * 5, 10 + Math.floor(n / 17) * 5];
    const isFree =
      clearance(base, spot) > radius + 2 && spots.every((other) => distance(other, spot) > 2 * radius + 5);
    if (spots.length < wanted && isFree) spots.push(spot);
  }
  return spots.length === wanted ? spots : null;
}

/** A drawing on the folded sheet, and what is wrong with it. */
interface Result {
  readonly drawing: Drawing;
  readonly why: string;
}

export default definePuzzle({
  board: 'choice',
  levels: {
    easy: { folds: 1, marks: 3, radius: 9, straight: true },
    medium: { folds: 1, marks: 4, radius: 9, straight: false },
    hard: { folds: 2, marks: 3, radius: 7, straight: false },
  },
  rules: [
    'The sheet is transparent, so what is drawn on it stays visible from both sides. Fold it along the dashed line, in the direction of the arrow.',
    'Whatever is on the flap is flipped over as it lands, like a mirror image across the fold.',
  ],
  made: 'The folded sheet is made first. Each mark is then given to one of the layers and traced back to where it must have been on the open sheet. The wrong options move a flap without turning it over, or lose it completely.',
  generate(rng, { folds, marks, radius, straight }) {
    return retry(() => {
      const papers: Paper[] = [OPEN_SHEET];
      while (papers.length <= folds) {
        const paper = lastOf(papers);
        const next = fold(
          paper,
          rng.pick(halfway(baseOf(paper)).filter((crease) => !straight || isStraight(crease))),
        );
        if (!next) return null;
        papers.push(next);
      }
      const paper = lastOf(papers);
      const base = baseOf(paper);
      const spots = findSpots(rng, base, marks, radius);
      if (!spots) return null;
      const owners = spots.map(() => rng.pick(paper.layers));
      const isMovedBy = (mark: number, number: number): boolean => at(owners, mark).folds.includes(number);
      const everyFoldMatters = range(folds).every((n) => range(marks).some((mark) => isMovedBy(mark, n)));
      if (new Set(owners).size < 2 || !everyFoldMatters) return null;

      const shapes = rng.sample(SHAPES, marks);
      const folded = spots.map(([x, y], i) =>
        shapeInk(at(shapes, i), { x, y, radius, turn: rng.int(8) * 45, flip: rng.chance(0.5) }),
      );
      const open = folded.flatMap((ink, i) =>
        project([ink], (point) => unfoldPoint(paper, at(owners, i), point)),
      );
      /** Folds it again, with one fold done wrong for some of the marks. */
      const refold = (slipped: number, isWrong: (mark: number) => boolean): Drawing =>
        open.flatMap((ink, i) =>
          project([ink], (point) => foldPoint(paper, at(owners, i), point, isWrong(i) ? slipped : undefined)),
        );

      const slips = range(folds).map((n): readonly Result[] => {
        const onFlap = range(marks).filter((mark) => isMovedBy(mark, n));
        const { word } = at(paper.folds, n).mistake;
        const how = `${word} ${word === 'slid' ? 'across' : 'around'}`;
        const which = folds > 1 ? ` of fold ${n + 1}` : '';
        return [
          {
            drawing: refold(n, () => true),
            why: `What was on the flap${which} has been ${how}. Folding flips it over, like a mirror.`,
          },
          {
            drawing: refold(n, (mark) => mark === onFlap[0]),
            why: `One of the marks on the flap was ${how} instead of flipped over.`,
          },
          {
            drawing: folded.filter((_, mark) => !onFlap.includes(mark)),
            why: `What was on the flap${which} is missing. The sheet is transparent, so it still shows.`,
          },
        ];
      });
      const flips = halfway(base).map(({ flip }): Result => ({
        drawing: project(folded, flip),
        why: 'The whole folded sheet has been flipped over once too often.',
      }));
      // A mark that sticks out or lies on top of another would give a wrong option away at a glance.
      const looksPlausible = ({ drawing }: Result): boolean => {
        const outlines = drawing.flatMap((ink) => (ink.kind === 'disc' ? [] : [ink.points]));
        const middles = outlines.map(center);
        return (
          outlines.flat().every((point) => clearance(base, point) > 0) &&
          middles.every((a, i) => middles.slice(i + 1).every((b) => distance(a, b) > 2 * radius))
        );
      };
      const [firstSlip, ...otherSlips] = slips.flat();
      const [firstFlip, ...otherFlips] = flips;
      const wrong = [firstSlip, firstFlip, ...rng.shuffle([...otherSlips, ...otherFlips])];

      const sheet = (drawing: Drawing) =>
        pictureOption([GHOST, { kind: 'polygon', points: base, fill: 'none' }, ...drawing]);
      const stages = paper.folds.map((step, i) => {
        const before = at(papers, i);
        const bottom = before.layers.slice(0, 1);
        return svg([
          GHOST,
          ...paperInk({ layers: bottom }),
          ...(i === 0 ? open : []),
          ...foldInk(step, baseOf(before)),
        ]);
      });
      return question(rng, {
        prompt: 'What does the transparent sheet look like once it is folded?',
        layout: 'figures',
        stage: frames(stages),
        right: sheet(folded),
        wrong: wrong
          .filter((result) => result !== undefined)
          .filter(looksPlausible)
          .map(({ drawing, why }) => ({ ...sheet(drawing), why })),
        explain: [
          'Marks on the part that stays still do not change.',
          'Marks on the flap land the same distance from the fold, on the other side, and flipped over.',
        ],
      });
    });
  },
});
