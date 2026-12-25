// Seven pieces to drag, turn and flip until they fill the gray shape.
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
import { pointIn } from './pointer.ts';

const EDGE = 0.15; // room around the drawing
const FAR_ENOUGH = 0.08; // a pointer that moves less than this is a press, not a drag
const DOUBLE_PRESS = 400; // milliseconds
const KEY_STEP = 0.25;
const HOW =
  'Drag a piece into the shape. It snaps where it fits. Double-press to turn it. With the keyboard: Tab to a piece, arrows move it, R turns, F flips, Enter snaps.';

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

  let drag: {
    readonly id: PieceId;
    /** From the pointer to the center of the piece. */
    readonly offset: readonly [number, number];
    /** Where the piece would be put down now. Null as long as the pointer has not really moved. */
    readonly pose: Pose | null;
  } | null = null;
  let lastPress: { readonly id: PieceId; readonly time: number } | null = null;

  svg.addEventListener('pointerdown', (event) => {
    const id = PIECE_IDS.find((piece) => at(pieces, piece) === event.target);
    if (id === undefined || isFixed(id) || !desk.isOpen()) return;
    event.preventDefault();
    select(id);
    const piece = at(pieces, id);
    layer.append(piece); // drawn last means drawn on top
    piece.focus({ preventScroll: true });
    const [x, y] = pointIn(svg, event);
    const pose = poseOf(id);
    drag = { id, offset: [pose.x - x, pose.y - y], pose: null };
    svg.setPointerCapture(event.pointerId);
  });
  svg.addEventListener('pointermove', (event) => {
    if (!drag) return;
    const { id, offset } = drag;
    const [px, py] = pointIn(svg, event);
    const [x, y] = [px + offset[0], py + offset[1]];
    const start = poseOf(id);
    if (!drag.pose && Math.hypot(x - start.x, y - start.y) < FAR_ENOUGH) return;
    const pose = { ...start, x: between(0.3, x, scene.width - 0.3), y: between(0.3, y, height) };
    drag = { ...drag, pose };
    desk.preview([placePiece(id, pose)]);
  });
  svg.addEventListener('pointerup', (event) => {
    if (!drag) return;
    const { id, pose } = drag;
    drag = null;
    const isSecond = lastPress?.id === id && event.timeStamp - lastPress.time < DOUBLE_PRESS;
    lastPress = pose || isSecond ? null : { id, time: event.timeStamp };
    if (pose) put(id, pose);
    else if (isSecond) turn(1);
  });
  svg.addEventListener('pointercancel', () => {
    drag = null;
    desk.preview([]); // back to where it was
  });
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
