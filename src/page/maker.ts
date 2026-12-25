// Has puzzles made in the background, so that the page keeps responding while a hard one is being built.
//
// There is one worker. Either it is idle and waits here, or it belongs to one request. So an answer can never reach
// the wrong puzzle, and requests need no numbers. If the player leaves early, the worker is stopped: nobody is
// waiting for that puzzle any more.
import type { PuzzleCode } from '../puzzles/code.ts';
import type { Puzzle, Reply } from '../puzzles/make.ts';

export type MakePuzzle = (code: PuzzleCode, signal: AbortSignal) => Promise<Puzzle>;

export function createMaker(): MakePuzzle {
  let idle: Worker | null = null;
  return (code, signal) => {
    const worker = idle ?? new Worker(new URL('../worker/generate.ts', import.meta.url), { type: 'module' });
    idle = null;
    return new Promise((resolve, reject) => {
      const settled = new AbortController();
      const untilSettled = { signal: settled.signal }; // takes away all three listeners at once
      const stop = (why: string): void => {
        settled.abort();
        worker.terminate();
        reject(new Error(why));
      };
      worker.addEventListener(
        'message',
        // Taken on trust: the worker was built from the same source as this file.
        ({ data }: MessageEvent<Reply>) => {
          settled.abort();
          idle = worker;
          if (data.ok) resolve(data.puzzle);
          else reject(new Error(data.why));
        },
        untilSettled,
      );
      worker.addEventListener('error', () => stop('the background worker could not start'), untilSettled);
      signal.addEventListener('abort', () => stop('no longer needed'), untilSettled);
      worker.postMessage(code);
    });
  };
}
