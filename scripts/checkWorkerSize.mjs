// Fails the build when the solver worker outgrows its budget, which means a heavy import or a development build.
import { statSync } from 'node:fs';

const WORKER_FILE = new URL('../public/workers/solver.worker.js', import.meta.url);
// The production build was 51,433 bytes when this was set, so about 50% headroom.
const MAX_BYTES = 77_000;

const { size } = statSync(WORKER_FILE);
if (size > MAX_BYTES) {
  console.error(`solver.worker.js is ${size} bytes, over the limit of ${MAX_BYTES}.`);
  process.exit(1);
}
