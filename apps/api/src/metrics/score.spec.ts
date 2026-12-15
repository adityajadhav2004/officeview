import { computeScore, monthsBetween, StandardsValues } from './score';
import { workloadLevel } from './metrics.service';

const std: StandardsValues = {
  revenueTargetPerMonth: 10_000,
  minFollowUpRate: 80,
  maxResponseHours: 4,
  weights: { revenue: 0.5, followUp: 0.25, response: 0.25 },
};

describe('computeScore', () => {
  it('is 100 when every standard is met', () => {
    expect(
      computeScore({ revenue: 30_000, months: 3, followUpRate: 90, avgResponseHours: 2 }, std)
        .score,
    ).toBe(100);
  });

  it('caps each ratio at 100%', () => {
    const r = computeScore(
      { revenue: 1_000_000, months: 1, followUpRate: 100, avgResponseHours: 0.1 },
      std,
    );
    expect(r.ratios).toEqual({ revenue: 1, followUp: 1, response: 1 });
  });

  it('weights revenue 50 / follow-up 25 / response 25', () => {
    // revenue 50% of target, follow-up 50% of minimum, response twice as slow as allowed
    const r = computeScore(
      { revenue: 5_000, months: 1, followUpRate: 40, avgResponseHours: 8 },
      std,
    );
    expect(r.ratios).toEqual({ revenue: 0.5, followUp: 0.5, response: 0.5 });
    expect(r.score).toBe(50);
  });

  it('scales the revenue target by the number of months', () => {
    expect(
      computeScore({ revenue: 60_000, months: 12, followUpRate: 80, avgResponseHours: 4 }, std)
        .score,
    ).toBe(75);
  });

  it('treats missing follow-up and response data as met', () => {
    expect(
      computeScore({ revenue: 10_000, months: 1, followUpRate: null, avgResponseHours: null }, std)
        .score,
    ).toBe(100);
  });

  it('is 0 with no revenue, no follow-ups done, and infinite response time', () => {
    expect(
      computeScore({ revenue: 0, months: 1, followUpRate: 0, avgResponseHours: Infinity }, std)
        .score,
    ).toBe(0);
  });

  it('reads weights from standards (normalised)', () => {
    const revenueOnly = { ...std, weights: { revenue: 2, followUp: 0, response: 0 } };
    expect(
      computeScore(
        { revenue: 2_500, months: 1, followUpRate: 0, avgResponseHours: 100 },
        revenueOnly,
      ).score,
    ).toBe(25);
  });

  it('returns 0 when all weights are zero', () => {
    const none = { ...std, weights: { revenue: 0, followUp: 0, response: 0 } };
    expect(
      computeScore({ revenue: 10_000, months: 1, followUpRate: 100, avgResponseHours: 1 }, none)
        .score,
    ).toBe(0);
  });

  it('a zero target counts as met', () => {
    expect(
      computeScore(
        { revenue: 0, months: 1, followUpRate: 100, avgResponseHours: 1 },
        { ...std, revenueTargetPerMonth: 0 },
      ).score,
    ).toBe(100);
  });
});

describe('monthsBetween', () => {
  it('is ~12 for a year', () => {
    expect(monthsBetween(new Date('2025-01-01'), new Date('2026-01-01'))).toBeCloseTo(11.99, 1);
  });
});

describe('workloadLevel', () => {
  it('buckets open work into light / balanced / heavy (overdue counts double)', () => {
    expect(workloadLevel({ openDeals: 2, openTasks: 3, overdueTasks: 0 })).toBe('light');
    expect(workloadLevel({ openDeals: 4, openTasks: 4, overdueTasks: 0 })).toBe('balanced');
    expect(workloadLevel({ openDeals: 4, openTasks: 6, overdueTasks: 5 })).toBe('heavy');
  });
});

import { standardsFor } from '../standards/standards.service';

describe('standardsFor (non-sales departments)', () => {
  const s = {
    revenueTargetPerMonth: 10_000,
    minFollowUpRate: 80,
    maxResponseHours: 4,
    weights: { revenue: 0.5, followUp: 0.25, response: 0.25 },
    hash: 'h',
  };
  it('drops revenue so IT is scored on follow-up + response only', () => {
    const it = standardsFor(s, false);
    // no revenue at all, but perfect follow-up and response -> 100
    expect(
      computeScore({ revenue: 0, months: 1, followUpRate: 90, avgResponseHours: 1 }, it).score,
    ).toBe(100);
    expect(
      computeScore(
        { revenue: 0, months: 1, followUpRate: 90, avgResponseHours: 1 },
        standardsFor(s, true),
      ).score,
    ).toBe(50);
  });
});
