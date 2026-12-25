// One puzzle on the page: the toolbar, messages, undo, saving and the finish.
//
// All of this is written once, for all boards. It never looks inside a state. It only carries states and programs
// back and forth between three parts that do not know each other:
//
//   machine   the rules                  machines/
//   game      where the player stands    game/session.ts
//   view      what it looks like         page/views/
import { LEVELS } from '../core/level.ts';
import { count } from '../core/text.ts';
import type { Memory } from '../game/memory.ts';
import {
  type Game,
  type Solved,
  begin,
  play,
  restart,
  resume,
  reveal,
  save,
  takeHint,
  undo,
} from '../game/session.ts';
import type { Machine } from '../machines/machine.ts';
import { entryOf } from '../puzzles/catalog.ts';
import type { PuzzleCode } from '../puzzles/code.ts';
import type { Puzzle } from '../puzzles/make.ts';
import { linkTo } from './address.ts';
import { type Desk, type Marks, NO_MARKS, type Tone, type View } from './board.ts';
import { openBoard } from './boards.ts';
import { button, el, fillWith, isTyping } from './dom.ts';
import type { MakePuzzle } from './maker.ts';
import { createPiece } from './piece.ts';

interface Room {
  readonly code: PuzzleCode;
  readonly memory: Memory;
  /** Goes off when the player leaves this puzzle. */
  readonly signal: AbortSignal;
  readonly board: HTMLElement;
  readonly tools: HTMLElement;
  readonly say: (text: string, tone?: Tone) => void;
}

export async function showPuzzle(
  page: HTMLElement,
  code: PuzzleCode,
  {
    memory,
    make,
    signal,
  }: { readonly memory: Memory; readonly make: MakePuzzle; readonly signal: AbortSignal },
): Promise<void> {
  document.title = `${entryOf(code.id).title} (${code.level}) · Peace of Mind`;
  memory.setLastLevel(code.id, code.level);

  const { element: message, say } = createMessage();
  const board = el(
    'div',
    { class: 'board' },
    el('p', { class: 'loading working' }, createPiece('open'), 'Building a puzzle and checking it…'),
  );
  const tools = el('div', { class: 'toolbar', role: 'group', 'aria-label': 'Puzzle tools' });
  const side = el('aside');
  const beside = el('div', { class: 'beside' }, board, side);
  page.className = 'play';
  fillWith(page, titleRow(code), tools, message, beside);

  try {
    const puzzle = await make(code, signal);
    await openBoard(puzzle, (machine, mount) => {
      if (signal.aborted) return;
      beside.classList.toggle('wide', puzzle.board === 'table'); // clues and table need the full width
      fillWith(side, notesOn(puzzle));
      startGame(machine, mount, { code, memory, signal, board, tools, say });
    });
  } catch (error) {
    if (signal.aborted) return; // the player is already somewhere else
    const why = error instanceof Error ? error.message : String(error);
    fillWith(
      board,
      el('p', { class: 'loading' }, `This puzzle could not be made: ${why}. Try “New puzzle”.`),
    );
  }
}

const titleRow = ({ id, level }: PuzzleCode): HTMLElement =>
  el(
    'div',
    { class: 'title-row' },
    el('h1', { tabindex: -1 }, entryOf(id).title),
    el(
      'nav',
      { class: 'levels', 'aria-label': 'Level' },
      LEVELS.map((name) =>
        el('a', { href: linkTo({ id, level: name }), 'aria-current': name === level && 'page' }, name),
      ),
    ),
    // An address without a seed always leads to a new puzzle.
    el('a', { class: 'tool main', href: linkTo({ id, level }), 'data-tool': 'new' }, 'New puzzle'),
  );

const notesOn = ({ rules, made, code }: Puzzle): HTMLElement[] => [
  el(
    'details',
    { open: true },
    el('summary', {}, 'How to play'),
    el(
      'ul',
      {},
      rules.map((rule) => el('li', {}, rule)),
    ),
  ),
  el(
    'details',
    {},
    el('summary', {}, 'How this puzzle was made'),
    el('p', {}, made),
    el('p', { class: 'seed' }, `Puzzle code: ${code.seed}`),
  ),
];

/** The line above the board in which the program talks to the player. */
function createMessage(): { readonly element: HTMLElement; readonly say: Room['say'] } {
  const element = el('p', { class: 'message', role: 'status' });
  return {
    element,
    say(text, tone = 'plain') {
      fillWith(element, tone === 'solved' && createPiece('closed'), text);
      element.className = `message ${tone}`;
      // On a narrow screen a message can take several lines. That space stays: if it closed up again with the
      // player's next move, the whole board would jump away from under their finger.
      element.style.minHeight = `${element.offsetHeight}px`;
    },
  };
}

