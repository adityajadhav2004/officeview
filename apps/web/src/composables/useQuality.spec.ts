import { beforeEach, describe, expect, it } from 'vitest';
import { _resetQuality, detectTier, useQuality } from './useQuality';

describe('detectTier', () => {
  it('phones and small screens get low', () => {
    expect(detectTier({ coarsePointer: true, width: 390 })).toBe('low');
    expect(detectTier({ coarsePointer: false, width: 700 })).toBe('low');
  });
  it('weak hardware and data saver get low', () => {
    expect(detectTier({ coarsePointer: false, width: 1440, cores: 4 })).toBe('low');
    expect(detectTier({ coarsePointer: false, width: 1440, memoryGb: 2 })).toBe('low');
    expect(detectTier({ coarsePointer: false, width: 1440, saveData: true })).toBe('low');
  });
  it('desktops get high', () => {
    expect(detectTier({ coarsePointer: false, width: 1440, cores: 10, memoryGb: 16 })).toBe('high');
  });
});

describe('adaptive downgrade', () => {
  beforeEach(() => {
    localStorage.clear();
    _resetQuality('high');
  });
  it('drops to low after 4 slow seconds, once', () => {
    const q = useQuality();
    [30, 30, 30].forEach(q.reportFps);
    expect(q.tier.value).toBe('high');
    q.reportFps(25);
    expect(q.tier.value).toBe('low');
    expect(q.autoDowngraded.value).toBe(true);
  });
  it('a fast second resets the counter', () => {
    const q = useQuality();
    [30, 30, 30, 60, 30].forEach(q.reportFps);
    expect(q.tier.value).toBe('high');
  });
  it('never overrides a tier the user picked', () => {
    const q = useQuality();
    q.set('high');
    [10, 10, 10, 10, 10].forEach(q.reportFps);
    expect(q.tier.value).toBe('high');
  });
});
