import { at, createAddresses } from '../../core/address.ts';
import { type Rng, retry } from '../../core/random.ts';
import { listsWhere } from '../../core/sums.ts';
import { UNSURE, YES } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { matchesOne } from '../../logic/rules.ts';
import { createSolver } from '../../logic/solver.ts';
import type { Slot } from '../../machines/content.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';

const NAMES = ['Ada', 'Ben', 'Cleo', 'Dev', 'Esme', 'Finn', 'Gita', 'Hugo', 'Ines', 'Jon', 'Kofi', 'Lena'];
const COUNTS = ['None', 'Exactly one', 'Exactly two', 'Exactly three', 'Exactly four'];
/** The choices of the board, in this order. */
const CHOICES = ['knight', 'knave'];

/** Everybody has a row with a single field in the table, so the field can stand for the person. */
type Person = Slot;

/** Something a person says. */
interface Claim {
  readonly about: readonly Person[];
  readonly text: (name: (who: Person) => string) => string;
  readonly isTrue: (isKnight: (who: Person) => boolean) => boolean;
}
type MakeClaim = (rng: Rng, me: Person, others: readonly Person[]) => Claim;

const aboutOne =
  (text: (name: string) => string, isTrue: (isKnight: boolean) => boolean): MakeClaim =>
  (rng, _, others) => {
    const who = at(rng.sample(others, 1), 0);
    return { about: [who], text: (name) => text(name(who)), isTrue: (isKnight) => isTrue(isKnight(who)) };
  };
const aboutTwo =
  (text: (a: string, b: string) => string, isTrue: (a: boolean, b: boolean) => boolean): MakeClaim =>
  (rng, _, others) => {
    const about = rng.sample(others, 2);
    const [a, b] = [at(about, 0), at(about, 1)];
    return {
      about,
      text: (name) => text(name(a), name(b)),
      isTrue: (isKnight) => isTrue(isKnight(a), isKnight(b)),
    };
  };

const accuse = aboutOne(
  (name) => `${name} is a knave.`,
  (knight) => !knight,
);
const vouch = aboutOne(
  (name) => `${name} is a knight.`,
  (knight) => knight,
);
const alike = aboutTwo(
  (a, b) => `${a} and ${b} are the same kind.`,
  (a, b) => a === b,
);
const unlike = aboutTwo(
  (a, b) => `${a} and ${b} are different kinds.`,
  (a, b) => a !== b,
);
const oneOfThem = aboutTwo(
  (a, b) => `At least one of ${a} and ${b} is a knave.`,
  (a, b) => !a || !b,
);
const howMany: MakeClaim = (rng, me, others) => {
  const count = rng.between(1, others.length);
  return {
    about: others,
    text: () => `${at(COUNTS, count)} of us ${count === 1 ? 'is a knight' : 'are knights'}.`,
    isTrue: (isKnight) => [me, ...others].filter(isKnight).length === count,
  };
};

export default definePuzzle({
  board: 'table',
  levels: {
    easy: { people: 3, claims: [accuse, vouch, alike, unlike] },
    medium: { people: 4, claims: [accuse, alike, unlike, oneOfThem, howMany] },
    hard: { people: 5, claims: [alike, unlike, oneOfThem, howMany, accuse] },
  },
  rules: [
    'Everyone here is either a knight, who always tells the truth, or a knave, who always lies.',
    'Read what each person says and work out who is what.',
  ],
  made: 'Everyone is secretly made a knight or a knave, then given a random remark that is true for knights and false for knaves. The solver must find that only one assignment fits every remark.',
  generate(rng, { people, claims }) {
    const everyone = createAddresses<Person>(people);
    return retry(() => {
      const names = rng.sample(NAMES, people).toSorted();
      const nameOf = (who: Person): string => at(names, who);
      const secret = everyone.map(() => rng.chance(0.5));
      if (new Set(secret).size === 1) return null;
      const said = everyone.map((me) => {
        const others = everyone.filter((other) => other !== me);
        const claim = retry(() => {
          const made = rng.pick(claims)(rng, me, others);
          return made.isTrue((who) => at(secret, who)) === at(secret, me) ? made : null;
        });
        return { me, ...claim };
      });
      // A remark is a rule: "the speaker is a knight" and "the remark is true" always go together.
      const rules = said.map(({ me, about, isTrue }) => {
        const involved = [me, ...about];
        const fits = listsWhere(involved.length, 2, (list) => {
          const isKnight = (who: Person): boolean => list[involved.indexOf(who)] === YES;
          return isTrue(isKnight) === isKnight(me);
        });
        const text = `what ${nameOf(me)} says has to be true if ${nameOf(me)} is a knight, and false if not`;
        return matchesOne(involved, fits, text);
      });
      const verdict = createSolver(everyone, rules).solve(everyone.map(() => UNSURE));
      if (verdict.status !== 'solved') return null;
      const choiceFor = (value: number): number => (value === YES ? 0 : 1);
      return deduced(verdict, {
        view: {
          clues: said.map(({ me, text }) => ({ who: nameOf(me), text: `“${text(nameOf)}”` })),
          columns: ['is a…'],
          rows: names.map((label) => ({ label, choices: CHOICES })),
        },
        answer: verdict.answer.map(choiceFor),
        steps: explain(verdict, (who, value) => `${nameOf(who)} is a ${at(CHOICES, choiceFor(value))}`).map(
          (step) => ({ ...step, value: choiceFor(step.value) }),
        ),
      });
    });
  },
});
