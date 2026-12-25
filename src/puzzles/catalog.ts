// The table of contents. Nothing here makes a puzzle, so the page can show the whole shelf without loading a
// single generator.
//
// The ids are part of every link and every saved game, and today's three puzzles are drawn from this list in this
// order. So add to it, but do not rename or reorder.
import { at } from '../core/address.ts';
import { oneOf } from '../core/parse.ts';

interface Entry {
  readonly id: string;
  readonly title: string;
  readonly blurb: string;
}
interface Family {
  readonly id: string;
  readonly title: string;
  readonly puzzles: readonly Entry[];
}

// `as const` keeps every id as its own literal type, and `satisfies` checks the shape without losing that.
export const FAMILIES = [
  {
    id: 'numbers',
    title: 'Numbers',
    puzzles: [
      { id: 'sudoku', title: 'Sudoku', blurb: 'Every digit once in each row, column and box.' },
      { id: 'sudoku-x', title: 'Sudoku X', blurb: 'Sudoku with the two long diagonals joining in.' },
      { id: 'killer-sudoku', title: 'Killer Sudoku', blurb: 'Sudoku with sums in dashed cages.' },
      {
        id: 'calcudoku',
        title: 'Calcudoku',
        blurb: 'A Latin square where every cage is a small calculation.',
      },
      {
        id: 'futoshiki',
        title: 'Futoshiki',
        blurb: 'A Latin square with “less than” signs between squares.',
      },
      { id: 'suguru', title: 'Suguru', blurb: 'Count up inside each region; equal numbers never touch.' },
      { id: 'kakuro', title: 'Kakuro', blurb: 'A crossword made of sums.' },
      { id: 'hidoku', title: 'Hidoku', blurb: 'Connect the numbers into one long chain.' },
      {
        id: 'math-crossword',
        title: 'Math Crossword',
        blurb: 'Place 1 to 9 so that all six equations hold.',
      },
    ],
  },
  {
    id: 'shading',
    title: 'Shading and placing',
    puzzles: [
      { id: 'nonogram', title: 'Nonogram', blurb: 'Shade runs of squares to uncover a picture.' },
      { id: 'nurikabe', title: 'Nurikabe', blurb: 'White islands in one connected sea.' },
      { id: 'hitori', title: 'Hitori', blurb: 'Shade away the repeated numbers.' },
      { id: 'heyawake', title: 'Heyawake', blurb: 'Shade the right number of squares in each room.' },
      { id: 'akari', title: 'Light Up', blurb: 'Place bulbs until every square is lit.' },
      {
        id: 'star-battle',
        title: 'Star Battle',
        blurb: 'One star per row, column and region, never touching.',
      },
      { id: 'minesweeper', title: 'Minesweeper', blurb: 'Find every mine by logic alone, with no guessing.' },
      { id: 'binary', title: 'Binary Puzzle', blurb: 'Zeros and ones in balance, never three in a row.' },
      { id: 'shikaku', title: 'Shikaku', blurb: 'Cut the grid into rectangles of the right size.' },
      { id: 'dominosa', title: 'Dominosa', blurb: 'Find the hidden set of dominoes.' },
    ],
  },
  {
    id: 'loops',
    title: 'Loops and paths',
    puzzles: [
      { id: 'slitherlink', title: 'Slitherlink', blurb: 'One loop around the dots, guided by numbers.' },
      { id: 'masyu', title: 'Masyu', blurb: 'One loop through every pearl, turning or not.' },
      { id: 'yajilin', title: 'Yajilin', blurb: 'Shade squares, then loop through all the rest.' },
      { id: 'numberlink', title: 'Number Link', blurb: 'Join the pairs without crossing, filling the grid.' },
      { id: 'hashi', title: 'Bridges', blurb: 'Connect all the islands with bridges.' },
      { id: 'loopover', title: 'Loopover', blurb: 'Slide wrap-around rows and columns back into order.' },
    ],
  },
  {
    id: 'words',
    title: 'Words',
    puzzles: [
      { id: 'word-search', title: 'Word Search', blurb: 'Find every word hidden in the letters.' },
      { id: 'codeword', title: 'Codeword', blurb: 'A crossword with numbers instead of clues.' },
      { id: 'cryptogram', title: 'Cryptogram', blurb: 'Crack the secret alphabet of a saying.' },
      { id: 'word-ladder', title: 'Word Ladder', blurb: 'Change one letter at a time.' },
      { id: 'word-scramble', title: 'Word Scramble', blurb: 'Put the letters back in order.' },
      { id: 'word-wheel', title: 'Word Wheel', blurb: 'Find the nine-letter word.' },
      { id: 'word-maze', title: 'Word Maze', blurb: 'Trace one word along a winding path.' },
      { id: 'grouping', title: 'Grouping', blurb: 'Sort sixteen words into four groups.' },
      { id: 'rebus', title: 'Rebus', blurb: 'Read a phrase from the way its words are drawn.' },
    ],
  },
  {
    id: 'reasoning',
    title: 'Reasoning',
    puzzles: [
      { id: 'zebra', title: 'Zebra Puzzle', blurb: 'Work out who lives where from a list of clues.' },
      {
        id: 'knights-and-knaves',
        title: 'Knights and Knaves',
        blurb: 'Some always tell the truth, the others always lie.',
      },
      { id: 'number-series', title: 'Number Series', blurb: 'Find the rule and the next number.' },
      { id: 'wrong-number', title: 'Wrong Number', blurb: 'One number breaks the rule. Which?' },
      { id: 'letter-series', title: 'Letter Series', blurb: 'Find the rule in a row of letters.' },
      { id: 'magic-square', title: 'Magic Square', blurb: 'Every line adds up to the same total.' },
      { id: 'clock-angles', title: 'Clock Angles', blurb: 'How far apart are the hands?' },
      { id: 'water-jug', title: 'Water Jugs', blurb: 'Measure an exact amount with two jugs.' },
      { id: 'river-crossing', title: 'River Crossing', blurb: 'Get everyone across uneaten.' },
    ],
  },
  {
    id: 'figures',
    title: 'Figures',
    puzzles: [
      { id: 'figure-series', title: 'Figure Series', blurb: 'What comes next?' },
      { id: 'figure-analogy', title: 'Figure Analogy', blurb: 'This is to that as this is to…' },
      { id: 'figure-matrix', title: 'Figure Matrix', blurb: 'Complete the 3×3 grid.' },
      { id: 'pattern-completion', title: 'Pattern Completion', blurb: 'Complete the 2×2 pattern.' },
      { id: 'odd-one-out', title: 'Odd One Out', blurb: 'Four belong together. One does not.' },
      {
        id: 'figure-classification',
        title: 'Figure Classification',
        blurb: 'Which one belongs with these three?',
      },
      { id: 'mirror-image', title: 'Mirror Image', blurb: 'What does the mirror show?' },
      { id: 'water-image', title: 'Water Image', blurb: 'What does the water show?' },
      { id: 'rotation', title: 'Rotation', blurb: 'Turned, or only a mirror image?' },
      { id: 'paper-folding', title: 'Paper Folding', blurb: 'Fold a see-through sheet in your head.' },
      { id: 'paper-punching', title: 'Paper Punching', blurb: 'Fold, punch, unfold. Where are the holes?' },
      { id: 'cube-nets', title: 'Cube Nets', blurb: 'Fold a flat net into a cube.' },
      { id: 'dice', title: 'Dice', blurb: 'What is on the far side?' },
      {
        id: 'dot-situation',
        title: 'Dot Situation',
        blurb: 'Find a place that is inside and outside the same shapes.',
      },
      { id: 'embedded-figures', title: 'Embedded Figures', blurb: 'Find the figure hidden among the lines.' },
      {
        id: 'counting-figures',
        title: 'Counting Figures',
        blurb: 'How many triangles, squares or rectangles?',
      },
    ],
  },
  {
    id: 'tiles',
    title: 'Moving pieces',
    puzzles: [
      { id: 'sliding-puzzle', title: 'Sliding Puzzle', blurb: 'Slide the numbered tiles into order.' },
      {
        id: 'picture-sliding-puzzle',
        title: 'Picture Sliding Puzzle',
        blurb: 'Slide the pieces until the picture is whole.',
      },
      {
        id: 'tower-of-hanoi',
        title: 'Tower of Hanoi',
        blurb: 'Move the tower, never a large disc on a small one.',
      },
      { id: 'tangram-puzzle', title: 'Tangram', blurb: 'Fill the shape with seven pieces.' },
    ],
  },
] as const satisfies readonly Family[];

type CatalogEntry = (typeof FAMILIES)[number]['puzzles'][number];
/** Exactly the ids above. A misspelled one does not compile, and neither does a list that misses one. */
export type PuzzleId = CatalogEntry['id'];

const ENTRIES = FAMILIES.flatMap<CatalogEntry>(({ puzzles }) => puzzles);
export const PUZZLE_IDS: readonly PuzzleId[] = ENTRIES.map(({ id }) => id);
export const readPuzzleId = oneOf(PUZZLE_IDS);
/** The title and the description of a puzzle. */
export const entryOf = (id: PuzzleId): Entry => at(ENTRIES, PUZZLE_IDS.indexOf(id));
