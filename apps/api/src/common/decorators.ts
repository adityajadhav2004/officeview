import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { ValidateIf } from 'class-validator';
import type { Permission } from '@officeview/shared';
import { AuthUser } from './auth-user';

export const IS_PUBLIC = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC, true);

export const PERMISSION = 'permission';
/** Route needs this permission (role default or per-user override, see @officeview/shared). */
export const RequirePermission = (p: Permission) => SetMetadata(PERMISSION, p);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser =>
    ctx.switchToHttp().getRequest<{ user: AuthUser }>().user,
);

/** May be left out, but not sent as null (unlike @IsOptional). */
export const IsOmittable = () => ValidateIf((_, v) => v !== undefined);
