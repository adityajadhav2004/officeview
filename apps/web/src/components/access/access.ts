import { Building, Globe, User, Users } from '@lucide/vue';
import type { RoleKey, Scope } from '@officeview/shared';

export const ROLE_LABEL: Record<RoleKey, string> = {
  CEO: 'CEO',
  ADMIN: 'Admin (IT head)',
  MANAGER: 'Manager / head',
  EMPLOYEE: 'Employee',
};

export const SCOPE_META: Record<Scope, { label: string; description: string; icon: typeof User }> =
  {
    OWN: {
      label: 'Only themselves',
      description: 'Their own dashboard, deals and tasks',
      icon: User,
    },
    TEAM: { label: 'Their team', description: 'Themselves + their direct reports', icon: Users },
    DEPARTMENT: {
      label: 'Their department',
      description: 'Everyone in their department',
      icon: Building,
    },
    ALL: { label: 'Whole company', description: 'Every department and office', icon: Globe },
  };
