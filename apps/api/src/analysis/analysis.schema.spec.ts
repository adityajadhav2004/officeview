import { analysisResultSchema, citesNumbers } from './analysis.schema';
import { offlineAnalysis } from './offline-analyst';

const base = {
  employee: { name: 'A', title: 'AE', team: 'East' },
  period: { from: '2026-01-01', to: '2026-04-01' },
  months: 3,
  standards: {
    revenueTargetPerMonth: 10_000,
    minFollowUpRate: 80,
    maxResponseHours: 4,
    weights: { revenue: 0.5, followUp: 0.25, response: 0.25 },
  },
  team: {
    revenue: 20_000,
    dealsWon: 2,
    dealsLost: 1,
    meetings: 5,
    calls: 10,
    followUpRate: 75,
    avgResponseHours: 3,
  },
};

describe('analysis output contract', () => {
  it('offline analyst output passes the schema and cites numbers (below standard)', () => {
    const r = offlineAnalysis({
      ...base,
      current: {
        revenue: 5_000,
        dealsWon: 1,
        dealsLost: 1,
        meetings: 2,
        calls: 3,
        followUpRate: 40,
        avgResponseHours: 9,
      },
      previous: {
        revenue: 9_000,
        dealsWon: 2,
        dealsLost: 1,
        meetings: 4,
        calls: 6,
        followUpRate: 60,
        avgResponseHours: 5,
      },
      score: 30,
      previousScore: 50,
    });
    expect(analysisResultSchema.parse(r)).toBeTruthy();
    expect(citesNumbers(r)).toBe(true);
    expect(r.verdict).toBe('below');
    expect(r.trend).toBe('declining');
    expect(r.confidence).toBe('low');
  });

  it('offline analyst output passes for a top performer', () => {
    const r = offlineAnalysis({
      ...base,
      current: {
        revenue: 50_000,
        dealsWon: 5,
        dealsLost: 1,
        meetings: 20,
        calls: 40,
        followUpRate: 95,
        avgResponseHours: 1,
      },
      previous: {
        revenue: 30_000,
        dealsWon: 3,
        dealsLost: 1,
        meetings: 10,
        calls: 20,
        followUpRate: 90,
        avgResponseHours: 2,
      },
      score: 100,
      previousScore: 90,
    });
    expect(analysisResultSchema.parse(r).verdict).toBe('on_standard');
    expect(citesNumbers(r)).toBe(true);
    expect(r.recommended_actions.length).toBeGreaterThan(0);
  });

  it('citesNumbers rejects a claim without a number', () => {
    const r = {
      verdict: 'close',
      score: 70,
      strengths: ['Works hard'],
      gaps: [],
      trend: 'stable',
      trend_evidence: '70 vs 70',
      recommended_actions: [],
      confidence: 'low',
    } as const;
    expect(
      citesNumbers({ ...r, strengths: [...r.strengths], gaps: [], recommended_actions: [] }),
    ).toBe(false);
  });

  it('schema rejects wrong enums', () => {
    expect(analysisResultSchema.safeParse({ verdict: 'great' }).success).toBe(false);
  });
});
