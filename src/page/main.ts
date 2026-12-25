// Where the page starts: looks at the address and shows what belongs there.
import { linkTo, newSeed, readAddress } from './address.ts';
import { byId } from './dom.ts';
import { createMaker } from './maker.ts';
import { showPuzzle } from './play.ts';
import { showShelf } from './shelf.ts';

const page = byId('page');
const make = createMaker();
/** Every page gets its own signal. It goes off when the next page takes over, and that is all the cleaning up. */
let visit = new AbortController();

function route(): void {
  visit.abort();
  visit = new AbortController();
  const address = readAddress(location.hash);
  if (address.page === 'shelf') {
    showShelf(page);
    return;
  }
  const { id, level, seed } = address;
  const code = { id, level: level ?? 'easy', seed: seed ?? newSeed() };
  // Put the full address into the bar, so that reloading or sharing the page keeps the same puzzle.
  if (location.hash !== linkTo(code)) history.replaceState(null, '', linkTo(code));
  void showPuzzle(page, code, { make, signal: visit.signal });
}

window.addEventListener('hashchange', () => {
  route();
  window.scrollTo(0, 0);
  page.querySelector('h1')?.focus({ preventScroll: true });
});
route();
