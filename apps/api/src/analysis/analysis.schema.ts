import { z } from 'zod';

/** The JSON contract the analyst must return. Validated on every response. */
export const analysisResultSchema = z.object({
  verdict: z.enum(['on_standard', 'close', 'below']),
  score: z.number().min(0).max(100),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  trend: z.enum(['improving', 'stable', 'declining']),
  trend_evidence: z.string(),
  recommended_actions: z.array(
    z.object({
      action: z.string(),
      metric: z.string(),
      target: z.string(),
      timeframe_days: z.number().int().min(1).max(365),
    }),
  ),
  confidence: z.enum(['low', 'medium', 'high']),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;

/** "Every claim must cite a number": strengths, gaps, evidence and targets must each contain a digit. */
export function citesNumbers(r: AnalysisResult): boolean {
  const hasDigit = (s: string) => /\d/.test(s);
  return (
    [...r.strengths, ...r.gaps, r.trend_evidence].every(hasDigit) &&
    r.recommended_actions.every((a) => hasDigit(a.target))
  );
}

export const SYSTEM_PROMPT = `You are a performance analyst for a sales organisation. Use ONLY the data
provided. Compare the employee to the CEO's standards, the previous period, and
the team average. Every claim must cite a number from the data. Do not infer
personality, motivation, health, or anything outside the metrics. If data is
thin, say so and lower confidence. Return JSON:
{ "verdict": "on_standard|close|below", "score": number,
  "strengths": string[], "gaps": string[],
  "trend": "improving|stable|declining", "trend_evidence": string,
  "recommended_actions": [{ "action": string, "metric": string,
    "target": string, "timeframe_days": number }],
  "confidence": "low|medium|high" }`;
