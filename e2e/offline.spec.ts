// The app without a connection. See src/worker/offline.ts.
import { readFileSync, readdirSync } from 'node:fs';
import { must } from '../test/support/basics.ts';
import { expect, openPuzzle, test, tool } from './fixtures.ts';

test.use({ serviceWorkers: 'allow' });

test('after one visit, every puzzle works without a connection', async ({ page, context }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.today')).toBeVisible();
  // None of these has been opened before, and each needs a generator and a board of its own.
  for (const id of ['tangram-puzzle', 'word-ladder', 'slitherlink'] as const) {
    await openPuzzle(page, { id, level: 'medium', seed: 'offline' });
    await tool(page, 'hint').click();
    await expect(tool(page, 'undo')).toBeEnabled();
  }
});

test('the store holds the whole app, in one version', async ({ page }) => {
  await page.goto('');
  await page.evaluate(() => navigator.serviceWorker.ready);
  const stores = await page.evaluate(async () => {
    const names = await caches.keys();
    return Promise.all(
      names.map(async (name) => ({ name, size: (await (await caches.open(name)).keys()).length })),
    );
  });
  expect(stores).toHaveLength(1);
  const [version] = must(/"([0-9a-f]{16})"/.exec(readFileSync('dist/sw.js', 'utf8'))?.slice(1));
  expect(stores[0]?.name).toContain(version);
  const built = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((entry) =>
    entry.isFile(),
  );
  // Everything but the worker itself and the picture for links, and the page a second time under the address of its
  // folder.
  expect(stores[0]?.size).toBe(built.length - 1);
});
