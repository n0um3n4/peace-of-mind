// Light, dark, or whatever the system says. The colors themselves are in styles/colors.css.
import { at } from '../core/address.ts';
import { type Memory, THEMES, type Theme } from '../game/memory.ts';

const LABELS: Readonly<Record<Theme, string>> = {
  auto: 'Colors: automatic',
  light: 'Colors: light',
  dark: 'Colors: dark',
};

/** The button goes through the three choices. */
export function connectTheme(button: HTMLElement, memory: Memory): void {
  let theme = memory.theme();
  const apply = (): void => {
    document.documentElement.dataset['theme'] = theme;
    button.textContent = LABELS[theme];
  };
  button.addEventListener('click', () => {
    theme = at(THEMES, (THEMES.indexOf(theme) + 1) % THEMES.length);
    memory.setTheme(theme);
    apply();
  });
  apply();
}
