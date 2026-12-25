// Multiple choice. A wrong pick is not the end: it shows what that option gets wrong, and you go on.
import { type Address, at, createAddresses } from '../core/address.ts';
import { oneOf } from '../core/parse.ts';
import { count, letterFor } from '../core/text.ts';
import type { ChoiceContent } from './content.ts';
import type { SheetMachine } from './answer.ts';
import { type Put, sheetMoves } from './sheet.ts';

export type OptionId = Address<'option'>;
/** `out` means that a hint has ruled it out. */
export type OptionState = 'open' | 'picked' | 'out';
export type ChoiceBanks = { option: { at: OptionId; value: OptionState } };

const set = (option: OptionId, value: OptionState): Put<ChoiceBanks> => ({
  bank: 'option',
  at: option,
  value,
});
export const pick = (option: OptionId): readonly Put<ChoiceBanks>[] => [set(option, 'picked')];

export function choiceMachine({ view, answer }: ChoiceContent): SheetMachine<ChoiceBanks> {
  const options = createAddresses<OptionId>(view.options.length);
  const right = at(options, answer);
  const moves = sheetMoves<ChoiceBanks>({
    option: { blank: options.map(() => 'open'), parse: oneOf(['open', 'picked', 'out']) },
  });
  return {
    ...moves,
    run(sheet, program) {
      const outcome = moves.run(sheet, program);
      const isMiss = program.some((put) => put.value === 'picked' && put.at !== right);
      return outcome.ok && isMiss
        ? { ...outcome, remark: 'Not that one. The option now says why. Try again.' }
        : outcome;
    },
    isSolved: ({ option }) => at(option, right) === 'picked',
    finish: () => pick(right),
    hint({ option }) {
      const wrong = options.filter((id) => id !== right && at(option, id) === 'open');
      const [out] = wrong;
      if (out === undefined) return { text: 'Only one option is left.', program: [] };
      const left = count(wrong.length, 'option');
      const text = `Option ${letterFor(out)} is out: ${at(view.options, out).why} ${left} left.`;
      return { text, program: [set(out, 'out')], place: { bank: 'option', at: out } };
    },
  };
}
