// Prints one hash for the source that decides what the site serves.
// next.config.ts uses it as the build ID, so a deploy can be checked from outside.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every entry must reach the Docker build (see .dockerignore), or the hashes differ.
const SOURCES = ['app', 'components', 'lib', 'package-lock.json', 'next.config.ts', 'worker.webpack.config.js'];
const HASH_LENGTH = 20;

const listFiles = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path).sort().flatMap((name) => listFiles(join(path, name)))
    : [path];

export function sourceHash() {
  const hash = createHash('sha256');
  for (const file of SOURCES.flatMap(listFiles)) {
    hash.update(`${file}\0`).update(readFileSync(file));
  }
  return hash.digest('hex').slice(0, HASH_LENGTH);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(sourceHash());
}
