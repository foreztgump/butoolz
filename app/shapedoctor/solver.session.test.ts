import * as workerpool from 'workerpool';
import { createSolverSession } from './solver.session';

const PAGE_READY_LIMIT_MS = 1_000;
const TASK_START_MS = 200;

// Sent to a real worker thread as source text, so both must stand alone.
const spinForever = (): number => {
  for (;;);
};
const add = (a: number, b: number) => a + b;

const createSingleWorkerPool = () =>
  workerpool.pool({ workerType: 'thread', maxWorkers: 1, workerTerminateTimeout: TASK_START_MS });

const started = () => new Promise((resolve) => setTimeout(resolve, TASK_START_MS));

describe('solver session', () => {
  let session: ReturnType<typeof createSolverSession>;

  beforeEach(() => {
    session = createSolverSession(createSingleWorkerPool);
  });

  afterEach(async () => {
    session.close();
    await started();
  });

  it('runs the next task within a second of cancelling one that never ends', async () => {
    const endless = Promise.resolve(session.pool.exec(spinForever, [])).catch((error: Error) => error.message);
    await started();
    const cancelledAt = Date.now();

    session.cancel();
    const next = await session.pool.exec(add, [2, 3]);

    expect(next).toBe(5);
    expect(Date.now() - cancelledAt).toBeLessThan(PAGE_READY_LIMIT_MS);
    await expect(endless).resolves.toBe('Worker terminated');
  });

  it('ends a solve when it is cancelled, followed by another one, or the page closes', () => {
    const cancelled = session.startRun();
    session.cancel();
    const replaced = session.startRun();
    const last = session.startRun();
    const wasCurrent = last();

    session.close();

    expect([cancelled(), replaced(), wasCurrent, last()]).toEqual([false, false, true, false]);
  });

  it('keeps the solve current when it stops its own remaining work', async () => {
    const isCurrent = session.startRun();

    session.replacePool();

    expect(isCurrent()).toBe(true);
    await expect(Promise.resolve(session.pool.exec(add, [1, 1]))).resolves.toBe(2);
  });
});
