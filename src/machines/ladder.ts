// A word ladder: every rung differs from the one above by one letter. Any real words that work are accepted.
import { type Address, at, createAddresses } from '../core/address.ts';
import { textLike } from '../core/parse.ts';
import { ALPHABET, count } from '../core/text.ts';
import { isWord } from '../data/dictionary.ts';
import type { LadderContent } from './content.ts';
import type { SheetMachine } from './answer.ts';
import { type Sheet, sheetMoves } from './sheet.ts';

export type Rung = Address<'rung'>;
export type LadderBanks = { rung: { at: Rung; value: string } };

const differences = (a: string, b: string): number => [...a].filter((letter, i) => letter !== b[i]).length;
const swapLetter = (word: string, i: number, letter: string): string =>
  word.slice(0, i) + letter + word.slice(i + 1);
/** Every real word that is one letter away. */
const neighbors = (word: string): string[] =>
  [...word]
    .flatMap((old, i) =>
      ALPHABET.filter((letter) => letter !== old).map((letter) => swapLetter(word, i, letter)),
    )
    .filter((other) => isWord(other.toLowerCase()));

/** A chain of real words from one to the other with exactly this many steps. `favorites` are tried first. */
function chain(from: string, to: string, steps: number, favorites: readonly string[]): string[] | null {
  // Work backwards from the target: which words are one step away from it, two steps away, and so on?
  let near = new Set([to]);
  const reach = [near];
  for (let i = 1; i < steps; i++) {
    near = new Set([...near].flatMap(neighbors));
    reach.unshift(near);
  }
  const path = [from];
  let last = from;
  for (const words of reach) {
    const options = neighbors(last).filter((word) => words.has(word) && !path.includes(word));
    const next = options.find((word) => word === favorites[path.length]) ?? options[0];
    if (next === undefined) return null;
    path.push(next);
    last = next;
  }
  return path;
}

/** What is wrong with a rung, in words. Null when it is fine, printed, or not finished yet. */
export function problemWith({ view }: LadderContent, { rung }: Sheet<LadderBanks>, i: Rung): string | null {
  const word = at(rung, i);
  const length = Math.max(...view.rungs.map((text) => text?.length ?? 0));
  if (at(view.rungs, i) !== null || word.length < length) return null;
  if (!isWord(word.toLowerCase())) return 'not in the word list';
  const [above, below] = [rung[i - 1], rung[i + 1]];
  const changed = (other: string): string => `${differences(word, other) || 'no'} letters changed`;
  if (above?.length === length && differences(word, above) !== 1)
    return `${changed(above)} from the rung above`;
  if (below?.length === length && differences(word, below) !== 1)
    return `${changed(below)} to the rung below`;
  return null;
}

export function ladderMachine(content: LadderContent): SheetMachine<LadderBanks> {
  const { view, answer } = content;
  const length = at(answer, 0).length;
  const rungs = createAddresses<Rung>(answer.length);
  const open = rungs.filter((i) => view.rungs[i] === null);
  const moves = sheetMoves<LadderBanks>({
    rung: {
      blank: view.rungs.map((text) => text ?? ''),
      isOpen: (i) => open.includes(i),
      parse: textLike(new RegExp(`^[A-Z]{0,${length}}$`)),
    },
  });
  const isMissing = (sheet: Sheet<LadderBanks>, i: Rung): boolean =>
    at(sheet.rung, i).length < length || problemWith(content, sheet, i) !== null;
  return {
    ...moves,
    isSolved: (sheet) => !open.some((i) => isMissing(sheet, i)),
    finish: () => open.map((i) => ({ bank: 'rung', at: i, value: at(answer, i) })),
    mistakes: (sheet) =>
      open.filter((i) => problemWith(content, sheet, i) !== null).map((i) => ({ bank: 'rung', at: i })),
    hint(sheet) {
      const i = open.find((rung) => isMissing(sheet, rung));
      if (i === undefined) return null;
      const next = rungs.find((rung) => rung > i && view.rungs[rung] !== null) ?? i;
      const [before, target, steps] = [at(sheet.rung, at(rungs, i - 1)), at(sheet.rung, next), next - i + 1];
      const word = chain(before, target, steps, answer.slice(i - 1))?.[1];
      if (word === undefined) {
        const text = `There is no way from ${before} to ${target} in ${count(steps, 'step')}. Change ${before} first.`;
        return { text, program: [], place: { bank: 'rung', at: at(rungs, i - 1) }, isMistake: true };
      }
      const changed = [...before].findIndex((letter, n) => letter !== word[n]);
      return {
        text: `Rung ${i + 1} can be ${word}: change the ${before[changed]} of ${before} to ${word[changed]}.`,
        program: [{ bank: 'rung', at: i, value: word }],
        place: { bank: 'rung', at: i },
      };
    },
  };
}
