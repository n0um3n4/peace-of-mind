// Draws the logo, the icons and the pictures, and writes them to where they are used:
//
//   node tools/make-brand.ts
//
// Only needed after changing a shape or a color. It uses the browser that is already there for the tests.
import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { DRAWINGS, FULL_ICON, POSTER } from './brand/pictures.ts';

const pathOf = (name: string): string => new URL(`../${name}`, import.meta.url).pathname;
for (const [name, svg] of DRAWINGS) await writeFile(pathOf(name), svg);

const icon = DRAWINGS.get('public/icon.svg') ?? '';
const PICTURES = [
  { name: 'public/icon-32.png', width: 32, height: 32, content: icon },
  { name: 'public/icon-192.png', width: 192, height: 192, content: icon },
  { name: 'public/icon-512.png', width: 512, height: 512, content: icon },
  { name: 'public/icon-maskable-512.png', width: 512, height: 512, content: FULL_ICON },
  { name: 'public/apple-touch-icon.png', width: 180, height: 180, content: FULL_ICON },
  { name: 'public/social.png', width: 1280, height: 640, content: POSTER },
  { name: 'docs/brand/banner.png', width: 1280, height: 400, content: POSTER },
];
const browser = await chromium.launch();
for (const { name, width, height, content } of PICTURES) {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(`<body style="margin:0">${content}</body>`);
  await page.screenshot({ path: pathOf(name), omitBackground: true });
  await page.close();
}
await browser.close();
