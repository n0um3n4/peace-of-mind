// What a rule of a logic puzzle is.
//
// A puzzle is a list of places: squares, lines between dots, symbols of a code. Each holds the set of values
// it could still take. A rule looks at some places and crosses out what can no longer be true.
import type { Address } from '../core/address.ts';
import type { Bits, Options } from './options.ts';

/** Reasons are only worked out when somebody is going to read them. */
export type Reason = string | (() => string);
/** Keep only these options of a place. Without a reason, the text of the rule is used. */
export type Cut<A extends Address> = (place: A, keep: Bits, why?: Reason) => void;

/** A rule about a few places. */
export interface LocalRule<A extends Address> {
  readonly places: readonly A[];
  readonly text: string;
  readonly prune: (options: Options<A>, cut: Cut<A>) => void;
}
