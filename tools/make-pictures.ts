// Takes the pictures for the README from the finished page, one in light and one in dark colors:
//
//   npm run build && node tools/make-pictures.ts
import { type Page, chromium } from '@playwright/test';
import { preview } from 'vite';
import { linkTo } from '../src/page/address.ts';
import { entryOf } from '../src/puzzles/catalog.ts';
import type { PuzzleCode } from '../src/puzzles/code.ts';

const COLUMNS = 4;
const SIZE = 290;
/** What to show, how far each of them is solved, and where on the page the board is. */
const SHOWN: readonly (PuzzleCode & { readonly hints: number | 'all'; readonly board: string })[] = [
  { id: 'killer-sudoku', level: 'medium', seed: 'picture', hints: 34, board: '.cells' },
  { id: 'numberlink', level: 'hard', seed: 'picture', hints: 'all', board: 'svg.lines' },
  { id: 'nonogram', level: 'medium', seed: 'picture', hints: 'all', board: '.with-clues' },
  { id: 'tangram-puzzle', level: 'easy', seed: 'picture', hints: 'all', board: '.silhouette' },
  { id: 'word-search', level: 'easy', seed: 'picture', hints: 'all', board: '.cells' },
  { id: 'hashi', level: 'medium', seed: 'picture', hints: 'all', board: 'svg.lines' },
  { id: 'star-battle', level: 'medium', seed: 'picture', hints: 30, board: '.cells' },
  { id: 'slitherlink', level: 'medium', seed: 'picture', hints: 60, board: 'svg.lines' },
];

async function takePicture(page: Page, home: string, shown: (typeof SHOWN)[number]): Promise<string> {
  await page.goto(home + linkTo(shown));
  await page.locator('[data-tool=reveal]').waitFor();
  if (shown.hints === 'all') await page.locator('[data-tool=reveal]').click();
  else for (let i = 0; i < shown.hints; i++) await page.locator('[data-tool=hint]').click();
  const box = await page.locator(shown.board).boundingBox();
  if (!box) throw new Error(`${shown.id} has no ${shown.board}`);
  const clip = { x: box.x - 6, y: box.y - 6, width: box.width + 12, height: box.height + 12 };
  const picture = await page.screenshot({ clip });
  return `<figure><img src="data:image/png;base64,${picture.toString('base64')}"><figcaption>${entryOf(shown.id).title}</figcaption></figure>`;
}

const server = await preview({ preview: { port: 0 } });
const home = server.resolvedUrls?.local[0] ?? '';
const browser = await chromium.launch();
for (const colorScheme of ['light', 'dark'] as const) {
  const context = await browser.newContext({ colorScheme, serviceWorkers: 'block', deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  await page.setViewportSize({ width: 900, height: 1200 });
  const figures: string[] = [];
  for (const shown of SHOWN) figures.push(await takePicture(page, home, shown));
  const [paper, ink] = await page.evaluate(() => {
    const { backgroundColor, color } = getComputedStyle(document.body);
    return [backgroundColor, color];
  });

  const sheet = await context.newPage();
  await sheet.setViewportSize({ width: COLUMNS * (SIZE + 20) + 20, height: 100 });
  await sheet.setContent(`
    <style>
      body { margin: 0; padding: 20px; display: grid; gap: 20px; grid-template-columns: repeat(${COLUMNS}, ${SIZE}px);
        justify-content: center; background: ${paper}; color: ${ink}; font: 600 17px system-ui, sans-serif }
      figure { margin: 0; text-align: center }
      img { width: ${SIZE}px; height: ${SIZE}px; object-fit: contain }
    </style>
    ${figures.join('')}`);
  await sheet.screenshot({ path: `docs/boards-${colorScheme}.png`, fullPage: true });
  await context.close();
}
await browser.close();
await server.close();
