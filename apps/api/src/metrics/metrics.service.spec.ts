import { MetricsService } from './metrics.service';
import { StandardsDto } from '../standards/standards.dto';

const standards: StandardsDto = {
  revenueTargetPerMonth: 10_000,
  minFollowUpRate: 80,
  maxResponseHours: 4,
  weights: { revenue: 0.5, followUp: 0.25, response: 0.25 },
  hash: 'h',
};
const range = { from: new Date('2026-01-01T00:00:00Z'), to: new Date('2026-04-01T00:00:00Z') };

describe('MetricsService', () => {
  const query = jest.fn();
  // Only DataSource.query is used by the service.
  const svc = new MetricsService({ query } as never);

  beforeEach(() => query.mockReset());

  it('aggregate converts pg strings to numbers and keeps nulls', async () => {
    query.mockResolvedValueOnce([
      {
        employeeId: 'e1',
        revenue: '1234.50',
        dealsWon: '2',
        dealsLost: '1',
        meetings: '3',
        calls: '4',
        followUpRate: '66.6666',
        avgResponseHours: '1.23456',
      },
      {
        employeeId: 'e2',
        revenue: '0',
        dealsWon: '0',
        meetings: '0',
        calls: '0',
        followUpRate: null,
        avgResponseHours: null,
      },
    ]);
    const rows = await svc.aggregate('org', range, ['e1', 'e2']);
    expect(rows[0]).toEqual({
      employeeId: 'e1',
      revenue: 1234.5,
      dealsWon: 2,
      dealsLost: 1,
      meetings: 3,
      calls: 4,
      followUpRate: 66.7,
      avgResponseHours: 1.23,
    });
    expect(rows[1]!.followUpRate).toBeNull();
    expect(query.mock.calls[0]![1]).toEqual(['org', range.from, range.to, ['e1', 'e2']]);
  });

  it('reporting queries are SQL aggregates (FILTER / generate_series), not entity loops', async () => {
    query.mockResolvedValue([]);
    await svc.aggregate('org', range);
    await svc.monthly('org', 'e1', range, 10_000);
    expect(query.mock.calls[0]![0]).toContain('FILTER (WHERE');
    expect(query.mock.calls[1]![0]).toContain('generate_series');
  });

  it('monthly maps every returned month and attaches the target', async () => {
    query.mockResolvedValueOnce([
      { month: '2026-01', revenue: '5000', dealsWon: '1', activities: '10' },
      { month: '2026-02', revenue: '0', dealsWon: '0', activities: '0' },
      { month: '2026-03', revenue: '12000', dealsWon: '2', activities: '7' },
    ]);
    const m = await svc.monthly('org', 'e1', range, 10_000);
    expect(m.map((x) => x.month)).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(m[1]).toEqual({
      month: '2026-02',
      revenue: 0,
      dealsWon: 0,
      activities: 0,
      target: 10_000,
    });
  });

  it('employeeMetrics assembles the payload and scores it', async () => {
    query
      .mockResolvedValueOnce([
        {
          employeeId: 'e1',
          revenue: '30000',
          dealsWon: '3',
          meetings: '5',
          calls: '9',
          followUpRate: '90',
          avgResponseHours: '2',
        },
      ])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);
    const r = await svc.employeeMetrics(
      'org',
      {
        id: 'e1',
        name: 'A',
        email: 'a@x',
        title: 'AE',
        team: 'East',
        managerId: null,
        departmentId: null,
        departmentName: null,
        tracksRevenue: true,
      },
      range,
      standards,
    );
    expect(r.revenue).toBe(30_000);
    expect(r.score).toBe(100);
    expect(r.ratios).toEqual({ revenue: 1, followUp: 1, response: 1 });
  });

  it('employeeMetrics treats a missing aggregate row as zero activity', async () => {
    query.mockResolvedValue([]);
    const r = await svc.employeeMetrics(
      'org',
      {
        id: 'e1',
        name: 'A',
        email: 'a@x',
        title: 'AE',
        team: 'East',
        managerId: null,
        departmentId: null,
        departmentName: null,
        tracksRevenue: true,
      },
      range,
      standards,
    );
    expect(r.revenue).toBe(0);
    expect(r.followUpRate).toBeNull();
    expect(r.score).toBe(50); // revenue 0/50%; follow-up and response "met" when there is no data
  });
});
