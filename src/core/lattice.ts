// Shared parts for puzzles drawn with lines: a grid of points, the links between them, random loops.
import { type Address, type Dot, type Link, type Table, at, createAddresses } from './address.ts';
import { type Grid, createGrid } from './grid.ts';

/** A square between four points. */
export type Tile = Address<'tile'>;

/** A grid of points with a link between every two side-by-side points. */
export interface Lattice<A extends Address = Dot> {
  readonly points: Grid<A>;
  readonly tiles: Grid<Tile>;
  readonly links: readonly Link[];
  readonly ends: Table<Link, readonly [A, A]>;
  readonly linksAt: Table<A, readonly Link[]>;
  readonly linkBetween: (a: A, b: A) => Link;
}

export function createLattice<A extends Address>(points: Grid<A>): Lattice<A> {
  const ends = points.cells.flatMap((point) => {
    const [x, y] = [points.xOf(point), points.yOf(point)];
    return [
      ...(points.inside(x + 1, y) ? [[point, points.cellAt(x + 1, y)] as const] : []),
      ...(points.inside(x, y + 1) ? [[point, points.cellAt(x, y + 1)] as const] : []),
    ];
  });
  const links = createAddresses<Link>(ends.length);
  const linksAt = points.cells.map((): Link[] => []);
  const between = new Map<string, Link>();
  for (const link of links) {
    const [a, b] = at(ends, link);
    at(linksAt, a).push(link);
    at(linksAt, b).push(link);
    between.set(`${a}-${b}`, link);
  }
  return {
    points,
    tiles: createGrid<Tile>(points.width - 1, points.height - 1),
    links,
    ends,
    linksAt,
    linkBetween(a, b) {
      const link = between.get(a < b ? `${a}-${b}` : `${b}-${a}`);
      if (link === undefined)
        throw new RangeError(`${points.name(a)} and ${points.name(b)} are not neighbors`);
      return link;
    },
  };
}
