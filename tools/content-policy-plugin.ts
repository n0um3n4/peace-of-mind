// Adds a content security policy to the built page: a list of what the page may load, enforced by the browser.
//
// Everything has to come from the same place as the page, and there is no `connect-src`. So if a mistake ever made the
// page connect to anything, the browser would refuse.
//
// This binds the page, but not its workers. They obey the headers that come with their own files, and GitHub Pages does
// not let us add any. What keeps the network out of them are the compiler and the linter (see .oxlintrc.jsonc).
//
// The development server needs more freedom than that (it talks to the page), so there the policy is left out.
import type { Plugin } from 'vite';

const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "worker-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'", // positions and sizes, such as style="--columns:9"
  "img-src 'self' data:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

export const contentPolicyPlugin = (): Plugin => ({
  name: 'peace-of-mind:content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY },
      injectTo: 'head-prepend',
    },
  ],
});
