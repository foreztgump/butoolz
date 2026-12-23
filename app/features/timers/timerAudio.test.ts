import { TimerAudio } from './timerAudio';

const FIRE_URL = '/audio/fire.mp3';
const BEEP_URL = '/audio/beep-short.mp3';

interface PlayedSound {
  url: string;
  volume: number;
}

class FakeGain {
  gain = { value: 1 };
  connect() {}
  disconnect() {}
}

let timers: TimerAudio[] = [];
let contexts: FakeAudioContext[] = [];
let played: PlayedSound[] = [];
let resumeGate: Promise<void>;

class FakeAudioContext {
  state = 'suspended';
  destination = {};

  constructor() {
    contexts.push(this);
  }

  async resume() {
    await resumeGate;
    if (this.state !== 'closed') this.state = 'running';
  }

  async close() {
    this.state = 'closed';
  }

  async decodeAudioData(data: string) {
    return data;
  }

  createGain() {
    return new FakeGain();
  }

  createBufferSource() {
    let output: FakeGain;
    return {
      buffer: '',
      connect(node: FakeGain) {
        output = node;
      },
      start() {
        played.push({ url: this.buffer, volume: output.gain.value });
      },
    };
  }
}

const respond = (url: string) => ({ ok: true, status: 200, arrayBuffer: async () => url });
const fetchMock = jest.fn();

function openGate() {
  let open = () => {};
  const gate = new Promise<void>(resolve => {
    open = resolve;
  });
  return { gate, open };
}

function startTimer(urls = [FIRE_URL]) {
  const audio = new TimerAudio();
  audio.unlock(urls);
  timers.push(audio);
  return audio;
}

beforeEach(() => {
  jest.useFakeTimers();
  contexts = [];
  played = [];
  timers = [];
  resumeGate = Promise.resolve();
  fetchMock.mockReset().mockImplementation(async (url: string) => respond(url));
  Object.assign(globalThis, { AudioContext: FakeAudioContext, fetch: fetchMock });
});

afterEach(() => {
  timers.forEach(audio => audio.release());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('shared context', () => {
  it('creates no context before a timer starts', () => {
    const audio = new TimerAudio();

    audio.setVolume(0.5);
    audio.release();

    expect(contexts).toHaveLength(0);
  });

  it('gives two timers one context and downloads each sound once', async () => {
    const first = startTimer();
    const second = startTimer();

    await first.play(FIRE_URL);
    await second.play(FIRE_URL);

    expect(contexts).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(played).toHaveLength(2);
  });

  it('closes the context only when the last timer is released', () => {
    const first = startTimer();
    const second = startTimer();

    first.release();
    first.release();
    const stateWithOneTimerLeft = contexts[0].state;
    second.release();

    expect(stateWithOneTimerLeft).not.toBe('closed');
    expect(contexts[0].state).toBe('closed');
  });

  it('keeps one hold per timer when it is paused and started again', () => {
    const audio = startTimer();
    audio.unlock([FIRE_URL]);

    audio.release();

    expect(contexts).toHaveLength(1);
    expect(contexts[0].state).toBe('closed');
  });

  it('plays on a new context after the last release', async () => {
    startTimer().release();

    await startTimer().play(FIRE_URL);

    expect(contexts.map(context => context.state)).toEqual(['closed', 'running']);
    expect(played).toEqual([{ url: FIRE_URL, volume: 1 }]);
  });
});

describe('play', () => {
  it('uses the volume of its own timer', async () => {
    const quiet = new TimerAudio();
    timers.push(quiet);
    quiet.setVolume(0.2);
    quiet.unlock([FIRE_URL, BEEP_URL]);
    const loud = startTimer();
    loud.setVolume(0.9);

    await quiet.play(BEEP_URL);
    await loud.play(FIRE_URL);

    expect(played).toEqual([
      { url: BEEP_URL, volume: 0.2 },
      { url: FIRE_URL, volume: 0.9 },
    ]);
  });

  it.each([
    ['plays', 900, 1],
    ['drops', 1100, 0],
  ])('%s a cue whose sound is ready %i ms after it was due', async (_verb, delayMs, expectedCount) => {
    const { gate, open } = openGate();
    fetchMock.mockImplementation(async (url: string) => {
      await gate;
      return respond(url);
    });
    const cue = startTimer().play(FIRE_URL);

    jest.advanceTimersByTime(delayMs);
    open();
    await cue;

    expect(played).toHaveLength(expectedCount);
  });

  it.each([
    ['plays', 900, 1],
    ['drops', 1100, 0],
  ])('%s a cue whose context resumes %i ms after it was due', async (_verb, delayMs, expectedCount) => {
    const { gate, open } = openGate();
    resumeGate = gate;
    const cue = startTimer().play(FIRE_URL);

    jest.advanceTimersByTime(delayMs);
    open();
    await cue;

    expect(played).toHaveLength(expectedCount);
  });

  it('plays nothing when the timer is removed while the sound loads', async () => {
    const audio = startTimer();
    const cue = audio.play(FIRE_URL);

    audio.release();
    await cue;

    expect(played).toHaveLength(0);
  });

  it('downloads a sound again after a failed download', async () => {
    const reportError = jest.spyOn(console, 'error').mockImplementation(() => {});
    fetchMock.mockResolvedValueOnce({ ok: false, status: 503 });
    const audio = startTimer();
    await audio.play(FIRE_URL);

    await audio.play(FIRE_URL);

    expect(reportError).toHaveBeenCalledTimes(1);
    expect(played).toEqual([{ url: FIRE_URL, volume: 1 }]);
  });
});

it('lets the timer start when the browser cannot create a context', () => {
  const reportError = jest.spyOn(console, 'error').mockImplementation(() => {});
  Object.assign(globalThis, {
    AudioContext: class {
      constructor() {
        throw new Error('NotSupportedError');
      }
    },
  });

  expect(() => startTimer()).not.toThrow();
  expect(reportError).toHaveBeenCalledTimes(1);
});
