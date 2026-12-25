// Plays every kind of puzzle from opening it to asking for its solution.
//
//   npm run test:e2e                          every kind once, taking turns between levels and screen sizes
//   LEVEL=hard npm run test:e2e               every kind on one level, or on every level with LEVEL=all
//   npm run test:e2e -- --project=firefox     one browser
import { LEVELS, type Level } from '../src/core/level.ts';
import { PUZZLE_IDS } from '../src/puzzles/catalog.ts';
import { readLevel } from '../src/puzzles/code.ts';
import { makePuzzle } from '../src/puzzles/make.ts';
import { must } from '../test/support/basics.ts';
import { SCREENS, expect, isReady, message, openPuzzle, test, tool } from './fixtures.ts';
import { playOn } from './players.ts';

/** Boards on which hints point the way but leave the last step to the player. */
const HINTS_ONLY_HELP = ['choice', 'groups', 'search'];

const wanted = process.env['LEVEL'];
const levelsFor = (turn: number): readonly Level[] => {
  if (wanted === 'all') return LEVELS;
  return [must(wanted === undefined ? LEVELS[turn % LEVELS.length] : readLevel(wanted))];
};
const games = PUZZLE_IDS.flatMap((id, turn) => levelsFor(turn).map((level) => ({ id, level })));

for (const [i, { id, level }] of games.entries()) {
  const screen = i % 2 === 0 ? 'desktop' : 'phone';

  test(`${id}, ${level}, ${screen}`, async ({ page }) => {
    await page.setViewportSize(SCREENS[screen]);
    const code = { id, level, seed: 'browser1' };
    const puzzle = await makePuzzle(code);
    await openPuzzle(page, code);

    // Three browsers and Node are four different engines. A link has to give all of them the same puzzle.
    expect(await page.evaluate(() => JSON.stringify(window.reply?.puzzle))).toBe(JSON.stringify(puzzle));

    await expect(tool(page, 'undo')).toBeDisabled();
    await tool(page, 'hint').click();
    await expect(message(page)).toHaveText(/.{12}/);
    if (await tool(page, 'undo').isEnabled()) await tool(page, 'undo').click();
    await expect(tool(page, 'undo')).toBeDisabled();

    await playOn(page, puzzle);
    await expect(message(page)).toHaveText(/^Solved!/);

    await page.reload();
    await isReady(page, code);
    await expect(message(page)).toHaveText('You have already solved this one.');

    await tool(page, 'restart').click();
    await expect(tool(page, 'hint')).toBeEnabled();
    if (!HINTS_ONLY_HELP.includes(puzzle.board)) {
      // Pressed from inside the page, because some puzzles take hundreds of hints.
      await tool(page, 'hint').evaluate((button) => {
        for (let presses = 0; presses < 700 && !button.matches(':disabled'); presses++)
          if (button instanceof HTMLElement) button.click();
      });
      await expect(message(page)).toHaveText(/Solved!.* You used \d+ hints?\.$/);
      await tool(page, 'restart').click();
    }

    await tool(page, 'reveal').click();
    await expect(message(page)).toHaveText(/^This is the solution/);
    await expect(tool(page, 'hint')).toBeDisabled();

    // However often it was finished, it counts once.
    await page.goto('#/');
    await expect(page.locator('small', { hasText: 'solved' })).toHaveText('1 solved');
  });
}
