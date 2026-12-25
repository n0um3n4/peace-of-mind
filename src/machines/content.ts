// What each kind of board needs to know about a puzzle. Generators produce it, machines and views work with it.
//
// It is plain data, because it travels from the worker that makes a puzzle to the page that shows it.
//
//   view     everything the player may see
//   answer   the solution, where there is one (with moving pieces any way to the goal will do, so those have none)
//   steps    the hints, in the order in which the puzzle can be worked out

// ---- Moving pieces ----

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

/** Every board, and what it needs. */
export interface Contents {
  readonly hanoi: HanoiContent;
}
export type BoardName = keyof Contents;

/** A board and the content for it. The name of the board says what kind of content it is. */
export type Setup<Board extends BoardName = BoardName> = {
  readonly [Name in Board]: { readonly board: Name; readonly content: Contents[Name] };
}[Board];
