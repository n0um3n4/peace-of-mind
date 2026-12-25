// A game from its beginning to its end, told with the smallest tower of Hanoi that is still a puzzle: two discs,
// three moves.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { createTemporaryCupboard, openMemory } from '../src/game/memory.ts';
import {
  type Game,
  type Played,
  type Playing,
  begin,
  play,
  restart,
  resume,
  reveal,
  save,
  takeHint,
  undo,
} from '../src/game/session.ts';
import { type Carry, type Discs, hanoiMachine } from '../src/machines/hanoi.ts';
import type { Journey } from '../src/machines/journey.ts';
import { must } from './support/basics.ts';

const machine = hanoiMachine({ view: { pegs: [0, 0], goal: 2, best: 3 } });
const SOLUTION = machine.finish(machine.start);
type State = Journey<Discs, Carry>;

/** A game that is still going on, which the compiler insists on before anything can be played. */
function stillPlaying(game: Game<State> | null | undefined): Playing<State> {
  assert.ok(game?.status === 'playing');
  return game;
}
/** Plays some of the solution, one move at a time. */
function playOn(game: Playing<State>, count: number): Game<State> {
  let now: Game<State> = game;
  const { length } = game.state.taken;
  for (const step of SOLUTION.slice(length, length + count)) {
    const played: Played<State> = play(machine, stillPlaying(now), [step]);
    assert.ok(played.ok);
    now = played.game;
  }
  return now;
}

describe('playing', () => {
  test('a game is solved by its last move, and not before', () => {
    const almost = playOn(begin(machine), 2);
    assert.equal(almost.status, 'playing');
    const end = playOn(stillPlaying(almost), 1);
    assert.equal(end.status, 'solved');
    assert.ok(end.isOld, 'from now on, solving it again is not news');
  });

  test('a move that is not allowed changes nothing and says why', () => {
    const played = play(machine, begin(machine), [{ from: 1, to: 0 }]);
    assert.deepEqual(played, { ok: false, why: 'The middle peg is empty.' });
  });

  test('a program that changes nothing leaves nothing to undo', () => {
    const game = begin(machine);
    const played = play(machine, game, []);
    assert.ok(played.ok && played.game === game);
  });
});

describe('hints', () => {
  test('a hint makes the move that it talks about', () => {
    const { game, hint } = must(takeHint(machine, begin(machine)));
    assert.deepEqual(game.state.taken, hint.program);
    assert.equal(game.hints, 1);
  });

  test('they are counted, and undo does not take that back', () => {
    const { game } = must(takeHint(machine, begin(machine)));
    const back = must(undo(game));
    assert.deepEqual([back.state, back.hints], [machine.start, 1]);
  });

  test('hints alone lead to the end', () => {
    let game: Game<State> = begin(machine);
    while (game.status === 'playing') ({ game } = must(takeHint(machine, game)));
    assert.deepEqual([game.status, game.hints], ['solved', SOLUTION.length]);
  });
});

describe('going back', () => {
  test('undo goes back one move at a time, until there is nothing left', () => {
    let game: Game<State> | null = playOn(begin(machine), 3);
    const counts: number[] = [];
    for (; game; game = undo(game)) counts.push(game.state.taken.length);
    assert.deepEqual(counts, [3, 2, 1, 0]);
  });

  test('a finished game can be undone and played on, but it is counted only once', () => {
    const back = stillPlaying(undo(playOn(begin(machine), 3)));
    assert.ok(back.isOld);
    assert.equal(playOn(back, 1).status, 'solved');
  });

  test('starting over can be undone as well', () => {
    const game = playOn(begin(machine), 2);
    const fresh = restart(machine, game);
    assert.equal(fresh.state, machine.start);
    assert.deepEqual(must(undo(fresh)).state, game.state);
    assert.equal(restart(machine, fresh), fresh, 'there is nothing to start over');
  });
});

test('a solution that was shown is not a solved game', () => {
  const shown = reveal(machine, stillPlaying(playOn(begin(machine), 1)));
  assert.equal(shown.status, 'shown');
  assert.ok(machine.isSolved(shown.state));
  assert.ok(shown.isOld, 'whoever has seen it does not get a point for it any more');
  assert.equal(must(undo(shown)).state.taken.length, 1);
});

describe('saving', () => {
  /** Into storage and out again, the way the page does it. */
  function reopened(game: Game<State>): Game<State> {
    const memory = openMemory(createTemporaryCupboard());
    const code = { id: 'tower-of-hanoi', level: 'easy', seed: 'saved' } as const;
    memory.saveGame(code, save(machine, game), game.status);
    return must(resume(machine, must(memory.loadGame(code))));
  }

  test('a game comes back as it was, except that its past is forgotten', () => {
    const facts = ({ status, state, hints, isOld }: Game<State>) => ({ status, state, hints, isOld });
    const games = [
      begin(machine),
      playOn(begin(machine), 2),
      playOn(begin(machine), 3),
      reveal(machine, begin(machine)),
      must(takeHint(machine, begin(machine))).game,
    ];
    for (const game of games) {
      assert.deepEqual(facts(reopened(game)), facts(game));
      assert.equal(undo(reopened(game)), null);
    }
  });

  test('a save cannot claim that a puzzle is solved', () => {
    const almost = { program: SOLUTION.slice(1), hints: 0, isOld: false, isShown: true };
    assert.equal(resume(machine, { ...almost, program: SOLUTION.slice(0, 2) })?.status, 'playing');
    assert.equal(resume(machine, almost), null, 'and these moves are not even possible');
  });

  test('a program that makes no sense is no game at all', () => {
    for (const program of [undefined, null, 'text', [{ from: 0 }], [{ from: 0, to: 7 }]])
      assert.equal(resume(machine, { program, hints: 0, isOld: false, isShown: false }), null);
  });
});
