/** Constants and helpers shared by the API and the web app. API request/response types are NOT here: the web app generates them from Swagger. */

export const SCORE_THRESHOLDS = { green: 85, amber: 65 } as const;

export type ScoreBand = 'green' | 'amber' | 'red';

export function scoreBand(score: number): ScoreBand {
  if (score >= SCORE_THRESHOLDS.green) return 'green';
  if (score >= SCORE_THRESHOLDS.amber) return 'amber';
  return 'red';
}

export const LIVE_STATUSES = ['WORKING', 'ON_CALL', 'IDLE', 'DEAL_WON'] as const;
export type LiveStatus = (typeof LIVE_STATUSES)[number];

export const RANGE_PRESETS = ['3M', '6M', '1Y'] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

/** Returns an ISO date range (inclusive start, exclusive end = tomorrow) for a preset. */
export function rangeFromPreset(
  preset: RangePreset,
  now = new Date(),
): { from: string; to: string } {
  const months = preset === '3M' ? 3 : preset === '6M' ? 6 : 12;
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const start = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, now.getUTCDate() + 1),
  );
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

export const SOCKET_EVENTS = { status: 'employee:status', rescored: 'standards:updated' } as const;

// ---------- Access control (shared by API guards and web UI) ----------

export const ROLES = ['CEO', 'ADMIN', 'MANAGER', 'EMPLOYEE'] as const;
export type RoleKey = (typeof ROLES)[number];

/** How much of the company a user can see. */
export const SCOPES = ['OWN', 'TEAM', 'DEPARTMENT', 'ALL'] as const;
export type Scope = (typeof SCOPES)[number];

export const PERMISSIONS = {
  'office.view': 'See the 3D office and team performance',
  'analysis.run': 'Run AI performance analysis on people they can see',
  'standards.edit': 'Change performance standards (re-scores everyone)',
  'audit.view': 'Read the audit log',
  'users.manage': 'Create users and set their role, department, view and permissions',
  'departments.manage': 'Create and edit departments',
  'crm.delete': 'Delete companies and contacts (a company takes its deals with it)',
} as const;
export type Permission = keyof typeof PERMISSIONS;
export const PERMISSION_KEYS = Object.keys(PERMISSIONS) as Permission[];

/** Defaults per role. An admin can override scope and permissions per user. */
export const ROLE_DEFAULTS: Record<RoleKey, { scope: Scope; permissions: Permission[] }> = {
  CEO: {
    scope: 'ALL',
    permissions: ['office.view', 'analysis.run', 'standards.edit', 'audit.view', 'crm.delete'],
  },
  ADMIN: { scope: 'ALL', permissions: [...PERMISSION_KEYS] },
  MANAGER: { scope: 'TEAM', permissions: ['office.view', 'analysis.run'] },
  EMPLOYEE: { scope: 'OWN', permissions: [] },
};

/** Effective access = per-user override, else role default. */
export function effectiveAccess(user: {
  role: RoleKey;
  scope?: Scope | null;
  permissions?: string[] | null;
}) {
  const d = ROLE_DEFAULTS[user.role];
  return {
    scope: user.scope ?? d.scope,
    permissions: (user.permissions ?? d.permissions).filter(
      (p): p is Permission => p in PERMISSIONS,
    ),
  };
}
