// How a board of lines looks. One unit is the distance between two neighboring dots.
import { type Dot, type Link, at, range } from '../../core/address.ts';
import { hypot } from '../../core/steady.ts';
import { CROSSED, type LineBanks, type Net } from '../../machines/lines.ts';
import type { Sheet } from '../../machines/sheet.ts';
import type { LinesContent } from '../../machines/content.ts';
import { type Child, svgEl } from '../dom.ts';

export interface LineMarks {
  readonly wrongLinks: ReadonlySet<Link>;
  readonly hinted: Link | null;
}
export interface LinesDrawing {
  readonly svg: SVGSVGElement;
  readonly draw: (sheet: Sheet<LineBanks>, marks: LineMarks, cursor: Dot) => void;
}

/** These are part of the floor. Everything else is drawn on top of the lines. */
const UNDERNEATH: readonly string[] = ['white', 'black'];

export function createLinesDrawing({ view }: LinesContent, { links, dots }: Net): LinesDrawing {
  const { nodes, look } = view;
  const inSquares = view.squares === true;
  const edge = inSquares ? 0.56 : 0.34;
  const [xs, ys] = [nodes.map(({ x }) => x), nodes.map(({ y }) => y)];
  const [left, top] = [Math.min(...xs) - edge, Math.min(...ys) - edge];
  const [width, height] = [Math.max(...xs) + edge - left, Math.max(...ys) + edge - top];

  const text = ({ x, y }: { readonly x: number; readonly y: number }, words: string, className = '') =>
    svgEl('text', { x, y, class: className }, words);
  const endsOf = (link: Link) => {
    const [a, b] = at(view.links, link);
    return [at(nodes, a), at(nodes, b)] as const;
  };

  function drawDot(dot: Dot): Child {
    const node = at(nodes, dot);
    const { x, y } = node;
    switch (node.look) {
      case 'dot':
        return svgEl('circle', { class: 'dot', cx: x, cy: y, r: 0.055 });
      case 'white':
      case 'black':
        return svgEl('circle', { class: `pearl ${node.look}`, cx: x, cy: y, r: 0.33 });
      case 'none':
        return null;
    }
  }

  /** `extra` holds the classes for a color or a mark. */
  function drawLink(sheet: Sheet<LineBanks>, link: Link, extra: string): Child {
    const value = at(sheet.link, link);
    if (value === 0) return null;
    const [a, b] = endsOf(link);
    const [x, y] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    if (value === CROSSED) {
      return svgEl('path', {
        class: `cross ${extra}`,
        d: `M${x - 0.09} ${y - 0.09}l.18 .18m0 -.18l-.18 .18`,
      });
    }
    return svgEl('path', { class: `link ${extra}`, d: `M${a.x} ${a.y}L${b.x} ${b.y}` });
  }

  const layer = (name: string): SVGGElement => svgEl('g', { class: name });
  const [under, lines] = [layer('under'), layer('lines')];
  const [over, focus] = [layer('over'), layer('focus')];
  const floor = (): Child => {
    const [columns, rows] = [Math.round(width - 2 * edge) + 1, Math.round(height - 2 * edge) + 1];
    const raster = [
      ...range(columns + 1).map((i) => `M${i - 0.5} -.5V${rows - 0.5}`),
      ...range(rows + 1).map((i) => `M-.5 ${i - 0.5}H${columns - 0.5}`),
    ];
    const box = { x: -0.5, y: -0.5, width: columns, height: rows };
    return [
      svgEl('rect', { class: 'floor', ...box }),
      svgEl('path', { class: 'raster', d: raster.join('') }),
      under,
      svgEl('rect', { class: 'rim', ...box }),
    ];
  };
  const svg = svgEl(
    'svg',
    {
      class: `lines look-${look}`,
      viewBox: `${left} ${top} ${width} ${height}`,
      style: `--units:${width}`,
      tabindex: 0,
      role: 'application',
      'aria-label': 'Puzzle board. Arrow keys move. Hold Shift with an arrow key to draw a line.',
    },
    inSquares ? floor() : under,
    lines,
    over,
    focus,
  );
  const fill = (into: Element, ...children: Child[]): void =>
    into.replaceChildren(...svgEl('g', {}, ...children).childNodes);

  return {
    svg,
    draw(sheet, { wrongLinks, hinted }, cursor) {
      const isUnder = (dot: Dot): boolean => UNDERNEATH.includes(at(nodes, dot).look);
      fill(
        under,
        dots.filter(isUnder).map((dot) => drawDot(dot)),
      );

      fill(
        lines,
        links.map((link) => {
          const extra = [wrongLinks.has(link) && 'wrong', link === hinted && 'hinted'];
          return drawLink(sheet, link, extra.filter(Boolean).join(' '));
        }),
      );

      /** How many lines run right beside this place. */
      const linesAround = ({ x, y }: { readonly x: number; readonly y: number }): number =>
        links.filter((link) => {
          const [a, b] = endsOf(link);
          return at(sheet.link, link) > 0 && hypot((a.x + b.x) / 2 - x, (a.y + b.y) / 2 - y) < 0.6;
        }).length;
      const clues = (view.texts ?? []).map((clue) => {
        // A zero is finished from the start, but it is also the best place to begin, so it is never dimmed.
        const isDone = clue.text !== '0' && linesAround(clue) === Number(clue.text);
        return text(clue, clue.text, isDone ? 'done' : '');
      });
      fill(
        over,
        dots.filter((dot) => !isUnder(dot)).map((dot) => drawDot(dot)),
        clues,
      );

      const { x, y } = at(nodes, cursor);
      fill(
        focus,
        inSquares
          ? svgEl('rect', { x: x - 0.45, y: y - 0.45, width: 0.9, height: 0.9, rx: 0.1 })
          : svgEl('circle', { cx: x, cy: y, r: 0.17 }),
      );
    },
  };
}
