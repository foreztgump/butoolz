// Owns the solver's worker pool, and which solve may still write to the page.
import type { Pool } from 'workerpool';

export const createSolverSession = (createPool: () => Pool) => {
  let pool = createPool();
  let latestRun = 0;

  const terminatePool = () => {
    pool.terminate(true).catch((error: unknown) => console.error('Error terminating the solver pool:', error));
  };

  /** Stops all work in the pool at once and puts a fresh pool in its place. */
  const replacePool = () => {
    terminatePool();
    pool = createPool();
  };

  return {
    get pool() {
      return pool;
    },
    replacePool,
    /** The returned check turns false after a later solve, a cancel or a close. */
    startRun: () => {
      const run = ++latestRun;
      return () => run === latestRun;
    },
    // The run ends first: terminating rejects its tasks before this returns.
    cancel: () => {
      latestRun += 1;
      replacePool();
    },
    close: () => {
      latestRun += 1;
      terminatePool();
    },
  };
};

export type SolverSession = ReturnType<typeof createSolverSession>;
