// Addresses: numbers that know what they number.
//
// A square of a grid, a line between two dots and a piece of a tangram are all stored as a small whole
// number. With plain numbers, nothing stops us from looking up square 7 in a list of lines, and the answer
// would even look reasonable. So every kind of thing gets its own type of number.
//
// All of this exists only while compiling. At run time an address is an ordinary number and a table is an
// ordinary array, so there is nothing to pay for it and both can be sent to a worker or saved as JSON.

declare const kind: unique symbol;
declare const key: unique symbol;

/** A number that counts one particular kind of thing. */
export type Address<Kind extends string = string> = number & { readonly [kind]: Kind };

/** A square of a grid. */
export type Cell = Address<'cell'>;
/** A point where lines can meet: the center of a square, a corner between squares, an island. */
export type Dot = Address<'dot'>;
/** A place where a line may be drawn, between two dots. */
export type Link = Address<'link'>;

/** Marks what a list is looked up by. Never filled in: it only gives the compiler something to compare. */
export interface KeyedBy<A> {
  readonly [key]?: (address: A) => void;
}

/** One value for every address of one kind. A plain array that refuses addresses of any other kind. */
export type Table<A extends Address, V> = readonly V[] & KeyedBy<A>;

/**
 * The entry that has to be there.
 *
 * `list[i]` may be undefined, and the compiler insists that we think about it. Here a missing entry can only
 * mean a mistake in the program, so it stops right away instead of letting `undefined` travel on.
 */
export function at<V, A extends number = number>(
  table: { readonly [index: number]: V } & KeyedBy<A>,
  address: NoInfer<A>,
): V {
  const value = table[address];
  if (value === undefined) throw new RangeError(`There is no entry ${address}`);
  return value;
}

/** The numbers 0 to count - 1. */
export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

/** Creates the addresses of a new space. Everything else passes on addresses it was given. */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- the caller names the space
export const createAddresses = <A extends Address>(count: number, from = 0): readonly A[] =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- this is the place where addresses are made
  range(count).map((i) => (from + i) as A);

/** The last entry of a list that is known not to be empty. */
export const lastOf = <V>(list: readonly V[]): V => at(list, list.length - 1);
