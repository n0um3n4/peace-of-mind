// Builds src/data/word-list.ts from a system word list. Only needed if you want to change the list:
//
//   node tools/make-word-list.ts [/usr/share/dict/american-english]
import { readFileSync, writeFileSync } from 'node:fs';
import { PHRASES } from '../src/data/phrases.ts';
import { LADDER_WORDS, THEMES, WHEEL_WORDS } from '../src/data/themes.ts';

const source = process.argv[2] ?? '/usr/share/dict/american-english';
// Our own puzzle words are added too: a checker that does not know the answer would be no use.
const ours = [
  ...THEMES.flatMap((theme) => theme.words),
  ...PHRASES.flatMap((phrase) => phrase.split(' ')),
  ...WHEEL_WORDS,
  ...LADDER_WORDS[3],
  ...LADDER_WORDS[4],
];
const system = readFileSync(source, 'utf8').split('\n');
const words = [...new Set([...system, ...ours].filter((word) => /^[a-z]{3,9}$/.test(word)))].toSorted();
const lines = [3, 4, 5, 6, 7, 8, 9].map(
  (length) => `  ${length}: '${words.filter((word) => word.length === length).join('')}',`,
);
const text = `// ${words.length} English words of 3 to 9 letters, made by tools/make-word-list.ts. Do not edit by hand.
//
// Unlike the rest of the project, they are not in the public domain. They come from SCOWL, copyright Kevin Atkinson and
// others, and their license in public/dictionary-license.txt has to stay with them.
//
// Words of one length are stored back to back ("catdogsun"), which keeps the file small.
export const PACKED_WORDS: Readonly<Record<number, string>> = {
${lines.join('\n')}
};
`;
writeFileSync(new URL('../src/data/word-list.ts', import.meta.url), text);
console.log(`${words.length} words written`);
