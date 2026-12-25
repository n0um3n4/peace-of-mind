// Where to find the generator of each kind of puzzle. They are loaded one at a time, when they are needed.
//
// The type asks for every id of the catalog. Leave one out, or list one that does not exist, and it will not
// compile.
import type { PuzzleId } from './catalog.ts';
import type { PuzzleType } from './recipe.ts';

export const RECIPES: { readonly [Id in PuzzleId]: () => Promise<{ readonly default: PuzzleType }> } = {
  sudoku: () => import('./numbers/sudoku.ts'),
  'sudoku-x': () => import('./numbers/sudoku-x.ts'),
  'killer-sudoku': () => import('./numbers/killer-sudoku.ts'),
  calcudoku: () => import('./numbers/calcudoku.ts'),
  futoshiki: () => import('./numbers/futoshiki.ts'),
  suguru: () => import('./numbers/suguru.ts'),
  kakuro: () => import('./numbers/kakuro.ts'),
  hidoku: () => import('./numbers/hidoku.ts'),
  'math-crossword': () => import('./numbers/math-crossword.ts'),

  nonogram: () => import('./shading/nonogram.ts'),
  nurikabe: () => import('./shading/nurikabe.ts'),
  hitori: () => import('./shading/hitori.ts'),
  heyawake: () => import('./shading/heyawake.ts'),
  akari: () => import('./shading/akari.ts'),
  'star-battle': () => import('./shading/star-battle.ts'),
  minesweeper: () => import('./shading/minesweeper.ts'),
  binary: () => import('./shading/binary.ts'),
  shikaku: () => import('./shading/shikaku.ts'),
  dominosa: () => import('./shading/dominosa.ts'),

  slitherlink: () => import('./loops/slitherlink.ts'),
  masyu: () => import('./loops/masyu.ts'),
  yajilin: () => import('./loops/yajilin.ts'),
  numberlink: () => import('./loops/numberlink.ts'),
  hashi: () => import('./loops/hashi.ts'),
  loopover: () => import('./loops/loopover.ts'),

  'word-search': () => import('./words/word-search.ts'),
  codeword: () => import('./words/codeword.ts'),
  cryptogram: () => import('./words/cryptogram.ts'),
  'word-ladder': () => import('./words/word-ladder.ts'),
  'word-scramble': () => import('./words/word-scramble.ts'),
  'word-wheel': () => import('./words/word-wheel.ts'),
  'word-maze': () => import('./words/word-maze.ts'),
  grouping: () => import('./words/grouping.ts'),
  rebus: () => import('./words/rebus.ts'),

  zebra: () => import('./reasoning/zebra.ts'),
  'knights-and-knaves': () => import('./reasoning/knights-and-knaves.ts'),
  'number-series': () => import('./reasoning/number-series.ts'),
  'wrong-number': () => import('./reasoning/wrong-number.ts'),
  'letter-series': () => import('./reasoning/letter-series.ts'),
  'magic-square': () => import('./reasoning/magic-square.ts'),
  'clock-angles': () => import('./reasoning/clock-angles.ts'),
  'water-jug': () => import('./reasoning/water-jug.ts'),
  'river-crossing': () => import('./reasoning/river-crossing.ts'),

  'figure-series': () => import('./figures/figure-series.ts'),
  'figure-analogy': () => import('./figures/figure-analogy.ts'),
  'figure-matrix': () => import('./figures/figure-matrix.ts'),
  'pattern-completion': () => import('./figures/pattern-completion.ts'),
  'odd-one-out': () => import('./figures/odd-one-out.ts'),
  'figure-classification': () => import('./figures/figure-classification.ts'),
  'mirror-image': () => import('./figures/mirror-image.ts'),
  'water-image': () => import('./figures/water-image.ts'),
  rotation: () => import('./figures/rotation.ts'),
  'paper-folding': () => import('./figures/paper-folding.ts'),
  'paper-punching': () => import('./figures/paper-punching.ts'),
  'cube-nets': () => import('./figures/cube-nets.ts'),
  dice: () => import('./figures/dice.ts'),
  'dot-situation': () => import('./figures/dot-situation.ts'),
  'embedded-figures': () => import('./figures/embedded-figures.ts'),
  'counting-figures': () => import('./figures/counting-figures.ts'),

  'sliding-puzzle': () => import('./tiles/sliding-puzzle.ts'),
  'picture-sliding-puzzle': () => import('./tiles/picture-sliding-puzzle.ts'),
  'tower-of-hanoi': () => import('./tiles/tower-of-hanoi.ts'),
  'tangram-puzzle': () => import('./tiles/tangram-puzzle.ts'),
};
