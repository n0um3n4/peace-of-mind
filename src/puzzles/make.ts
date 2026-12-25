// The one way to make a puzzle.
//
// The page, the worker and the tests all go through here, so what gets tested is what gets played: the same code
// always gives exactly the same puzzle, on every machine.
import { createRng } from '../core/random.ts';
import { type PuzzleCode, writeCode } from './code.ts';
import type { BoardName } from '../machines/content.ts';
import type { Made } from './recipe.ts';
import { RECIPES } from './recipes.ts';

export type Puzzle<Board extends BoardName = BoardName> = { readonly code: PuzzleCode } & Made<Board>;

export async function makePuzzle(code: PuzzleCode): Promise<Puzzle> {
  const { default: type } = await RECIPES[code.id]();
  return { ...type.make(createRng(writeCode(code)), code.level), code };
}

/** What a worker answers. It can only send plain data, so an error travels as its message. */
export type Reply =
  { readonly ok: true; readonly puzzle: Puzzle } | { readonly ok: false; readonly why: string };
