import { effectiveAccess, type RoleKey } from '@officeview/shared';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import bcrypt from 'bcryptjs';
import { Employee, User } from '../database/entities';
import { Env } from '../config/env';
import { MeDto, TokensDto } from './auth.dto';

export interface JwtPayload {
  sub: string;
  org: string;
  role: User['role'];
  emp: string | null;
  typ: 'access' | 'refresh';
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Employee) private readonly employees: Repository<Employee>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async login(email: string, password: string): Promise<TokensDto> {
    const user = await this.users
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.disabled'])
      .where('lower(u.email) = lower(:email)', { email })
      .getOne();
    if (!user || !(await bcrypt.compare(password, user.passwordHash)) || user.disabled) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.issue(user);
  }

  async refresh(token: string): Promise<TokensDto> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.typ !== 'refresh') throw new UnauthorizedException('Invalid refresh token');
    const user = await this.users.findOneBy({ id: payload.sub, disabled: false });
    if (!user) throw new UnauthorizedException('Invalid refresh token');
    return this.issue(user);
  }

  async me(userId: string): Promise<MeDto> {
    const user = await this.users.findOneByOrFail({ id: userId });
    return this.toMe(user, await this.employeeOf(user.id));
  }

  private async employeeOf(userId: string) {
    return this.employees.findOne({ where: { userId }, select: { id: true, departmentId: true } });
  }

  private async issue(user: User): Promise<TokensDto> {
    const employee = await this.employeeOf(user.id);
    const emp = employee?.id ?? null;
    const base = { sub: user.id, org: user.organizationId, role: user.role, emp };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync({ ...base, typ: 'access' } satisfies JwtPayload, {
        secret: this.config.get('JWT_ACCESS_SECRET'),
        // jsonwebtoken's ms-string type is a template literal; env gives a plain string.
        expiresIn: this.config.get('JWT_ACCESS_TTL') as never,
      }),
      this.jwt.signAsync({ ...base, typ: 'refresh' } satisfies JwtPayload, {
        secret: this.config.get('JWT_REFRESH_SECRET'),
        expiresIn: this.config.get('JWT_REFRESH_TTL') as never,
      }),
    ]);
    return { accessToken, refreshToken, user: this.toMe(user, employee) };
  }

  private toMe(user: User, employee: { id: string; departmentId: string | null } | null): MeDto {
    const access = effectiveAccess({
      role: user.role as RoleKey,
      scope: user.scope,
      permissions: user.permissions,
    });
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      employeeId: employee?.id ?? null,
      departmentId: employee?.departmentId ?? null,
      scope: access.scope,
      permissions: access.permissions,
    };
  }

  /** Verifies an access token (used by the socket gateway). */
  async verifyAccess(token: string): Promise<JwtPayload> {
    const p = await this.jwt.verifyAsync<JwtPayload>(token, {
      secret: this.config.get('JWT_ACCESS_SECRET'),
    });
    if (p.typ !== 'access') throw new UnauthorizedException();
    return p;
  }
}
