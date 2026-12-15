import 'reflect-metadata';
import bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { ActivityType, DealStage, MetricKey, Role } from './entities';
import { DEFAULT_STANDARDS } from '../standards/standards.service';

/**
 * Demo data: 1 org, 1 CEO, 3 departments (Sales 10, IT 5, Marketing 5), 80 companies,
 * 12 months of deals / activities / tasks. Deterministic (seeded PRNG).
 * Some reps improve over the year and some decline, so trends and AI analysis have something to say.
 *
 * WARNING: wipes all OfficeView tables first. Never run against production.
 */

let seed = 42;
const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
const between = (a: number, b: number) => a + rand() * (b - a);
const int = (a: number, b: number) => Math.floor(between(a, b + 1));
const DAY = 86_400_000;

const PASSWORD = 'password123';
const DEPARTMENTS = [
  // name, colour, scored on revenue?
  ['Sales', '#5b5bf0', true],
  ['IT', '#0f9f9a', false],
  ['Marketing', '#d9468f', false],
] as const;

/** The first person listed in a department/team is its head; everyone after reports to them. */
const PEOPLE = [
  // department, name, title, team, role, base skill (0.3-1.3), monthly trend (+ improving / - declining)
  ['Sales', 'Maya Patel', 'Head of Sales East', 'East', Role.MANAGER, 1.05, 0.0],
  ['Sales', 'Diego Alvarez', 'Head of Sales West', 'West', Role.MANAGER, 0.95, 0.01],
  ['Sales', 'Sam Chen', 'Account Executive', 'East', Role.EMPLOYEE, 0.55, 0.06],
  ['Sales', 'Priya Nair', 'Account Executive', 'East', Role.EMPLOYEE, 1.2, -0.05],
  ['Sales', 'Jonas Berg', 'Account Executive', 'East', Role.EMPLOYEE, 0.85, 0.0],
  ['Sales', 'Aisha Okafor', 'Senior AE', 'East', Role.EMPLOYEE, 1.15, 0.01],
  ['Sales', 'Lucas Moreau', 'Account Executive', 'West', Role.EMPLOYEE, 0.45, 0.07],
  ['Sales', 'Hana Suzuki', 'Account Executive', 'West', Role.EMPLOYEE, 1.0, -0.06],
  ['Sales', 'Tom Becker', 'SDR', 'West', Role.EMPLOYEE, 0.6, -0.02],
  ['Sales', 'Zoe Williams', 'Senior AE', 'West', Role.EMPLOYEE, 0.9, 0.03],
  ['IT', 'Ravi Iyer', 'Head of IT', 'Platform', Role.ADMIN, 1.0, 0.01],
  ['IT', 'Lena Fischer', 'DevOps Engineer', 'Platform', Role.EMPLOYEE, 0.9, 0.02],
  ['IT', 'Mei Lin', 'Security Analyst', 'Platform', Role.EMPLOYEE, 1.1, -0.02],
  ['IT', 'Omar Haddad', 'Support Engineer', 'Helpdesk', Role.EMPLOYEE, 0.7, 0.04],
  ['IT', 'Jakub Nowak', 'IT Support', 'Helpdesk', Role.EMPLOYEE, 0.55, 0.03],
  ['Marketing', 'Elena Rossi', 'Head of Marketing', 'Growth', Role.MANAGER, 1.0, 0.0],
  ['Marketing', 'Noah Kim', 'Content Lead', 'Brand', Role.EMPLOYEE, 0.95, 0.02],
  ['Marketing', 'Sofia Lopez', 'Campaign Manager', 'Growth', Role.EMPLOYEE, 0.8, -0.03],
  ['Marketing', 'Ben Carter', 'Designer', 'Brand', Role.EMPLOYEE, 0.7, 0.05],
  ['Marketing', 'Ava Singh', 'SEO Specialist', 'Growth', Role.EMPLOYEE, 1.05, 0.0],
] as const;

