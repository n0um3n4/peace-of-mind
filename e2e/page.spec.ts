// The parts of the page that belong to no puzzle in particular, and a few finer points of play.
import type { Locator, Page } from '@playwright/test';
import { linkTo, readAddress } from '../src/page/address.ts';
import { FAMILIES, PUZZLE_IDS } from '../src/puzzles/catalog.ts';
import { makePuzzle } from '../src/puzzles/make.ts';
import { must, range } from '../test/support/basics.ts';
import { expect, isReady, message, openPuzzle, test, tool } from './fixtures.ts';

const cards = (page: Page) => page.locator('.card:visible');

test.describe('the shelf', () => {
  test('shows every kind of puzzle, and three for today', async ({ page }) => {
    await page.goto('');
    await expect(page.locator('.today .card')).toHaveCount(3);
    await expect(cards(page)).toHaveCount(PUZZLE_IDS.length + 3);
    // Each of today's three has a level of its own and the date in its link.
    const links = await page
      .locator('.today .card')
      .evaluateAll((list) => list.map((card) => card.getAttribute('href')));
    const today = links.map((link) => readAddress(must(link)));
    expect(today.map((address) => 'level' in address && address.level)).toEqual(['easy', 'medium', 'hard']);
    for (const address of today) expect('seed' in address && address.seed).toMatch(/^\d{4}-\d\d-\d\d$/);
  });

  test('can be searched', async ({ page }) => {
    await page.goto('');
    await page.locator('#search').pressSequentially('bridge');
    await expect(page.locator('.family:not(.today) .card:visible b')).toHaveText(['Bridges']);
    await page.locator('#search').fill('no such thing');
    await expect(page.getByText('No puzzle matches that.')).toBeVisible();
  });

  test('is where broken links lead', async ({ page }) => {
    await page.goto('#/no-such-puzzle?level=easy');
    await expect(page.locator('.today')).toBeVisible();
  });

  test('shows which of today’s three are solved', async ({ page }) => {
    // On this day, the easy one is a puzzle with water jugs, and that takes only a few hints.
    await page.clock.setFixedTime(new Date(2027, 1, 17, 12));
    await page.goto('');
    await expect(page.locator('.today .open')).toHaveCount(3);
    await page.locator('.today .card').first().click();
    await isReady(page, { id: 'water-jug', level: 'easy' });
    while (await tool(page, 'hint').isEnabled()) await tool(page, 'hint').click();
    await expect(message(page)).toContainText('Solved!');
    await page.locator('.brand').click();
    await expect(page.locator('.today .card').first()).toContainText('easy, solved');
    await expect(page.locator('.today .closed')).toHaveCount(1);
    await expect(page.locator('.today .open')).toHaveCount(2);
  });

  test('offers unfinished games, and they go on where they were', async ({ page }) => {
    const code = { id: 'binary', level: 'easy', seed: 'later' } as const;
    await openPuzzle(page, code);
    await tool(page, 'hint').click();
    await page.locator('.brand').click();
    await page.getByRole('link', { name: 'started but not finished' }).click();
    await isReady(page, code);
    await expect(message(page)).toHaveText('Carrying on where you left off.');
    await expect(tool(page, 'restart')).toBeEnabled();
  });
});

