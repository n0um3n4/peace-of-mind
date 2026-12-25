// Seven pieces to move, turn and flip until they fill the gray shape.
import { at } from '../../core/address.ts';
import {
  PIECE_IDS,
  type PieceId,
  type Pose,
  TRAY,
  flipPose,
  homePose,
  isInTray,
  placePiece,
  sceneFor,
  shapeOfPiece,
  snap,
  tangramMachine,
  turnPose,
} from '../../machines/tangram.ts';
import { PIECES, type Polygon, mergedOutline } from '../../drawing/polygon.ts';
import { defineBoard, marksIn } from '../board.ts';
import { arrowIn, button, el, isShortcut, svgEl } from '../dom.ts';

const EDGE = 0.15; // room around the drawing
const KEY_STEP = 0.25;
const HOW = 'Tab to a piece, arrows move it, R turns, F flips, Enter snaps it into place.';

const pathOf = (loop: Polygon): string => `M${loop.map((point) => point.join(' ')).join('L')}Z`;
const between = (low: number, value: number, high: number): number => Math.max(low, Math.min(high, value));

export default defineBoard(tangramMachine, (root, content, desk) => {
  const scene = sceneFor(content);
  const height = scene.trayTop + TRAY.height;
  const isFixed = (id: PieceId): boolean => content.view.fixed.includes(id);
  const poseOf = (id: PieceId): Pose => at(desk.state().pose, id);
  let selected = PIECE_IDS.find((id) => !isFixed(id)) ?? at(PIECE_IDS, 0);

  const pieces = PIECE_IDS.map((id) => {
    const { name } = at(PIECES, id);
    const piece = svgEl('polygon', {
      'data-piece': id,
      tabindex: isFixed(id) ? -1 : 0,
      role: 'button',
      'aria-label': isFixed(id) ? `${name}, already in place` : name,
    });
    piece.addEventListener('focus', () => {
      if (!isFixed(id)) select(id);
    });
    return piece;
  });
  const layer = svgEl('g', {}, pieces);
  const [boxWidth, boxHeight] = [scene.width + 2 * EDGE, height + 0.5 + EDGE];
  // One single outline. Seven shapes side by side would show hairlines where they meet, and give the answer away.
  const silhouette = mergedOutline(scene.goal).map(pathOf).join('');
  const svg = svgEl(
    'svg',
    {
      class: 'tangram',
      viewBox: `${-EDGE} ${-EDGE} ${boxWidth} ${boxHeight}`,
      style: `--ratio:${boxWidth / boxHeight}`,
    },
    svgEl('path', { class: 'silhouette', d: silhouette }),
    layer,
  );
  const flip = button('Flip (F)', () => put(selected, flipPose(selected, poseOf(selected))), {
    class: 'tool',
    'data-do': 'flip',
  });
  const turn = (eighths: number): void => put(selected, turnPose(poseOf(selected), eighths));
  const tools = [
    button('Turn (R)', () => turn(1), { class: 'tool', 'data-do': 'turn' }),
    flip,
    button('Back to the tray', () => desk.play([placePiece(selected, homePose(scene, selected))]), {
      class: 'tool',
      'data-do': 'tray',
    }),
  ];
  root.append(svg, el('div', { class: 'row-of-tools' }, tools), el('p', { class: 'how' }, HOW));

  /** Put a piece down, on the nearest spot where it fits. */
  function put(id: PieceId, pose: Pose): void {
    desk.play([placePiece(id, snap(scene, desk.state(), id, pose))]);
  }
  function select(id: PieceId): void {
    selected = id;
    flip.disabled = at(PIECES, id).canFlip !== true;
    pieces.forEach((piece, i) => piece.classList.toggle('selected', i === id));
  }

  svg.addEventListener('keydown', (event) => {
    if (isShortcut(event)) return;
    const arrow = arrowIn(event);
    const pose = poseOf(selected);
    const key = event.key.toLowerCase();
    if (arrow) {
      const [x, y] = [pose.x + arrow[0] * KEY_STEP, pose.y + arrow[1] * KEY_STEP];
      const moved = { ...pose, x: between(0.3, x, scene.width - 0.3), y: between(0.3, y, height) };
      desk.play([placePiece(selected, moved)]);
    } else if (key === 'r') turn(event.shiftKey ? -1 : 1);
    else if (key === 'f') put(selected, flipPose(selected, pose));
    else if (key === 'enter') put(selected, pose);
    else return;
    event.preventDefault();
  });

  return {
    show(state, marks) {
      const { wrong, hinted } = marksIn(marks, 'pose');
      for (const id of PIECE_IDS) {
        const piece = at(pieces, id);
        const pose = at(state.pose, id);
        const points = shapeOfPiece(id, pose).map((point) => point.map((n) => n.toFixed(4)).join());
        const classes = [
          `piece tone-${id}`,
          id === selected && desk.isOpen() && 'selected',
          isFixed(id) && 'fixed',
          wrong.has(id) && 'wrong',
          id === hinted && 'hinted',
        ];
        piece.setAttribute('points', points.join(' '));
        piece.setAttribute('class', classes.filter(Boolean).join(' '));
        if (!isFixed(id)) {
          const where = isInTray(scene, pose) ? 'in the tray' : 'on the board';
          piece.setAttribute('aria-label', `${at(PIECES, id).name}, ${where}`);
        }
      }
      flip.disabled = at(PIECES, selected).canFlip !== true;
    },
    goTo: ({ at: id }) => select(id),
  };
});
