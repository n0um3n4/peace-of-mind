// What all browser tests have in common.
import { type Locator, type Page, test as base, expect } from '@playwright/test';
import { linkTo } from '../src/page/address.ts';
import { entryOf } from '../src/puzzles/catalog.ts';
import type { PuzzleCode } from '../src/puzzles/code.ts';
import type { Puzzle } from '../src/puzzles/make.ts';

/**
 * Tall enough to show every board without scrolling. The mouse of these tests can only press what is in view.
 * 360 is as narrow as phones get.
 */
export const SCREENS = { desktop: { width: 1300, height: 1500 }, phone: { width: 360, height: 2600 } };

declare global {
  interface Window {
    /** The last answer of the worker. */
    reply?: { readonly puzzle?: Puzzle };
  }
}

interface Options {
  /** For the test that does something forbidden, to see that the browser refuses. */
  readonly mayComplain: boolean;
}

/** Every test fails if the browser reports an error, whatever else happens in it. */
export const test = base.extend<Options>({
  mayComplain: [false, { option: true }],
  viewport: SCREENS.desktop,
  page: async ({ page, mayComplain }, use) => {
    const complaints: string[] = [];
    page.on('pageerror', (error) => complaints.push(String(error)));
    page.on('console', (message) => {
      if (message.type() === 'error') complaints.push(message.text());
    });
    // Listen in on the worker, so that a test can compare the puzzle it made with the one made here.
    await page.addInitScript(() => {
      const Original = window.Worker;
      window.Worker = class extends Original {
        constructor(...details: ConstructorParameters<typeof Worker>) {
          super(...details);
          this.addEventListener('message', ({ data }: MessageEvent<NonNullable<Window['reply']>>) => {
            window.reply = data;
          });
        }
      };
    });
    await use(page);
    if (!mayComplain) expect(complaints, 'the browser has nothing to complain about').toEqual([]);
  },
});
export { expect };

export const message = (page: Page): Locator => page.locator('.message');
export const tool = (page: Page, name: string): Locator => page.locator(`[data-tool=${name}]`);

/** The puzzle is there and can be played. */
export async function isReady(page: Page, { id, level }: Pick<PuzzleCode, 'id' | 'level'>): Promise<void> {
  await expect(page).toHaveTitle(`${entryOf(id).title} (${level}) · Peace of Mind`);
  await expect(tool(page, 'undo')).toBeVisible();
}
export async function openPuzzle(page: Page, code: PuzzleCode): Promise<void> {
  await page.goto(linkTo(code));
  await isReady(page, code);
}