const INDUSTRIES = [
  'Logistics',
  'Retail',
  'Healthcare',
  'Fintech',
  'Manufacturing',
  'Education',
  'Media',
  'Energy',
] as const;
const NAME_A = [
  'North',
  'Blue',
  'Summit',
  'Metro',
  'Bright',
  'Iron',
  'Clear',
  'Prime',
  'Harbor',
  'Atlas',
] as const;
const NAME_B = [
  'Supply',
  'Labs',
  'Works',
  'Systems',
  'Health',
  'Freight',
  'Foods',
  'Capital',
] as const;
const FIRST = [
  'Alex',
  'Jordan',
  'Taylor',
  'Morgan',
  'Casey',
  'Riley',
  'Jamie',
  'Avery',
  'Quinn',
  'Drew',
  'Robin',
  'Sky',
] as const;
const LAST = [
  'Smith',
  'Garcia',
  'Kim',
  'Novak',
  'Rossi',
  'Khan',
  'Silva',
  'Brown',
  'Ito',
  'Dubois',
] as const;
const OUTCOMES: Record<ActivityType, readonly string[]> = {
  CALL: [
    'Discussed pricing',
    'Left voicemail',
    'Booked demo',
    'Qualified budget',
    'Answered objections',
  ],
  EMAIL: [
    'Sent proposal',
    'Shared case study',
    'Followed up on demo',
    'Replied to inbound question',
  ],
  MEETING: ['Product demo', 'Discovery meeting', 'Negotiation call', 'Quarterly review'],
  TASK: ['Updated CRM notes', 'Prepared quote', 'Internal handoff'],
};

async function insert(table: string, rows: Record<string, unknown>[]) {
  for (let i = 0; i < rows.length; i += 1000) {
    await dataSource
      .createQueryBuilder()
      .insert()
      .into(table)
      .values(rows.slice(i, i + 1000))
      .execute();
  }
}

