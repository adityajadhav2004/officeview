import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { PERMISSION_KEYS, SCOPES, type Permission, type Scope } from '@officeview/shared';
import { Role } from '../database/entities';
import { IsOmittable } from '../common/decorators';

export class UserAccessDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  /** Per-user override, null = role default. */
  @ApiProperty({ enum: SCOPES, nullable: true }) scope: Scope | null;
  /** Per-user override, null = role default. */
  @ApiProperty({ enum: PERMISSION_KEYS, isArray: true, nullable: true }) permissions:
    Permission[] | null;
  @ApiProperty({ enum: SCOPES }) effectiveScope: Scope;
  @ApiProperty({ enum: PERMISSION_KEYS, isArray: true }) effectivePermissions: Permission[];
  employeeId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  title: string | null;
  team: string | null;
  createdAt: Date;
  disabled: boolean;
}

export class CreateUserDto {
  @IsString() @MinLength(2) @MaxLength(80) name: string;
  @IsEmail() email: string;
  /** Initial password (share it securely; the user can't change it yet in this version). */
  @IsString() @MinLength(8) @MaxLength(100) password: string;
  @IsEnum(Role) role: Role;
  @IsOptional() @IsUUID() departmentId?: string;
  @IsOptional() @IsString() @MaxLength(80) title?: string;
  @IsOptional() @IsString() @MaxLength(60) team?: string;
  @IsOptional() @IsUUID() managerId?: string;
  @ApiProperty({ enum: SCOPES, required: false, nullable: true })
  @IsOptional()
  @IsIn(SCOPES)
  scope?: Scope | null;
  @ApiProperty({ enum: PERMISSION_KEYS, isArray: true, required: false, nullable: true })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(PERMISSION_KEYS, { each: true })
  permissions?: Permission[] | null;
}

/** Every field optional. scope / permissions: send null to go back to the role default. */
export class UpdateUserDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsEnum(Role) role?: Role;
  /** true = the person can no longer sign in */
  @IsOmittable() @IsBoolean() disabled?: boolean;
  @ApiProperty({ enum: SCOPES, required: false, nullable: true })
  @ValidateIf((_, v) => v !== null)
  @IsOptional()
  @IsIn(SCOPES)
  scope?: Scope | null;
  @ApiProperty({ enum: PERMISSION_KEYS, isArray: true, required: false, nullable: true })
  @ValidateIf((_, v) => v !== null)
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(PERMISSION_KEYS, { each: true })
  @Transform(({ value }) => value)
  permissions?: Permission[] | null;
  @ValidateIf((_, v) => v !== null) @IsOptional() @IsUUID() departmentId?: string | null;
  @IsOptional() @IsString() @MaxLength(80) title?: string;
  @IsOptional() @IsString() @MaxLength(60) team?: string;
}
