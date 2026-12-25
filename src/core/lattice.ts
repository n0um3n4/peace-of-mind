// Shared parts for puzzles drawn with lines: a grid of points, the links between them, random loops.
import {
  type Address,
  type Dot,
  type KeyedBy,
  type Link,
  type Table,
  at,
  createAddresses,
} from './address.ts';
import { type Grid, createGrid } from './grid.ts';
import type { Rng } from './random.ts';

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

// Random loops.
//
// Drawing a loop directly tends to get stuck. Instead we grow a blob of tiles (the squares between the
// points) and take its outline. As long as the blob has no holes and never touches itself at a corner, its
// outline is exactly one loop.

export type Blob = Uint8Array & KeyedBy<Tile>;
/** 0 or 1 for every link: is it part of the loop? */
export type Loop = Table<Link, 0 | 1>;

const RING = [
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
] as const;

const tileReader =
  (tiles: Grid<Tile>, blob: Blob) =>
  (x: number, y: number): 0 | 1 =>
    tiles.inside(x, y) && at(blob, tiles.cellAt(x, y)) === 1 ? 1 : 0;

/**
 * How many of a tile's four sides touch the blob, or 0 if adding or removing it would be unsafe.
 * It is safe when the blob tiles around it form one unbroken arc. Two arcs mean the change would close a
 * hole, split the blob, or make it touch itself at a corner.
 */
function safeSides(tiles: Grid<Tile>, blob: Blob, tile: Tile): number {
  const has = tileReader(tiles, blob);
  const [x, y] = [tiles.xOf(tile), tiles.yOf(tile)];
  const near = RING.map(([dx, dy]) => has(x + dx, y + dy));
  const arcs = near.filter((on, i) => on === 0 && at(near, (i + 1) % 8) === 1).length;
  const sides = near.filter((on, i) => on === 1 && i % 2 === 0).length;
  return arcs === 1 && sides < 4 ? sides : 0;
}

/** Grow a blob up to `fill` of the area. Low `branching` keeps it thin and twisty, high makes it chunky. */
export function randomBlob<A extends Address>(
  lattice: Lattice<A>,
  rng: Rng,
  { fill, branching }: { readonly fill: number; readonly branching: number },
): Blob {
  const { tiles } = lattice;
  const blob: Blob = new Uint8Array(tiles.size);
  blob[rng.int(blob.length)] = 1;
  const goal = Math.round(blob.length * fill);
  let count = 1;
  for (let grew = true; grew && count < goal;) {
    grew = false;
    for (const tile of rng.shuffle(tiles.cells)) {
      if (count >= goal) break;
      if (at(blob, tile) === 1) continue;
      const sides = safeSides(tiles, blob, tile);
      if (sides !== 1 && !(sides > 1 && rng.chance(branching))) continue;
      grew = true; // there is still room, even if chance skips this tile for now
      if (rng.chance(0.6)) {
        blob[tile] = 1;
        count++;
      }
    }
  }
  return blob;
}

/** The outline of a blob: a link is drawn where one side is blob and the other is not. */
export function outline<A extends Address>(lattice: Lattice<A>, blob: Blob): Loop {
  const { points, tiles, ends } = lattice;
  const has = tileReader(tiles, blob);
  return ends.map(([a, b]) => {
    const [x, y] = [points.xOf(a), points.yOf(a)];
    const beside = b === a + 1 ? has(x, y - 1) : has(x - 1, y);
    return beside === has(x, y) ? 0 : 1;
  });
}

/** Nudge the loop near one link by adding or removing a tile beside it. Returns a new blob, or null. */
export function nudgeBlob<A extends Address>(
  lattice: Lattice<A>,
  blob: Blob,
  link: Link,
  rng: Rng,
): Blob | null {
  const { points, tiles, ends } = lattice;
  const [a, b] = at(ends, link);
  const [x, y] = [points.xOf(a), points.yOf(a)];
  const beside = b === a + 1 ? ([x, y - 1] as const) : ([x - 1, y] as const);
  const spots = [beside, [x, y] as const]
    .filter(([tx, ty]) => tiles.inside(tx, ty))
    .map(([tx, ty]) => tiles.cellAt(tx, ty))
    .filter((tile) => safeSides(tiles, blob, tile) > 0);
  if (spots.length === 0) return null;
  const changed: Blob = blob.slice();
  const tile = rng.pick(spots);
  changed[tile] = at(changed, tile) === 1 ? 0 : 1;
  return changed;
}

/** Union-find: the standard quick way to ask "are these two already joined?" */
export interface Joiner<A extends Address> {
  readonly reset: () => void;
  /** The place that stands for the whole group this one belongs to. */
  readonly find: (place: A) => A;
  /** Joins two places; returns false if they were joined already, which means a loop just closed. */
  readonly join: (a: A, b: A) => boolean;
}

export function createJoiner<A extends Address>(places: readonly A[]): Joiner<A> {
  const parent = [...places];
  const find = (place: A): A => {
    let root = place;
    while (at(parent, root) !== root) {
      const next = at(parent, at(parent, root));
      parent[root] = next;
      root = next;
    }
    return root;
  };
  return {
    reset() {
      for (const place of places) parent[place] = place;
    },
    find,
    join(a, b) {
      const [rootA, rootB] = [find(a), find(b)];
      parent[rootA] = rootB;
      return rootA !== rootB;
    },
  };
}
