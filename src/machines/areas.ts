// Cutting a grid into rectangles.
//
// A rectangle is written down at its top left square: the value there is its bottom right square.
import { type Cell, at, lastOf, range } from '../core/address.ts';
import { type Grid, createGrid } from '../core/grid.ts';
import { nullOr, oneOf } from '../core/parse.ts';
import type { AreasContent } from './content.ts';
import { type AnswerBanks, type SheetMachine, answerMachine, compare } from './answer.ts';
import type { Put, Sheet } from './sheet.ts';

export type AreaBanks = { area: { at: Cell; value: Cell | null } };
type Program = readonly Put<AreaBanks>[];

export interface Area {
  readonly topLeft: Cell;
  readonly bottomRight: Cell;
}

/** The rectangle between any two opposite corners. */
export const areaBetween = ({ cellAt, xOf, yOf }: Grid, a: Cell, b: Cell): Area => ({
  topLeft: cellAt(Math.min(xOf(a), xOf(b)), Math.min(yOf(a), yOf(b))),
  bottomRight: cellAt(Math.max(xOf(a), xOf(b)), Math.max(yOf(a), yOf(b))),
});
export function cellsIn({ cellAt, xOf, yOf }: Grid, { topLeft, bottomRight }: Area): Cell[] {
  const [left, top] = [xOf(topLeft), yOf(topLeft)];
  const [width, height] = [xOf(bottomRight) - left + 1, yOf(bottomRight) - top + 1];
  return range(height).flatMap((dy) => range(width).map((dx) => cellAt(left + dx, top + dy)));
}

/** Every rectangle on the sheet. */
export const areasOn = (grid: Grid, { area }: Sheet<AreaBanks>): Area[] =>
  grid.cells.flatMap((topLeft) => {
    const bottomRight = at(area, topLeft);
    return bottomRight === null ? [] : [{ topLeft, bottomRight }];
  });
export const areaAt = (grid: Grid, sheet: Sheet<AreaBanks>, cell: Cell): Area | undefined =>
  areasOn(grid, sheet).find((area) => cellsIn(grid, area).includes(cell));

export const erase = ({ topLeft }: Area): Put<AreaBanks> => ({ bank: 'area', at: topLeft, value: null });
/** Draws a rectangle and rubs out the ones it would run into. */
export function drawArea(grid: Grid, sheet: Sheet<AreaBanks>, area: Area): Program {
  const taken = new Set(cellsIn(grid, area));
  const inTheWay = areasOn(grid, sheet).filter((other) =>
    cellsIn(grid, other).some((cell) => taken.has(cell)),
  );
  return [...inTheWay.map(erase), { bank: 'area', at: area.topLeft, value: area.bottomRight }];
}

export function areasMachine({ view, answer, steps }: AreasContent): SheetMachine<AreaBanks> {
  const grid = createGrid(view.width, view.height);
  const solutions = [...new Set(answer)].map((id): Area => {
    const cells = grid.cells.filter((cell) => answer[cell] === id);
    return { topLeft: at(cells, 0), bottomRight: lastOf(cells) };
  });
  const bottomRightOf = new Map(solutions.map(({ topLeft, bottomRight }) => [topLeft, bottomRight]));
  const solution = (cell: Cell): Cell | null => bottomRightOf.get(cell) ?? null;
  const banks: AnswerBanks<AreaBanks> = {
    area: {
      blank: grid.cells.map(() => null),
      parse: nullOr(oneOf(grid.cells)),
      solution,
      judge: compare(null, solution),
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: cell, value, text }) => {
      const { topLeft, bottomRight } = at(
        solutions.filter((area) => at(answer, area.topLeft) === value),
        0,
      );
      return {
        text,
        place: { bank: 'area', at: cell },
        program: [{ bank: 'area', at: topLeft, value: bottomRight }],
      };
    }),
    ({ at: cell }) => `The rectangle at ${grid.name(cell)} is not right yet.`,
    (sheet) => {
      const areas = areasOn(grid, sheet);
      const isRectangle = ({ topLeft: a, bottomRight: b }: Area): boolean =>
        grid.xOf(a) <= grid.xOf(b) && grid.yOf(a) <= grid.yOf(b);
      if (!areas.every(isRectangle)) return false;
      const covered = areas.flatMap((area) => cellsIn(grid, area));
      return new Set(covered).size === covered.length;
    },
  );
}
