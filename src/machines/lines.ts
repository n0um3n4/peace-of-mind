// Lines between points: loops, paths and bridges.
import { type Dot, type Link, type Table, at, createAddresses } from '../core/address.ts';
import { oneOf } from '../core/parse.ts';
import type { LineCount, LinesContent } from './content.ts';
import { type AnswerBanks, type Judgement, type SheetMachine, answerMachine } from './answer.ts';

/** "Certainly no line here". */
export const CROSSED = -1;
export type LineValue = LineCount | typeof CROSSED;
export type LineBanks = {
  link: { at: Link; value: LineValue };
};

/** What a press turns a line into: bridges count up, everything else goes line, cross, nothing. */
export function nextLine(value: LineValue, { look, most }: LinesContent['view']): LineValue {
  if (look !== 'bridge') return value === 0 ? 1 : value === 1 ? CROSSED : 0;
  return value === CROSSED || value === 0 ? 1 : value < most ? 2 : 0;
}
/** The second mouse button is a short cut for the cross. */
export const crossOut = (value: LineValue): 0 | typeof CROSSED => (value === CROSSED ? 0 : CROSSED);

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
  const banks: AnswerBanks<LineBanks> = {
    link: {
      blank: view.links.map(() => 0),
      parse: view.most === 1 ? oneOf([CROSSED, 0, 1]) : oneOf([CROSSED, 0, 1, 2]),
      solution: lineAt,
      judge: (link, value) => judge(value, lineAt(link)),
    },
  };
  return answerMachine(
    banks,
    steps.map(({ at: link, value, text }) => ({
      text,
      place: { bank: 'link', at: link },
      // "No line here" is something the player learned, so it is written down as a cross.
      program: [{ bank: 'link', at: link, value: value === 0 ? CROSSED : value }],
    })),
    () => 'The line marked in red is not right yet.',
  );
}
