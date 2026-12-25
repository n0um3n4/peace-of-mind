// Where to find each board. Only the one that is needed gets loaded.
import type { BoardName, Contents, Setup } from '../machines/content.ts';
import type { Board, WithBoard } from './board.ts';

const BOARDS: { readonly [Name in BoardName]: () => Promise<{ readonly default: Board<Contents[Name]> }> } = {
  marks: () => import('./views/marks.ts'),
  numbers: () => import('./views/numbers.ts'),
  areas: () => import('./views/areas.ts'),
  lines: () => import('./views/lines.ts'),
  cipher: () => import('./views/cipher.ts'),
  search: () => import('./views/search.ts'),
  maze: () => import('./views/maze.ts'),
  spelling: () => import('./views/spelling.ts'),
  ladder: () => import('./views/ladder.ts'),
  groups: () => import('./views/groups.ts'),
  table: () => import('./views/table.ts'),
  choice: () => import('./views/choice.ts'),
  slide: () => import('./views/slide.ts'),
  loopover: () => import('./views/loopover.ts'),
  hanoi: () => import('./views/hanoi.ts'),
  jugs: () => import('./views/jugs.ts'),
  river: () => import('./views/river.ts'),
  tangram: () => import('./views/tangram.ts'),
};

export async function openBoard<Name extends BoardName, Result>(
  { board, content }: Setup<Name>,
  use: WithBoard<Result>,
): Promise<Result> {
  const { default: found } = await BOARDS[board]();
  return found.open(content, use);
}
