// The dictionary. It only ever answers questions about words ("is this one?", "what else do these letters make?"),
// so that puzzles are fair. The words players have to find come from the hand-picked lists in themes.ts.
import { PACKED_WORDS } from './word-list.ts';

/** Works something out once per key and remembers it. */
function remember<K, V>(work: (key: K) => V): (key: K) => V {
  const known = new Map<K, V>();
  return (key) => {
    const ready = known.get(key);
    if (ready !== undefined) return ready;
    const made = work(key);
    known.set(key, made);
    return made;
  };
}

/** All known words of one length, in lower case. */
export const wordsOfLength = remember((length: number): readonly string[] => {
  const packed = PACKED_WORDS[length] ?? '';
  return Array.from({ length: packed.length / length }, (_, i) => packed.slice(i * length, (i + 1) * length));
});

const wordSet = remember((length: number): ReadonlySet<string> => new Set(wordsOfLength(length)));
export const isWord = (word: string): boolean => wordSet(word.length).has(word);

const sortLetters = (word: string): string => [...word].toSorted().join('');
const byLetters = remember((length: number): ReadonlyMap<string, readonly string[]> => {
  const groups = new Map<string, string[]>();
  for (const word of wordsOfLength(length)) {
    const letters = sortLetters(word);
    const group = groups.get(letters);
    if (group) group.push(word);
    else groups.set(letters, [word]);
  }
  return groups;
});
/** Every known word that uses exactly these letters. */
export const anagramsOf = (word: string): readonly string[] =>
  byLetters(word.length).get(sortLetters(word)) ?? [];
