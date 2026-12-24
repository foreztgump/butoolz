import { countdownAt } from './countdown';

const CYCLE_SECONDS = 30;

describe('countdownAt', () => {
  it('counts down within the first cycle', () => {
    expect(countdownAt(12.5, CYCLE_SECONDS)).toEqual({ timeLeft: 17.5, cycleElapsed: 12.5, completedCycles: 0 });
  });

  it('starts a full cycle when the time reaches exactly zero', () => {
    expect(countdownAt(30, CYCLE_SECONDS)).toEqual({ timeLeft: 30, cycleElapsed: 0, completedCycles: 1 });
  });

  it('carries the overshoot into the next cycle', () => {
    expect(countdownAt(42, CYCLE_SECONDS)).toEqual({ timeLeft: 18, cycleElapsed: 12, completedCycles: 1 });
  });

  it('shows the time an unfrozen timer would show after several missed cycles', () => {
    expect(countdownAt(100, CYCLE_SECONDS)).toEqual({ timeLeft: 20, cycleElapsed: 10, completedCycles: 3 });
  });
});
