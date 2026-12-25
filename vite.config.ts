import { defineConfig } from 'vite';

export default defineConfig({
  // Relative addresses, so the result works in any folder: user.github.io/peace-of-mind/ as well as example.org/.
  base: './',
  // Lets the worker load one generator at a time instead of all of them.
  worker: { format: 'es' },
});
