// The piece that stands for this project: five squares in the shape of a P. It has one eye, which is open while there
// is something to solve, and closed once everything is in place. docs/brand.md has the whole story.

/** A square is 10 wide, so the piece is 20 by 30. Its corners are rounded by 3, the one that points inwards by 1.8. */
export const PIECE =
  'M3 0H17A3 3 0 0 1 20 3V17A3 3 0 0 1 17 20H11.8A1.8 1.8 0 0 0 10 21.8V27A3 3 0 0 1 7 30H3A3 3 0 0 1 0 27V3A3 3 0 0 1 3 0Z';

/** To be drawn with a round pen of this thickness. The open eye is a single dot, so it needs a thicker one. */
export const EYES = {
  open: { path: 'M12.6 9.6v.01', pen: 4.6 },
  closed: { path: 'M8.2 9A4.3 4.3 0 0 0 16.2 9', pen: 2.3 },
} as const;
export type Eye = keyof typeof EYES;
