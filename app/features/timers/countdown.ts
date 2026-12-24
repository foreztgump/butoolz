interface Countdown {
  timeLeft: number;
  cycleElapsed: number;
  hasLooped: boolean;
}

export function countdownAt(elapsedSeconds: number, cycleSeconds: number): Countdown {
  const cycleElapsed = elapsedSeconds % cycleSeconds;
  return { timeLeft: cycleSeconds - cycleElapsed, cycleElapsed, hasLooped: elapsedSeconds >= cycleSeconds };
}
