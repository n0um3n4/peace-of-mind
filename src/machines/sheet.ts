// Moves for puzzles in which things are written down: numbers in squares, lines between dots, letters for symbols,
// even the positions of tangram pieces.
//
// A sheet has named banks, the way a processor has several kinds of memory: "number" and "note" for a sudoku,
// "link" and "shade" for a loop. Everything is done by one instruction that works on every bank:
//
//   put(bank, at, value)
//
// Which bank, which place and which value are three independent choices. That is all the word "orthogonal" means:
// there is no "write number", "erase number", "add note" and "erase note", because they are all `put`.
//
// What the types add: every bank has its own kind of address and its own kind of value, so putting a letter on
// a line, or a note at a dot, does not compile.
import { type Address, type Table, createAddresses } from '../core/address.ts';
import { type Reader, oneOf, shapeOf } from '../core/parse.ts';
import { type Moves, done, refuse } from './machine.ts';

/** The banks of one kind of sheet, for example `{ number: { at: Cell; value: number | null } }`. */
export type Banks = Readonly<Record<string, { readonly at: Address; readonly value: unknown }>>;

type At<B extends Banks, Name extends keyof B> = B[Name]['at'];
type Value<B extends Banks, Name extends keyof B> = B[Name]['value'];

/** Everything that is written down: one table per bank. */
export type Sheet<B extends Banks> = { readonly [Name in keyof B]: Table<At<B, Name>, Value<B, Name>> };

export type Place<B extends Banks, Name extends keyof B = keyof B> = {
  readonly [N in Name]: { readonly bank: N; readonly at: At<B, N> };
}[Name];

/** The one instruction. */
export type Put<B extends Banks, Name extends keyof B = keyof B> = {
  readonly [N in Name]: { readonly bank: N; readonly at: At<B, N>; readonly value: Value<B, N> };
}[Name];

export interface Bank<A extends Address, V> {
  /** The empty board. */
  readonly blank: Table<A, V>;
  /** False for places that are printed. */
  readonly isOpen?: (at: A) => boolean;
  /** Reads a value from data we cannot trust. */
  readonly parse: Reader<V>;
}
export type BankSet<B extends Banks> = { readonly [Name in keyof B]: Bank<At<B, Name>, Value<B, Name>> };

const bankNames = <B extends Banks>(banks: { readonly [Name in keyof B]: unknown }): (keyof B & string)[] =>
  Object.keys(banks);

/** Two values are the same if they look the same as JSON; most of them are plain numbers and letters. */
export const isSame = (a: unknown, b: unknown): boolean =>
  Object.is(a, b) || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));

/** Every place of the sheet with what is written there. */
export const entriesOf = <B extends Banks>(sheet: Sheet<B>): Put<B>[] =>
  bankNames<B>(sheet).flatMap((bank) => {
    const table = sheet[bank];
    return createAddresses(table.length).map((at) => ({ bank, at, value: table[at] }));
  });

/**
 * @param isLegal  what has to hold after every program, for sheets where places depend on each other. Only the
 *                 end result counts, so a program may break the rule on the way (erase one thing, then draw another).
 */
export function sheetMoves<B extends Banks>(
  banks: BankSet<B>,
  isLegal: (sheet: Sheet<B>) => boolean = () => true,
): Moves<Sheet<B>, Put<B>> {
  const names = bankNames<B>(banks);
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `names` are all the banks there are
  const start = Object.fromEntries(names.map((name) => [name, banks[name].blank])) as Sheet<B>;

  const isOpen = <Name extends keyof B>({ bank, at }: Put<B, Name>): boolean => {
    const rules = banks[bank];
    return rules.blank[at] !== undefined && rules.isOpen?.(at) !== false;
  };
  const write = <Name extends keyof B>(sheet: Sheet<B>, { bank, at, value }: Put<B, Name>): Sheet<B> =>
    isSame(sheet[bank][at], value) ? sheet : { ...sheet, [bank]: sheet[bank].with(at, value) };

  const readPut = <Name extends keyof B & string>(bank: Name): Reader<Put<B, Name>> =>
    shapeOf({
      bank: oneOf([bank]),
      at: oneOf(createAddresses<At<B, Name>>(banks[bank].blank.length)),
      value: banks[bank].parse,
    });

  return {
    start,
    run(sheet, program) {
      if (!program.every(isOpen)) return refuse('That place is printed and stays as it is.');
      const next = program.reduce<Sheet<B>>(write, sheet);
      return isLegal(next) ? done(next) : refuse('That does not fit here.');
    },
    record: (sheet) =>
      entriesOf<B>(sheet).filter(({ bank, at, value }) => !isSame(value, banks[bank].blank[at])),
    parse(data) {
      const bank = shapeOf({ bank: oneOf(names) })(data)?.bank;
      return bank && readPut(bank)(data);
    },
  };
}
