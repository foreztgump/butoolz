const MAX_CUE_DELAY_MS = 1000;

// Every started timer shares one context and one set of decoded sounds. The last release drops both.
let sharedContext: AudioContext | null = null;
let startedTimerCount = 0;
const sounds = new Map<string, Promise<AudioBuffer | null>>();

async function fetchSound(context: AudioContext, url: string): Promise<AudioBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

function loadSound(context: AudioContext, url: string): Promise<AudioBuffer | null> {
  const cached = sounds.get(url);
  if (cached) return cached;

  const loading: Promise<AudioBuffer | null> = fetchSound(context, url).catch(error => {
    // A load that outlives its context is expected to fail and must not evict a newer one.
    if (sounds.get(url) === loading) {
      sounds.delete(url);
      console.error(`Error loading audio ${url}:`, error);
    }
    return null;
  });
  sounds.set(url, loading);
  return loading;
}

function closeSharedContext(): void {
  sharedContext?.close().catch(error => console.error('Error closing AudioContext:', error));
  sharedContext = null;
  sounds.clear();
}

/** One timer's output into the shared context. It holds the context from `unlock` until `release`. */
export class TimerAudio {
  private output: GainNode | null = null;
  private volume = 1;

  /** Call this inside a click, because browsers start audio only on a user gesture. */
  unlock(urls: string[]): void {
    try {
      const context = (sharedContext ??= new AudioContext());
      this.output ??= this.openOutput(context);
      context.resume().catch(error => console.error('Failed to resume AudioContext:', error));
      urls.forEach(url => loadSound(context, url));
    } catch (error) {
      console.error('Timer audio is not available:', error);
    }
  }

  /** Waits for a resuming context or a loading sound, and drops the cue when that takes too long. */
  async play(url: string): Promise<void> {
    const context = sharedContext;
    const output = this.output;
    if (!context || !output) return;

    const dueAt = performance.now();
    try {
      const [buffer] = await Promise.all([loadSound(context, url), context.resume()]);
      const isLate = performance.now() - dueAt > MAX_CUE_DELAY_MS;
      if (!buffer || isLate || this.output !== output) return;

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(output);
      source.start();
    } catch (error) {
      console.error(`Failed to play ${url}:`, error);
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.output) this.output.gain.value = this.volume;
  }

  release(): void {
    if (!this.output) return;
    this.output.disconnect();
    this.output = null;
    startedTimerCount--;
    if (startedTimerCount === 0) closeSharedContext();
  }

  private openOutput(context: AudioContext): GainNode {
    const output = context.createGain();
    output.gain.value = this.volume;
    output.connect(context.destination);
    startedTimerCount++;
    return output;
  }
}
