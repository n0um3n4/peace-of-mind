// Lines between points: loops, bridges, paths and dominoes.
//
// The generator only says which points there are and which pairs of them can be joined. Everything a player does
// changes one of those links: nothing, a line (or two), or a cross for "certainly not here".
import { type Dot, type Link, at } from '../../core/address.ts';
import type { Direction } from '../../core/grid.ts';
import { hypot } from '../../core/steady.ts';
import type { Point } from '../../drawing/polygon.ts';
import {
  CROSSED,
  type LineBanks,
  type LineValue,
  canShade,
  createNet,
  crossOut,
  linesMachine,
  nextLine,
  nextShade,
} from '../../machines/lines.ts';
import type { Place, Put } from '../../machines/sheet.ts';
import { type Marks, NO_MARKS, defineBoard, marksIn } from '../board.ts';
import { arrowIn, el, isShortcut } from '../dom.ts';
import { createLinesDrawing } from './lines-drawing.ts';
import { pointIn } from './pointer.ts';

const HOW = {
  line: 'Drag from point to point to draw a line, or press where a line could go. Press again for a cross (no line here).',
  squares:
    'Drag through the squares to draw a line. Drag back along it to erase. Press an edge between two squares for a cross.',
  shadable:
    'Drag through the squares to draw the loop. Press the middle of a square to shade it, again to mark it as not shaded.',
  bridge: 'Drag from one island to the next, or press between them: one bridge, two bridges, none.',
  domino:
    'Press the edge between two numbers to join them into a domino. Press again for a wall between them.',
};

interface Drag {
  readonly from: Point;
  /** The point that the line has reached. */
  readonly dot: Dot | undefined;
  readonly isSecondButton: boolean;
  /** The first link decides whether this drag draws or erases. */
  readonly value: LineValue | null;
  readonly program: readonly Put<LineBanks>[];
}

