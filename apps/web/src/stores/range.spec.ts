import { beforeEach, describe, expect, it } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useRangeStore } from './range';

describe('range store', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('defaults to 6 months', () => {
    const r = useRangeStore();
    expect(r.preset).toBe('6M');
    const months = (new Date(r.to).getTime() - new Date(r.from).getTime()) / (86_400_000 * 30.44);
    expect(Math.round(months)).toBe(6);
  });

  it('switches presets and custom ranges', () => {
    const r = useRangeStore();
    r.setPreset('1Y');
    expect(
      Math.round((new Date(r.to).getTime() - new Date(r.from).getTime()) / 86_400_000),
    ).toBeGreaterThanOrEqual(365);
    r.setCustom('2026-01-01', '2026-02-01');
    expect([r.preset, r.from, r.to]).toEqual(['custom', '2026-01-01', '2026-02-01']);
  });
});
