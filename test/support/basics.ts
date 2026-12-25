// Small things that the checkers need.
//
// The checkers use none of the app's code for solving or for geometry, on purpose. That way a mistake would have to
// be made twice, in two different ways, before a wrong puzzle could slip through.

export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
export const ascending = (a: number, b: number): number => a - b;
