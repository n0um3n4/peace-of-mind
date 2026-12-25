import assert from 'node:assert/strict';
import type { ChoiceContent } from '../../src/machines/content.ts';
import { groupsIn, must, permutations, range, sum } from '../support/basics.ts';
import {
  EVERY_TURN,
  type Matrix,
  NO_TURN,
  type Vector,
  apply,
  canShow,
  combine,
  isSame,
  opposite,
  oppositeNumber,
  turnBack,
} from '../support/cubes.ts';
import {
  type Mark,
  type Marks,
  type Path,
  type Point,
  type Reading,
  SIDE_COUNT,
  distance,
  distanceToEdge,
  distanceToOutline,
  drawingsIn,
  edgesOf,
  firstDrawing,
  isAccent,
  isCrease,
  isDisc,
  isInside,
  isPath,
  looksAlike,
  looksAlikeAnywhere,
  middleOf,
  moveMarks,
  pointOn,
  readFigure,
} from '../support/drawings.ts';
import { checkFamily, on } from '../support/family.ts';

const drawnOptions = ({ view }: ChoiceContent): Marks[] => view.options.map(({ html }) => firstDrawing(html));
/** The heart of every test here: judged by eye, exactly one option is right, and it is the stored answer. */
function onlyAnswerFits<T>(
  options: readonly T[],
  { answer }: ChoiceContent,
  fits: (option: T) => boolean,
): void {
  const fitting = options.flatMap((option, i) => (fits(option) ? [i] : []));
  assert.deepEqual(fitting, [answer], 'only the answer fits');
}
const onlyFigureFits = (content: ChoiceContent, fits: (figure: Reading) => boolean): void =>
  onlyAnswerFits(drawnOptions(content).map(readFigure), content, fits);

// ---- Rules that change a figure step by step ----

type Property = keyof Reading;
type Value = Reading[Property];
const PROPERTIES: readonly Property[] = ['shape', 'fill', 'size', 'turn', 'flip', 'inner', 'dots', 'spot'];
const eighths = (n: number): number => ((n % 8) + 8) % 8;
/** These go round and round: after 7 comes 0. */
const isRound = (property: Property): boolean => property === 'turn' || property === 'spot';
/** A triangle, a square, a pentagon... can be counted by their sides. */
const numberFor = (value: Value): number | undefined =>
  typeof value === 'number' ? value : [...SIDE_COUNT].find(([shape]) => shape === value)?.[1];
const shapeWith = (sides: number): Value => must([...SIDE_COUNT].find(([, count]) => count === sides))[0];

/** 3, 4, 5, 6 goes on with 7. Undefined if the steps are not all the same. */
function countOn(numbers: readonly (number | undefined)[], property: Property): number | undefined {
  const [a, b, c, d] = numbers;
  if (a === undefined || b === undefined || c === undefined || d === undefined) return undefined;
  const wrap = isRound(property) ? eighths : (n: number): number => n;
  const step = wrap(b - a);
  return step === wrap(c - b) && step === wrap(d - c) ? wrap(d + step) : undefined;
}
/** Continues a row of four the way a person would. */
function continued(property: Property, [a, b, c, d]: readonly [Value, Value, Value, Value]): Value {
  const row = [a, b, c, d];
  if (row.every((value) => value === a)) return a;
  const next = countOn(row.map(numberFor), property);
  if (next !== undefined) return typeof a === 'number' ? next : shapeWith(next);
  if (a === c && b === d) return a;
  if (a === d) return b;
  return assert.fail(`cannot continue ${property}: ${row.join(', ')}`);
}
const isLike = (figure: Reading, wanted: (property: Property) => Value): boolean =>
  PROPERTIES.every((property) => figure[property] === wanted(property));

