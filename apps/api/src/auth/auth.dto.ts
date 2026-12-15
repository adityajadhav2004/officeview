import { ApiProperty } from '@nestjs/swagger';
import { PERMISSION_KEYS, SCOPES, type Permission, type Scope } from '@officeview/shared';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { Role } from '../database/entities';

export class LoginDto {
  @IsEmail() email: string;
  @IsString() @MinLength(6) password: string;
}

export class RefreshDto {
  @IsString() refreshToken: string;
}

export class MeDto {
  id: string;
  email: string;
  name: string;
  role: Role;
  organizationId: string;
  employeeId: string | null;
  departmentId: string | null;
  /** Effective view scope (role default or per-user override). */
  @ApiProperty({ enum: SCOPES }) scope: Scope;
  /** Effective permissions. */
  @ApiProperty({ enum: PERMISSION_KEYS, isArray: true }) permissions: Permission[];
}

export class TokensDto {
  accessToken: string;
  refreshToken: string;
  user: MeDto;
}
