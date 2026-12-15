import { Type } from 'class-transformer';
import { IsNumber, Max, Min, ValidateNested, IsOptional } from 'class-validator';

export class StandardWeightsDto {
  @IsNumber() @Min(0) @Max(1) revenue: number;
  @IsNumber() @Min(0) @Max(1) followUp: number;
  @IsNumber() @Min(0) @Max(1) response: number;
}

export class UpdateStandardsDto {
  /** Revenue each employee should close per month. */
  @IsNumber() @Min(0) @Max(10_000_000) revenueTargetPerMonth: number;
  /** Minimum % of follow-up tasks done on time (0-100). */
  @IsNumber() @Min(0) @Max(100) minFollowUpRate: number;
  /** Maximum average response time in hours. */
  @IsNumber() @Min(0.25) @Max(720) maxResponseHours: number;
  @IsOptional() @ValidateNested() @Type(() => StandardWeightsDto) weights?: StandardWeightsDto;
}

export class StandardsDto {
  revenueTargetPerMonth: number;
  minFollowUpRate: number;
  maxResponseHours: number;
  weights: StandardWeightsDto;
  /** Stable hash of the values; part of the AI analysis cache key. */
  hash: string;
}
