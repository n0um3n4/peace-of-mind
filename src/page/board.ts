// The contract between a board and the page around it.
//
// A board does two things: it draws a state, and it turns what the player does into programs. It changes nothing by
// itself, and it does not know about undo, saving or hints. So the way a move travels is always the same:
//
//   press ──▶ program ──▶ desk.play ──▶ machine.run ──▶ new state ──▶ view.show
import type { Address } from '../core/address.ts';
import type { Machine } from '../machines/machine.ts';

export type Tone = 'plain' | 'good' | 'bad' | 'hint' | 'solved';

/** What a board can ask for. */
export interface Desk<State, Instruction> {
  /** The game as it stands. */
  readonly state: () => State;
  /** False once the puzzle is solved, or its solution has been shown. Then nothing can be changed any more. */
  readonly isOpen: () => boolean;
  /** Carry out a program. What comes of it arrives through `show`. */
  readonly play: (program: readonly Instruction[]) => void;
  /** Show what a program would do without doing it: for a drag that has not ended yet. */
  readonly preview: (program: readonly Instruction[]) => void;
  readonly say: (text: string, tone?: Tone) => void;
  /** Goes off when the player leaves. Listeners outside the board have to be tied to it. */
  readonly signal: AbortSignal;
}

/** Places to point out, on top of what the state says. */
export interface Marks<Place> {
  readonly wrong: readonly Place[];
  readonly hinted: Place | null;
}
export const NO_MARKS: Marks<never> = { wrong: [], hinted: null };

/** What a board has to provide. */
export interface View<State, Place> {
  /** Draw everything. Called after every change. */
  readonly show: (state: State, marks: Marks<Place>) => void;
  /** A hint is about this place, so move the cursor there. */
  readonly goTo?: (place: Place) => void;
}

type Mount<Content, State, Instruction, Place> = (
  root: HTMLElement,
  content: Content,
  desk: Desk<State, Instruction>,
) => View<State, Place>;

/** Something to do with a machine and the view that belongs to it, whatever their types are. */
export type WithBoard<Result> = <State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  mount: (root: HTMLElement, desk: Desk<State, Instruction>) => View<State, Place>,
) => Result;

export interface Board<Content> {
  readonly open: <Result>(content: Content, use: WithBoard<Result>) => Result;
}

/** Only accepts a view that understands exactly the states, instructions and places of this machine. */
export const defineBoard = <Content, State, Instruction, Place>(
  machineFor: (content: Content) => Machine<State, Instruction, Place>,
  mount: Mount<Content, State, Instruction, Place>,
): Board<Content> => ({
  open: (content, use) => use(machineFor(content), (root, desk) => mount(root, content, desk)),
});

/** Marks on one kind of address, ready for looking things up. */
export interface Marked<At> {
  readonly wrong: ReadonlySet<At>;
  readonly hinted: At | null;
}
interface InBank {
  readonly bank: string;
  readonly at: Address;
}
/** The marks that are in one bank of a sheet. */
export function marksIn<Place extends InBank, Bank extends Place['bank']>(
  { wrong, hinted }: Marks<Place>,
  bank: Bank,
): Marked<Extract<Place, { readonly bank: Bank }>['at']> {
  type Here = Extract<Place, { readonly bank: Bank }>;
  const isHere = (place: Place): place is Here => place.bank === bank;
  return {
    wrong: new Set<Here['at']>(wrong.filter(isHere).map((place) => place.at)),
    hinted: hinted && isHere(hinted) ? hinted.at : null,
  };
}
