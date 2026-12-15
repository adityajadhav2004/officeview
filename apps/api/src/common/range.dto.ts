import { IsDateString, IsOptional } from 'class-validator';
import { BadRequestException } from '@nestjs/common';
import { rangeFromPreset } from '@officeview/shared';

export class RangeQueryDto {
  /** Inclusive start date (YYYY-MM-DD). Defaults to 6 months ago. */
  @IsOptional() @IsDateString() from?: string;
  /** Exclusive end date (YYYY-MM-DD). Defaults to tomorrow. */
  @IsOptional() @IsDateString() to?: string;
}

export interface Range {
  from: Date;
  to: Date;
}

export function toRange(q: RangeQueryDto): Range {
  const def = rangeFromPreset('6M');
  const from = new Date(q.from ?? def.from);
  const to = new Date(q.to ?? def.to);
  if (!(from < to)) throw new BadRequestException('from must be before to');
  if (to.getTime() - from.getTime() > 1000 * 60 * 60 * 24 * 366 * 3)
    throw new BadRequestException('range too long (max 3 years)');
  return { from, to };
}

/** The equal-length period immediately before `r`. */
export function previousRange(r: Range): Range {
  const len = r.to.getTime() - r.from.getTime();
  return { from: new Date(r.from.getTime() - len), to: r.from };
}