test.describe('addresses', () => {
  test('every puzzle gets a full address, and “New puzzle” gives another one', async ({ page }) => {
    await page.goto('#/sudoku');
    await isReady(page, { id: 'sudoku', level: 'easy' });
    const first = new URL(page.url()).hash;
    expect(first).toMatch(/^#\/sudoku\?level=easy&seed=\w{7}$/);
    await tool(page, 'new').click();
    await expect(page).not.toHaveURL((url) => url.hash === first || !url.hash.includes('seed='));
    await isReady(page, { id: 'sudoku', level: 'easy' });
  });

  test('the level that was played last is remembered', async ({ page }) => {
    await page.goto('#/sudoku');
    await page.locator('.levels').getByText('hard').click();
    await isReady(page, { id: 'sudoku', level: 'hard' });
    await page.goto('#/');
    await page.goto('#/sudoku');
    await isReady(page, { id: 'sudoku', level: 'hard' });
  });

  test('the back button works, and leaving early does no harm', async ({ page }) => {
    await page.goto('');
    // Off to the next puzzle again and again, before any of them can be ready.
    for (const id of ['yajilin', 'codeword', 'tangram-puzzle'] as const)
      await page.evaluate((hash) => (location.hash = hash), linkTo({ id, level: 'hard', seed: 'quick' }));
    await isReady(page, { id: 'tangram-puzzle', level: 'hard' });
    await page.goBack();
    await isReady(page, { id: 'codeword', level: 'hard' });
    await expect(page.locator('.cipher-grid')).toBeVisible();
  });
});

test('numbers, notes, check and undo', async ({ page }) => {
  const code = { id: 'sudoku', level: 'easy', seed: 'extra' } as const;
  const puzzle = await makePuzzle(code);
  expect(puzzle.board).toBe('numbers');
  if (puzzle.board !== 'numbers') return;
  const { view, answer } = puzzle.content;
  const free = must(view.given).indexOf(null);
  const wrong = (must(answer[free]) % 9) + 1;
  const square = page.locator(`.cells [data-cell="${free}"]`);
  await openPuzzle(page, code);

  await square.click();
  for (const key of ['n', '3', '7', 'n']) await page.keyboard.press(key);
  await expect(square).toHaveAccessibleName(/notes 3 7$/);
  await page.locator(`.key[data-digit="${wrong}"]`).click();
  await expect(square).toHaveText(String(wrong));
  await tool(page, 'check').click();
  await expect(message(page)).toHaveText('1 place not right yet, marked in red.');
  await expect(square).toHaveClass(/wrong/);
  await page.keyboard.press('Control+z');
  await expect(square).toHaveAccessibleName(/notes 3 7$/);
  await tool(page, 'check').click();
  await expect(message(page)).toHaveText('No mistakes so far.');

  await page.reload();
  await isReady(page, code);
  await expect(square).toHaveAccessibleName(/notes 3 7$/);
});

test('slitherlink with nothing but the keyboard', async ({ page }) => {
  const code = { id: 'slitherlink', level: 'easy', seed: 'keys' } as const;
  const puzzle = await makePuzzle(code);
  expect(puzzle.board).toBe('lines');
  if (puzzle.board !== 'lines') return;
  const { view, answer } = puzzle.content;
  await openPuzzle(page, code);

  // Walk to the loop with the arrow keys, and then along it with Shift held down.
  const drawn = view.links.filter((_, link) => answer.links[link] === 1);
  const [start, second] = must(drawn[0]);
  const loop: number[] = [start, second];
  while (loop.length <= drawn.length) {
    const [here, last] = [must(loop.at(-1)), loop.at(-2)];
    const next = must(
      drawn.find((ends) => ends.some((dot) => dot === here) && !ends.some((dot) => dot === last)),
    );
    loop.push(must(next.find((dot) => dot !== here)));
  }
  const spot = (dot: number) => must(view.nodes[dot]);
  const arrowTo = (from: number, to: number): string => {
    const [a, b] = [spot(from), spot(to)];
    return b.x > a.x ? 'ArrowRight' : b.x < a.x ? 'ArrowLeft' : b.y > a.y ? 'ArrowDown' : 'ArrowUp';
  };
  const [from, to] = [spot(0), spot(start)];
  await page.locator('svg.lines').focus();
  for (const _ of range(Math.round(to.x - from.x))) await page.keyboard.press('ArrowRight');
  for (const _ of range(Math.round(to.y - from.y))) await page.keyboard.press('ArrowDown');
  for (const [i, dot] of loop.slice(1).entries())
    await page.keyboard.press(`Shift+${arrowTo(must(loop[i]), dot)}`);
  await expect(message(page)).toHaveText(/^Solved!/);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  const widthOf = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth);

  test('everything fits: the shelf', async ({ page }) => {
    await page.goto('');
    await expect(page.locator('.today')).toBeVisible();
    expect(await widthOf(page)).toBeLessThanOrEqual(360);
  });
  for (const { title, puzzles } of FAMILIES) {
    test(`everything fits: ${title}`, async ({ page }) => {
      for (const { id } of puzzles) {
        await openPuzzle(page, { id, level: 'hard', seed: 'small' });
        expect(await widthOf(page), `${id} is no wider than the screen`).toBeLessThanOrEqual(360);
      }
    });
  }

  test('a finger draws on the board and does not move the page', async ({
    browser,
    browserName,
    baseURL,
  }) => {
    test.skip(browserName !== 'chromium', 'Only Chromium lets a test move a finger.');
    const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 360, height: 740 },
      ...(baseURL !== undefined && { baseURL }),
    });
    const page = await context.newPage();
    await openPuzzle(page, { id: 'nonogram', level: 'easy', seed: 'finger' });
    const squares = page.locator('.cells [data-cell]');
    await squares.first().scrollIntoViewIfNeeded();
    const spots = await squares.evaluateAll((list) =>
      [0, 1, 2].map((i) => {
        const { x, y, width, height } = list[i]?.getBoundingClientRect() ?? new DOMRect();
        return { x: x + width / 2, y: y + height / 2 };
      }),
    );
    const before = await page.evaluate(() => window.scrollY);
    const finger = await context.newCDPSession(page);
    await finger.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: spots.slice(0, 1) });
    for (const spot of spots.slice(1))
      await finger.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [spot] });
    await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(page.locator('.cells .shaded')).toHaveCount(3);
    expect(await page.evaluate(() => window.scrollY)).toBe(before);
    await tool(page, 'undo').click();
    await expect(page.locator('.cells .shaded'), 'one stroke is one step').toHaveCount(0);
    await context.close();
  });
});

