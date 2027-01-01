import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  IsUrl,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ActivityType, DealStage } from '../database/entities';
import { IsOmittable } from '../common/decorators';

export class PageQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(500) limit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) offset?: number;
  /** Case-insensitive text search on the main name/title field. */
  @IsOptional() @IsString() @MaxLength(100) q?: string;
}

export class DealQueryDto extends PageQueryDto {
  @IsOptional() @IsEnum(DealStage) stage?: DealStage;
  @IsOptional() @IsUUID() ownerId?: string;
  @IsOptional() @IsUUID() companyId?: string;
}

export class ContactQueryDto extends PageQueryDto {
  @IsOptional() @IsUUID() companyId?: string;
}

export class OwnerQueryDto extends PageQueryDto {
  @IsOptional() @IsUUID() employeeId?: string;
}

export class CreateCompanyDto {
  @IsString() @MaxLength(200) name: string;
  @IsString() @MaxLength(100) industry: string;
  @IsOptional() @IsUrl() website?: string | null;
}
export class UpdateCompanyDto extends PartialType(CreateCompanyDto, {
  skipNullProperties: false,
}) {}

export class CreateContactDto {
  @IsUUID() companyId: string;
  @IsString() @MaxLength(200) name: string;
  @IsEmail() email: string;
  @IsOptional() @IsString() @MaxLength(50) phone?: string | null;
  @IsOptional() @IsDateString() lastContactedAt?: string | null;
}
export class UpdateContactDto extends PartialType(CreateContactDto, {
  skipNullProperties: false,
}) {}

export class CreateDealDto {
  @IsUUID() companyId: string;
  /** Defaults to the caller. EMPLOYEEs can only own their own deals. */
  @IsOmittable() @IsUUID() ownerId?: string;
  @IsString() @MaxLength(200) title: string;
  @IsOmittable() @IsEnum(DealStage) stage?: DealStage;
  @IsNumber() @Min(0) value: number;
}
export class UpdateDealDto extends PartialType(CreateDealDto, { skipNullProperties: false }) {}

export class CreateActivityDto {
  @IsOmittable() @IsUUID() employeeId?: string;
  @IsOptional() @IsUUID() dealId?: string | null;
  @IsOptional() @IsUUID() contactId?: string | null;
  @IsEnum(ActivityType) type: ActivityType;
  @IsDateString() occurredAt: string;
  @IsOmittable() @IsInt() @Min(0) durationSec?: number;
  @IsOmittable() @IsString() @MaxLength(500) outcome?: string;
  @IsOptional() @IsInt() @Min(0) responseTimeMinutes?: number | null;
}
export class UpdateActivityDto extends PartialType(CreateActivityDto, {
  skipNullProperties: false,
}) {}

export class CreateTaskDto {
  @IsOmittable() @IsUUID() employeeId?: string;
  @IsOptional() @IsUUID() dealId?: string | null;
  @IsString() @MaxLength(200) title: string;
  @IsDateString() dueAt: string;
  @IsOptional() @IsDateString() doneAt?: string | null;
  /** Checker who verifies the work once it is done (optional; not the assignee). */
  @IsOptional() @IsUUID() checkerId?: string | null;
}
export class UpdateTaskDto extends PartialType(CreateTaskDto, { skipNullProperties: false }) {}

export class ReviewTaskDto {
  /** true = approve, false = send back to the assignee */
  @IsBoolean() approve: boolean;
}
