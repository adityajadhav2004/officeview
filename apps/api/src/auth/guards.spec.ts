import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './guards';
import { Role } from '../database/entities';
import { AccessService } from '../access/access.service';
import { EmployeeAccessGuard } from '../access/employee-access.guard';

const ctx = (user: unknown, params: Record<string, string> = {}) =>
  ({
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user, params }) }),
  }) as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const reflector = new Reflector();
  const guard = new RolesGuard(reflector);

  it('allows routes without @Roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
    expect(guard.canActivate(ctx({ role: Role.EMPLOYEE }))).toBe(true);
  });

  it('allows a matching role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.CEO]);
    expect(guard.canActivate(ctx({ role: Role.CEO }))).toBe(true);
  });

  it('throws 403 for other roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.CEO]);
    expect(() => guard.canActivate(ctx({ role: Role.MANAGER }))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx(undefined))).toThrow(ForbiddenException);
  });
});

describe('AccessService + EmployeeAccessGuard', () => {
  const ORG = 'org-1';
  const MANAGER = '11111111-1111-1111-1111-111111111111';
  const REPORT = '22222222-2222-2222-2222-222222222222';
  const OTHER = '33333333-3333-3333-3333-333333333333';
  const employees = [
    { id: MANAGER, organizationId: ORG, managerId: null },
    { id: REPORT, organizationId: ORG, managerId: MANAGER },
    { id: OTHER, organizationId: ORG, managerId: null },
  ];
  type Where = { id?: string; organizationId?: string; managerId?: string };
  const repo = {
    exists: jest.fn(async ({ where }: { where: Where }) =>
      employees.some((e) => e.id === where.id && e.organizationId === where.organizationId),
    ),
    find: jest.fn(async ({ where }: { where: Where }) =>
      employees.filter(
        (e) => e.organizationId === where.organizationId && e.managerId === where.managerId,
      ),
    ),
  };
  // Repository is only used through exists/find here.
  const access = new AccessService(repo as never);
  const guard = new EmployeeAccessGuard(access);
  const SCOPE = {
    [Role.CEO]: 'ALL',
    [Role.ADMIN]: 'ALL',
    [Role.MANAGER]: 'TEAM',
    [Role.EMPLOYEE]: 'OWN',
  } as const;
  const user = (role: Role, employeeId: string | null) => ({
    userId: 'u',
    organizationId: ORG,
    role,
    employeeId,
    departmentId: null,
    scope: SCOPE[role],
    permissions: [],
  });

  it('CEO sees everyone', async () => {
    expect(await access.visibleEmployeeIds(user(Role.CEO, null))).toBeNull();
    await expect(guard.canActivate(ctx(user(Role.CEO, null), { id: OTHER }))).resolves.toBe(true);
  });

  it('MANAGER sees self and reports only', async () => {
    expect(await access.visibleEmployeeIds(user(Role.MANAGER, MANAGER))).toEqual([MANAGER, REPORT]);
    await expect(guard.canActivate(ctx(user(Role.MANAGER, MANAGER), { id: REPORT }))).resolves.toBe(
      true,
    );
    await expect(
      guard.canActivate(ctx(user(Role.MANAGER, MANAGER), { id: OTHER })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('EMPLOYEE sees only self (403 otherwise)', async () => {
    await expect(guard.canActivate(ctx(user(Role.EMPLOYEE, REPORT), { id: REPORT }))).resolves.toBe(
      true,
    );
    await expect(
      guard.canActivate(ctx(user(Role.EMPLOYEE, REPORT), { id: MANAGER })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('404s for unknown or malformed ids', async () => {
    await expect(
      guard.canActivate(ctx(user(Role.CEO, null), { id: '44444444-4444-4444-4444-444444444444' })),
    ).rejects.toThrow('Employee not found');
    await expect(guard.canActivate(ctx(user(Role.CEO, null), { id: 'nope' }))).rejects.toThrow(
      'Employee not found',
    );
  });
});
