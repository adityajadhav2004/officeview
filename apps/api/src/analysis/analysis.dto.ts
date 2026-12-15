import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class AnalysisRequestDto {
  @IsDateString() from: string;
  @IsDateString() to: string;
}

export class RecommendedActionDto {
  action: string;
  metric: string;
  target: string;
  timeframe_days: number;
}

export class AnalysisResultDto {
  @ApiProperty({ enum: ['on_standard', 'close', 'below'] }) verdict:
    'on_standard' | 'close' | 'below';
  score: number;
  strengths: string[];
  gaps: string[];
  @ApiProperty({ enum: ['improving', 'stable', 'declining'] }) trend:
    'improving' | 'stable' | 'declining';
  trend_evidence: string;
  recommended_actions: RecommendedActionDto[];
  @ApiProperty({ enum: ['low', 'medium', 'high'] }) confidence: 'low' | 'medium' | 'high';
}

export class AnalysisReportDto {
  id: string;
  employeeId: string;
  periodStart: Date;
  periodEnd: Date;
  standardsHash: string;
  /** Rule-based score from the metrics (source of truth); the analyst's score is in result.score. */
  score: number;
  /** true when served from the cache for the same (employee, period, standards). */
  cached: boolean;
  /** "anthropic:<model>" or "offline" when no API key is configured. */
  source: string;
  result: AnalysisResultDto;
  createdAt: Date;
}
