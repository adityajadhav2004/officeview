import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import bcrypt from 'bcryptjs';
import { effectiveAccess, type Permission, type RoleKey, type Scope } from '@officeview/shared';
import { Department, Desk, Employee, Role, User } from '../database/entities';
import { AuthUser } from '../common/auth-user';
import { AuditService } from '../audit/audit.service';
import { LiveGateway } from '../live/live.gateway';
import { CreateUserDto, UpdateUserDto, UserAccessDto } from './users.dto';

@Injectable()
export class UsersService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly audit: AuditService,
    private readonly live: LiveGateway,
  ) {}

  async list(organizationId: string, id?: string): Promise<UserAccessDto[]> {
    const rows: Record<string, unknown>[] = await this.db.query(
      `SELECT u.id, u.email, u.name, u.role, u.scope, u.permissions, u."createdAt", u.disabled,
              e.id AS "employeeId", e."departmentId", d.name AS "departmentName", e.title, e.team
       FROM users u
       LEFT JOIN employees e ON e."userId" = u.id
       LEFT JOIN departments d ON d.id = e."departmentId"
       WHERE u."organizationId" = $1 AND ($2::uuid IS NULL OR u.id = $2::uuid)
       ORDER BY u.role, u.name`,
      [organizationId, id ?? null],
    );
    return rows.map((r) => {
      const access = effectiveAccess({
        role: r.role as RoleKey,
        scope: r.scope as Scope | null,
        permissions: r.permissions as string[] | null,
      });
      return {
        id: String(r.id),
        email: String(r.email),
        name: String(r.name),
        role: r.role as Role,
        scope: (r.scope as Scope | null) ?? null,
        permissions: (r.permissions as Permission[] | null) ?? null,
        effectiveScope: access.scope,
        effectivePermissions: access.permissions,
        employeeId: (r.employeeId as string | null) ?? null,
        departmentId: (r.departmentId as string | null) ?? null,
        departmentName: (r.departmentName as string | null) ?? null,
        title: (r.title as string | null) ?? null,
        team: (r.team as string | null) ?? null,
        createdAt: r.createdAt as Date,
        disabled: Boolean(r.disabled),
      };
    });
  }

  /** Creates the login, plus an employee record (with a desk) unless the user is a CEO without a department. */
  async create(actor: AuthUser, dto: CreateUserDto): Promise<UserAccessDto> {
    const org = actor.organizationId;
    const id = await this.db.transaction(async (tx) => {
      if (await tx.getRepository(User).exists({ where: { email: dto.email.toLowerCase() } }))
        throw new ConflictException('Email already in use');
      if (
        dto.departmentId &&
        !(await tx
          .getRepository(Department)
          .exists({ where: { id: dto.departmentId, organizationId: org } }))
      )
        throw new BadRequestException('Department does not exist');
      const user = await tx.getRepository(User).save({
        organizationId: org,
        email: dto.email.toLowerCase(),
        name: dto.name,
        passwordHash: await bcrypt.hash(dto.password, 10),
        role: dto.role,
        scope: dto.scope ?? null,
        permissions: dto.permissions ?? null,
      });
      if (dto.role !== Role.CEO || dto.departmentId) {
        const inDept = dto.departmentId
          ? await tx.getRepository(Employee).count({ where: { departmentId: dto.departmentId } })
          : 0;
        const desk = await tx.getRepository(Desk).save({
          organizationId: org,
          x: (inDept % 3) * 2.6,
          z: Math.floor(inDept / 3) * 3.2,
          rotation: 0,
          room: dto.team ?? 'Main',
        });
        await tx.getRepository(Employee).save({
          organizationId: org,
          userId: user.id,
          departmentId: dto.departmentId ?? null,
          title: dto.title ?? (dto.role === Role.MANAGER ? 'Head of team' : 'Team member'),
          team: dto.team ?? 'Main',
          managerId: dto.managerId ?? null,
          deskId: desk.id,
        });
      }
      return user.id;
    });
    const [created] = await this.list(org, id);
    await this.audit.log(actor, `USER_CREATED:${created!.email}`, created!.employeeId);
    return created!;
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto): Promise<UserAccessDto> {
    const org = actor.organizationId;
    const [before] = await this.list(org, id);
    if (!before) throw new NotFoundException('User not found');

    const role = dto.role ?? before.role;
    const scope = dto.scope === undefined ? before.scope : dto.scope;
    const permissions = dto.permissions === undefined ? before.permissions : dto.permissions;
    if (
      actor.userId === id &&
      !effectiveAccess({ role: role as RoleKey, scope, permissions }).permissions.includes(
        'users.manage',
      )
    )
      throw new BadRequestException('You cannot remove your own users.manage permission');
    if (actor.userId === id && dto.disabled)
      throw new BadRequestException('You cannot disable your own account');

    await this.db.transaction(async (tx) => {
      await tx.getRepository(User).update(
        { id, organizationId: org },
        {
          role,
          scope,
          permissions,
          disabled: dto.disabled ?? before.disabled,
          ...(dto.name ? { name: dto.name } : {}),
        },
      );
      if (before.employeeId && (dto.departmentId !== undefined || dto.title || dto.team)) {
        if (
          dto.departmentId &&
          !(await tx
            .getRepository(Department)
            .exists({ where: { id: dto.departmentId, organizationId: org } }))
        )
          throw new BadRequestException('Department does not exist');
        await tx.getRepository(Employee).update(
          { id: before.employeeId },
          {
            ...(dto.departmentId !== undefined ? { departmentId: dto.departmentId } : {}),
            ...(dto.title ? { title: dto.title } : {}),
            ...(dto.team ? { team: dto.team } : {}),
          },
        );
      }
    });
    this.live.dropUser(id); // reconnects with the new access, or not at all
    await this.audit.log(actor, 'USER_ACCESS_CHANGED', before.employeeId);
    const [after] = await this.list(org, id);
    return after!;
  }
}
