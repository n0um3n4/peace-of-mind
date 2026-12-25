// Builds puzzles away from the page: a code comes in, a puzzle goes out.
import type { PuzzleCode } from '../puzzles/code.ts';
import { type Reply, makePuzzle } from '../puzzles/make.ts';

declare const self: DedicatedWorkerGlobalScope;

async function answer(code: PuzzleCode): Promise<Reply> {
  try {
    return { ok: true, puzzle: await makePuzzle(code) };
  } catch (error) {
    return { ok: false, why: error instanceof Error ? error.message : String(error) };
  }
}
self.addEventListener('message', ({ data }: MessageEvent<PuzzleCode>) => {
  void answer(data).then((reply) => self.postMessage(reply));
});