/** Nothing in here can depend on the kind of puzzle, because the types of its states and moves are not known. */
function startGame<State, Instruction, Place>(
  machine: Machine<State, Instruction, Place>,
  mount: (root: HTMLElement, desk: Desk<State, Instruction>) => View<State, Place>,
  { code, memory, signal, board, tools, say }: Room,
): void {
  const saved = memory.loadGame(code);
  let game: Game<State> = (saved && resume(machine, saved)) ?? begin(machine);
  let marks: Marks<Place> = NO_MARKS;

  const isOpen = (): boolean => game.status === 'playing';
  const desk: Desk<State, Instruction> = {
    state: () => game.state,
    isOpen,
    say,
    signal,
    play(program) {
      if (game.status !== 'playing') return;
      const played = play(machine, game, program);
      if (!played.ok) say(played.why, 'bad');
      else if (played.game === game) say(played.remark ?? '', 'bad');
      else {
        say(played.remark ?? '', 'bad');
        advance(played.game);
        return;
      }
      draw(); // a drag may have shown something else until now
    },
    preview(program) {
      const outcome = machine.run(game.state, program);
      if (isOpen() && outcome.ok) view.show(outcome.state, marks);
    },
  };

  /** Every change of the game goes through here. */
  function advance(next: Game<State>, nextMarks: Marks<Place> = NO_MARKS): void {
    if (next.status === 'solved' && isOpen()) {
      if (!game.isOld) memory.addSolved(code, next);
      say(praise(next), 'solved');
    }
    game = next;
    marks = nextMarks;
    memory.saveGame(code, save(machine, game), game.status);
    draw();
  }
  function praise({ state, hints }: Solved<State>): string {
    const used = hints > 0 && `You used ${count(hints, 'hint')}.`;
    return ['Solved!', machine.summary?.(state), used].filter(Boolean).join(' ');
  }

  // ---- The toolbar ----

  const tool = (label: string, name: string, press: () => void): HTMLButtonElement =>
    button(label, press, { class: 'tool', 'data-tool': name });

  const undoTool = tool('Undo', 'undo', () => {
    const earlier = undo(game);
    if (!earlier) return;
    say('');
    advance(earlier);
  });
  const hintTool = tool('Hint', 'hint', () => {
    if (game.status !== 'playing') return;
    const taken = takeHint(machine, game);
    if (!taken) {
      say('There is nothing left to give a hint about.');
      return;
    }
    const { text, place = null, isMistake } = taken.hint;
    const isWrong = isMistake && place !== null;
    say(text, 'hint');
    advance(taken.game, isWrong ? { wrong: [place], hinted: null } : { wrong: [], hinted: place });
    if (taken.game.status === 'solved') say(`${text} ${praise(taken.game)}`, 'solved');
    if (place !== null) view.goTo?.(place);
  });
  const { mistakes } = machine;
  const checkTool =
    mistakes &&
    tool('Check', 'check', () => {
      const wrong = mistakes(game.state);
      marks = { wrong, hinted: null };
      draw();
      if (wrong.length > 0) say(`${count(wrong.length, 'place')} not right yet, marked in red.`, 'bad');
      else say('No mistakes so far.', 'good');
    });
  const restartTool = tool('Start over', 'restart', () => {
    say('');
    advance(restart(machine, game));
  });
  const SHOWN = 'This is the solution. “Start over” clears it again.';
  const revealTool = tool('Show solution', 'reveal', () => {
    if (game.status !== 'playing') return;
    advance(reveal(machine, game));
    say(SHOWN);
  });
  const shareTool = tool('Copy link', 'share', () => void copyLink(say));
  fillWith(tools, undoTool, hintTool, checkTool, restartTool, revealTool, shareTool);

  function draw(): void {
    view.show(game.state, marks);
    undoTool.disabled = game.before === null;
    restartTool.disabled = game.state === machine.start;
    for (const each of [hintTool, checkTool, revealTool]) if (each) each.disabled = !isOpen();
  }
  window.addEventListener(
    'keydown',
    (event) => {
      const isUndo = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z';
      if (!isUndo || isTyping(event)) return;
      event.preventDefault();
      undoTool.click();
    },
    { signal },
  );

  fillWith(board);
  const view = mount(board, desk);
  draw();
  if (game.status === 'solved') say('You have already solved this one.', 'solved');
  else if (game.status === 'shown') say(SHOWN);
  else if (game.state !== machine.start) say('Carrying on where you left off.');
}

async function copyLink(say: Room['say']): Promise<void> {
  try {
    await navigator.clipboard.writeText(location.href);
    say('Link copied. It rebuilds this exact puzzle.');
  } catch {
    say(`This link rebuilds this exact puzzle: ${location.href}`);
  }
}