async function main() {
  await dataSource.initialize();
  const now = Date.now();
  const start = now - 365 * DAY;
  const q = (sql: string, p: unknown[] = []) => dataSource.query(sql, p);

  await q(
    `TRUNCATE audit_logs, analysis_reports, standards, tasks, activities, deals, contacts, companies, employees, desks, departments, users, organizations CASCADE`,
  );

  const [org] = await q(
    `INSERT INTO organizations (name, plan) VALUES ('Riverside Sales Co.', 'pro') RETURNING id`,
  );
  const orgId: string = org.id;
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  await q(
    `INSERT INTO users ("organizationId", email, name, "passwordHash", role) VALUES ($1, 'ceo@officeview.dev', 'Alex Morgan', $2, 'CEO')`,
    [orgId, passwordHash],
  );

  await insert('standards', [
    {
      organizationId: orgId,
      metricKey: MetricKey.REVENUE_TARGET,
      target: DEFAULT_STANDARDS.revenueTargetPerMonth,
      weight: DEFAULT_STANDARDS.weights.revenue,
    },
    {
      organizationId: orgId,
      metricKey: MetricKey.MIN_FOLLOWUP_RATE,
      target: DEFAULT_STANDARDS.minFollowUpRate,
      weight: DEFAULT_STANDARDS.weights.followUp,
    },
    {
      organizationId: orgId,
      metricKey: MetricKey.MAX_RESPONSE_HOURS,
      target: DEFAULT_STANDARDS.maxResponseHours,
      weight: DEFAULT_STANDARDS.weights.response,
    },
  ]);

  // Departments (each gets its own office in the 3D campus).
  const deptIds: Record<string, string> = {};
  for (const [i, [name, color, tracksRevenue]] of DEPARTMENTS.entries()) {
    const [d] = await q(
      `INSERT INTO departments ("organizationId", name, color, "tracksRevenue", position) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [orgId, name, color, tracksRevenue, i],
    );
    deptIds[name] = d.id;
  }
  const salesDept = new Set<string>(DEPARTMENTS.filter(([, , r]) => r).map(([n]) => n));

  // Desks: Sales keeps its two rooms (East / West); other departments get rows of 3.
  const employees: {
    id: string;
    userId: string;
    headId: string | null;
    skill: number;
    trend: number;
    team: string;
    sales: boolean;
  }[] = [];
  const heads: Record<string, string> = {};
  const deskIdx: Record<string, number> = {};
  for (const [dept, name, title, team, role, skill, trend] of PEOPLE) {
    const email = `${name.split(' ')[0]!.toLowerCase()}@officeview.dev`;
    const isHead = role === Role.MANAGER || role === Role.ADMIN;
    // A non-sales department head sees the whole department; sales heads keep the default (their team).
    const scope = role === Role.MANAGER && !salesDept.has(dept) ? 'DEPARTMENT' : null;
    const [u] = await q(
      `INSERT INTO users ("organizationId", email, name, "passwordHash", role, scope) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [orgId, email, name, passwordHash, role, scope],
    );
    const roomKey = dept === 'Sales' ? `Sales:${team}` : dept;
    const idx = (deskIdx[roomKey] = (deskIdx[roomKey] ?? -1) + 1);
    const x = (dept === 'Sales' ? (team === 'East' ? -7 : 2) : -4) + (idx % 3) * 2.6;
    const z = -3 + Math.floor(idx / 3) * 3.2;
    const [d] = await q(
      `INSERT INTO desks ("organizationId", x, z, rotation, room) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [orgId, x, z, Math.floor(idx / 3) % 2 ? Math.PI : 0, team],
    );
    const [e] = await q(
      `INSERT INTO employees ("organizationId", "userId", team, title, "managerId", "deskId", "departmentId") VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [orgId, u.id, team, title, isHead ? null : (heads[roomKey] ?? null), d.id, deptIds[dept]],
    );
    if (isHead) heads[roomKey] = e.id;
    employees.push({
      id: e.id,
      userId: u.id,
      headId: isHead ? null : (heads[roomKey] ?? null),
      skill,
      trend,
      team,
      sales: salesDept.has(dept),
    });
  }

  const companies: { id: string; organizationId: string }[] = [];
  const companyRows = Array.from({ length: 80 }, (_, i) => {
    const name = `${NAME_A[i % NAME_A.length]} ${NAME_B[Math.floor(i / NAME_A.length) % NAME_B.length]}`;
    return {
      organizationId: orgId,
      name,
      industry: pick(INDUSTRIES),
      website: `https://${name.toLowerCase().replace(/\s+/g, '')}.example`,
    };
  });
  for (const r of await dataSource
    .createQueryBuilder()
    .insert()
    .into('companies')
    .values(companyRows)
    .returning('id')
    .execute()
    .then((x) => x.raw as { id: string }[])) {
    companies.push({ id: r.id, organizationId: orgId });
  }

  const contactRows = companies.flatMap((c) =>
    Array.from({ length: int(2, 3) }, () => {
      const first = pick(FIRST);
      const last = pick(LAST);
      return {
        organizationId: orgId,
        companyId: c.id,
        name: `${first} ${last}`,
        email: `${first}.${last}.${int(1, 999)}@example.com`.toLowerCase(),
        phone: `+1-555-${int(1000, 9999)}`,
      };
    }),
  );
  const contacts = (
    await dataSource
      .createQueryBuilder()
      .insert()
      .into('contacts')
      .values(contactRows)
      .returning(['id', 'companyId'])
      .execute()
  ).raw as { id: string; companyId: string }[];

  // Maker-checker: heads assign their reports' tasks; ~40% of those need the head's sign-off.
  const userOfEmployee = new Map(employees.map((e) => [e.id, e.userId]));
  const makerChecker = (emp: (typeof employees)[number], doneAt: Date | null) => {
    const createdById = emp.headId ? userOfEmployee.get(emp.headId)! : emp.userId;
    const checked = !!emp.headId && rand() < 0.4;
    const verified = checked && doneAt && rand() < 0.75;
    return {
      createdById,
      checkerId: checked ? emp.headId : null,
      verifiedAt: verified ? new Date(doneAt!.getTime() + DAY) : null,
      verifiedById: verified ? createdById : null,
    };
  };
  const deals: Record<string, unknown>[] = [];
  const activities: Record<string, unknown>[] = [];
  const tasks: Record<string, unknown>[] = [];
  const lastContacted = new Map<string, number>();

  for (const emp of employees) {
    for (let m = 0; m < 12; m++) {
      // Effective skill this month; drives volume, win rate, follow-up discipline and response time.
      const s = Math.max(0.15, Math.min(1.6, emp.skill + emp.trend * (m - 6)));
      const monthStart = start + m * (365 / 12) * DAY;
      const at = () => new Date(Math.min(now - 3600_000, monthStart + rand() * (365 / 12) * DAY));

      const newDeals = emp.sales ? int(3, 5) : 0; // only revenue departments sell
      for (let i = 0; i < newDeals; i++) {
        const created = at();
        const company = pick(companies);
        const value = Math.round(between(6_000, 22_000) * (0.8 + s * 0.3));
        const closesAt = created.getTime() + between(10, 60) * DAY;
        let stage: DealStage;
        let closedAt: Date | null = null;
        if (closesAt < now) {
          stage = rand() < 0.25 + 0.35 * s ? DealStage.WON : DealStage.LOST;
          closedAt = new Date(closesAt);
        } else {
          stage = pick([
            DealStage.LEAD,
            DealStage.QUALIFIED,
            DealStage.PROPOSAL,
            DealStage.NEGOTIATION,
          ]);
        }
        deals.push({
          organizationId: orgId,
          companyId: company.id,
          ownerId: emp.id,
          title: `${pick(['Fleet', 'Platform', 'Annual', 'Pilot', 'Expansion', 'Renewal'])} deal`,
          stage,
          value,
          closedAt,
          createdAt: created,
          updatedAt: closedAt ?? created,
        });
      }

      const nActivities = Math.round(18 + s * 14);
      for (let i = 0; i < nActivities; i++) {
        const type = pick([
          ActivityType.CALL,
          ActivityType.CALL,
          ActivityType.EMAIL,
          ActivityType.EMAIL,
          ActivityType.MEETING,
          ActivityType.TASK,
        ]);
        const contact = pick(contacts);
        const occurredAt = at();
        lastContacted.set(
          contact.id,
          Math.max(lastContacted.get(contact.id) ?? 0, occurredAt.getTime()),
        );
        const respondsTo =
          (type === ActivityType.EMAIL || type === ActivityType.CALL) && rand() < 0.6;
        const avgRespMin = Math.max(20, 60 * (7 - 4.5 * s));
        activities.push({
          organizationId: orgId,
          employeeId: emp.id,
          contactId: contact.id,
          type,
          occurredAt,
          durationSec:
            type === ActivityType.MEETING
              ? int(1200, 3600)
              : type === ActivityType.CALL
                ? int(60, 1500)
                : 0,
          outcome: pick(OUTCOMES[type]),
          responseTimeMinutes: respondsTo ? Math.round(avgRespMin * between(0.4, 1.6)) : null,
        });
      }

      const nTasks = int(6, 9);
      for (let i = 0; i < nTasks; i++) {
        const dueAt = at();
        const onTime = rand() < Math.min(0.97, 0.35 + 0.45 * s);
        const done = onTime || rand() < 0.6;
        const doneAt =
          dueAt.getTime() > now
            ? null
            : done
              ? new Date(dueAt.getTime() + (onTime ? -between(0, 2) : between(0.5, 5)) * DAY)
              : null;
        tasks.push({
          organizationId: orgId,
          employeeId: emp.id,
          title: `Follow up: ${pick(['send proposal', 'confirm demo', 'check budget', 'share pricing', 'intro call'])}`,
          dueAt,
          doneAt,
          ...makerChecker(emp, doneAt),
        });
      }
    }
  }

  // A few future tasks so the task list has open items.
  for (const emp of employees) {
    for (let i = 0; i < 3; i++)
      tasks.push({
        organizationId: orgId,
        employeeId: emp.id,
        title: 'Follow up: next steps',
        dueAt: new Date(now + int(1, 10) * DAY),
        doneAt: null,
        ...makerChecker(emp, null),
      });
  }

  await insert('deals', deals);
  await insert('activities', activities);
  await insert('tasks', tasks);
  for (const [id, t] of lastContacted)
    await q(`UPDATE contacts SET "lastContactedAt" = $1 WHERE id = $2`, [new Date(t), id]);

  console.log(
    `Seeded org ${orgId}: ${employees.length} employees, ${companies.length} companies, ${contacts.length} contacts, ` +
      `${deals.length} deals, ${activities.length} activities, ${tasks.length} tasks.`,
  );
  console.log(
    `Logins (password "${PASSWORD}"): ceo@ (CEO), ravi@ (IT head, ADMIN), maya@ (sales head, MANAGER), elena@ (marketing head), sam@ (EMPLOYEE) — all @officeview.dev`,
  );
  await dataSource.destroy();
}

main().catch(async (err) => {
  console.error(err);
  await dataSource.destroy().catch(() => undefined);
  process.exit(1);
});
