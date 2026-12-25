// What is remembered between visits.
//
// All of it stays in the browser's own storage. There is no server, so there is nothing to sign in to, nothing to
// keep in step and nothing to leak.
//
// Storage is outside our control. An older version of this program may have written to it, another tab may be
// writing right now, it can be damaged, full, or switched off. So everything is read through a `Reader`: what comes
// out is either a proper value or, if it is not, the value to start with.
import { type Level, LEVELS } from '../core/level.ts';
import {
  type Reader,
  fromJson,
  listOf,
  nullOr,
  oneOf,
  recordOf,
  shapeOf,
  trueOrFalse,
  wholeNumber,
} from '../core/parse.ts';
import { type PuzzleId, readPuzzleId } from '../puzzles/catalog.ts';
import { type PuzzleCode, isSameCode, readCode, readLevel, writeCode } from '../puzzles/code.ts';
import type { Game, SavedGame, Solved } from './session.ts';

/** The part of the browser's `Storage` that is used here. Tests bring their own. */
export interface Cupboard {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}
/** Forgets everything when the page is closed. For browsers in which storage is switched off. */
export function createTemporaryCupboard(): Cupboard {
  const contents = new Map<string, string>();
  return {
    getItem: (key) => contents.get(key) ?? null,
    setItem: (key, value) => void contents.set(key, value),
    removeItem: (key) => void contents.delete(key),
  };
}

export const THEMES = ['auto', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

// ---- One drawer for each thing ----

/** The number goes up when the format changes, so that a new version never trips over old data. */
const PREFIX = 'peace-of-mind:1:';
/** How many games are kept. The oldest one makes room for a new one. */
export const GAMES_KEPT = 100;

interface Drawer<T> {
  readonly name: string;
  readonly parse: Reader<T>;
  /** What to assume when nothing is there, or nothing that makes sense. */
  readonly otherwise: T;
}
interface Recent extends PuzzleCode {
  readonly isOpen: boolean;
}
type Totals = Readonly<Partial<Record<PuzzleId, Readonly<Partial<Record<Level, number>>>>>>;

const count = wholeNumber(0, Number.MAX_SAFE_INTEGER);
const THEME: Drawer<Theme> = { name: 'theme', parse: oneOf(THEMES), otherwise: 'auto' };
const LAST_LEVELS: Drawer<Readonly<Partial<Record<PuzzleId, Level>>>> = {
  name: 'levels',
  parse: recordOf(readPuzzleId, readLevel),
  otherwise: {},
};
const TOTALS: Drawer<Totals> = {
  name: 'solved',
  parse: recordOf(readPuzzleId, recordOf(readLevel, count)),
  otherwise: {},
};
const readRecent: Reader<Recent> = (data) => {
  const code = readCode(data);
  const status = shapeOf({ isOpen: trueOrFalse })(data);
  return code && status && { ...code, ...status };
};
/** The latest game first. */
const RECENT: Drawer<readonly Recent[]> = { name: 'recent', parse: listOf(readRecent), otherwise: [] };
const gameDrawer = (code: PuzzleCode): Drawer<SavedGame | null> => ({
  name: `game/${writeCode(code)}`,
  // The program stays unread here. Only the puzzle's own machine can tell whether it makes sense.
  parse: nullOr(
    shapeOf<SavedGame>({ program: (data) => data, hints: count, isOld: trueOrFalse, isShown: trueOrFalse }),
  ),
  otherwise: null,
});

export interface Memory {
  readonly theme: () => Theme;
  readonly setTheme: (theme: Theme) => void;
  /** The level at which this kind of puzzle was played last. */
  readonly lastLevel: (id: PuzzleId) => Level;
  readonly setLastLevel: (id: PuzzleId, level: Level) => void;
  readonly timesSolved: (id: PuzzleId) => number;
  /** Asks for a game that is `Solved`, so nothing else can be counted. */
  readonly addSolved: (code: PuzzleCode, game: Solved<unknown>) => void;
  readonly loadGame: (code: PuzzleCode) => SavedGame | null;
  readonly saveGame: (code: PuzzleCode, saved: SavedGame, status: Game<unknown>['status']) => void;
  /** Games that were started but not finished, the latest first. */
  readonly unfinished: () => readonly PuzzleCode[];
  /** Is this puzzle solved, as it was left? Looking at the solution does not count. */
  readonly isSolved: (code: PuzzleCode) => boolean;
}

export function openMemory(cupboard: Cupboard): Memory {
  const read = <T>({ name, parse, otherwise }: Drawer<T>): T =>
    parse(fromJson(cupboard.getItem(PREFIX + name) ?? '')) ?? otherwise;

  const forget = (code: PuzzleCode): void => cupboard.removeItem(PREFIX + gameDrawer(code).name);
  function write<T>({ name }: Drawer<T>, value: T): void {
    const text = JSON.stringify(value);
    for (;;) {
      try {
        cupboard.setItem(PREFIX + name, text);
        return;
      } catch {
        // Full. Let the oldest game go and try again. If there is none left, play on without saving.
        const recent = read(RECENT);
        const oldest = recent.at(-1);
        if (!oldest) return;
        forget(oldest);
        cupboard.removeItem(PREFIX + RECENT.name);
        cupboard.setItem(PREFIX + RECENT.name, JSON.stringify(recent.slice(0, -1)));
      }
    }
  }

  return {
    theme: () => read(THEME),
    setTheme: (theme) => write(THEME, theme),
    lastLevel: (id) => read(LAST_LEVELS)[id] ?? 'easy',
    setLastLevel: (id, level) => write(LAST_LEVELS, { ...read(LAST_LEVELS), [id]: level }),
    timesSolved(id) {
      const totals = read(TOTALS)[id];
      return LEVELS.reduce((sum, level) => sum + (totals?.[level] ?? 0), 0);
    },
    addSolved({ id, level }) {
      const totals = read(TOTALS);
      write(TOTALS, { ...totals, [id]: { ...totals[id], [level]: (totals[id]?.[level] ?? 0) + 1 } });
    },
    loadGame: (code) => read(gameDrawer(code)),
    saveGame(code, saved, status) {
      const others = read(RECENT).filter((other) => !isSameCode(other, code));
      const recent = [{ ...code, isOpen: status === 'playing' }, ...others];
      recent.slice(GAMES_KEPT).forEach(forget);
      write(RECENT, recent.slice(0, GAMES_KEPT));
      write(gameDrawer(code), saved);
    },
    unfinished: () => read(RECENT).filter(({ isOpen }) => isOpen),
    isSolved: (code) =>
      read(RECENT).some((recent) => isSameCode(recent, code) && !recent.isOpen) &&
      read(gameDrawer(code))?.isShown === false,
  };
}
