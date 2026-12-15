/** Pure scoring. No I/O: everything it needs is passed in. */

export interface StandardsValues {
  revenueTargetPerMonth: number;
  /** percent, 0-100 */
  minFollowUpRate: number;
  maxResponseHours: number;
  weights: { revenue: number; followUp: number; response: number };
}

export interface ScoreInput {
  revenue: number;
  /** length of the period in months (fractional) */
  months: number;
  /** percent 0-100, null when no follow-ups were due */
  followUpRate: number | null;
  /** null when there was nothing to respond to */
  avgResponseHours: number | null;
}

export interface ScoreResult {
  score: number;
  ratios: { revenue: number; followUp: number; response: number };
}

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);

/** Average days per month, used to turn a date range into a fractional month count. */
export const DAYS_PER_MONTH = 365.25 / 12;

export function monthsBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 86_400_000 / DAYS_PER_MONTH;
}

/**
 * score = Σ weight_i × ratio_i / Σ weight_i, ratios capped at 100%.
 * - revenue:   revenue / (target per month × months)
 * - follow-up: rate / minimum                (no follow-ups due → 1)
 * - response:  maximum / average when slower (no responses     → 1)
 */
export function computeScore(input: ScoreInput, s: StandardsValues): ScoreResult {
  const revenueTarget = s.revenueTargetPerMonth * input.months;
  const ratios = {
    revenue: revenueTarget <= 0 ? 1 : clamp01(input.revenue / revenueTarget),
    followUp:
      input.followUpRate === null || s.minFollowUpRate <= 0
        ? 1
        : clamp01(input.followUpRate / s.minFollowUpRate),
    response:
      input.avgResponseHours === null || input.avgResponseHours <= s.maxResponseHours
        ? 1
        : clamp01(s.maxResponseHours / input.avgResponseHours),
  };
  const w = s.weights;
  const total = w.revenue + w.followUp + w.response;
  if (total <= 0) return { score: 0, ratios };
  const score =
    (w.revenue * ratios.revenue + w.followUp * ratios.followUp + w.response * ratios.response) /
    total;
  return { score: Math.round(score * 100), ratios };
}
