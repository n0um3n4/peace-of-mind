// Readers for data we cannot trust: saved games, links, messages.
//
// The type of such data is `unknown`, and there are two ways to deal with that. One is to claim it has the right
// type and hope. The other is to read it: look at it once, at the border, and hand back either a properly typed
// value or nothing. After that, no other part of the program has to wonder.

/** Hands back a typed value, or undefined if the data is not one. */
export type Reader<T> = (data: unknown) => T | undefined;

export const oneOf =
  <const T extends string | number | boolean>(values: readonly T[]): Reader<T> =>
  (data) =>
    values.find((value) => value === data);

export const wholeNumber =
  (low: number, high: number): Reader<number> =>
  (data) =>
    typeof data === 'number' && Number.isInteger(data) && data >= low && data <= high ? data : undefined;

export const finiteNumber: Reader<number> = (data) =>
  typeof data === 'number' && Number.isFinite(data) ? data : undefined;

export const trueOrFalse: Reader<boolean> = (data) => (typeof data === 'boolean' ? data : undefined);

export const textLike =
  (pattern: RegExp): Reader<string> =>
  (data) =>
    typeof data === 'string' && pattern.test(data) ? data : undefined;

export const nullOr =
  <T>(read: Reader<T>): Reader<T | null> =>
  (data) =>
    data === null ? null : read(data);

/** A list in which every item can be read. One bad item spoils it. */
export const listOf =
  <T>(read: Reader<T>): Reader<readonly T[]> =>
  (data) => {
    if (!Array.isArray(data)) return undefined;
    const items = data.map(read).filter((item) => item !== undefined);
    return items.length === data.length ? items : undefined;
  };

/** An object in which every one of these fields can be read. Other fields are dropped. */
export const shapeOf =
  <T extends object>(readers: { readonly [Key in keyof T]: Reader<T[Key]> }): Reader<T> =>
  (data) => {
    if (typeof data !== 'object' || data === null) return undefined;
    const fields = new Map(Object.entries(data));
    const read = Object.entries<Reader<unknown>>(readers).map(([key, reader]) => [
      key,
      reader(fields.get(key)),
    ]);
    if (read.some(([, value]) => value === undefined)) return undefined;
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each field was read by the reader that T has for it
    return Object.fromEntries(read) as T;
  };

/** An object with keys that are not known in advance. Entries that cannot be read are left out. */
export const recordOf =
  <Key extends string, T>(
    readKey: Reader<Key>,
    readValue: Reader<T>,
  ): Reader<Readonly<Partial<Record<Key, T>>>> =>
  (data) => {
    if (typeof data !== 'object' || data === null) return undefined;
    const entries = Object.entries(data).map(([key, value]) => [readKey(key), readValue(value)] as const);
    const read = entries.filter(([key, value]) => key !== undefined && value !== undefined);
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- all keys and values have just been read
    return Object.fromEntries(read) as Partial<Record<Key, T>>;
  };

/** Text from storage or a file. Undefined if it is not JSON at all. */
export function fromJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}
