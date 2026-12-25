// What each kind of board needs to know about a puzzle. Generators produce it, machines and views work with it.
//
// It is plain data, because it travels from the worker that makes a puzzle to the page that shows it.
//
//   view     everything the player may see
//   answer   the solution, where there is one (with moving pieces any way to the goal will do, so those have none)
//   steps    the hints, in the order in which the puzzle can be worked out
import type { Address, Cell, Dot, Link, Table } from '../core/address.ts';
import type { Point } from '../drawing/polygon.ts';
import type { Step } from '../logic/proof.ts';

// ---- Grids ----

/** How a grid is drawn. Each of these is independent of all the others. */
export interface GridFrame {
  readonly width: number;
  readonly height: number;
  /** Printed squares, which cannot be changed. */
  readonly given?: Table<Cell, string | null>;
  /** Which region each square belongs to; drawn as thick borders, and in color with `tint`. */
  readonly regions?: Table<Cell, number>;
  readonly tint?: true;
  /** Small text in the corner of a square: what a cage adds up to, or how many squares of a room are shaded. */
  readonly tags?: Readonly<Record<number, string>>;
  /** Groups of squares with a dashed outline. */
  readonly cages?: readonly (readonly Cell[])[];
  readonly signs?: readonly { readonly small: Cell; readonly large: Cell }[];
  readonly circles?: readonly Cell[];
  readonly diagonals?: true;
  /** Leave room between the squares. */
  readonly gaps?: true;
  /** Squares that are not part of the puzzle. */
  readonly hidden?: readonly Cell[];
}

/** The two answers a yes/no square can have. The same numbers as NO and YES in the solver. */
export type Mark = 1 | 2;

export interface MarksContent {
  readonly view: GridFrame & {
    readonly mark: 'shade' | 'bulb' | 'mine' | 'star' | 'binary';
    /** Numbers in squares that can be marked all the same. */
    readonly printed?: Table<Cell, string>;
    /** Walls, with the text on them. */
    readonly blocks?: Readonly<Record<number, string>>;
    /** Numbers beside the rows and above the columns. */
    readonly outside?: {
      readonly rows: readonly (readonly number[])[];
      readonly columns: readonly (readonly number[])[];
    };
    /** Free squares look like lids. */
    readonly covered?: true;
    /** Marked squares light up their row and column. */
    readonly light?: true;
  };
  readonly answer: Table<Cell, Mark | null>;
  readonly steps: readonly Step<Cell>[];
}

export interface NumbersContent {
  readonly view: GridFrame & {
    readonly max: number;
    /** Kakuro: blocks, and the sums printed in them. */
    readonly runs?: Readonly<Record<number, { readonly across?: number; readonly down?: number }>>;
    /** Text in squares between the numbers: signs and results. */
    readonly labels?: Readonly<Record<number, string>>;
  };
  readonly answer: Table<Cell, number | null>;
  readonly steps: readonly Step<Cell>[];
}

export interface AreasContent {
  readonly view: GridFrame & { readonly given: Table<Cell, string | null> };
  /** The number of the rectangle that covers each square. */
  readonly answer: Table<Cell, number>;
  readonly steps: readonly Step<Cell>[];
}

// ---- Lines between dots ----

export type LineCount = 0 | 1 | 2;
export type DotLook =
  | { readonly look: 'dot' | 'white' | 'black' | 'none' }
  | { readonly look: 'end' | 'island' | 'number' | 'clue'; readonly text: string };
export type LineStep =
  | { readonly bank: 'link'; readonly at: Link; readonly value: LineCount; readonly text: string }
  | { readonly bank: 'shade'; readonly at: Dot; readonly value: 0 | 1; readonly text: string };

export interface LinesContent {
  readonly view: {
    readonly width: number;
    readonly height: number;
    readonly look: 'line' | 'bridge' | 'domino';
    /** How many lines fit between two dots. */
    readonly most: 1 | 2;
    /** The dots are the centers of squares. */
    readonly squares?: true;
    /** Squares can be shaded as well. */
    readonly shadable?: true;
    readonly links: Table<Link, readonly [Dot, Dot]>;
    readonly nodes: Table<Dot, { readonly x: number; readonly y: number } & DotLook>;
    /** Numbers between the dots. */
    readonly texts?: readonly { readonly x: number; readonly y: number; readonly text: string }[];
    readonly note?: string;
  };
  readonly answer: { readonly links: Table<Link, LineCount>; readonly shaded?: Table<Dot, 0 | 1> };
  readonly steps: readonly LineStep[];
}

// ---- Words ----

/** A symbol of a secret code: a number in a codeword, a letter in a cryptogram. */
export type CodeSymbol = Address<'symbol'>;
export interface LetterStep {
  readonly at: CodeSymbol;
  readonly value: string;
  readonly text: string;
}
/** Where the symbols are: in the squares of a crossword, or in a line of text. */
export type CipherLayout =
  | {
      readonly layout: 'grid';
      readonly width: number;
      readonly height: number;
      readonly cells: Table<Cell, CodeSymbol | null>;
    }
  | { readonly layout: 'text'; readonly words: readonly (readonly CodeSymbol[])[] };