/** In a matrix every property follows either its row or its column, never a mixture of the two. */
const matrix = (size: 2 | 3) =>
  on('choice', (content) => {
    const shown = drawingsIn(content.view.stage).map(readFigure);
    assert.equal(shown.length, size * size - 1);
    const missing = (property: Property): Value => {
      const at = (row: number, column: number): Value => must(shown[row * size + column])[property];
      const everywhere = range(size * size - 1).map((i) => [Math.floor(i / size), i % size] as const);
      if (everywhere.every(([row, column]) => at(row, column) === at(0, column))) return at(0, size - 1);
      if (everywhere.every(([row, column]) => at(row, column) === at(row, 0))) return at(size - 1, 0);
      return assert.fail(`${property} follows neither rows nor columns`);
    };
    onlyFigureFits(content, (figure) => isLike(figure, missing));
  });

// ---- What do figures have in common? ----

const isRounded = ({ shape }: Reading): boolean => ['circle', 'half circle', 'teardrop'].includes(shape);
const sidesOf = ({ shape }: Reading): number => SIDE_COUNT.get(shape) ?? 0;
/** Everything that somebody might notice about a figure. */
const LOOKS: readonly ((figure: Reading) => unknown)[] = [
  ({ shape }) => shape,
  ({ fill }) => fill,
  ({ inner }) => inner,
  ({ dots }) => dots,
  ({ spot }) => spot,
  ({ shape, inner }) => shape === inner,
  isRounded,
  (figure) => sidesOf(figure) % 2,
  ({ dots }) => dots % 2,
  (figure) => sidesOf(figure) - figure.dots,
  // For a flag or an L: is it the figure or its mirror image? For an arrow: where is the dot, seen from the arrow?
  ({ shape, flip }) => ['flag', 'L-shape'].includes(shape) && flip,
  ({ shape, turn, spot }) => (shape === 'arrow' && spot !== null ? eighths(spot - turn) : null),
];

// ---- Reflections and folds ----

const reflection = (flip: (point: Point) => Point) =>
  on('choice', (content) => {
    const text = firstDrawing(content.view.stage).filter((mark) => !isCrease(mark));
    onlyAnswerFits(drawnOptions(content), content, (option) =>
      looksAlikeAnywhere(moveMarks(text, flip), option),
    );
  });

interface Fold {
  readonly moves: (point: Point) => boolean;
  readonly flip: (point: Point) => Point;
}
/** The folds as they are drawn: a dashed crease, and an arrow that starts on the part that moves. */
const foldsIn = (stage: string): Fold[] =>
  drawingsIn(stage).flatMap((marks): Fold[] => {
    const crease = marks.filter(isPath).find(isCrease);
    if (!crease) return [];
    const [from, to] = [must(crease.points[0]), must(crease.points[1])];
    const length = distance(from, to);
    const [ux, uy] = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    /** How far a point is from the crease. Negative on the other side. */
    const beside = ([x, y]: Point): number => (x - from[0]) * uy - (y - from[1]) * ux;
    const arrow = must(marks.filter(isPath).find(isAccent));
    const moving = Math.sign(beside(must(arrow.points[0])));
    return [
      {
        moves: (point) => beside(point) * moving > 0,
        flip: ([x, y]) => [x - 2 * beside([x, y]) * uy, y + 2 * beside([x, y]) * ux],
      },
    ];
  });
const isPlainInk = ({ look, fill }: Mark): boolean => look === '' && fill !== 'paper';

// ---- Cubes ----

const pointsOf = (mark: Mark): readonly Point[] => edgesOf([mark]).map(({ from }) => from);
const isOutline = ({ isClosed, fill, points }: Path): boolean =>
  isClosed && fill === 'none' && points.length === 4;

