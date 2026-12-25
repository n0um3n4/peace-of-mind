// Mistakes that the compiler has to catch.
//
// Nobody runs this file: `npm run typecheck` is the test. `@ts-expect-error` turns the compiler around, so that it
// complains when the next line is fine. There is no other way to notice that a type has become too generous. The
// program still compiles then, and every other test still passes.
//
// Next to each mistake stands the same thing done right. Otherwise a slip in this file, such as a name that does not
// exist, would look like a success.
import { type Cell, type Link, type Table, at } from '../src/core/address.ts';

export function addresses(cell: Cell, link: Link, perCell: Table<Cell, string>): void {
  at(perCell, cell);
  // @ts-expect-error -- a line is not a square
  at(perCell, link);
  // @ts-expect-error -- and a number that happens to be around is not one either
  at(perCell, 7);
}
