// Where the page starts: looks at the address and shows what belongs there.
import { type Cupboard, createTemporaryCupboard, openMemory } from '../game/memory.ts';
import { linkTo, newSeed, readAddress } from './address.ts';
import { byId } from './dom.ts';
import { createMaker } from './maker.ts';
import { showPuzzle } from './play.ts';
import { showShelf } from './shelf.ts';
import { connectTheme } from './theme.ts';

/** The browser's storage, or a stand-in where it is switched off. In that case even looking at it fails. */
function openCupboard(): Cupboard {
  try {
    localStorage.getItem('');
    return localStorage;
  } catch {
    return createTemporaryCupboard();
  }
}

const page = byId('page');
const memory = openMemory(openCupboard());
const make = createMaker();
/** Every page gets its own signal. It goes off when the next page takes over, and that is all the cleaning up. */
let visit = new AbortController();

function route(): void {
  visit.abort();
  visit = new AbortController();
  const address = readAddress(location.hash);
  if (address.page === 'shelf') {
    showShelf(page, memory);
    return;
  }
  const { id, level, seed } = address;
  const code = { id, level: level ?? memory.lastLevel(id), seed: seed ?? newSeed() };
  // Put the full address into the bar, so that reloading or sharing the page keeps the same puzzle.
  if (location.hash !== linkTo(code)) history.replaceState(null, '', linkTo(code));
  void showPuzzle(page, code, { memory, make, signal: visit.signal });
}

connectTheme(byId('theme'), memory);
window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
  page.querySelector('h1')?.focus({ preventScroll: true });
});
route();

// From the second visit on, the app also starts without a connection. See worker/offline.ts.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Some browsers refuse this in private windows. Everything else works all the same.
  navigator.serviceWorker.register('sw.js').catch(() => undefined);
}
