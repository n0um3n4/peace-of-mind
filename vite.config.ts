import { defineConfig } from 'vite';
import { contentPolicyPlugin } from './tools/content-policy-plugin.ts';
import { offlinePlugin } from './tools/offline-plugin.ts';

export default defineConfig({
  // Relative addresses, so the result works in any folder: user.github.io/peace-of-mind/ as well as example.org/.
  base: './',
  // Only for the picture that other programs show with a link to the page. They ask for it by its full address, and that
  // is something a page cannot know about itself. Without it, everything but this picture works all the same.
  define: { 'import.meta.env.SITE_URL': JSON.stringify(process.env['SITE_URL'] ?? '') },
  plugins: [contentPolicyPlugin(), offlinePlugin()],
  // Lets the worker load one generator at a time instead of all 63.
  worker: { format: 'es' },
  build: {
    // The polyfill would use `fetch`, which the content policy forbids. Browsers no longer need it.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      input: { index: 'index.html', sw: 'src/worker/offline.ts' },
      output: {
        // A service worker is recognized by its address, so its name has to stay the same.
        entryFileNames: ({ name }) => (name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
});
