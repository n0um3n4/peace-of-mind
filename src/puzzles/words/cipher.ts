// Codeword and cryptogram are the same puzzle in different clothes: each symbol stands for one letter everywhere
// it appears, and the entries it spells must be real words.
import { type Table, at, createAddresses } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { wordsOfLength } from '../../data/dictionary.ts';
import { reveal, strip } from '../../logic/craft.ts';
import { bitOf, upTo } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { matchesOne, noRepeat } from '../../logic/rules.ts';
import { type LocalRule, createSolver } from '../../logic/solver.ts';
import type { CipherContent, CipherLayout, CodeSymbol } from '../../machines/content.ts';
import { type Fair, deduced } from '../fair.ts';

export interface Code {
  /** The true letter of each symbol. */
  readonly letters: Table<CodeSymbol, string>;
  readonly names: Table<CodeSymbol, string>;
  /** Symbols that spell a word together, and what to call that word in a hint. */
  readonly entries: readonly { readonly symbols: readonly CodeSymbol[]; readonly label: string }[];
  /** A letter that each symbol certainly does not stand for. */
  readonly never?: Table<CodeSymbol, string>;
}

const ANY_LETTER = upTo(26);
const letterOf = (value: number): string => String.fromCharCode(64 + value);
const valueOfLetter = (letter: string): number => letter.toUpperCase().charCodeAt(0) - 64;

/** One symbol for every different letter. */
export function createSymbols(letters: readonly string[]): (letter: string) => CodeSymbol {
  const symbols = createAddresses<CodeSymbol>(letters.length);
  const known = new Map(symbols.map((symbol) => [at(letters, symbol), symbol]));
  return (letter) => {
    const symbol = known.get(letter);
    if (symbol === undefined) throw new RangeError(`There is no symbol for ${letter}`);
    return symbol;
  };
}

/** The dictionary starts at three letters. */
const TINY_WORDS = 'a i am an as at be by do go he if in is it me my no of on or so to up us we'.split(' ');
const knownWords = (length: number): readonly string[] =>
  length < 3 ? TINY_WORDS.filter((word) => word.length === length) : wordsOfLength(length);

/** Which positions hold the same thing: "noon" and 4-7-7-4 both give 0,1,1,0. */
const patternOf = (list: readonly unknown[]): string => list.map((item) => list.indexOf(item)).join();

/** The symbols of one entry must spell a word with the same pattern of repeated letters. */
function spellsWord(symbols: readonly CodeSymbol[], label: string): LocalRule<CodeSymbol> {
  const pattern = patternOf(symbols);
  const words = knownWords(symbols.length).filter((word) => patternOf([...word]) === pattern);
  const different = [...new Set(symbols)];
  const firstPlaces = different.map((symbol) => symbols.indexOf(symbol));
  return matchesOne(
    different,
    words.map((word) => firstPlaces.map((i) => valueOfLetter(at(word, i)))),
    `${label} must spell a word`,
    (fitting, last) =>
      fitting === 1
        ? `“${at(words, last).toUpperCase()}” is the only word that fits ${label}`
        : `all ${fitting} words that still fit ${label} have this letter here`,
  );
}

/** Gives away as few letters as it takes to crack the code by logic, plus `spare` extra ones. */
export function publishCode(
  rng: Rng,
  { letters, names, entries, never }: Code,
  spare: number,
  layout: CipherLayout,
): Fair<CipherContent> {
  const symbols = createAddresses<CodeSymbol>(letters.length);
  const solver = createSolver(symbols, [
    noRepeat(
      symbols,
      'two symbols cannot share a letter',
      () => 'every other letter that fits is already taken',
    ),
    ...entries.map((entry) => spellsWord(entry.symbols, entry.label)),
  ]);
  const possible = (symbol: CodeSymbol): number =>
    never ? ANY_LETTER & ~bitOf(valueOfLetter(at(never, symbol))) : ANY_LETTER;
  const prove = (shown: ReadonlySet<CodeSymbol>) =>
    solver.solve(
      symbols.map((symbol) =>
        shown.has(symbol) ? bitOf(valueOfLetter(at(letters, symbol))) : possible(symbol),
      ),
      { chain: 0 },
    );
  const enough = reveal(rng.sample(symbols, spare), rng, prove);
  const { clues, proof } = strip(enough.clues, rng, prove, spare) ?? enough;
  return deduced(proof, {
    view: { ...layout, names, shown: [...clues].toSorted((a, b) => a - b) },
    answer: proof.answer.map(letterOf),
    steps: explain(proof, (symbol, value) => `${at(names, symbol)} is ${letterOf(value)}`).map((step) => ({
      ...step,
      value: letterOf(step.value),
    })),
  });
}
