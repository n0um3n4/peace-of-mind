// What is drawn on top of a grid, such as the thick borders of regions.
// One unit is one square, so positions are simply column and row numbers.
import { range } from '../../core/address.ts';
import type { Grid } from '../../core/grid.ts';
import type { GridFrame } from '../../machines/content.ts';
import { svgEl } from '../dom.ts';

const BORDER = 0.07;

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
  const { width, height } = grid;
  const rows = range(height - 1).map((i) => `M0 ${i + 1}H${width}`);
  const columns = range(width - 1).map((i) => `M${i + 1} 0V${height}`);
  return svgEl(
    'svg',
    { class: 'overlay', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' },
    svgEl('path', { class: 'raster', d: [...rows, ...columns].join('') }),
    view.diagonals &&
      svgEl('path', { class: 'diagonals', d: `M0 0L${width} ${height}M${width} 0L0 ${height}` }),
    view.regions && svgEl('path', { class: 'regions', d: regionBorders(grid, view.regions) }),
    svgEl('rect', { class: 'regions', x: 0, y: 0, width, height }),
  );
}
