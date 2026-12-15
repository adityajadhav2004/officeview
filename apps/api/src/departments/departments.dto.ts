import {
  IsBoolean,
  IsHexColor,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { PartialType } from '@nestjs/swagger';

export class DepartmentDto {
  id: string;
  name: string;
  color: string;
  tracksRevenue: boolean;
  position: number;
  /** People in the department (all of them, regardless of the caller's scope). */
  headcount: number;
}

export class CreateDepartmentDto {
  @IsString() @MaxLength(60) name: string;
  @IsOptional() @IsHexColor() color?: string;
  /** Sales-style departments are scored on revenue; others on follow-up + response only. */
  @IsOptional() @IsBoolean() tracksRevenue?: boolean;
  @IsOptional() @IsInt() @Min(0) position?: number;
}
export class UpdateDepartmentDto extends PartialType(CreateDepartmentDto) {}