export interface CipherContent {
  readonly view: CipherLayout & {
    /** What each symbol looks like. */
    readonly names: Table<CodeSymbol, string>;
    /** Symbols whose letter is given away. */
    readonly shown: readonly CodeSymbol[];
  };
  readonly answer: Table<CodeSymbol, string>;
  readonly steps: readonly LetterStep[];
}

export interface HiddenWord {
  readonly word: string;
  readonly cells: readonly Cell[];
}
interface LetterGrid {
  readonly width: number;
  readonly height: number;
  readonly letters: Table<Cell, string>;
  readonly theme: string;
}
export interface SearchContent {
  readonly view: LetterGrid & { readonly words: readonly string[] };
  readonly answer: readonly HiddenWord[];
}
export interface MazeContent {
  readonly view: LetterGrid & { readonly length: number };
  readonly answer: HiddenWord;
}
export interface SpellingContent {
  readonly view: {
    readonly look: 'tiles' | 'wheel';
    readonly letters: readonly string[];
    readonly note: string;
  };
  readonly answer: string;
}
export interface LadderContent {
  /** Each rung is either printed or has to be filled in. */
  readonly view: { readonly rungs: readonly (string | null)[] };
  readonly answer: readonly string[];
}
export interface WordGroup {
  readonly name: string;
  readonly words: readonly string[];
}
export interface GroupsContent {
  readonly view: { readonly words: readonly string[]; readonly size: number };
  readonly answer: readonly WordGroup[];
}

// ---- Reasoning ----

/** A field of a table: row times width plus column. */
export type Slot = Address<'slot'>;
export interface TableContent {
  readonly view: {
    readonly clues: readonly { readonly who?: string; readonly text: string }[];
    readonly columns: readonly string[];
    readonly rows: readonly { readonly label: string; readonly choices: readonly string[] }[];
    /** Every choice is used once per row. */
    readonly once?: true;
  };
  /** The number of the right choice for every field. */
  readonly answer: Table<Slot, number>;
  readonly steps: readonly Step<Slot>[];
}

/** Text or an SVG drawing that our own code made. Never put anything else in one of these. */
export type Markup = string;
export type ChoiceLayout = 'text' | 'figures' | 'figures small' | 'figures wide';
export interface ChoiceContent {
  readonly view: {
    readonly prompt: string;
    readonly stage: Markup;
    readonly layout: ChoiceLayout;
    readonly options: readonly { readonly html: Markup; readonly why: string }[];
  };
  readonly answer: number;
  readonly explain: readonly string[];
}

// ---- Moving pieces ----

export interface SlideContent {
  readonly view: {
    readonly size: number;
    /** The number on each square; 0 is the gap. */
    readonly tiles: readonly number[];
    /** Where the gap has been since the board was solved. */
    readonly trail: readonly number[];
    /** The fewest moves, where that can be worked out. */
    readonly best: number | null;
    readonly picture?: Markup;
    readonly numbers?: boolean;
  };
}
/** Slide one row or column by one, to the right or down (1), to the left or up (-1). */
export interface Shift {
  readonly line: 'row' | 'column';
  readonly index: number;
  readonly by: 1 | -1;
}
export interface LoopoverContent {
  readonly view: {
    readonly size: number;
    readonly tiles: readonly number[];
    readonly scramble: readonly Shift[];
    readonly best: number;
  };
}
export type Peg = 0 | 1 | 2;
export interface HanoiContent {
  readonly view: {
    /** The peg each disc is on, smallest disc first. */
    readonly pegs: readonly Peg[];
    /** The peg where the tower has to end up. */
    readonly goal: Peg;
    readonly best: number;
  };
}
export interface JugsContent {
  readonly view: { readonly capacity: readonly number[]; readonly target: number; readonly best: number };
}
export interface RiverContent {
  readonly view: {
    readonly items: readonly string[];
    /** Pairs of item numbers: the first eats the second. */
    readonly eats: readonly (readonly [number, number])[];
    readonly seats: number;
    readonly best: number;
  };
}
export interface TangramContent {
  readonly view: {
    /** The shape to fill: the seven pieces of the program's own solution. */
    readonly target: readonly (readonly Point[])[];
    readonly width: number;
    readonly height: number;
    /** Pieces that are already in place. */
    readonly fixed: readonly number[];
  };
}

/** Every board, and what it needs. */
export interface Contents {
  readonly marks: MarksContent;
  readonly numbers: NumbersContent;
  readonly areas: AreasContent;
  readonly lines: LinesContent;
  readonly cipher: CipherContent;
  readonly search: SearchContent;
  readonly maze: MazeContent;
  readonly spelling: SpellingContent;
  readonly ladder: LadderContent;
  readonly groups: GroupsContent;
  readonly table: TableContent;
  readonly choice: ChoiceContent;
  readonly slide: SlideContent;
  readonly loopover: LoopoverContent;
  readonly hanoi: HanoiContent;
  readonly jugs: JugsContent;
  readonly river: RiverContent;
  readonly tangram: TangramContent;
}
export type BoardName = keyof Contents;

/** A board and the content for it. The name of the board says what kind of content it is. */
export type Setup<Board extends BoardName = BoardName> = {
  readonly [Name in Board]: { readonly board: Name; readonly content: Contents[Name] };
}[Board];
