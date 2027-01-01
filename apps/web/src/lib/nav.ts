import {
  Activity,
  Boxes,
  Building2,
  CircleCheckBig,
  Gauge,
  KanbanSquare,
  KeyRound,
  ShieldCheck,
  Users,
} from '@lucide/vue';
import type { Component } from 'vue';
import type { Permission } from '@officeview/shared';

export interface NavItem {
  to: string;
  label: string;
  icon: Component;
  /** hidden unless the user has this permission */
  permission?: Permission;
  /** hidden for accounts without an employee record (they have no numbers of their own) */
  employeeOnly?: boolean;
}

export const NAV: NavItem[] = [
  { to: '/office', label: 'Office', icon: Boxes, permission: 'office.view' },
  { to: '/crm/deals', label: 'Deals', icon: KanbanSquare },
  { to: '/crm/contacts', label: 'Contacts', icon: Users },
  { to: '/crm/companies', label: 'Companies', icon: Building2 },
  { to: '/crm/activities', label: 'Activity', icon: Activity },
  { to: '/crm/tasks', label: 'Tasks', icon: CircleCheckBig },
  { to: '/me', label: 'My dashboard', icon: Gauge, employeeOnly: true },
  { to: '/audit', label: 'Audit log', icon: ShieldCheck, permission: 'audit.view' },
  { to: '/settings/access', label: 'Access', icon: KeyRound, permission: 'users.manage' },
];
export const navFor = (can: (p: Permission) => boolean, isEmployee: boolean) =>
  NAV.filter((n) => (!n.permission || can(n.permission)) && (!n.employeeOnly || isEmployee));
