// Lines between points: loops, bridges, paths and dominoes. Some puzzles have squares to shade as well.
import { type Dot, type Link, type Table, at, createAddresses } from '../core/address.ts';
import { oneOf } from '../core/parse.ts';
import type { LineCount, LinesContent } from './content.ts';
import { type AnswerBanks, type Judgement, type SheetMachine, answerMachine } from './answer.ts';
import type { Put } from './sheet.ts';

/** "Certainly no line here" (or: "certainly not shaded"). */
export const CROSSED = -1;
export type LineValue = LineCount | typeof CROSSED;
export type ShadeValue = 0 | 1 | typeof CROSSED;
export type LineBanks = {
  link: { at: Link; value: LineValue };
  shade: { at: Dot; value: ShadeValue };
};

/** What a press turns a line into: bridges count up, everything else goes line, cross, nothing. */
export function nextLine(value: LineValue, { look, most }: LinesContent['view']): LineValue {
  if (look !== 'bridge') return value === 0 ? 1 : value === 1 ? CROSSED : 0;
  return value === CROSSED || value === 0 ? 1 : value < most ? 2 : 0;
}
export const nextShade = (value: ShadeValue): ShadeValue => (value === 0 ? 1 : value === 1 ? CROSSED : 0);
/** The second mouse button is a short cut for the cross. */
export const crossOut = (value: LineValue): 0 | typeof CROSSED => (value === CROSSED ? 0 : CROSSED);

export const canShade = ({ view }: LinesContent, dot: Dot): boolean =>
  view.shadable === true && at(view.nodes, dot).look !== 'clue';

/** Which lines meet where. */
export interface Net {
  readonly links: readonly Link[];
  readonly dots: readonly Dot[];
  readonly linksAt: Table<Dot, readonly Link[]>;
  readonly otherEnd: (link: Link, dot: Dot) => Dot;
}
export function createNet({ links: ends, nodes }: Pick<LinesContent['view'], 'links' | 'nodes'>): Net {
  const [links, dots] = [createAddresses<Link>(ends.length), createAddresses<Dot>(nodes.length)];
  return {
    links,
    dots,
    linksAt: dots.map((dot) => links.filter((link) => at(ends, link).includes(dot))),
    otherEnd(link, dot) {
      const [a, b] = at(ends, link);
      return a === dot ? b : a;
    },
  };
}

/** Where nothing belongs, nothing and a cross are both right. */
const judge = (value: number, wanted: number): Judgement => {
  if (value === CROSSED) return wanted === 0 ? 'right' : 'wrong';
  return value === wanted ? 'right' : value < wanted ? 'missing' : 'wrong';
};

export function linesMachine(content: LinesContent): SheetMachine<LineBanks> {
  const { view, answer, steps } = content;
  const lineAt = (link: Link): LineCount => at(answer.links, link);
  const shadeAt = (dot: Dot): 0 | 1 => answer.shaded?.[dot] ?? 0;
  const banks: AnswerBanks<LineBanks> = {
    link: {
      blank: view.links.map(() => 0),
      parse: view.most === 1 ? oneOf([CROSSED, 0, 1]) : oneOf([CROSSED, 0, 1, 2]),
      solution: lineAt,
      judge: (link, value) => judge(value, lineAt(link)),
    },
    shade: {
      blank: view.nodes.map(() => 0),
      isOpen: (dot) => canShade(content, dot),
      parse: oneOf([CROSSED, 0, 1]),
      solution: shadeAt,
      judge: (dot, value) => judge(value, shadeAt(dot)),
    },
  };
  return answerMachine(
    banks,
    steps.map((step) => {
      // "No line here" is something the player learned, so it is written down as a cross.
      const program: Put<LineBanks>[] = [
        step.bank === 'link'
          ? { bank: 'link', at: step.at, value: step.value === 0 ? CROSSED : step.value }
          : { bank: 'shade', at: step.at, value: step.value === 0 ? CROSSED : step.value },
      ];
      return { text: step.text, place: at(program, 0), program };
    }),
    ({ bank }) => `The ${bank === 'link' ? 'line' : 'square'} marked in red is not right yet.`,
  );
}
