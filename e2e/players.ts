// How to play each kind of board with real clicks, drags and keys.
//
// Every player gets a page with the puzzle open, and the puzzle itself. It then enters the solution the way a person
// would. The type at the bottom asks for a player for every board there is.
import type { Page } from '@playwright/test';
import type { BoardName, Contents, LinesContent, Setup } from '../src/machines/content.ts';
import { hanoiMachine } from '../src/machines/hanoi.ts';
import { jugsMachine } from '../src/machines/jugs.ts';
import { riverMachine } from '../src/machines/river.ts';
import { sceneFor } from '../src/machines/tangram.ts';
import { must, range } from '../test/support/basics.ts';
import { expect, message } from './fixtures.ts';

type Spot = readonly [x: number, y: number];
type Player<Board extends BoardName> = (page: Page, content: Contents[Board]) => Promise<void>;

// ---- Mouse and keyboard ----

/** The middle of every element that matches. */
const middlesOf = (page: Page, selector: string): Promise<Spot[]> =>
  page.locator(selector).evaluateAll((elements) =>
    elements.map((element): Spot => {
      const { x, y, width, height } = element.getBoundingClientRect();
      return [x + width / 2, y + height / 2];
    }),
  );
const squaresOf = (page: Page): Promise<Spot[]> => middlesOf(page, '.cells [data-cell]');
/** From the coordinates inside an SVG drawing to places on the page. */
const onPage = (page: Page, selector: string, points: readonly Spot[]): Promise<Spot[]> =>
  page.locator(selector).evaluate((svg, list) => {
    const matrix = svg instanceof SVGGraphicsElement ? svg.getScreenCTM() : null;
    return list.map(([x, y]): Spot => {
      const place = new DOMPoint(x, y).matrixTransform(matrix ?? undefined);
      return [place.x, place.y];
    });
  }, points);

async function press(page: Page, spots: readonly (Spot | undefined)[]): Promise<void> {
  for (const spot of spots) await page.mouse.click(...must(spot));
}
async function drag(page: Page, spots: readonly (Spot | undefined)[]): Promise<void> {
  const [first, ...others] = spots;
  await page.mouse.move(...must(first));
  await page.mouse.down();
  for (const spot of others) await page.mouse.move(...must(spot));
  await page.mouse.up();
}
async function type(page: Page, keys: readonly string[]): Promise<void> {
  for (const key of keys) await page.keyboard.press(key);
}

// ---- Lines ----

/** The drawn links in order, as one or more walks from dot to dot. */
function walksOf({ view: { links, nodes }, answer }: LinesContent): number[][] {
  const open = new Set(range(links.length).filter((link) => must(answer.links[link]) > 0));
  const endsOf = (link: number): readonly number[] => must(links[link]);
  const linkAt = (dot: number): number | undefined => [...open].find((link) => endsOf(link).includes(dot));
  const ends = range(nodes.length).filter((dot) => nodes[dot]?.look === 'end');
  const walks: number[][] = [];
  while (open.size > 0) {
    const [any = 0] = open;
    const walk = [ends.find((dot) => linkAt(dot) !== undefined) ?? must(endsOf(any)[0])];
    for (;;) {
      const here = must(walk.at(-1));
      const link = linkAt(here);
      if (link === undefined) break;
      open.delete(link);
      walk.push(must(endsOf(link).find((dot) => dot !== here)));
    }
    walks.push(walk);
  }
  return walks;
}

