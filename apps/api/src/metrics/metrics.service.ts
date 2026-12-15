import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { DealStage } from '../database/entities';
import { Range } from '../common/range.dto';
import { StandardsDto } from '../standards/standards.dto';
import { computeScore, monthsBetween, ScoreResult } from './score';
import {
  EmployeeMetricsDto,
  MonthlyPointDto,
  RecentActivityDto,
  StageCountDto,
  TimelineDealDto,
} from './metrics.dto';

export interface Aggregate {
  employeeId: string;
  revenue: number;
  dealsWon: number;
  dealsLost: number;
  meetings: number;
  calls: number;
  followUpRate: number | null;
  avgResponseHours: number | null;
}

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));
const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const round = (n: number | null, d = 1) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);

/** light < 8 open items <= balanced < 15 <= heavy; overdue tasks count double. */
export function workloadLevel(w: {
  openDeals: number;
  openTasks: number;
  overdueTasks: number;
}): 'light' | 'balanced' | 'heavy' {
  const load = w.openDeals + w.openTasks + w.overdueTasks;
  return load >= 15 ? 'heavy' : load >= 8 ? 'balanced' : 'light';
}

/** All reporting is done in SQL: no loops over loaded entities. */
@Injectable()
export class MetricsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** One row per employee in the org (optionally restricted), aggregated over the range. */
  async aggregate(
    organizationId: string,
    range: Range,
    employeeIds: string[] | null = null,
  ): Promise<Aggregate[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      WITH emp AS (
        SELECT id FROM employees WHERE "organizationId" = $1 AND ($4::uuid[] IS NULL OR id = ANY($4::uuid[]))
      ), d AS (
        SELECT "ownerId" AS eid,
               sum(value) FILTER (WHERE stage = 'WON') AS revenue,
               count(*) FILTER (WHERE stage = 'WON') AS won,
               count(*) FILTER (WHERE stage = 'LOST') AS lost
        FROM deals
        WHERE "organizationId" = $1 AND stage IN ('WON', 'LOST') AND "closedAt" >= $2 AND "closedAt" < $3
        GROUP BY "ownerId"
      ), a AS (
        SELECT "employeeId" AS eid,
               count(*) FILTER (WHERE type = 'MEETING') AS meetings,
               count(*) FILTER (WHERE type = 'CALL') AS calls,
               avg("responseTimeMinutes") FILTER (WHERE "responseTimeMinutes" IS NOT NULL) / 60.0 AS resp_hours
        FROM activities
        WHERE "organizationId" = $1 AND "occurredAt" >= $2 AND "occurredAt" < $3
        GROUP BY "employeeId"
      ), t AS (
        SELECT "employeeId" AS eid,
               count(*) AS due,
               count(*) FILTER (WHERE "doneAt" IS NOT NULL AND "doneAt" <= "dueAt") AS on_time
        FROM tasks
        WHERE "organizationId" = $1 AND "dueAt" >= $2 AND "dueAt" < LEAST($3::timestamptz, now())
        GROUP BY "employeeId"
      )
      SELECT emp.id AS "employeeId",
             coalesce(d.revenue, 0) AS revenue, coalesce(d.won, 0) AS "dealsWon", coalesce(d.lost, 0) AS "dealsLost",
             coalesce(a.meetings, 0) AS meetings, coalesce(a.calls, 0) AS calls,
             CASE WHEN coalesce(t.due, 0) = 0 THEN NULL ELSE 100.0 * t.on_time / t.due END AS "followUpRate",
             a.resp_hours AS "avgResponseHours"
      FROM emp
      LEFT JOIN d ON d.eid = emp.id
      LEFT JOIN a ON a.eid = emp.id
      LEFT JOIN t ON t.eid = emp.id
      `,
      [organizationId, range.from, range.to, employeeIds],
    );
    return rows.map((r) => ({
      employeeId: String(r.employeeId),
      revenue: num(r.revenue),
      dealsWon: num(r.dealsWon),
      dealsLost: num(r.dealsLost),
      meetings: num(r.meetings),
      calls: num(r.calls),
      followUpRate: round(numOrNull(r.followUpRate)),
      avgResponseHours: round(numOrNull(r.avgResponseHours), 2),
    }));
  }

  /** Open deals and open / overdue tasks per employee, right now. */
  async workload(organizationId: string, employeeIds: string[] | null = null) {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      SELECT e.id AS "employeeId",
             (SELECT count(*) FROM deals d WHERE d."ownerId" = e.id AND d.stage NOT IN ('WON', 'LOST')) AS "openDeals",
             count(t.id) FILTER (WHERE t."doneAt" IS NULL) AS "openTasks",
             count(t.id) FILTER (WHERE t."doneAt" IS NULL AND t."dueAt" < now()) AS "overdueTasks"
      FROM employees e
      LEFT JOIN tasks t ON t."employeeId" = e.id
      WHERE e."organizationId" = $1 AND ($2::uuid[] IS NULL OR e.id = ANY($2::uuid[]))
      GROUP BY e.id
      `,
      [organizationId, employeeIds],
    );
    return new Map(
      rows.map((r) => {
        const w = {
          openDeals: num(r.openDeals),
          openTasks: num(r.openTasks),
          overdueTasks: num(r.overdueTasks),
        };
        return [String(r.employeeId), { ...w, level: workloadLevel(w) }];
      }),
    );
  }

  score(agg: Aggregate, range: Range, standards: StandardsDto): ScoreResult {
    return computeScore(
      {
        revenue: agg.revenue,
        months: monthsBetween(range.from, range.to),
        followUpRate: agg.followUpRate,
        avgResponseHours: agg.avgResponseHours,
      },
      standards,
    );
  }

  /** Every month in the range, zero-filled. */
  async monthly(
    organizationId: string,
    employeeId: string,
    range: Range,
    monthlyTarget: number,
  ): Promise<MonthlyPointDto[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      WITH months AS (
        SELECT generate_series(date_trunc('month', $3::timestamptz),
                               date_trunc('month', $4::timestamptz - interval '1 second'),
                               interval '1 month') AS m
      ), d AS (
        SELECT date_trunc('month', "closedAt") AS m, sum(value) AS revenue, count(*) AS won
        FROM deals
        WHERE "organizationId" = $1 AND "ownerId" = $2 AND stage = 'WON' AND "closedAt" >= $3 AND "closedAt" < $4
        GROUP BY 1
      ), a AS (
        SELECT date_trunc('month', "occurredAt") AS m, count(*) AS n
        FROM activities
        WHERE "organizationId" = $1 AND "employeeId" = $2 AND "occurredAt" >= $3 AND "occurredAt" < $4
        GROUP BY 1
      )
      SELECT to_char(months.m, 'YYYY-MM') AS month,
             coalesce(d.revenue, 0) AS revenue, coalesce(d.won, 0) AS "dealsWon", coalesce(a.n, 0) AS activities
      FROM months
      LEFT JOIN d ON d.m = months.m
      LEFT JOIN a ON a.m = months.m
      ORDER BY months.m
      `,
      [organizationId, employeeId, range.from, range.to],
    );
    return rows.map((r) => ({
      month: String(r.month),
      revenue: num(r.revenue),
      dealsWon: num(r.dealsWon),
      activities: num(r.activities),
      target: monthlyTarget,
    }));
  }

  async recentActivities(
    organizationId: string,
    employeeId: string,
    range: Range,
    limit = 10,
  ): Promise<RecentActivityDto[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      SELECT a.id, a.type, a."occurredAt", a.outcome, a."durationSec", c.name AS "contactName", d.title AS "dealTitle"
      FROM activities a
      LEFT JOIN contacts c ON c.id = a."contactId"
      LEFT JOIN deals d ON d.id = a."dealId"
      WHERE a."organizationId" = $1 AND a."employeeId" = $2 AND a."occurredAt" >= $3 AND a."occurredAt" < $4
      ORDER BY a."occurredAt" DESC
      LIMIT $5
      `,
      [organizationId, employeeId, range.from, range.to, limit],
    );
    return rows.map((r) => ({
      id: String(r.id),
      type: r.type as RecentActivityDto['type'],
      occurredAt: r.occurredAt as Date,
      outcome: String(r.outcome),
      durationSec: num(r.durationSec),
      contactName: (r.contactName as string | null) ?? null,
      dealTitle: (r.dealTitle as string | null) ?? null,
    }));
  }

  /** Deals active in the range: created in it, or closed in it. All six stages are always returned. */
  async dealsByStage(
    organizationId: string,
    employeeId: string,
    range: Range,
  ): Promise<StageCountDto[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      SELECT s.stage, count(d.id) AS count, coalesce(sum(d.value), 0) AS value
      FROM unnest(enum_range(NULL::deal_stage)) AS s(stage)
      LEFT JOIN deals d ON d.stage = s.stage AND d."organizationId" = $1 AND d."ownerId" = $2
        AND (d."createdAt" >= $3 AND d."createdAt" < $4 OR d."closedAt" >= $3 AND d."closedAt" < $4)
      GROUP BY s.stage
      ORDER BY s.stage
      `,
      [organizationId, employeeId, range.from, range.to],
    );
    return rows.map((r) => ({
      stage: r.stage as DealStage,
      count: num(r.count),
      value: num(r.value),
    }));
  }

  async timelineDeals(
    organizationId: string,
    employeeId: string,
    range: Range,
    limit = 20,
  ): Promise<TimelineDealDto[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `
      SELECT d.id, d.title, d.stage, d.value, c.name AS "companyName", d."createdAt", d."closedAt"
      FROM deals d JOIN companies c ON c.id = d."companyId"
      WHERE d."organizationId" = $1 AND d."ownerId" = $2
        AND (d."createdAt" >= $3 AND d."createdAt" < $4 OR d."closedAt" >= $3 AND d."closedAt" < $4)
      ORDER BY coalesce(d."closedAt", d."createdAt") DESC
      LIMIT $5
      `,
      [organizationId, employeeId, range.from, range.to, limit],
    );
    return rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      stage: r.stage as DealStage,
      value: num(r.value),
      companyName: String(r.companyName),
      createdAt: r.createdAt as Date,
      closedAt: (r.closedAt as Date | null) ?? null,
    }));
  }

  async employeeMetrics(
    organizationId: string,
    employee: EmployeeMetricsDto['employee'],
    range: Range,
    standards: StandardsDto,
  ): Promise<EmployeeMetricsDto> {
    const [[agg], monthly, recentActivities, dealsByStage, deals] = await Promise.all([
      this.aggregate(organizationId, range, [employee.id]),
      this.monthly(organizationId, employee.id, range, standards.revenueTargetPerMonth),
      this.recentActivities(organizationId, employee.id, range),
      this.dealsByStage(organizationId, employee.id, range),
      this.timelineDeals(organizationId, employee.id, range),
    ]);
    const a = agg ?? {
      employeeId: employee.id,
      revenue: 0,
      dealsWon: 0,
      dealsLost: 0,
      meetings: 0,
      calls: 0,
      followUpRate: null,
      avgResponseHours: null,
    };
    const { score, ratios } = this.score(a, range, standards);
    return {
      employee,
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      revenue: a.revenue,
      dealsWon: a.dealsWon,
      meetings: a.meetings,
      calls: a.calls,
      followUpRate: a.followUpRate,
      avgResponseHours: a.avgResponseHours,
      score,
      ratios,
      monthly,
      recentActivities,
      dealsByStage,
      deals,
    };
  }
}