test('light and dark: chosen once, kept for the next visit', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('');
  const paper = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const theme = page.locator('#theme');
  const light = await paper();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(paper, 'automatic follows the system').not.toBe(light);
  await theme.click();
  await expect(theme).toHaveText('Colors: light');
  expect(await paper()).toBe(light);
  await page.reload();
  await expect(theme).toHaveText('Colors: light');
  expect(await paper()).toBe(light);
});

test('a shaded square can be seen with the high contrast colors of the system', async ({ page }) => {
  // They replace the colors of a page. WebKit does not know them, so there this is only an ordinary board.
  await page.emulateMedia({ forcedColors: 'active' });
  await openPuzzle(page, { id: 'nonogram', level: 'easy', seed: 'contrast' });
  await page.locator('.cells [data-cell]').first().click();
  await page.mouse.move(0, 0); // browsers paint a button differently while the mouse is over it
  const colorOf = (square: Locator) =>
    square.evaluate((element) => getComputedStyle(element).backgroundColor);
  const shaded = await colorOf(page.locator('.cells .shaded'));
  expect(shaded).not.toBe(await colorOf(page.locator('.cells [data-cell]').last()));
});

test('everything works where storage is switched off', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('The operation is insecure.', 'SecurityError');
      },
    });
  });
  await openPuzzle(page, { id: 'water-jug', level: 'easy', seed: 'private' });
  await tool(page, 'hint').click();
  await expect(tool(page, 'undo')).toBeEnabled();
});

test.describe('nothing leaves the computer', () => {
  test.use({ mayComplain: true }); // the refusals are reported as errors, and here they are what we want

  test('the browser does not let the page connect to anything', async ({ page }) => {
    await openPuzzle(page, { id: 'sudoku', level: 'easy', seed: 'alone' });
    const attempts = await page.evaluate(async () => {
      const outcome = (promise: Promise<unknown>): Promise<string> =>
        promise.then(
          () => 'sent',
          () => 'refused',
        );
      const picture = new Promise((resolve, reject) => {
        const image = new Image();
        image.addEventListener('load', resolve);
        image.addEventListener('error', () => reject(new Error('refused')));
        image.src = 'https://example.com/picture.png';
      });
      return [
        await outcome(fetch('https://example.com/')),
        await outcome(fetch('.')),
        await outcome(picture),
      ];
    });
    expect(attempts).toEqual(['refused', 'refused', 'refused']);
  });

  test('only files of this app are asked for', async ({ page, baseURL }) => {
    const asked: string[] = [];
    page.on('request', (request) => asked.push(request.url()));
    await openPuzzle(page, { id: 'rebus', level: 'hard', seed: 'alone' });
    await tool(page, 'reveal').click();
    expect(asked.length).toBeGreaterThan(5);
    expect(asked.filter((url) => !url.startsWith(must(baseURL)))).toEqual([]);
  });
});
