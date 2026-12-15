import type { Permission, Scope } from '@officeview/shared';
import { Role } from '../database/entities';

/** What the JWT strategy puts on request.user (access is re-read from the DB on every request). */
export interface AuthUser {
  userId: string;
  organizationId: string;
  role: Role;
  employeeId: string | null;
  departmentId: string | null;
  scope: Scope;
  permissions: Permission[];
}
