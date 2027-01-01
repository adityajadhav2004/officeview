import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { effectiveAccess, type RoleKey, type Scope } from '@officeview/shared';
import { Env } from '../config/env';
import { AuthUser } from '../common/auth-user';
import { Role } from '../database/entities';
import { JwtPayload } from './auth.service';

/**
 * Verifies the access token, then loads the user's CURRENT role / scope / permissions / department,
 * so changes made on the Access page apply on the next request instead of when the token expires.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService<Env, true>,
    @InjectDataSource() private readonly db: DataSource,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.get('JWT_ACCESS_SECRET'),
    });
  }

  async validate(p: JwtPayload): Promise<AuthUser> {
    if (p.typ !== 'access') throw new UnauthorizedException();
    const [row] = (await this.db.query(
      `SELECT u.role, u.scope, u.permissions, u."organizationId", e.id AS "employeeId", e."departmentId"
       FROM users u LEFT JOIN employees e ON e."userId" = u.id WHERE u.id = $1 AND NOT u.disabled`,
      [p.sub],
    )) as {
      role: Role;
      scope: Scope | null;
      permissions: string[] | null;
      organizationId: string;
      employeeId: string | null;
      departmentId: string | null;
    }[];
    if (!row) throw new UnauthorizedException('User no longer has access');
    const access = effectiveAccess({
      role: row.role as RoleKey,
      scope: row.scope,
      permissions: row.permissions,
    });
    return {
      userId: p.sub,
      organizationId: row.organizationId,
      role: row.role,
      employeeId: row.employeeId,
      departmentId: row.departmentId,
      scope: access.scope,
      permissions: access.permissions,
    };
  }
}