export default defineBoard(linesMachine, (root, content, desk) => {
  const { view } = content;
  const { nodes, look } = view;
  const net = createNet(view);
  const drawing = createLinesDrawing(content, net);
  const { svg } = drawing;
  let sheet = desk.state();
  let marks: Marks<Place<LineBanks>> = NO_MARKS;
  let cursor = at(net.dots, 0);
  let drag: Drag | null = null;

  function draw(): void {
    const [links, shades] = [marksIn(marks, 'link'), marksIn(marks, 'shade')];
    drawing.draw(sheet, { wrongLinks: links.wrong, wrongDots: shades.wrong, hinted: links.hinted }, cursor);
  }

  // ---- What one press changes ----
  const pressLink = (link: Link, isSecondButton = false): Put<LineBanks> => {
    const now = at(sheet.link, link);
    return { bank: 'link', at: link, value: isSecondButton ? crossOut(now) : nextLine(now, view) };
  };
  const pressSquare = (dot: Dot, isSecondButton = false): Put<LineBanks> => {
    const now = at(sheet.shade, dot);
    return { bank: 'shade', at: dot, value: isSecondButton ? crossOut(now) : nextShade(now) };
  };

  // ---- Pointer: a short press changes one thing, a drag draws ----
  const distanceTo = (dot: Dot, [x, y]: Point): number => hypot(at(nodes, dot).x - x, at(nodes, dot).y - y);
  const nearestTo = <T>(items: readonly T[], far: (item: T) => number): T | undefined =>
    items.toSorted((a, b) => far(a) - far(b))[0];
  const distanceToLink = (link: Link, [x, y]: Point): number => {
    const [a, b] = at(view.links, link);
    const [from, to] = [at(nodes, a), at(nodes, b)];
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const along = Math.max(0, Math.min(1, ((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy)));
    return hypot(from.x + dx * along - x, from.y + dy * along - y);
  };

  svg.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(event.pointerId);
    const from = pointIn(svg, event);
    const dot = net.dots.find((other) => distanceTo(other, from) < (look === 'bridge' ? 0.48 : 0.42));
    drag = { from, dot, isSecondButton: event.button === 2, value: null, program: [] };
  });
  svg.addEventListener('pointermove', (event) => {
    if (look === 'domino') return;
    const here = pointIn(svg, event);
    // Follow the pointer one link at a time, so that a quick drag does not skip squares.
    while (drag?.dot !== undefined) {
      const { dot }: Drag = drag;
      const steps = at(net.linksAt, dot).map((link) => ({ link, to: net.otherEnd(link, dot) }));
      const next = nearestTo(steps, ({ to }) => distanceTo(to, here));
      if (!next || distanceTo(next.to, here) > distanceTo(dot, here) - 0.3) break;
      const value: LineValue = drag.value ?? (at(sheet.link, next.link) === 1 ? 0 : 1);
      const put: Put<LineBanks> =
        look === 'bridge' ? pressLink(next.link) : { bank: 'link', at: next.link, value };
      drag = { ...drag, dot: next.to, value, program: [...drag.program, put] };
      cursor = next.to;
      desk.preview(drag.program);
    }
  });
  const letGo = (): void => {
    if (!drag) return;
    const { from, dot, isSecondButton, program } = drag;
    drag = null;
    if (program.length > 0) {
      desk.play(program);
      return;
    }
    cursor = dot ?? cursor;
    const link = nearestTo(net.links, (other) => distanceToLink(other, from));
    if (dot !== undefined && canShade(content, dot) && distanceTo(dot, from) < 0.3) {
      desk.play([pressSquare(dot, isSecondButton)]);
    } else if (link !== undefined && distanceToLink(link, from) < 0.45) {
      desk.play([pressLink(link, isSecondButton)]);
    } else draw();
  };
  svg.addEventListener('pointerup', letGo);
  svg.addEventListener('pointercancel', letGo);
  svg.addEventListener('contextmenu', (event) => event.preventDefault());

  // ---- Keyboard ----
  const spoken = el('p', { class: 'only-spoken', 'aria-live': 'polite' });
  function describe(): string {
    const node = at(nodes, cursor);
    const sides = at(net.linksAt, cursor).map((link) => {
      const [other, value] = [at(nodes, net.otherEnd(link, cursor)), at(sheet.link, link)];
      const way = other.x > node.x ? 'right' : other.x < node.x ? 'left' : other.y > node.y ? 'down' : 'up';
      if (value === 0) return '';
      return `${value === CROSSED ? 'cross' : value === 2 ? 'two lines' : 'line'} ${way}`;
    });
    const words = 'text' in node ? node.text : '';
    const place = `Row ${Math.ceil(node.y) + 1}, column ${Math.ceil(node.x) + 1}`;
    const shade = at(sheet.shade, cursor) === 1 ? 'shaded' : '';
    return [place, words, shade, ...sides].filter(Boolean).join(', ');
  }
  function moveCursor([dx, dy]: Direction, isDrawing: boolean): void {
    const { x, y } = at(nodes, cursor);
    const ahead = (dot: Dot): number => (at(nodes, dot).x - x) * dx + (at(nodes, dot).y - y) * dy;
    const aside = (dot: Dot): number =>
      Math.abs((at(nodes, dot).x - x) * dy) + Math.abs((at(nodes, dot).y - y) * dx);
    const link = at(net.linksAt, cursor).find((candidate) => {
      const dot = net.otherEnd(candidate, cursor);
      return ahead(dot) > 0 && aside(dot) === 0;
    });
    if (link !== undefined) cursor = net.otherEnd(link, cursor);
    else if (!isDrawing) {
      const others = net.dots.filter((dot) => ahead(dot) > 0);
      cursor = nearestTo(others, (dot) => ahead(dot) + aside(dot) * 2) ?? cursor;
    }
    if (isDrawing && link !== undefined) desk.play([pressLink(link)]);
    else draw();
  }
  svg.addEventListener('keydown', (event) => {
    if (isShortcut(event)) return;
    const arrow = arrowIn(event);
    if (arrow) moveCursor(arrow, event.shiftKey);
    else if ((event.key === ' ' || event.key === 'Enter') && canShade(content, cursor)) {
      desk.play([pressSquare(cursor)]);
    } else return;
    event.preventDefault();
    spoken.textContent = describe();
  });

  const how = look !== 'line' ? look : view.shadable ? 'shadable' : view.squares ? 'squares' : 'line';
  root.append(
    svg,
    spoken,
    el('p', { class: 'how' }, HOW[how], ' With the keyboard: arrows move, Shift + arrow draws.'),
    ...(view.note === undefined ? [] : [el('p', { class: 'note' }, view.note)]),
  );

  return {
    show(state, places) {
      sheet = state;
      marks = places;
      draw();
    },
  };
});
