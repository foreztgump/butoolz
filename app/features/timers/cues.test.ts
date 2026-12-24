import { pickCue } from './cues';
import { timerPresets } from './data/timerPresets';
import type { TimerPreset } from './types';

function presetById(idPrefix: string): TimerPreset {
  const preset = timerPresets.find(candidate => candidate.idPrefix === idPrefix);
  if (!preset) throw new Error(`No preset ${idPrefix}`);
  return preset;
}

const fire = presetById('fire');
const backflow = presetById('backflow');

describe('pickCue', () => {
  it.each([
    [7, 6, 'fire-in'],
    [6, 5, '5'],
    [2, 1, '1'],
    [1, 0, 'fire'],
  ])('plays the voice cue on an exact tick from %i to %i', (previousSecond, newSecond, expected) => {
    expect(pickCue({ previousSecond, newSecond, completedCycles: 0 }, fire, 'voice')).toBe(expected);
  });

  it.each([
    [7, 6, 'beep-short'],
    [4, 3, 'beep-short'],
    [1, 0, 'beep-long'],
  ])('maps the cue to a beep on a tick from %i to %i', (previousSecond, newSecond, expected) => {
    expect(pickCue({ previousSecond, newSecond, completedCycles: 0 }, fire, 'beep')).toBe(expected);
  });

  it('plays only the most recent cue after a 20 s gap on Fire', () => {
    expect(pickCue({ previousSecond: 23, newSecond: 3, completedCycles: 0 }, fire, 'voice')).toBe('3');
  });

  it('plays the most recent missed cue when the tick lands on a second without one', () => {
    expect(pickCue({ previousSecond: 20, newSecond: 8, completedCycles: 0 }, backflow, 'voice')).toBe('backflow');
    expect(pickCue({ previousSecond: 20, newSecond: 8, completedCycles: 0 }, backflow, 'beep')).toBe('beep-long');
  });

  it('plays the cue for second 0 when a gap crosses zero', () => {
    expect(pickCue({ previousSecond: 12, newSecond: 0, completedCycles: 0 }, fire, 'voice')).toBe('fire');
  });

  it('plays a cue from before second 0 when a gap crosses zero and 0 has none', () => {
    expect(pickCue({ previousSecond: 12, newSecond: 0, completedCycles: 0 }, backflow, 'voice')).toBe('backflow');
  });

  it('plays nothing when the gap holds no cue', () => {
    expect(pickCue({ previousSecond: 29, newSecond: 9, completedCycles: 0 }, fire, 'voice')).toBeNull();
    expect(pickCue({ previousSecond: 29, newSecond: 9, completedCycles: 0 }, fire, 'beep')).toBeNull();
  });

  it('does not repeat a cue while the second has not changed or was already announced', () => {
    expect(pickCue({ previousSecond: 6, newSecond: 6, completedCycles: 0 }, fire, 'voice')).toBeNull();
    expect(pickCue({ previousSecond: 6, newSecond: 5, completedCycles: 0 }, { ...fire, countdownSounds: {} }, 'voice')).toBeNull();
  });

  it('prefers a cue from the new cycle when the gap crossed the restart', () => {
    expect(pickCue({ previousSecond: 25, newSecond: 12, completedCycles: 1 }, backflow, 'voice')).toBe('2');
  });

  it('falls back to the finished cycle when the new cycle has no cue yet', () => {
    expect(pickCue({ previousSecond: 12, newSecond: 28, completedCycles: 1 }, fire, 'voice')).toBe('fire');
  });

  it('does not repeat the cue for second 0 on the restart after it', () => {
    expect(pickCue({ previousSecond: 0, newSecond: 29, completedCycles: 1 }, fire, 'voice')).toBeNull();
  });

  it('plays the last cue of a cycle that was skipped whole', () => {
    expect(pickCue({ previousSecond: 0, newSecond: 29, completedCycles: 2 }, fire, 'voice')).toBe('fire');
  });
});
