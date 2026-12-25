import type { Point } from '../../drawing/polygon.ts';

/** Where the pointer is, in the coordinates of an SVG drawing. */
export function pointIn(svg: SVGSVGElement, { clientX, clientY }: PointerEvent): Point {
  const { x, y } = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM()?.inverse());
  return [x, y];
}
