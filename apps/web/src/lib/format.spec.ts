import { describe, expect, it } from 'vitest';
import { BAND_HEX, bandOf, hours, money, pct, tintFor } from './format';

describe('format helpers', () => {
  it('colours rings green >= 85, amber 65-84, red < 65', () => {
    expect(bandOf(85)).toBe('green');
    expect(bandOf(84)).toBe('amber');
    expect(bandOf(65)).toBe('amber');
    expect(bandOf(64)).toBe('red');
    expect(Object.keys(BAND_HEX)).toEqual(['green', 'amber', 'red']);
  });

  it('formats values and nulls', () => {
    expect(money(1234)).toBe('$1,234');
    expect(pct(null)).toBe('—');
    expect(pct(56.6)).toBe('57%');
    expect(hours(4.07)).toBe('4.1h');
  });

  it('tints are stable per id', () => {
    expect(tintFor('abc')).toBe(tintFor('abc'));
    expect(tintFor('abc')).not.toBe(tintFor('abd'));
  });
});
