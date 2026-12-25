// Tells the service worker which files the app consists of.
//
// That can only be known at the very end, so this looks at what is really in the output folder. The version is a
// fingerprint of all files: the same files give the same version, and any change gives a new one.
import { createHash } from 'node:crypto';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';

const WORKER = 'sw.js';
/** Files that nobody needs offline: the worker itself, and the picture that other programs show next to a link. */
const NOT_STORED: readonly string[] = [WORKER, 'social.png'];

async function filesIn(folder: string): Promise<string[]> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => relative(folder, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .toSorted();
}

export function offlinePlugin(): Plugin {
  let folder = '';
  return {
    name: 'peace-of-mind:offline',
    apply: 'build',
    configResolved({ root, build }) {
      folder = resolve(root, build.outDir);
    },
    async closeBundle() {
      const files = (await filesIn(folder)).filter((file) => !NOT_STORED.includes(file));
      const code = await readFile(join(folder, WORKER), 'utf8');
      const fingerprint = createHash('sha256').update(code);
      for (const file of files) fingerprint.update(file).update(await readFile(join(folder, file)));
      const version = fingerprint.digest('hex').slice(0, 16);
      // The page itself is asked for as a folder, not as index.html.
      const list = JSON.stringify(['./', ...files]);
      await writeFile(
        join(folder, WORKER),
        `const VERSION=${JSON.stringify(version)},FILES=${list};\n${code}`,
      );
    },
  };
}
