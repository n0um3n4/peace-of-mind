// How to play each kind of board with real clicks, drags and keys.
//
// Every player gets a page with the puzzle open, and the puzzle itself. It then enters the solution the way a person
// would. The type at the bottom asks for a player for every board there is.
import type { Page } from '@playwright/test';
import type { BoardName, Contents, Setup } from '../src/machines/content.ts';
import { hanoiMachine } from '../src/machines/hanoi.ts';
import { must } from '../test/support/basics.ts';
type Player<Board extends BoardName> = (page: Page, content: Contents[Board]) => Promise<void>;

// ---- Mouse and keyboard ----

async function type(page: Page, keys: readonly string[]): Promise<void> {
  for (const key of keys) await page.keyboard.press(key);
}

// ---- One player for every board ----

const PLAYERS: { readonly [Board in BoardName]: Player<Board> } = {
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
};

export const playOn = <Board extends BoardName>(
  page: Page,
  { board, content }: Setup<Board>,
): Promise<void> => PLAYERS[board](page, content);