interface NetSquare {
  readonly middle: Point;
  readonly isMarked: boolean;
  /** What is drawn on it, from -1 to 1 each way. */
  readonly symbol: Marks;
}
const NET_SQUARE = 30;
function readNet(marks: Marks): NetSquare[] {
  const squares = marks.filter(isPath).filter((mark) => {
    const [a, b] = mark.points;
    return isOutline(mark) && Math.abs(distance(must(a), must(b)) - NET_SQUARE) < 0.01;
  });
  return squares.map((square) => {
    const middle = middleOf(square.points);
    const isOnIt = ([x, y]: Point): boolean =>
      Math.abs(x - middle[0]) < NET_SQUARE / 2 - 0.1 && Math.abs(y - middle[1]) < NET_SQUARE / 2 - 0.1;
    const inside = marks.filter((mark) => mark !== square && pointsOf(mark).every(isOnIt));
    const toUnit = ([x, y]: Point): Point => [
      (x - middle[0]) / (NET_SQUARE / 2),
      (y - middle[1]) / (NET_SQUARE / 2),
    ];
    return { middle, isMarked: square.look.includes('marked'), symbol: moveMarks(inside, toUnit) };
  });
}
/** Rolling a cube one square to the right brings its right-hand face to the top, and so on. */
// prettier-ignore
const ROLLS: readonly { readonly by: Point; readonly turn: Matrix }[] = [
  { by: [1, 0], turn: [[0, 0, -1], [0, 1, 0], [1, 0, 0]] },
  { by: [-1, 0], turn: [[0, 0, 1], [0, 1, 0], [-1, 0, 0]] },
  { by: [0, -1], turn: [[1, 0, 0], [0, 0, -1], [0, 1, 0]] },
  { by: [0, 1], turn: [[1, 0, 0], [0, 0, 1], [0, -1, 0]] },
];
/**
 * Rolls a cube along the back of the net, so that the drawings end up on its outside. Hands back how the cube is held
 * when it lies on each square.
 */
function rollAlong(net: readonly NetSquare[]): ReadonlyMap<NetSquare, Matrix> {
  const held = new Map([[must(net[0]), NO_TURN]]);
  // A map can grow while we walk through it.
  for (const [square, cube] of held) {
    for (const { by, turn } of ROLLS) {
      const [x, y] = [square.middle[0] + by[0] * NET_SQUARE, square.middle[1] + by[1] * NET_SQUARE];
      const next = net.find(({ middle }) => distance(middle, [x, y]) < 0.1);
      if (next && !held.has(next)) held.set(next, combine(turn, cube));
    }
  }
  return held;
}

/** The pips on the top, right and left face of a drawn die: clockwise around the corner nearest to you. */
function readDie(marks: Marks): number[] {
  const paths = marks.filter(isPath);
  const faces = paths.filter(({ fill }) => fill === 'none');
  const pips = paths.filter(({ fill }) => fill === 'solid').map(({ points }) => middleOf(points));
  const [top, ...others] = faces.toSorted((a, b) => middleOf(a.points)[1] - middleOf(b.points)[1]);
  const [left, right] = others.toSorted((a, b) => middleOf(a.points)[0] - middleOf(b.points)[0]);
  return [top, right, left].map((face) => pips.filter((pip) => isInside(pip, must(face))).length);
}

