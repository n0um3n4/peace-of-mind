import { type Cell, at } from '../../core/address.ts';
import { SIDES, createGrid } from '../../core/grid.ts';
import { retry } from '../../core/random.ts';
import { strip } from '../../logic/craft.ts';
import { NO, UNSURE, YES, bitsAt } from '../../logic/options.ts';
import { explain } from '../../logic/proof.ts';
import { countRule, exactly, notBoth } from '../../logic/rules.ts';
import { type Solver, createSolver } from '../../logic/solver.ts';
import { deduced } from '../fair.ts';
import { definePuzzle } from '../recipe.ts';
import { toMark } from './shared.ts';

export default definePuzzle({
  board: 'marks',
  levels: {
    easy: { size: 6, chain: 1, keep: 0.9 },
    medium: { size: 8, chain: 4, keep: 0.5 },
    hard: { size: 10, chain: Infinity, keep: 0 },
  },
  rules: [
    'Place bulbs so that every empty square is lit.',
    'A bulb lights its row and column in all four directions until a wall stops it.',
    'No bulb may shine on another bulb.',
    'A number on a wall says exactly how many bulbs touch that wall by a side.',
  ],
  made: 'Walls are scattered symmetrically, then bulbs are placed at random without breaking a rule. Every wall is numbered from that answer, and numbers are removed again for as long as the puzzle still solves by logic.',
  generate(rng, { size, chain, keep }) {
    const grid = createGrid(size);
    return retry(() => {
      const scattered = new Set<Cell>();
      for (let i = 0; i < grid.size * 0.12; i++) {
        const cell = rng.pick(grid.cells);
        scattered.add(cell).add(at(grid.cells, grid.size - 1 - cell));
      }
      const isWall = (cell: Cell): boolean => scattered.has(cell);
      const walls = grid.cells.filter(isWall);
      const open = grid.cells.filter((cell) => !isWall(cell));
      const inSight = (cell: Cell): Cell[] =>
        SIDES.flatMap((direction) => {
          const ray = grid.ray(cell, direction);
          const stop = ray.findIndex(isWall);
          return stop < 0 ? ray : ray.slice(0, stop);
        });
      const seen = grid.cells.map((cell) => (isWall(cell) ? [] : inSight(cell)));
      const base = [
        ...open.map((cell) =>
          countRule(
            [cell, ...at(seen, cell)],
            { min: 1 },
            `${grid.name(cell)} needs light from a bulb it can see`,
          ),
        ),
        ...open.flatMap((a) =>
          at(seen, a)
            .filter((b) => b > a)
            .map((b) =>
              notBoth(a, b, `bulbs at ${grid.name(a)} and ${grid.name(b)} would shine on each other`),
            ),
        ),
      ];
      const start = grid.cells.map((cell) => (isWall(cell) ? NO : UNSURE));
      const bulbs = createSolver(grid.cells, base).build(start, rng);
      if (!bulbs) return null;
      const touching = (wall: Cell): number =>
        at(grid.sides, wall).filter((cell) => bitsAt(bulbs, cell) === YES).length;
      const solverFor = (numbered: ReadonlySet<Cell>): Solver<Cell> =>
        createSolver(grid.cells, [
          ...base,
          ...Array.from(numbered, (wall) => {
            const text = `the ${touching(wall)} at ${grid.name(wall)} counts the bulbs touching it`;
            return exactly(touching(wall), at(grid.sides, wall), text);
          }),
        ]);
      const least = Math.ceil(walls.length * keep);
      const proven = strip(walls, rng, (left) => solverFor(left).solve(start, { chain }), least);
      if (!proven) return null;
      const { clues: numbered, proof } = proven;
      return deduced(proof, {
        view: {
          width: size,
          height: size,
          mark: 'bulb',
          light: true,
          blocks: Object.fromEntries(
            walls.map((wall) => [wall, numbered.has(wall) ? String(touching(wall)) : '']),
          ),
        },
        answer: grid.cells.map((cell) => (isWall(cell) ? null : toMark(at(proof.answer, cell)))),
        steps: explain(proof, (cell, value) =>
          value === YES ? `Place a bulb at ${grid.name(cell)}` : `No bulb at ${grid.name(cell)}`,
        ),
      });
    });
  },
});
