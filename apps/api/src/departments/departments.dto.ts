import { IsBoolean, IsHexColor, IsInt, IsString, MaxLength, Min } from 'class-validator';
import { PartialType } from '@nestjs/swagger';
import { IsOmittable } from '../common/decorators';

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
  @IsOmittable() @IsHexColor() color?: string;
  /** Sales-style departments are scored on revenue; others on follow-up + response only. */
  @IsOmittable() @IsBoolean() tracksRevenue?: boolean;
  @IsOmittable() @IsInt() @Min(0) position?: number;
}
export class UpdateDepartmentDto extends PartialType(CreateDepartmentDto, {
  skipNullProperties: false,
}) {}
