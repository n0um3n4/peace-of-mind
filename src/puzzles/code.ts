// A puzzle's code: everything that is needed to make the same puzzle again. This is what a link contains, and what
// a saved game is filed under. It is a few characters long, so a puzzle never has to be stored or sent anywhere.
import { LEVELS, type Level } from '../core/level.ts';
import { type Reader, oneOf, shapeOf, textLike } from '../core/parse.ts';
import { type PuzzleId, readPuzzleId } from './catalog.ts';

export interface PuzzleCode {
  readonly id: PuzzleId;
  readonly level: Level;
  /** Any short text. It sets the random numbers going. */
  readonly seed: string;
}

export const readLevel = oneOf(LEVELS);
export const readSeed = textLike(/^[a-z0-9-]{1,40}$/i);
export const readCode: Reader<PuzzleCode> = shapeOf({ id: readPuzzleId, level: readLevel, seed: readSeed });

export const writeCode = ({ id, level, seed }: PuzzleCode): string => `${id}/${level}/${seed}`;
export const isSameCode = (a: PuzzleCode, b: PuzzleCode): boolean => writeCode(a) === writeCode(b);
