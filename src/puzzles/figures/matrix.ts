// A square of figures with the last one missing: 3x3 is a figure matrix, 2x2 is pattern completion.
import { range } from '../../core/address.ts';
import type { Rng } from '../../core/random.ts';
import { draw, frames, inkOf } from '../../drawing/figure.ts';
import type { ChoiceContent } from '../../machines/content.ts';
import { type Fair, pictureOption, question } from '../fair.ts';
import { allVisible, baseFigure, figureAt, pickRules, wrongFigures } from './changes.ts';

export interface MatrixSettings {
  readonly size: number;
  /** How many rules run along the rows, and how many down the columns. */
  readonly across: number;
  readonly down: number;
}

export function makeMatrix(rng: Rng, { size, across, down }: MatrixSettings): Fair<ChoiceContent> | null {
  const rules = pickRules(rng, across + down, size);
  if (!rules) return null;
  const base = baseFigure(rng, rules);
  if (!allVisible(base, rules, size)) return null;
  const isAcross = (index: number): boolean => index < across;
  const figure = (row: number, column: number) =>
    figureAt(base, rules, (_, index) => (isAcross(index) ? column : row));
  const last = size - 1;
  const answer = figure(last, last);
  const pictures = range(size).flatMap((row) => range(size).map((column) => draw(figure(row, column))));
  return question(rng, {
    prompt: 'Which figure completes the grid?',
    layout: 'figures',
    stage: frames([...pictures.slice(0, -1), '?'], size),
    right: pictureOption(inkOf(answer)),
    wrong: wrongFigures(rng, answer, rules, last),
    explain: rules.map(
      ({ text }, index) =>
        `${isAcross(index) ? 'Across each row' : 'Down each column'}: ${text.charAt(0).toLowerCase()}${text.slice(1)}`,
    ),
  });
}
