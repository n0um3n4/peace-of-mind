// Small helpers for building pages without a framework.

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

/** Replaces what is in an element. */
export const fillWith = (element: Element, ...children: Child[]): void =>
  element.replaceChildren(...nodesOf(children));

/** An element that index.html promises to have. */
export function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`index.html has no #${id}`);
  return element;
}
