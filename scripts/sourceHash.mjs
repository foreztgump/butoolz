// Prints one hash for the source that decides what the site serves.
// next.config.ts uses it as the build ID, so a deploy can be checked from outside.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every entry must reach the Docker build unchanged, or the hashes differ. That rules
// out Dockerfile and .dockerignore, because Coolify can rewrite the Dockerfile.
const SOURCES = [
  'app', 'components', 'data', 'lib', 'public', 'scripts',
  'package.json', 'package-lock.json',
  'next.config.ts', 'postcss.config.mjs', 'tailwind.config.ts', 'worker.webpack.config.js',
  'tsconfig.json', 'tsconfig.worker.json',
];
// The build writes this folder, so a clean checkout does not have it.
const GENERATED = join('public', 'workers');
const HASH_LENGTH = 20;

function listFiles(path) {
  if (path === GENERATED) return [];
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path).sort().flatMap((name) => listFiles(join(path, name)));
}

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
