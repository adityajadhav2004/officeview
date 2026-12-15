import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { AnalysisReport } from '../database/entities';
import { AuthUser } from '../common/auth-user';
import { Env } from '../config/env';
import { previousRange, Range } from '../common/range.dto';
import { Aggregate, MetricsService } from '../metrics/metrics.service';
import { monthsBetween } from '../metrics/score';
import { StandardsService, standardsFor } from '../standards/standards.service';
import { StandardsDto } from '../standards/standards.dto';
import { AuditService } from '../audit/audit.service';
import { EmployeesService } from '../employees/employees.service';
import {
  AnalysisResult,
  analysisResultSchema,
  citesNumbers,
  SYSTEM_PROMPT,
} from './analysis.schema';
import { AnalysisReportDto } from './analysis.dto';
import { offlineAnalysis } from './offline-analyst';

export interface AnalysisInput {
  employee: { name: string; title: string; team: string };
  period: { from: string; to: string };
  months: number;
  standards: Omit<StandardsDto, 'hash'>;
  current: Omit<Aggregate, 'employeeId'>;
  previous: Omit<Aggregate, 'employeeId'>;
  team: {
    revenue: number;
    dealsWon: number;
    meetings: number;
    calls: number;
    followUpRate: number | null;
    avgResponseHours: number | null;
  };
  score: number;
  previousScore: number;
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const avgOrNull = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? Math.round(avg(v) * 10) / 10 : null;
};
const strip = ({ employeeId: _, ...rest }: Aggregate) => rest;

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);
  private readonly client: Anthropic | null;

  constructor(
    @InjectRepository(AnalysisReport) private readonly reports: Repository<AnalysisReport>,
    private readonly metrics: MetricsService,
    private readonly standards: StandardsService,
    private readonly audit: AuditService,
    private readonly employees: EmployeesService,
    private readonly config: ConfigService<Env, true>,
  ) {
    const key = config.get('ANTHROPIC_API_KEY');
    this.client = key ? new Anthropic({ apiKey: key }) : null;
  }

  async analyse(user: AuthUser, employeeId: string, range: Range): Promise<AnalysisReportDto> {
    // Viewing someone else's analysis is always audit-logged (cached or not).
    if (user.employeeId !== employeeId) await this.audit.log(user, 'VIEW_ANALYSIS', employeeId);

    const standards = await this.standards.get(user.organizationId);
    const cached = await this.reports.findOne({
      where: {
        organizationId: user.organizationId,
        employeeId,
        periodStart: range.from,
        periodEnd: range.to,
        standardsHash: standards.hash,
      },
      order: { createdAt: 'DESC' },
    });
    if (cached) return this.toDto(cached, true);

    const input = await this.gather(user.organizationId, employeeId, range, standards);
    const { result, source } = await this.run(input);
    const saved = await this.reports.save({
      organizationId: user.organizationId,
      employeeId,
      periodStart: range.from,
      periodEnd: range.to,
      standardsHash: standards.hash,
      score: input.score,
      result: { ...result, _source: source },
    });
    return this.toDto(saved, false);
  }

  /** Employee metrics for the range, the previous equal-length period, the standards, and the team average. */
  async gather(
    organizationId: string,
    employeeId: string,
    range: Range,
    standards: StandardsDto,
  ): Promise<AnalysisInput> {
    const prev = previousRange(range);
    const emp = await this.employees.summary(organizationId, employeeId);
    // Team average = the person's department (falls back to the whole org).
    const peers = await this.employees.peers(organizationId, emp.departmentId);
    const [team, before] = await Promise.all([
      this.metrics.aggregate(organizationId, range, peers),
      this.metrics.aggregate(organizationId, prev, [employeeId]),
    ]);
    const cur = team.find((a) => a.employeeId === employeeId)!;
    const previous = before[0]!;
    standards = standardsFor(standards, emp.tracksRevenue);
    const { hash: _, ...std } = standards;
    return {
      employee: { name: emp.name, title: emp.title, team: emp.team },
      period: {
        from: range.from.toISOString().slice(0, 10),
        to: range.to.toISOString().slice(0, 10),
      },
      months: Math.round(monthsBetween(range.from, range.to) * 10) / 10,
      standards: std,
      current: strip(cur),
      previous: strip(previous),
      team: {
        revenue: Math.round(avg(team.map((a) => a.revenue))),
        dealsWon: Math.round(avg(team.map((a) => a.dealsWon)) * 10) / 10,
        meetings: Math.round(avg(team.map((a) => a.meetings)) * 10) / 10,
        calls: Math.round(avg(team.map((a) => a.calls)) * 10) / 10,
        followUpRate: avgOrNull(team.map((a) => a.followUpRate)),
        avgResponseHours: avgOrNull(team.map((a) => a.avgResponseHours)),
      },
      score: this.metrics.score(cur, range, standards).score,
      previousScore: this.metrics.score(previous, prev, standards).score,
    };
  }

  private async run(input: AnalysisInput): Promise<{ result: AnalysisResult; source: string }> {
    if (!this.client) return { result: offlineAnalysis(input), source: 'offline' };
    const model = this.config.get('ANTHROPIC_MODEL');
    // One retry on invalid output (schema failure or a claim without a number).
    for (let attempt = 1; attempt <= 2; attempt++) {
      const result = await this.callModel(model, input, attempt > 1);
      if (result) return { result, source: `anthropic:${model}` };
      this.logger.warn(`Analysis attempt ${attempt} returned invalid output`);
    }
    throw new BadGatewayException('The analysis model returned invalid output twice');
  }

  private async callModel(
    model: string,
    input: AnalysisInput,
    isRetry: boolean,
  ): Promise<AnalysisResult | null> {
    const content =
      `Analyse this employee. Data (JSON):\n${JSON.stringify(input, null, 2)}` +
      (isRetry
        ? '\n\nYour previous answer was invalid. Return only JSON matching the schema, and cite a number in every strength, gap, trend_evidence and target.'
        : '');
    try {
      const res = await this.client!.beta.messages.parse({
        model,
        max_tokens: 16000,
        system: SYSTEM_PROMPT,
        output_config: { effort: 'medium', format: zodOutputFormat(analysisResultSchema) },
        // Server-side fallback: if the model declines, the API re-runs the request on a fallback model.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content }],
      });
      if (res.stop_reason === 'refusal') return null;
      const parsed = analysisResultSchema.safeParse(res.parsed_output);
      return parsed.success && citesNumbers(parsed.data) ? parsed.data : null;
    } catch (err) {
      if (err instanceof Anthropic.APIError) {
        this.logger.error(`Anthropic API error ${err.status}: ${err.message}`);
        throw new BadGatewayException('The analysis service is unavailable');
      }
      // Parse/validation errors from the SDK helper count as invalid output.
      this.logger.warn(`Analysis output failed to parse: ${String(err)}`);
      return null;
    }
  }

  private toDto(r: AnalysisReport, cached: boolean): AnalysisReportDto {
    const { _source, ...result } = r.result as AnalysisResult & { _source?: string };
    return {
      id: r.id,
      employeeId: r.employeeId,
      periodStart: r.periodStart,
      periodEnd: r.periodEnd,
      standardsHash: r.standardsHash,
      score: r.score,
      cached,
      source: _source ?? 'unknown',
      result,
      createdAt: r.createdAt,
    };
  }
}
