// Everything that is drawn on top of a grid: thick region borders, dashed cages, signs and circles.
// One unit is one square, so positions are simply column and row numbers.
import { type Cell, range } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import type { GridFrame } from '../../machines/content.ts';
import { svgEl } from '../dom.ts';

const BORDER = 0.07;

/**
 * The outline of a group of squares, drawn a little inside its edge. Every side is a line of its own. At an inner
 * corner, where both neighbors belong to the group but the diagonal one does not, lines have to reach a bit further
 * to meet. That is what `diagonal` is for.
 */
function outlineOf(grid: Grid, group: readonly Cell[], inset: number): string {
  const members = new Set(group);
  const has = (x: number, y: number): boolean => grid.inside(x, y) && members.has(grid.cellAt(x, y));
  const start = (near: boolean, diagonal: boolean, edge: number): number =>
    near ? (diagonal ? edge - inset : edge) : edge + inset;
  const end = (near: boolean, diagonal: boolean, edge: number): number =>
    near ? (diagonal ? edge + inset : edge) : edge - inset;
  return group
    .flatMap((cell) => {
      const [x, y] = [grid.xOf(cell), grid.yOf(cell)];
      const across = ([-1, 1] as const)
        .filter((side) => !has(x, y + side))
        .map((side) => {
          const from = start(has(x - 1, y), has(x - 1, y + side), x);
          const to = end(has(x + 1, y), has(x + 1, y + side), x + 1);
          return `M${from} ${side < 0 ? y + inset : y + 1 - inset}H${to}`;
        });
      const down = ([-1, 1] as const)
        .filter((side) => !has(x + side, y))
        .map((side) => {
          const from = start(has(x, y - 1), has(x + side, y - 1), y);
          const to = end(has(x, y + 1), has(x + side, y + 1), y + 1);
          return `M${side < 0 ? x + inset : x + 1 - inset} ${from}V${to}`;
        });
      return [...across, ...down];
    })
    .join('');
}

const regionBorders = (grid: Grid, regions: NonNullable<GridFrame['regions']>): string =>
  grid.cells
    .flatMap((cell) => {
      const [x, y] = [grid.xOf(cell), grid.yOf(cell)];
      const differs = (dx: number, dy: number): boolean =>
        grid.inside(x + dx, y + dy) && regions[cell] !== regions[grid.cellAt(x + dx, y + dy)];
      return [
        differs(1, 0) && `M${x + 1} ${y - BORDER / 2}v${1 + BORDER}`,
        differs(0, 1) && `M${x - BORDER / 2} ${y + 1}h${1 + BORDER}`,
      ].filter((line) => line !== false);
    })
    .join('');

export function drawOverlay(view: GridFrame, grid: Grid): SVGSVGElement {
  const { width, height, xOf, yOf } = grid;
  const isPlain = !view.gaps && !view.hidden;
  const rows = range(height - 1).map((i) => `M0 ${i + 1}H${width}`);
  const columns = range(width - 1).map((i) => `M${i + 1} 0V${height}`);
  const cages = (view.cages ?? []).map((cage) =>
    svgEl('path', { class: 'cage', d: outlineOf(grid, cage, 0.07) }),
  );
  const circles = (view.circles ?? []).map((cell) =>
    svgEl('circle', { class: 'ring', cx: xOf(cell) + 0.5, cy: yOf(cell) + 0.5, r: 0.41 }),
  );
  const signs = (view.signs ?? []).map(({ small, large }) => {
    // An arrowhead that points at the smaller number, like < and >.
    const [x, y] = [(xOf(small) + xOf(large) + 1) / 2, (yOf(small) + yOf(large) + 1) / 2];
    const turn = (Math.atan2(yOf(small) - yOf(large), xOf(small) - xOf(large)) * 180) / Math.PI;
    const place = `translate(${x} ${y}) rotate(${turn})`;
    return svgEl('path', { class: 'sign', d: 'M-.055 -.11L.055 0L-.055 .11', transform: place });
  });
  return svgEl(
    'svg',
    { class: 'overlay', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' },
    isPlain && svgEl('path', { class: 'raster', d: [...rows, ...columns].join('') }),
    view.diagonals &&
      svgEl('path', { class: 'diagonals', d: `M0 0L${width} ${height}M${width} 0L0 ${height}` }),
    cages,
    circles,
    signs,
    view.regions && svgEl('path', { class: 'regions', d: regionBorders(grid, view.regions) }),
    isPlain && svgEl('rect', { class: 'regions', x: 0, y: 0, width, height }),
  );
}
