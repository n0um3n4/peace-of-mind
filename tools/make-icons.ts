// Turns public/icon.svg into the PNG files that phones and app menus ask for.
//
//   node tools/make-icons.ts
//
// Only needed after changing the icon. It uses the browser that is already there for the tests.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const PUBLIC = new URL('../public/', import.meta.url);
const icon = await readFile(new URL('icon.svg', PUBLIC), 'utf8');
// Phones cut icons into circles and other shapes, so these versions fill the whole square and keep to the middle.
const full = icon.replace('viewBox="0 0 32 32"', 'viewBox="-3 -3 38 38"').replace(/<rect[^>]*>/, '');

const ICONS = [
  { name: 'icon-192.png', size: 192, svg: icon, background: 'transparent' },
  { name: 'icon-512.png', size: 512, svg: icon, background: 'transparent' },
  { name: 'icon-maskable-512.png', size: 512, svg: full, background: '#0f766e' },
  { name: 'apple-touch-icon.png', size: 180, svg: full, background: '#0f766e' },
];

const browser = await chromium.launch();
for (const { name, size, svg, background } of ICONS) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0;background:${background}">${svg}</body>`);
  const path = new URL(name, PUBLIC).pathname;
  await page.screenshot({ path, omitBackground: true });
  await page.close();
}
await browser.close();
