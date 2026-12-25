// Small helpers for building pages without a framework.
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

/** Ctrl+R and the like belong to the browser. */
export const isShortcut = ({ ctrlKey, metaKey, altKey }: KeyboardEvent): boolean =>
  ctrlKey || metaKey || altKey;
/** Is this event meant for a field in which text is being typed? */
export const isTyping = ({ target }: Event): boolean => target instanceof HTMLInputElement;
