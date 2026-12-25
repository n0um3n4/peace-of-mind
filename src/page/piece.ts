// The piece from the logo, wherever the page shows it: with an open eye while there is something to solve, and with a
// closed one when everything is in place. Screen readers do not hear about it, so the text beside it has to say the same.
import { EYES, type Eye, PIECE } from '../drawing/logo.ts';
import { svgEl } from './dom.ts';

export const createPiece = (eye: Eye): SVGSVGElement =>
  svgEl(
    'svg',
    { class: `logo-piece ${eye}`, viewBox: '0 0 32 32', 'aria-hidden': true },
    svgEl(
      'g',
      { transform: 'translate(8 4) scale(.8)' },
      svgEl('path', { class: 'body', d: PIECE }),
      svgEl('path', { class: 'eye', d: EYES[eye].path, 'stroke-width': EYES[eye].pen }),
    ),
  );
