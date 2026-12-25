import { range } from '../core/address.ts';
import { cos, sin } from '../core/steady.ts';

export const clockTime = (hour: number, minute: number): string =>
  `${hour}:${String(minute).padStart(2, '0')}`;

/** An SVG clock face, for the clock-angle questions. */
export function clockFace(hour: number, minute: number): string {
  // Clock angles start at the top and run clockwise, hence sine for x and minus cosine for y.
  const spot = (angle: number, radius: number): readonly [string, string] => [
    (50 + sin(angle) * radius).toFixed(2),
    (50 - cos(angle) * radius).toFixed(2),
  ];
  const hand = (angle: number, length: number, width: number): string => {
    const [x, y] = spot(angle, length);
    return `<line x1="50" y1="50" x2="${x}" y2="${y}" stroke-width="${width}"/>`;
  };
  const marks = range(12).map((i) => {
    const [inner, width] = i % 3 === 0 ? [38, 2.4] : [41, 1.2];
    return `<path d="M${spot(i * 30, 44).join()} L${spot(i * 30, inner).join()}" stroke-width="${width}"/>`;
  });
  return [
    `<svg class="figure clock" viewBox="0 0 100 100" role="img" aria-label="Clock showing ${clockTime(hour, minute)}">`,
    '<circle cx="50" cy="50" r="46" stroke-width="2"/>',
    ...marks,
    hand((hour % 12) * 30 + minute / 2, 24, 4),
    hand(minute * 6, 35, 2.4),
    '<circle class="solid" cx="50" cy="50" r="2.6"/></svg>',
  ].join('');
}
