import type { AnalysisInput } from './analysis.service';
import { AnalysisResult } from './analysis.schema';

const pct = (n: number) => `${Math.round(n)}%`;
const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/**
 * Deterministic, rule-based analyst used when ANTHROPIC_API_KEY is not set (dev, CI, e2e).
 * Same output contract as the AI path, and every sentence cites a number.
 */
export function offlineAnalysis(i: AnalysisInput): AnalysisResult {
  const { current: c, previous: p, team: t, standards: s, months } = i;
  const revTarget = s.revenueTargetPerMonth * months;
  const strengths: string[] = [];
  const gaps: string[] = [];

  if (c.revenue >= revTarget)
    strengths.push(
      `Revenue ${money(c.revenue)} met the ${money(revTarget)} target for the period.`,
    );
  else
    gaps.push(
      `Revenue ${money(c.revenue)} is ${pct((c.revenue / Math.max(revTarget, 1)) * 100)} of the ${money(revTarget)} target.`,
    );

  if (c.followUpRate !== null) {
    if (c.followUpRate >= s.minFollowUpRate)
      strengths.push(
        `Follow-up rate ${pct(c.followUpRate)} meets the ${pct(s.minFollowUpRate)} minimum.`,
      );
    else
      gaps.push(
        `Follow-up rate ${pct(c.followUpRate)} is below the ${pct(s.minFollowUpRate)} minimum.`,
      );
  }
  if (c.avgResponseHours !== null) {
    if (c.avgResponseHours <= s.maxResponseHours)
      strengths.push(
        `Average response ${c.avgResponseHours.toFixed(1)}h is within the ${s.maxResponseHours}h maximum.`,
      );
    else
      gaps.push(
        `Average response ${c.avgResponseHours.toFixed(1)}h exceeds the ${s.maxResponseHours}h maximum.`,
      );
  }
  if (c.dealsWon > t.dealsWon)
    strengths.push(`${c.dealsWon} deals won vs a team average of ${t.dealsWon.toFixed(1)}.`);
  else if (c.dealsWon < t.dealsWon)
    gaps.push(`${c.dealsWon} deals won vs a team average of ${t.dealsWon.toFixed(1)}.`);

  const delta = i.score - i.previousScore;
  const trend = delta >= 5 ? 'improving' : delta <= -5 ? 'declining' : 'stable';
  const verdict = i.score >= 85 ? 'on_standard' : i.score >= 65 ? 'close' : 'below';

  const actions: AnalysisResult['recommended_actions'] = [];
  if (c.revenue < revTarget)
    actions.push({
      action: 'Advance late-stage deals to close',
      metric: 'revenue',
      target: `${money(s.revenueTargetPerMonth)} per month`,
      timeframe_days: 30,
    });
  if (c.followUpRate !== null && c.followUpRate < s.minFollowUpRate)
    actions.push({
      action: 'Complete follow-up tasks by their due date',
      metric: 'followUpRate',
      target: `>= ${pct(s.minFollowUpRate)}`,
      timeframe_days: 30,
    });
  if (c.avgResponseHours !== null && c.avgResponseHours > s.maxResponseHours)
    actions.push({
      action: 'Reply to inbound contacts faster',
      metric: 'avgResponseHours',
      target: `<= ${s.maxResponseHours}h average`,
      timeframe_days: 14,
    });
  if (!actions.length)
    actions.push({
      action: 'Maintain current activity level',
      metric: 'score',
      target: `score >= ${Math.max(85, i.score)}`,
      timeframe_days: 30,
    });

  const activityCount = c.calls + c.meetings;
  return {
    verdict,
    score: i.score,
    strengths,
    gaps,
    trend,
    trend_evidence: `Score ${i.score} this period vs ${i.previousScore} in the previous period (revenue ${money(c.revenue)} vs ${money(p.revenue)}).`,
    recommended_actions: actions,
    confidence: activityCount < 10 ? 'low' : activityCount < 40 ? 'medium' : 'high',
  };
}
