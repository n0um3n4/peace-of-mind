// What is remembered between visits.
//
// All of it stays in the browser's own storage. There is no server, so there is nothing to sign in to, nothing to
// keep in step and nothing to leak.
//
// Storage is outside our control. An older version of this program may have written to it, another tab may be
// writing right now, it can be damaged, full, or switched off. So everything is read through a `Reader`: what comes
// out is either a proper value or, if it is not, the value to start with.
import { type Level, LEVELS } from '../core/level.ts';
import { type Reader, fromJson, oneOf, recordOf, wholeNumber } from '../core/parse.ts';
import { type PuzzleId, readPuzzleId } from '../puzzles/catalog.ts';
import { type PuzzleCode, readLevel } from '../puzzles/code.ts';
import type { Solved } from './session.ts';

/** The part of the browser's `Storage` that is used here. Tests bring their own. */
export interface Cupboard {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
}
/** Forgets everything when the page is closed. For browsers in which storage is switched off. */
export function createTemporaryCupboard(): Cupboard {
  const contents = new Map<string, string>();
  return {
    getItem: (key) => contents.get(key) ?? null,
    setItem: (key, value) => void contents.set(key, value),
  };
}

export const THEMES = ['auto', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

// ---- One drawer for each thing ----

/** The number goes up when the format changes, so that a new version never trips over old data. */
const PREFIX = 'peace-of-mind:1:';

interface Drawer<T> {
  readonly name: string;
  readonly parse: Reader<T>;
  /** What to assume when nothing is there, or nothing that makes sense. */
  readonly otherwise: T;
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
export interface Memory {
  readonly theme: () => Theme;
  readonly setTheme: (theme: Theme) => void;
  /** The level at which this kind of puzzle was played last. */
  readonly lastLevel: (id: PuzzleId) => Level;
  readonly setLastLevel: (id: PuzzleId, level: Level) => void;
  readonly timesSolved: (id: PuzzleId) => number;
  /** Asks for a game that is `Solved`, so nothing else can be counted. */
  readonly addSolved: (code: PuzzleCode, game: Solved<unknown>) => void;
}

export function openMemory(cupboard: Cupboard): Memory {
  const read = <T>({ name, parse, otherwise }: Drawer<T>): T =>
    parse(fromJson(cupboard.getItem(PREFIX + name) ?? '')) ?? otherwise;

  const write = <T>({ name }: Drawer<T>, value: T): void => {
    try {
      cupboard.setItem(PREFIX + name, JSON.stringify(value));
    } catch {
      // Full, or switched off. Play on without it.
    }
  };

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
  };
}
