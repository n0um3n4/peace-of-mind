// Flat geometry.

export type Point = readonly [x: number, y: number];
export type Polygon = readonly Point[];

export const center = (points: Polygon): Point => [
  points.reduce((sum, [x]) => sum + x, 0) / points.length,
  points.reduce((sum, [, y]) => sum + y, 0) / points.length,
];
