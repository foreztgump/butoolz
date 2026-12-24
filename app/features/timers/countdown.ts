interface Countdown {
  timeLeft: number;
  cycleElapsed: number;
  completedCycles: number;
}

export function countdownAt(elapsedSeconds: number, cycleSeconds: number): Countdown {
  const cycleElapsed = elapsedSeconds % cycleSeconds;
  const completedCycles = Math.floor(elapsedSeconds / cycleSeconds);
  return { timeLeft: cycleSeconds - cycleElapsed, cycleElapsed, completedCycles };
}
