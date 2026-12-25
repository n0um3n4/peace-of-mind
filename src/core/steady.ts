// Angles and distances that come out the same in every browser.
//
// Every browser agrees exactly on + - * / and on square roots. But JavaScript leaves the last digit of
// Math.cos, Math.hypot and their relatives open, and browsers do differ there. Nobody can see a difference
// in the sixteenth digit, yet it can tip a choice: "which of these two equal distances is larger?" After
// that, one code would build two different puzzles. So generators use the functions below, which round
// that digit away. (Boards may use Math.cos and the rest: they only draw.)

const steady = (value: number): number => Math.round(value * 1e9) / 1e9;
const DEGREE = Math.PI / 180;

// All angles are in degrees.
export const cos = (angle: number): number => steady(Math.cos(angle * DEGREE));
export const sin = (angle: number): number => steady(Math.sin(angle * DEGREE));
export const angleOf = (x: number, y: number): number => steady(Math.atan2(y, x) / DEGREE);
export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);
