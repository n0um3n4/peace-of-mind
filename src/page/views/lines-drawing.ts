// How a board of lines looks. One unit is the distance between two neighboring dots.
import { type Dot, type Link, at, range } from '../../core/address.ts';
import { hypot } from '../../core/steady.ts';
import { CROSSED, type LineBanks, type Net } from '../../machines/lines.ts';
import type { Sheet } from '../../machines/sheet.ts';
import type { LinesContent } from '../../machines/content.ts';
import { type Child, svgEl } from '../dom.ts';

export interface LineMarks {
  readonly wrongLinks: ReadonlySet<Link>;
  readonly wrongDots: ReadonlySet<Dot>;
  readonly hinted: Link | null;
}
export interface LinesDrawing {
  readonly svg: SVGSVGElement;
  readonly draw: (sheet: Sheet<LineBanks>, marks: LineMarks, cursor: Dot) => void;
}

const TONES = 10;
/** These are part of the floor. Everything else is drawn on top of the lines. */
const UNDERNEATH: readonly string[] = ['white', 'black', 'clue'];

export function createLinesDrawing(
  { view }: LinesContent,
  { links, dots, linksAt, otherEnd }: Net,
): LinesDrawing {
  const { nodes, look } = view;
  const isDomino = look === 'domino';
  const inSquares = view.squares === true || isDomino;
  const edge = inSquares || look === 'bridge' ? 0.56 : 0.34;
  const [xs, ys] = [nodes.map(({ x }) => x), nodes.map(({ y }) => y)];
  const [left, top] = [Math.min(...xs) - edge, Math.min(...ys) - edge];
  const [width, height] = [Math.max(...xs) + edge - left, Math.max(...ys) + edge - top];

  const text = ({ x, y }: { readonly x: number; readonly y: number }, words: string, className = '') =>
    svgEl('text', { x, y, class: className }, words);
  const endsOf = (link: Link) => {
    const [a, b] = at(view.links, link);
    return [at(nodes, a), at(nodes, b)] as const;
  };
  const labels = [...new Set(nodes.flatMap((node) => (node.look === 'end' ? [node.text] : [])))];
  const toneOf = (label: string): number => labels.indexOf(label) % TONES;

  function drawDot(sheet: Sheet<LineBanks>, dot: Dot): Child {
    const node = at(nodes, dot);
    const { x, y } = node;
    switch (node.look) {
      case 'dot':
        return svgEl('circle', { class: 'dot', cx: x, cy: y, r: 0.055 });
      case 'white':
      case 'black':
        return svgEl('circle', { class: `pearl ${node.look}`, cx: x, cy: y, r: 0.33 });
      case 'end':
        return [
          svgEl('circle', { class: `end tone-${toneOf(node.text)}`, cx: x, cy: y, r: 0.36 }),
          text(node, node.text, 'on-tone'),
        ];
      case 'island': {
        const bridges = at(linksAt, dot).reduce((sum, link) => sum + Math.max(0, at(sheet.link, link)), 0);
        const done = bridges === Number(node.text) ? ' done' : '';
        return [
          svgEl('circle', { class: `island${done}`, cx: x, cy: y, r: 0.42 }),
          text(node, node.text, done.trim()),
        ];
      }
      case 'number':
        return text(node, node.text);
      case 'clue':
        return [
          svgEl('rect', { class: 'clue-box', x: x - 0.46, y: y - 0.46, width: 0.92, height: 0.92 }),
          text(node, node.text, 'small'),
        ];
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
    const isUpright = a.x === b.x;
    if (value === CROSSED && isDomino) {
      const [dx, dy] = isUpright ? [0.4, 0] : [0, 0.4];
      return svgEl('path', { class: `wall ${extra}`, d: `M${x - dx} ${y - dy}L${x + dx} ${y + dy}` });
    }
    if (value === CROSSED) {
      return svgEl('path', {
        class: `cross ${extra}`,
        d: `M${x - 0.09} ${y - 0.09}l.18 .18m0 -.18l-.18 .18`,
      });
    }
    if (isDomino) {
      return svgEl('rect', {
        class: `domino ${extra}`,
        x: Math.min(a.x, b.x) - 0.42,
        y: Math.min(a.y, b.y) - 0.42,
        width: Math.abs(a.x - b.x) + 0.84,
        height: Math.abs(a.y - b.y) + 0.84,
        rx: 0.16,
      });
    }
    return (value === 2 ? [-0.09, 0.09] : [0]).map((shift) => {
      const [dx, dy] = isUpright ? [shift, 0] : [0, shift];
      return svgEl('path', { class: `link ${extra}`, d: `M${a.x + dx} ${a.y + dy}L${b.x + dx} ${b.y + dy}` });
    });
  }

  /** For number link: every line takes the color of the end it is attached to. */
  function lineTones(sheet: Sheet<LineBanks>): ReadonlyMap<Link, number> {
    const tones = new Map<Link, number>();
    for (const start of dots) {
      const node = at(nodes, start);
      if (node.look !== 'end') continue;
      const reached = new Set([start]); // a set can grow while it is being walked through
      for (const dot of reached) {
        for (const link of at(linksAt, dot)) {
          if (at(sheet.link, link) < 1) continue;
          if (!tones.has(link)) tones.set(link, toneOf(node.text));
          reached.add(otherEnd(link, dot));
        }
      }
    }
    return tones;
  }

  const layer = (name: string): SVGGElement => svgEl('g', { class: name });
  const [shades, under, lines] = [layer('shades'), layer('under'), layer('lines')];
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
      shades,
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
    inSquares ? floor() : [shades, under],
    lines,
    over,
    focus,
  );
  const fill = (into: Element, ...children: Child[]): void =>
    into.replaceChildren(...svgEl('g', {}, ...children).childNodes);

  return {
    svg,
    draw(sheet, { wrongLinks, wrongDots, hinted }, cursor) {
      fill(
        shades,
        dots.map((dot) => {
          const [{ x, y }, value] = [at(nodes, dot), at(sheet.shade, dot)];
          const wrong = wrongDots.has(dot) ? ' wrong' : '';
          if (value === 1) {
            return svgEl('rect', { class: `shade${wrong}`, x: x - 0.5, y: y - 0.5, width: 1, height: 1 });
          }
          return value === CROSSED && svgEl('circle', { class: `clear${wrong}`, cx: x, cy: y, r: 0.07 });
        }),
      );
      const isUnder = (dot: Dot): boolean => UNDERNEATH.includes(at(nodes, dot).look);
      fill(
        under,
        dots.filter(isUnder).map((dot) => drawDot(sheet, dot)),
      );

      const tones = lineTones(sheet);
      fill(
        lines,
        links.map((link) => {
          const tone = tones.get(link);
          const extra = [
            tone !== undefined && `tone-${tone}`,
            wrongLinks.has(link) && 'wrong',
            link === hinted && 'hinted',
          ];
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
        dots.filter((dot) => !isUnder(dot)).map((dot) => drawDot(sheet, dot)),
        clues,
      );

      const { x, y } = at(nodes, cursor);
      fill(
        focus,
        inSquares
          ? svgEl('rect', { x: x - 0.45, y: y - 0.45, width: 0.9, height: 0.9, rx: 0.1 })
          : svgEl('circle', { cx: x, cy: y, r: look === 'bridge' ? 0.5 : 0.17 }),
      );
    },
  };
}