checkFamily('figures', {
  'figure-series': on('choice', (content) => {
    const [a, b, c, d] = drawingsIn(content.view.stage).map(readFigure);
    const next = (property: Property): Value =>
      continued(property, [must(a)[property], must(b)[property], must(c)[property], must(d)[property]]);
    onlyFigureFits(content, (figure) => isLike(figure, next));
  }),

  'figure-matrix': matrix(3),
  'pattern-completion': matrix(2),

  'figure-analogy': on('choice', (content) => {
    const [a, b, c] = drawingsIn(content.view.stage).map(readFigure);
    /** What happened between the first two happens to the third as well. */
    const fourth = (property: Property): Value => {
      const [from, to, start] = [must(a)[property], must(b)[property], must(c)[property]];
      if (from === to) return start;
      return isRound(property) ? eighths(Number(start) + Number(to) - Number(from)) : to;
    };
    onlyFigureFits(content, (figure) => isLike(figure, fourth));
  }),

  'odd-one-out': on('choice', (content) => {
    const figures = drawnOptions(content).map(readFigure);
    const exceptions = LOOKS.flatMap((look) => {
      const values = figures.map(look);
      const alone = range(values.length).filter(
        (i) => values.filter((other) => other === values[i]).length === 1,
      );
      return alone.length === 1 && new Set(values).size === 2 ? alone : [];
    });
    assert.deepEqual(
      [...new Set(exceptions)],
      [content.answer],
      'four figures agree on something, and only the answer ever breaks such a rule',
    );
  }),

  'figure-classification': on('choice', (content) => {
    const examples = drawingsIn(content.view.stage).map(readFigure);
    const shared = LOOKS.filter((look) => new Set(examples.map(look)).size === 1);
    onlyFigureFits(content, (figure) => shared.every((look) => look(figure) === look(must(examples[0]))));
  }),

  'mirror-image': reflection(([x, y]) => [-x, y]),
  'water-image': reflection(([x, y]) => [x, -y]),

  rotation: on('choice', (content) => {
    const marks = firstDrawing(content.view.stage);
    const turned = range(24).map((n) => {
      const [cos, sin] = [Math.cos((n * Math.PI) / 12), Math.sin((n * Math.PI) / 12)];
      return moveMarks(marks, ([x, y]) => [
        50 + (x - 50) * cos - (y - 50) * sin,
        50 + (x - 50) * sin + (y - 50) * cos,
      ]);
    });
    onlyAnswerFits(drawnOptions(content), content, (option) => turned.some((one) => looksAlike(one, option)));
  }),

  'paper-folding': on('choice', (content) => {
    const { stage } = content.view;
    // Move every mark on the open sheet along with the paper, one fold at a time.
    const folded = firstDrawing(stage)
      .filter(isPlainInk)
      .map((mark) =>
        foldsIn(stage).reduce((now, { moves, flip }) => {
          const sides = new Set(pointsOf(now).map(moves));
          assert.equal(sides.size, 1, 'no mark lies across a crease');
          return sides.has(true) ? must(moveMarks([now], flip)[0]) : now;
        }, mark),
      );
    // The first plain outline in an option is the paper itself.
    onlyAnswerFits(drawnOptions(content), content, (option) =>
      looksAlike(option.filter(isPlainInk).slice(1), folded),
    );
  }),

  'paper-punching': on('choice', (content) => {
    const { stage } = content.view;
    const isOnSheet = ([x, y]: Point): boolean => x > 8 && x < 92 && y > 8 && y < 92;
    /** Every place on the open sheet that ends up here: it stayed, or it was folded onto this point. */
    const origins = (point: Point, folds: readonly Fold[]): Point[] => {
      const fold = folds.at(-1);
      if (!fold) return isOnSheet(point) ? [point] : [];
      const rest = folds.slice(0, -1);
      const folded = fold.flip(point);
      return [
        ...(fold.moves(point) ? [] : origins(point, rest)),
        ...(fold.moves(folded) ? origins(folded, rest) : []),
      ];
    };
    const punched = must(drawingsIn(stage).at(-1)).filter(isDisc);
    const holes = punched.flatMap(({ x, y }) => origins([x, y], foldsIn(stage)));
    onlyAnswerFits(drawnOptions(content), content, (option) => {
      const drawn = option.filter(isDisc);
      const isThere = (hole: Point): boolean => drawn.some(({ x, y }) => distance([x, y], hole) < 0.2);
      return drawn.length === holes.length && holes.every(isThere);
    });
  }),

  'cube-nets': on('choice', (content) => {
    assert.equal(EVERY_TURN.length, 24);
    const net = readNet(firstDrawing(content.view.stage));
    const cube = rollAlong(net);
    /** Which way a square of the net faces, once the net is folded. */
    const faceOf = (square: NetSquare): Vector => apply(turnBack(must(cube.get(square))), [0, 0, 1]);
    assert.equal(cube.size, 6);
    assert.equal(new Set(net.map((square) => faceOf(square).join())).size, 6, 'the net folds into a cube');

    const asked = net.find(({ isMarked }) => isMarked);
    if (asked) {
      const { symbol } = must(net.find((square) => isSame(faceOf(square), opposite(faceOf(asked)))));
      onlyAnswerFits(drawnOptions(content), content, (option) =>
        looksAlike(
          moveMarks(option, ([x, y]) => [(x - 50) / 50, (y - 50) / 50]),
          symbol,
          0.03,
        ),
      );
      return;
    }
    /** What this cube looks like from the corner where top, left and right meet. */
    const views = EVERY_TURN.map((turn) =>
      net.flatMap((square) => {
        const place = (v: Vector): Vector => apply(turn, apply(turnBack(must(cube.get(square))), v));
        if (!place([0, 0, 1]).some((n) => n > 0.5)) return [];
        return moveMarks(square.symbol, ([u, v]) => {
          const [x, y, z] = place([u, -v, 1]);
          return [50 + (x - z) * 0.866 * 23, 50 + ((x + z) / 2 - y) * 23];
        });
      }),
    );
    const isFace = (mark: Mark): boolean =>
      isPath(mark) &&
      isOutline(mark) &&
      Math.max(...mark.points.map((point) => distance(point, [50, 50]))) > 45;
    onlyAnswerFits(drawnOptions(content), content, (option) => {
      const symbols = option.filter((mark) => !isFace(mark));
      return views.some((view) => looksAlike(view, symbols, 0.4));
    });
  }),

  dice: on('choice', (content) => {
    const { prompt, stage, options } = content.view;
    const seen = drawingsIn(stage).map(readDie);
    const possible = permutations([1, 2, 3, 4, 5, 6]).filter((die) =>
      seen.every((view) => canShow(die, view)),
    );
    assert.ok(possible.length > 0);
    const asked = /opposite (\d)\?$/.exec(prompt)?.[1];
    if (asked === undefined) {
      onlyAnswerFits(drawnOptions(content).map(readDie), content, (view) =>
        possible.some((die) => canShow(die, view)),
      );
      return;
    }
    const across = new Set(possible.map((die) => oppositeNumber(die, Number(asked))));
    assert.deepEqual([...across], [Number(must(options[content.answer]).html)]);
  }),

  'dot-situation': on('choice', (content) => {
    const marks = firstDrawing(content.view.stage);
    const kindOf = (mark: Mark): string => (isDisc(mark) ? 'circle' : `${mark.points.length} corners`);
    const shapesIn = (all: Marks): Marks =>
      all.filter((mark) => !isAccent(mark)).toSorted((a, b) => (kindOf(a) < kindOf(b) ? -1 : 1));
    /** Inside or outside, for each of the shapes. */
    const situation = (point: Point, shapes: Marks): string =>
      shapes.map((shape) => isInside(point, shape)).join();
    const wanted = marks
      .filter(isAccent)
      .filter(isDisc)
      .map(({ x, y }) => situation([x, y], shapesIn(marks)));
    assert.ok(wanted.length > 0);
    const net = range(200 * 200).map((n): Point => [(n % 200) / 2 + 0.21, Math.floor(n / 200) / 2 + 0.17]);
    onlyAnswerFits(drawnOptions(content), content, (option) => {
      const shapes = shapesIn(option);
      assert.deepEqual(shapes.map(kindOf), shapesIn(marks).map(kindOf));
      // Only spaces that are wide enough to notice count: at least half a unit away from every line.
      return wanted.every((one) =>
        net.some(
          (point) =>
            situation(point, shapes) === one &&
            shapes.every((shape) => distanceToOutline(point, shape) > 0.5),
        ),
      );
    });
  }),

  'embedded-figures': on('choice', (content) => {
    const figure = edgesOf(firstDrawing(content.view.stage));
    // Look at a few points along every side of the figure. If all of them are on drawn lines, it is there.
    const samples = figure.flatMap((edge) => [0.1, 0.37, 0.5, 0.83].map((part) => pointOn(edge, part)));
    const turns: readonly ((point: Point) => Point)[] = [
      ([x, y]) => [x, y],
      ([x, y]) => [-y, x],
      ([x, y]) => [-x, -y],
      ([x, y]) => [y, -x],
    ];
    const poses = turns.flatMap((turn) => [turn, ([x, y]: Point): Point => turn([-x, y])]);
    onlyAnswerFits(drawnOptions(content), content, (option) => {
      const lines = edgesOf(option);
      const ends = lines.flatMap(({ from, to }) => [from, to]);
      const corners = [...new Map(ends.map((point) => [point.join(), point])).values()];
      return poses.some((pose) => {
        const start = pose(must(figure[0]).from);
        const moved = samples.map(pose);
        return corners.some(([x, y]) =>
          moved.every((point) => {
            const here: Point = [point[0] - start[0] + x, point[1] - start[1] + y];
            return lines.some((line) => distanceToEdge(here, line) < 0.1);
          }),
        );
      });
    });
  }),

  'counting-figures': on('choice', ({ view: { prompt, stage, options }, answer, explain }) => {
    const lines = edgesOf(firstDrawing(stage));
    // Take all points where lines meet or end. Two of them are joined if one drawn line runs through both.
    const points: Point[] = [];
    const add = (point: Point): void => {
      if (!points.some((other) => distance(point, other) < 0.1)) points.push(point);
    };
    lines.forEach((a, i) => {
      add(a.from);
      add(a.to);
      for (const b of lines.slice(i + 1)) {
        const [ax, ay] = [a.to[0] - a.from[0], a.to[1] - a.from[1]];
        const [bx, by] = [b.to[0] - b.from[0], b.to[1] - b.from[1]];
        const slope = ax * by - ay * bx;
        if (Math.abs(slope) < 1) continue;
        const part = ((b.from[0] - a.from[0]) * by - (b.from[1] - a.from[1]) * bx) / slope;
        const point: Point = [a.from[0] + ax * part, a.from[1] + ay * part];
        if (distanceToEdge(point, a) < 0.03 && distanceToEdge(point, b) < 0.03) add(point);
      }
    });
    const joined = points.map((a) =>
      points.map(
        (b) =>
          a !== b && lines.some((line) => distanceToEdge(a, line) < 0.05 && distanceToEdge(b, line) < 0.05),
      ),
    );
    const areJoined = (a: number, b: number): boolean => must(must(joined[a])[b]);
    const [what] = groupsIn(prompt, /^How many (\w+) are/);
    const all = range(points.length);
    let orders = 0;
    for (const a of all) {
      for (const b of all.filter((i) => areJoined(a, i))) {
        for (const c of all.filter((i) => i !== a && areJoined(b, i))) {
          const [pa, pb, pc] = [must(points[a]), must(points[b]), must(points[c])];
          const [ux, uy, vx, vy] = [pa[0] - pb[0], pa[1] - pb[1], pc[0] - pb[0], pc[1] - pb[1]];
          if (what === 'triangles') {
            if (areJoined(a, c) && Math.abs(ux * vy - uy * vx) > 1) orders++;
            continue;
          }
          const isRightAngle = Math.abs(ux * vx + uy * vy) < 0.5;
          const isEven = Math.abs(Math.hypot(ux, uy) - Math.hypot(vx, vy)) < 0.1;
          if (!isRightAngle || (what === 'squares' && !isEven)) continue;
          const d = all.find((i) => distance(must(points[i]), [pa[0] + vx, pa[1] + vy]) < 0.1);
          if (d !== undefined && areJoined(a, d) && areJoined(c, d)) orders++;
        }
      }
    }
    // Every triangle turns up in six orders. A rectangle has four corners to start from, and two directions.
    const count = orders / (what === 'triangles' ? 6 : 8);
    assert.equal(count, Number(must(options[answer]).html));
    const [bySize = '', byName] = explain;
    const numbers = [...bySize.matchAll(/\d+/g)].map(Number);
    const parts = numbers.length > 1 ? numbers.slice(0, -1) : numbers;
    assert.equal(sum(parts), count, 'the count by size adds up');
    if (byName !== undefined) {
      assert.equal(byName.match(/\b[A-Z]{3,4}\b/g)?.length, count, 'every one is listed by its corners');
    }
  }),
});
