// Small helpers for sentences.

/** "1 move", "2 moves". Irregular words bring their own plural: count(2, 'try', 'tries'). */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** "the goat", "the goat and the corn", "the goat, the hen and the corn" */
export const joined = (names: readonly string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

export const ALPHABET: readonly string[] = Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
