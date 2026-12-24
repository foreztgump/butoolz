import type { AudioMode, TimerPreset } from './types';

export const COMPLETION_BEEP = 'beep-long';
export const COUNTDOWN_BEEP = 'beep-short';

interface SecondsPassed {
  previousSecond: number;
  newSecond: number;
  completedCycles: number;
}

function voiceCueAt(second: number, preset: TimerPreset): string | null {
  const { completionTime, completionSound, warningTime, warningSound, countdownSounds } = preset;
  if (second === completionTime && completionSound) return completionSound;
  if (second === warningTime && warningSound) return warningSound;
  return countdownSounds?.[second] ?? null;
}

function beepCueAt(second: number, preset: TimerPreset): string | null {
  if (second === preset.completionTime) return COMPLETION_BEEP;
  const isCountdown = second === preset.warningTime || preset.countdownSounds?.[second] !== undefined;
  return isCountdown ? COUNTDOWN_BEEP : null;
}

// A throttled or frozen tab can skip seconds between two ticks, so the latest passed second that has a cue wins.
export function pickCue(
  { previousSecond, newSecond, completedCycles }: SecondsPassed,
  preset: TimerPreset,
  audioMode: AudioMode,
): string | null {
  const cueAt = audioMode === 'voice' ? voiceCueAt : beepCueAt;
  const latestCue = (from: number, until: number): string | null => {
    for (let second = from; second < until; second++) {
      const cue = cueAt(second, preset);
      if (cue) return cue;
    }
    return null;
  };
  if (completedCycles === 0) return latestCue(newSecond, previousSecond);
  const previousCycleStart = completedCycles > 1 ? preset.initialTime : previousSecond;
  return latestCue(newSecond, preset.initialTime) ?? latestCue(0, previousCycleStart);
}
