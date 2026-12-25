// Small helpers for building pages without a framework.
import type { Cell } from '../core/address.ts';
import type { Direction, Grid } from '../core/grid.ts';
import type { Markup } from '../machines/content.ts';

type Attributes = Readonly<Record<string, string | number | boolean | null | undefined>>;
/** Lists can be nested and "nothing" is skipped, so that a part of the page can depend on a condition. */
export type Child = Node | string | false | null | undefined | readonly Child[];

const nodesOf = (child: Child): (Node | string)[] => {
  if (child === null || child === undefined || child === false) return [];
  return typeof child === 'string' || child instanceof Node ? [child] : child.flatMap(nodesOf);
};
function fill<E extends Element>(element: E, attributes: Attributes, children: Child): E {
  for (const [name, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined && value !== false) element.setAttribute(name, String(value));
  }
  element.append(...nodesOf(children));
  return element;
}

export const el = <Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  attributes: Attributes = {},
  ...children: Child[]
): HTMLElementTagNameMap[Tag] => fill(document.createElement(tag), attributes, children);

export const svgEl = <Tag extends keyof SVGElementTagNameMap>(
  tag: Tag,
  attributes: Attributes = {},
  ...children: Child[]
): SVGElementTagNameMap[Tag] =>
  fill(document.createElementNS('http://www.w3.org/2000/svg', tag), attributes, children);

export function button(label: Child, press: () => void, attributes: Attributes = {}): HTMLButtonElement {
  const made = el('button', { type: 'button', ...attributes }, label);
  made.addEventListener('click', press);
  return made;
}

/** Replaces what is in an element. */
export const fillWith = (element: Element, ...children: Child[]): void =>
  element.replaceChildren(...nodesOf(children));

/** An element that index.html promises to have. */
export function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element;
}

/** The one place where text is read as HTML. */
export function fromMarkup(markup: Markup): DocumentFragment {
  const template = document.createElement('template');
  // oxlint-disable-next-line eslint/no-restricted-properties -- only gets drawings and texts from our own generators
  template.innerHTML = markup;
  return template.content;
}

const ARROWS: ReadonlyMap<string, Direction> = new Map([
  ['ArrowUp', [0, -1]],
  ['ArrowRight', [1, 0]],
  ['ArrowDown', [0, 1]],
  ['ArrowLeft', [-1, 0]],
]);
export const arrowIn = ({ key }: KeyboardEvent): Direction | undefined => ARROWS.get(key);
/** Ctrl+R and the like belong to the browser. */
export const isShortcut = ({ ctrlKey, metaKey, altKey }: KeyboardEvent): boolean =>
  ctrlKey || metaKey || altKey;
/** Is this event meant for a field in which text is being typed? */
export const isTyping = ({ target }: Event): boolean => target instanceof HTMLInputElement;

/** "Row 2, column 5", for screen readers. */
export const placeName = (grid: Grid, cell: Cell): string =>
  `Row ${grid.yOf(cell) + 1}, column ${grid.xOf(cell) + 1}`;

/** Keeps --cell at the largest size at which so many columns fit into the space there is. */
export function fitCells(
  root: HTMLElement,
  element: HTMLElement,
  {
    columns,
    largest = 52,
    signal,
  }: { readonly columns: number; readonly largest?: number; readonly signal: AbortSignal },
): void {
  const resize = (): void => {
    const size = Math.max(17, Math.min(largest, Math.floor(root.clientWidth / columns)));
    element.style.setProperty('--cell', `${size}px`);
  };
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(root);
  signal.addEventListener('abort', () => observer.disconnect());
}
