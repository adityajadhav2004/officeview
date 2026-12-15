import { Inject, Injectable } from '@nestjs/common';
import { CACHE_MANAGER, Cache } from '@nestjs/cache-manager';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'node:crypto';
import { MetricKey, Standard } from '../database/entities';
import { StandardsDto, UpdateStandardsDto } from './standards.dto';

export const DEFAULT_STANDARDS = {
  revenueTargetPerMonth: 50_000,
  minFollowUpRate: 80,
  maxResponseHours: 4,
  weights: { revenue: 0.5, followUp: 0.25, response: 0.25 },
};

@Injectable()
export class StandardsService {
  constructor(
    @InjectRepository(Standard) private readonly repo: Repository<Standard>,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  /** Cached per org; read on every office/metrics request. */
  async get(organizationId: string): Promise<StandardsDto> {
    const key = `standards:${organizationId}`;
    const hit = await this.cache.get<StandardsDto>(key);
    if (hit) return hit;
    const fresh = await this.load(organizationId);
    await this.cache.set(key, fresh);
    return fresh;
  }

  private async load(organizationId: string): Promise<StandardsDto> {
    const rows = await this.repo.findBy({ organizationId });
    const by = (k: MetricKey) => rows.find((r) => r.metricKey === k);
    const rev = by(MetricKey.REVENUE_TARGET);
    const fu = by(MetricKey.MIN_FOLLOWUP_RATE);
    const rt = by(MetricKey.MAX_RESPONSE_HOURS);
    const d = DEFAULT_STANDARDS;
    const values = {
      revenueTargetPerMonth: rev?.target ?? d.revenueTargetPerMonth,
      minFollowUpRate: fu?.target ?? d.minFollowUpRate,
      maxResponseHours: rt?.target ?? d.maxResponseHours,
      weights: {
        revenue: rev?.weight ?? d.weights.revenue,
        followUp: fu?.weight ?? d.weights.followUp,
        response: rt?.weight ?? d.weights.response,
      },
    };
    return { ...values, hash: hashStandards(values) };
  }

  async update(organizationId: string, dto: UpdateStandardsDto): Promise<StandardsDto> {
    const current = await this.get(organizationId);
    const w = dto.weights ?? current.weights;
    await this.repo.upsert(
      [
        {
          organizationId,
          metricKey: MetricKey.REVENUE_TARGET,
          target: dto.revenueTargetPerMonth,
          weight: w.revenue,
        },
        {
          organizationId,
          metricKey: MetricKey.MIN_FOLLOWUP_RATE,
          target: dto.minFollowUpRate,
          weight: w.followUp,
        },
        {
          organizationId,
          metricKey: MetricKey.MAX_RESPONSE_HOURS,
          target: dto.maxResponseHours,
          weight: w.response,
        },
      ],
      ['organizationId', 'metricKey'],
    );
    await this.cache.del(`standards:${organizationId}`);
    return this.get(organizationId);
  }
}

export function hashStandards(v: Omit<StandardsDto, 'hash'>): string {
  const canon = [
    v.revenueTargetPerMonth,
    v.minFollowUpRate,
    v.maxResponseHours,
    v.weights.revenue,
    v.weights.followUp,
    v.weights.response,
  ];
  return createHash('sha256')
    .update(canon.map((n) => Number(n).toFixed(4)).join('|'))
    .digest('hex')
    .slice(0, 16);
}

/** Standards as applied to one person: non-sales departments drop the revenue component (weights renormalise). */
export function standardsFor(s: StandardsDto, tracksRevenue: boolean): StandardsDto {
  return tracksRevenue ? s : { ...s, weights: { ...s.weights, revenue: 0 } };
}