const lines: Player<'lines'> = async (page, content) => {
  const { view, answer } = content;
  const spots = await onPage(
    page,
    'svg.lines',
    view.nodes.map(({ x, y }) => [x, y] as const),
  );
  const shaded = (answer.shaded ?? []).flatMap((value, dot) => (value === 1 ? [spots[dot]] : []));
  await press(page, shaded);
  if (view.look === 'bridge') {
    // Every drag from one island to the next adds a bridge.
    for (const [link, count] of answer.links.entries())
      for (const _ of range(count))
        await drag(
          page,
          must(view.links[link]).map((dot) => spots[dot]),
        );
  } else if (view.look === 'line' && view.squares) {
    for (const walk of walksOf(content))
      await drag(
        page,
        walk.map((dot) => spots[dot]),
      );
  } else {
    // Press the places where a line belongs, one by one.
    const middles = view.links.map(([a, b]): Spot => {
      const [from, to] = [must(spots[a]), must(spots[b])];
      return [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
    });
    await press(
      page,
      middles.filter((_, link) => must(answer.links[link]) > 0),
    );
  }
};

// ---- Tangram ----

const tangram: Player<'tangram'> = async (page, content) => {
  const { goal } = sceneFor(content);
  const middleOf = (points: readonly Spot[]): Spot => {
    const mean = (axis: 0 | 1): number => points.reduce((sum, point) => sum + point[axis], 0) / points.length;
    return [mean(0), mean(1)];
  };
  /** The same shape, turned the same way, wherever it is. */
  const isSameShape = (a: readonly Spot[], b: readonly Spot[]): boolean => {
    const [[ax, ay], [bx, by]] = [middleOf(a), middleOf(b)];
    return a.every(([x, y]) => b.some(([u, v]) => Math.hypot(x - ax - u + bx, y - ay - v + by) < 1));
  };
  const cornersOf = (piece: string): Promise<Spot[]> =>
    page.locator(piece).evaluate((element) => {
      if (!(element instanceof SVGPolygonElement)) return [];
      const matrix = element.getScreenCTM() ?? undefined;
      return Array.from(element.points, (point): Spot => {
        const { x, y } = point.matrixTransform(matrix);
        return [x, y];
      });
    });
  for (const [id, points] of goal.entries()) {
    if (content.view.fixed.includes(id)) continue;
    const piece = `[data-piece="${id}"]`;
    const place = await onPage(page, 'svg.tangram', points);
    await page.locator(piece).focus();
    let corners = await cornersOf(piece);
    for (let turns = 0; !isSameShape(corners, place); turns++) {
      expect(turns, 'some turn makes the piece fit').toBeLessThan(17);
      await page.keyboard.press(turns === 8 ? 'f' : 'r');
      corners = await cornersOf(piece);
    }
    await drag(page, [middleOf(corners), middleOf(place)]);
  }
};

// ---- One player for every board ----

const PLAYERS: { readonly [Board in BoardName]: Player<Board> } = {
  async marks(page, { view, answer }) {
    const squares = await squaresOf(page);
    const isFree = (cell: number): boolean => (view.given?.[cell] ?? null) === null;
    if (view.mark === 'binary') {
      // Once for a 0, twice for a 1.
      for (const [cell, value] of answer.entries())
        if (value !== null && isFree(cell))
          await press(page, Array<Spot | undefined>(value).fill(squares[cell]));
      return;
    }
    const wanted = range(squares.length).filter((cell) => answer[cell] === 2 && isFree(cell));
    if (view.mark !== 'shade') {
      await press(
        page,
        wanted.map((cell) => squares[cell]),
      );
      return;
    }
    // Shade each run of squares in one stroke.
    for (const cell of wanted) {
      const isInside = (other: number): boolean =>
        wanted.includes(other) && Math.floor(other / view.width) === Math.floor(cell / view.width);
      if (isInside(cell - 1)) continue;
      const run = [cell];
      while (isInside(must(run.at(-1)) + 1)) run.push(must(run.at(-1)) + 1);
      await drag(
        page,
        run.map((other) => squares[other]),
      );
    }
  },

  /** Walks over the whole grid with the arrow keys and types every missing number. */
  async numbers(page, { view, answer }) {
    const { width, height, given } = view;
    await press(page, (await squaresOf(page)).slice(0, 1));
    for (const y of range(height)) {
      const isBack = y % 2 === 1;
      for (const n of range(width)) {
        const cell = y * width + (isBack ? width - 1 - n : n);
        const value = answer[cell] ?? null;
        if (value !== null && (given?.[cell] ?? null) === null) await type(page, Array.from(String(value)));
        if (n < width - 1) await page.keyboard.press(isBack ? 'ArrowLeft' : 'ArrowRight');
      }
      await page.keyboard.press('ArrowDown');
    }
  },

  async areas(page, { answer }) {
    const squares = await squaresOf(page);
    for (const id of new Set(answer))
      await drag(page, [squares[answer.indexOf(id)], squares[answer.lastIndexOf(id)]]);
  },

  lines,

  async cipher(page, { view, answer }) {
    for (const [symbol, letter] of answer.entries()) {
      if (view.shown.some((shown) => shown === symbol)) continue;
      await page.locator(`.box[data-symbol="${symbol}"]`).first().click();
      await page.keyboard.press(letter.toLowerCase());
    }
  },
  async search(page, { answer }) {
    const squares = await squaresOf(page);
    for (const { cells } of answer) await drag(page, [squares[must(cells[0])], squares[must(cells.at(-1))]]);
  },
  async maze(page, { answer }) {
    const squares = await squaresOf(page);
    await drag(
      page,
      answer.cells.map((cell) => squares[cell]),
    );
  },
  async spelling(page, { view, answer }) {
    if (view.look === 'tiles') {
      await page.locator('.letters-in').pressSequentially(answer.toLowerCase());
      return;
    }
    const left: (string | null)[] = [...view.letters];
    for (const letter of Array.from(answer)) {
      const tile = left.indexOf(letter);
      left[tile] = null;
      await page.locator('.letter-tile').nth(tile).click();
    }
  },
  async ladder(page, { view, answer }) {
    for (const [row, text] of view.rungs.entries())
      if (text === null)
        await page.locator(`[data-row="${row}"]`).pressSequentially(must(answer[row]).toLowerCase());
  },
  async groups(page, { answer }) {
    // The last group is whatever is left over.
    for (const { words } of answer.slice(1)) {
      for (const word of words) await page.locator(`[data-word="${word}"]`).click();
      await page.locator('[data-do=submit]').click();
    }
  },

  async table(page, { answer }) {
    for (const [slot, choice] of answer.entries())
      await page.locator(`.chip[data-cell="${slot}"][data-choice="${choice}"]`).click();
  },
  async choice(page, { answer }) {
    // A wrong pick does not end the game. It explains itself, and you go on.
    const wrong = page.locator(`[data-option="${answer === 0 ? 1 : 0}"]`);
    await wrong.click();
    await expect(message(page)).toHaveText(/^Not that one/);
    await expect(wrong.locator('.why')).toHaveText(/.{10}/);
    await page.keyboard.press(must('abcdefgh'[answer]));
  },

  async slide(page, { view: { size, tiles, trail } }) {
    // Take the gap back along its trail, first with a press, then with the arrow keys. They name the way that the tile
    // moves, which is the opposite of the way of the gap.
    const [start, first, ...others] = trail.toReversed();
    await page.locator(`[data-tile="${tiles[must(first)]}"]`).click();
    expect(tiles[must(start)]).toBe(0);
    await page.locator('.slide-board').focus();
    const names = new Map([
      [1, 'ArrowLeft'],
      [-1, 'ArrowRight'],
      [size, 'ArrowUp'],
      [-size, 'ArrowDown'],
    ]);
    await type(
      page,
      others.map((to, i) => must(names.get(to - must(i === 0 ? first : others[i - 1])))),
    );
  },
  async loopover(page, { view: { scramble } }) {
    for (const { line, index, by } of scramble.toReversed())
      await page.locator(`[data-move="${line} ${index} ${-by}"]`).click();
  },
  async hanoi(page, content) {
    const { start, finish } = hanoiMachine(content);
    const [first, ...others] = finish(start);
    await page.locator(`[data-peg="${must(first).from}"]`).click();
    await page.locator(`[data-peg="${must(first).to}"]`).click();
    await type(
      page,
      others.flatMap(({ from, to }) => [String(from + 1), String(to + 1)]),
    );
  },
  async jugs(page, content) {
    const { start, finish } = jugsMachine(content);
    for (const { from, to } of finish(start)) {
      const move = from === 'tap' ? `fill ${to}` : to === 'drain' ? `empty ${from}` : `pour ${from}`;
      await page.locator(`[data-move="${move}"]`).click();
    }
  },
  async river(page, content) {
    const { start, finish } = riverMachine(content);
    for (const load of finish(start)) {
      for (const i of load) await page.locator(`[data-item="${content.view.items[i]}"]`).click();
      await page.locator('[data-do=cross]').click();
    }
  },
  tangram,
};

export const playOn = <Board extends BoardName>(
  page: Page,
  { board, content }: Setup<Board>,
): Promise<void> => PLAYERS[board](page, content);
