// Addresses: #/tower-of-hanoi?level=hard&seed=abc123 makes exactly that puzzle.
//
// Browsers keep everything behind the # to themselves. That is why no server is needed: to a server, every address
// of this app is the same file.
import type { Level } from '../core/level.ts';
import { type PuzzleId, readPuzzleId } from '../puzzles/catalog.ts';
import { type PuzzleCode, readLevel, readSeed } from '../puzzles/code.ts';

export type Address =
  | { readonly page: 'shelf' }
  | {
      readonly page: 'puzzle';
      readonly id: PuzzleId;
      readonly level: Level | null;
      readonly seed: string | null;
    };

/** Anybody can write anything into an address, so whatever does not make sense leads to the shelf. */
export function readAddress(hash: string): Address {
  const [path = '', query = ''] = hash.replace(/^#\/?/, '').split('?');
  const id = readPuzzleId(path);
  if (id === undefined) return { page: 'shelf' };
  const wanted = new URLSearchParams(query);
  return {
    page: 'puzzle',
    id,
    level: readLevel(wanted.get('level')) ?? null,
    seed: readSeed(wanted.get('seed')) ?? null,
  };
}

/** Without a level it leads to the one played last, and without a seed to a new puzzle. */
export function linkTo({ id, level, seed }: Pick<PuzzleCode, 'id'> & Partial<PuzzleCode>): string {
  const query = [level && `level=${level}`, seed && `seed=${seed}`].filter(Boolean).join('&');
  return `#/${id}${query && `?${query}`}`;
}

/** A short random code for a new puzzle. Characters that look alike (0 and o, 1, l and i) are left out. */
export function newSeed(): string {
  const letters = '23456789abcdefghjkmnpqrstuvwxyz';
  return Array.from(crypto.getRandomValues(new Uint32Array(7)), (n) => letters[n % letters.length]).join('');
}

/** Today as 2026-12-24, by the player's own clock. */
export const seedOfTheDay = (now: Date): string =>
  [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
