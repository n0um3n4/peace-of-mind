// Can everybody use the page? axe knows the usual mistakes, such as a button without a name or a label that a screen
// reader will ignore. It cannot tell whether something is pleasant to use.
import type { Page } from '@playwright/test';
import axe from 'axe-core';
import { PUZZLE_IDS } from '../src/puzzles/catalog.ts';
import { expect, openPuzzle, test, tool } from './fixtures.ts';

declare global {
  interface Window {
    /** Only there once its source has been run inside the page. */
    axe: Pick<typeof axe, 'run'>;
  }
}

/** What is wrong with the page as it looks right now, in light and in dark. */
async function problemsOn(page: Page): Promise<string[]> {
  await page.evaluate(axe.source);
  const problems: string[] = [];
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const found = await page.evaluate(async () => {
      const { violations, incomplete } = await window.axe.run(document, {
        // In a square, the letter A stands above the small number 16. “16: A” is much better to listen to than “A16”.
        rules: { 'label-content-name-mismatch': { enabled: false } },
      });
      // Where axe is not sure, it counts as a problem too. Colors are the exception, because it cannot see what lies
      // under a drawing. test/colors.test.ts takes care of those.
      const unsure = incomplete.filter(({ id }) => id !== 'color-contrast');
      return [...violations, ...unsure].flatMap(({ id, nodes }) =>
        nodes.map(({ target }) => `${id}: ${target.join(' ')}`),
      );
    });
    problems.push(...found.map((problem) => `${colorScheme}, ${problem}`));
  }
  return problems;
}

test.skip(({ browserName }) => browserName !== 'chromium', 'Names and colors are the same in every browser.');

test('everybody can use the shelf', async ({ page }) => {
  await page.goto('');
  await expect(page.locator('.today')).toBeVisible();
  // This page has no main heading, on purpose. axe recommends one, but the standard for accessible pages (WCAG) does
  // not ask for it. The puzzles do have one, so for them the rule still holds.
  const problems = await problemsOn(page);
  expect(problems.filter((problem) => !problem.includes('page-has-heading-one'))).toEqual([]);
});

for (const id of PUZZLE_IDS) {
  test(`everybody can use ${id}`, async ({ page }) => {
    await openPuzzle(page, { id, level: 'medium', seed: 'everybody' });
    await tool(page, 'hint').click();
    expect(await problemsOn(page), 'with a hint').toEqual([]);
    await tool(page, 'reveal').click();
    expect(await problemsOn(page), 'with the solution').toEqual([]);
  });
}
