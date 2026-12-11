import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ATTRACT_SEQUENCE, isAttracting, startAttract, stopAttract } from './attractMode';
import { CLEAR_COMMAND } from '@/data/ledMap';

describe('attract mode', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    stopAttract();
    vi.useRealTimers();
  });

  it('runs all eight blocks in strip order', () => {
    expect(ATTRACT_SEQUENCE).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('lights the first block immediately, then steps', () => {
    const sent: string[] = [];
    startAttract(100, (c) => {
      sent.push(c);
      return true;
    });
    expect(sent).toEqual(['1']);
    vi.advanceTimersByTime(250);
    expect(sent).toEqual(['1', '2', '3']);
  });

  it('wraps round rather than stopping at the last block', () => {
    const sent: string[] = [];
    startAttract(10, (c) => {
      sent.push(c);
      return true;
    });
    vi.advanceTimersByTime(100);
    expect(sent.slice(0, 10)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '1', '2']);
  });

  it('clears the strip when it stops, and stops stepping', () => {
    const sent: string[] = [];
    startAttract(50, (c) => {
      sent.push(c);
      return true;
    });
    vi.advanceTimersByTime(120);
    const before = sent.length;
    stopAttract();
    expect(sent.at(-1)).toBe(CLEAR_COMMAND);
    vi.advanceTimersByTime(500);
    expect(sent).toHaveLength(before + 1);
  });

  it('ignores a second start while already running', () => {
    const sent: string[] = [];
    const push = (c: string) => {
      sent.push(c);
      return true;
    };
    startAttract(50, push);
    startAttract(50, push);
    expect(isAttracting()).toBe(true);
    vi.advanceTimersByTime(50);
    // One timer, not two: a doubled interval would send two per step.
    expect(sent).toEqual(['1', '2']);
  });
});
