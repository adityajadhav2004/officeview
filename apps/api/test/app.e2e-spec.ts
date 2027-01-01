import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { io } from 'socket.io-client';
import { SOCKET_EVENTS } from '@officeview/shared';
import type { App } from 'supertest/types';

describe('OfficeView API (e2e, real Postgres)', () => {
  let app: INestApplication<App>;
  let LiveGateway: typeof import('../src/live/live.gateway').LiveGateway;
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const range = { from: '2026-06-13', to: '2026-12-13' };
  const http = () => request(app.getHttpServer());
  const as = (who: string) => ({ Authorization: `Bearer ${tokens[who]}` });

  beforeAll(async () => {
    process.env.DATABASE_URL = process.env.E2E_DATABASE_URL;
    process.env.LIVE_SIMULATOR = 'false';
    process.env.JWT_ACCESS_SECRET ??= 'e2e-access-secret-0123456789abcdef0123';
    process.env.JWT_REFRESH_SECRET ??= 'e2e-refresh-secret-0123456789abcdef012';
    const { AppModule } = await import('../src/app.module');
    const { configureApp } = await import('../src/setup');
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const { LiveGateway: Gateway } = await import('../src/live/live.gateway');
    LiveGateway = Gateway;
    app = mod.createNestApplication();
    configureApp(app, 'http://localhost:5173');
    await app.init();

    for (const who of ['ceo', 'maya', 'sam', 'ravi', 'elena']) {
      const res = await http()
        .post('/auth/login')
        .send({ email: `${who}@officeview.dev`, password: 'password123' })
        .expect(200);
      tokens[who] = res.body.accessToken;
    }
    const office = await http().get('/office').query(range).set(as('ceo')).expect(200);
    for (const e of office.body.employees) ids[e.name.split(' ')[0].toLowerCase()] = e.id;
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('auth', () => {
    it('rejects bad credentials with the standard error shape', async () => {
      const res = await http()
        .post('/auth/login')
        .send({ email: 'ceo@officeview.dev', password: 'wrong-password' })
        .expect(401);
      expect(res.body).toMatchObject({
        statusCode: 401,
        error: 'UNAUTHORIZED',
        path: '/auth/login',
      });
    });

    it('refresh issues a new access token, me returns the user', async () => {
      const login = await http()
        .post('/auth/login')
        .send({ email: 'sam@officeview.dev', password: 'password123' });
      const refreshed = await http()
        .post('/auth/refresh')
        .send({ refreshToken: login.body.refreshToken })
        .expect(200);
      const me = await http()
        .get('/auth/me')
        .set({ Authorization: `Bearer ${refreshed.body.accessToken}` })
        .expect(200);
      expect(me.body).toMatchObject({
        email: 'sam@officeview.dev',
        role: 'EMPLOYEE',
        employeeId: ids.sam,
      });
    });

    it('requires a token', () => http().get('/office').expect(401));
  });

  describe('access rules (403s)', () => {
    it("EMPLOYEE gets 403 on another person's metrics and analysis", async () => {
      await http().get(`/employees/${ids.priya}/metrics`).set(as('sam')).expect(403);
      await http().post(`/employees/${ids.priya}/analysis`).send(range).set(as('sam')).expect(403);
    });

    it('EMPLOYEE can read their own metrics', () =>
      http().get(`/employees/${ids.sam}/metrics`).set(as('sam')).expect(200));

    it('MANAGER reads reports but not other teams', async () => {
      await http().get(`/employees/${ids.sam}/metrics`).set(as('maya')).expect(200);
      await http().get(`/employees/${ids.lucas}/metrics`).set(as('maya')).expect(403);
    });

    it('only the CEO can change standards or read the audit log', async () => {
      const body = { revenueTargetPerMonth: 50_000, minFollowUpRate: 80, maxResponseHours: 4 };
      await http().put('/standards').send(body).set(as('maya')).expect(403);
      await http().put('/standards').send(body).set(as('sam')).expect(403);
      await http().get('/audit-logs').set(as('sam')).expect(403);
    });

    it('EMPLOYEE sees only their own deals and cannot assign deals to others', async () => {
      const deals = await http().get('/deals').query({ limit: 500 }).set(as('sam')).expect(200);
      expect(deals.body.length).toBeGreaterThan(0);
      expect(deals.body.every((d: { ownerId: string }) => d.ownerId === ids.sam)).toBe(true);
      const company = (await http().get('/companies').query({ limit: 1 }).set(as('sam'))).body[0];
      await http()
        .post('/deals')
        .send({ companyId: company.id, ownerId: ids.priya, title: 'x', value: 1 })
        .set(as('sam'))
        .expect(403);
    });
  });

  describe('office + metrics', () => {
    it('office returns every employee with desk, score and trend', async () => {
      const res = await http().get('/office').query(range).set(as('ceo')).expect(200);
      expect(res.body.employees).toHaveLength(20);
      expect(res.body.departments.map((d: { name: string }) => d.name)).toEqual([
        'Sales',
        'IT',
        'Marketing',
      ]);
      for (const e of res.body.employees) {
        expect(e.desk).toEqual(
          expect.objectContaining({ x: expect.any(Number), z: expect.any(Number) }),
        );
        expect(e.score).toBeGreaterThanOrEqual(0);
        expect(['up', 'down', 'flat']).toContain(e.trend);
      }
      expect(res.body.kpis.employees).toBe(20);
    });

    it('metrics returns every month in the range, zero-filled, and all 6 stages', async () => {
      const res = await http()
        .get(`/employees/${ids.sam}/metrics`)
        .query({ from: '2025-01-01', to: '2025-07-01' })
        .set(as('ceo'))
        .expect(200);
      expect(res.body.monthly.map((m: { month: string }) => m.month)).toEqual([
        '2025-01',
        '2025-02',
        '2025-03',
        '2025-04',
        '2025-05',
        '2025-06',
      ]);
      expect(res.body.monthly.every((m: { revenue: number }) => m.revenue === 0)).toBe(true); // before seeded history
      expect(res.body.dealsByStage).toHaveLength(6);
    });

    it('rejects an inverted range', () =>
      http()
        .get('/office')
        .query({ from: '2026-12-01', to: '2026-01-01' })
        .set(as('ceo'))
        .expect(400));

    it('changing a standard re-scores everyone', async () => {
      const before = await http().get('/office').query(range).set(as('ceo'));
      await http()
        .put('/standards')
        .send({ revenueTargetPerMonth: 500_000, minFollowUpRate: 80, maxResponseHours: 4 })
        .set(as('ceo'))
        .expect(200);
      const after = await http().get('/office').query(range).set(as('ceo'));
      expect(after.body.kpis.averageScore).toBeLessThan(before.body.kpis.averageScore);
      await http()
        .put('/standards')
        .send({ revenueTargetPerMonth: 50_000, minFollowUpRate: 80, maxResponseHours: 4 })
        .set(as('ceo'))
        .expect(200);
    });
  });

  describe('departments, scopes and access management', () => {
    it('scopes decide who is visible: CEO all, sales head her team, marketing head her department', async () => {
      const ceo = await http().get('/office').set(as('ceo')).expect(200);
      const maya = await http().get('/office').set(as('maya')).expect(200);
      const elena = await http().get('/office').set(as('elena')).expect(200);
      expect(ceo.body.departments).toHaveLength(3);
      expect(maya.body.departments.map((d: { name: string }) => d.name)).toEqual(['Sales']);
      expect(maya.body.employees.length).toBeLessThan(10);
      expect(elena.body.departments.map((d: { name: string }) => d.name)).toEqual(['Marketing']);
      expect(elena.body.employees).toHaveLength(5);
    });

    it('an EMPLOYEE has no office permission (403) but keeps their own metrics', async () => {
      await http().get('/office').set(as('sam')).expect(403);
      await http().get(`/employees/${ids.sam}/metrics`).set(as('sam')).expect(200);
    });

    it('only users.manage (IT head) can list / create users', async () => {
      await http().get('/users').set(as('ceo')).expect(403);
      await http().get('/users').set(as('maya')).expect(403);
      const res = await http().get('/users').set(as('ravi')).expect(200);
      expect(
        res.body.find((u: { email: string }) => u.email === 'ravi@officeview.dev')
          .effectivePermissions,
      ).toContain('users.manage');
    });

    it('IT head creates a user and sets their view; changes apply on the next request', async () => {
      const deps = await http().get('/departments').set(as('ravi')).expect(200);
      const it = deps.body.find((d: { name: string }) => d.name === 'IT');
      const created = await http()
        .post('/users')
        .set(as('ravi'))
        .send({
          name: 'E2E Engineer',
          email: `e2e.${Date.now()}@officeview.dev`,
          password: 'password123',
          role: 'EMPLOYEE',
          departmentId: it.id,
          team: 'Platform',
        })
        .expect(201);
      expect(created.body.effectiveScope).toBe('OWN');
      const login = await http()
        .post('/auth/login')
        .send({ email: created.body.email, password: 'password123' })
        .expect(200);
      const t = { Authorization: `Bearer ${login.body.accessToken}` };
      await http().get('/office').set(t).expect(403);
      await http()
        .patch(`/users/${created.body.id}`)
        .set(as('ravi'))
        .send({ scope: 'DEPARTMENT', permissions: ['office.view'] })
        .expect(200);
      const office = await http().get('/office').set(t).expect(200); // same token: access is re-read per request
      expect(office.body.departments.map((d: { name: string }) => d.name)).toEqual(['IT']);
      expect(office.body.employees).toHaveLength(it.headcount + 1);
    });

    it('an admin cannot remove their own users.manage', async () => {
      const me = await http().get('/auth/me').set(as('ravi')).expect(200);
      await http()
        .patch(`/users/${me.body.id}`)
        .set(as('ravi'))
        .send({ permissions: ['office.view'] })
        .expect(400);
    });

    it('non-sales departments are scored without revenue', async () => {
      const office = await http().get('/office').set(as('ceo')).expect(200);
      const it = office.body.departments.find((d: { name: string }) => d.name === 'IT');
      const person = office.body.employees.find(
        (e: { departmentId: string }) => e.departmentId === it.id,
      );
      const m = await http().get(`/employees/${person.id}/metrics`).set(as('ceo')).expect(200);
      expect(m.body.employee.tracksRevenue).toBe(false);
      expect(m.body.revenue).toBe(0);
      expect(m.body.score).toBeGreaterThan(0);
    });
  });

  describe('tasks: team-only assignment and maker-checker', () => {
    it('a manager cannot assign tasks outside their team (403)', async () => {
      const ceo = await http().get('/office').set(as('ceo')).expect(200);
      const it = ceo.body.departments.find((d: { name: string }) => d.name === 'IT');
      const outsider = ceo.body.employees.find(
        (e: { departmentId: string }) => e.departmentId === it.id,
      );
      await http()
        .post('/tasks')
        .set(as('maya'))
        .send({ employeeId: outsider.id, title: 'x', dueAt: new Date().toISOString() })
        .expect(403);
    });

    it('maker -> assignee -> checker: send back, redo, approve', async () => {
      const me = await http().get('/auth/me').set(as('maya')).expect(200);
      const created = await http()
        .post('/tasks')
        .set(as('maya'))
        .send({
          employeeId: ids.sam,
          title: 'E2E checked task',
          dueAt: new Date(Date.now() + 86_400_000).toISOString(),
          checkerId: me.body.employeeId,
        })
        .expect(201);
      expect(created.body.createdById).toBe(me.body.id); // maker recorded
      expect(created.body.checker.id).toBe(me.body.employeeId);
      // the assignee can't approve their own work
      await http()
        .patch(`/tasks/${created.body.id}`)
        .set(as('sam'))
        .send({ doneAt: new Date().toISOString() })
        .expect(200);
      await http()
        .post(`/tasks/${created.body.id}/review`)
        .set(as('sam'))
        .send({ approve: true })
        .expect(403);
      // checker sends it back -> open again
      const back = await http()
        .post(`/tasks/${created.body.id}/review`)
        .set(as('maya'))
        .send({ approve: false })
        .expect(200);
      expect(back.body.doneAt).toBeNull();
      await http()
        .patch(`/tasks/${created.body.id}`)
        .set(as('sam'))
        .send({ doneAt: new Date().toISOString() })
        .expect(200);
      const ok = await http()
        .post(`/tasks/${created.body.id}/review`)
        .set(as('maya'))
        .send({ approve: true })
        .expect(200);
      expect(ok.body.verifiedAt).not.toBeNull();
    });

    it('the checker cannot be the assignee', async () => {
      await http()
        .post('/tasks')
        .set(as('maya'))
        .send({
          employeeId: ids.sam,
          title: 'x',
          dueAt: new Date().toISOString(),
          checkerId: ids.sam,
        })
        .expect(400);
    });
  });

  describe('access holes stay closed', () => {
    it('only crm.delete holders can delete a company', async () => {
      const company = await http()
        .post('/companies')
        .set(as('sam'))
        .send({ name: 'E2E delete me', industry: 'Test' })
        .expect(201);
      await http().delete(`/companies/${company.body.id}`).set(as('sam')).expect(403);
      await http().delete(`/companies/${company.body.id}`).set(as('maya')).expect(403);
      await http().delete(`/companies/${company.body.id}`).set(as('ceo')).expect(204);
    });

    it('an assignee cannot take over the check, move the due date or delete the task', async () => {
      const me = await http().get('/auth/me').set(as('maya')).expect(200);
      const task = await http()
        .post('/tasks')
        .set(as('maya'))
        .send({
          employeeId: ids.sam,
          title: 'E2E guarded task',
          dueAt: new Date(Date.now() + 86_400_000).toISOString(),
          checkerId: me.body.employeeId,
        })
        .expect(201);
      const url = `/tasks/${task.body.id}`;
      for (const change of [
        { checkerId: ids.sam },
        { checkerId: null },
        { dueAt: new Date(Date.now() + 9 * 86_400_000).toISOString() },
      ])
        await http().patch(url).set(as('sam')).send(change).expect(403);
      await http().delete(url).set(as('sam')).expect(403);
      // even the maker cannot make the assignee their own checker
      await http().patch(url).set(as('maya')).send({ checkerId: ids.sam }).expect(400);
      await http().patch(url).set(as('maya')).send({ title: null }).expect(400);
      await http().delete(url).set(as('maya')).expect(204);
    });

    it('a blocked user loses access at once and gets it back when unblocked', async () => {
      const login = { email: 'leaver@officeview.dev', password: 'password123' };
      const user = await http()
        .post('/users')
        .set(as('ravi'))
        .send({ ...login, name: 'Lee Leaver', role: 'EMPLOYEE' })
        .expect(201);
      const session = await http().post('/auth/login').send(login).expect(200);
      const auth = { Authorization: `Bearer ${session.body.accessToken}` };
      const block = (disabled: boolean) =>
        http().patch(`/users/${user.body.id}`).set(as('ravi')).send({ disabled }).expect(200);

      await block(true);
      await http().get('/auth/me').set(auth).expect(401);
      await http()
        .post('/auth/refresh')
        .send({ refreshToken: session.body.refreshToken })
        .expect(401);
      await http().post('/auth/login').send(login).expect(401);
      await block(false);
      await http().get('/auth/me').set(auth).expect(200);
    });

    it('status events reach only people who can see that employee', async () => {
      await app.listen(0);
      const url = (await app.getUrl()).replace('[::1]', 'localhost');
      const connect = async (who: string) => {
        const socket = io(url, { auth: { token: tokens[who] }, transports: ['websocket'] });
        const seen: string[] = [];
        socket.on(SOCKET_EVENTS.status, (e: { employeeId: string }) => seen.push(e.employeeId));
        await new Promise<void>((resolve) => socket.on('connect', () => resolve()));
        return { socket, seen };
      };
      const [boss, sam] = [await connect('ceo'), await connect('sam')];
      const me = await http().get('/auth/me').set(as('ceo')).expect(200);
      // rooms are joined after the handshake
      await new Promise((resolve) => setTimeout(resolve, 500));
      const live = app.get(LiveGateway);
      live.emitStatus(me.body.organizationId, ids.maya!, 'ON_CALL');
      live.emitStatus(me.body.organizationId, ids.sam!, 'IDLE');
      await new Promise((resolve) => setTimeout(resolve, 500));
      boss.socket.close();
      sam.socket.close();
      expect(boss.seen).toEqual([ids.maya, ids.sam]);
      expect(sam.seen).toEqual([ids.sam]);
    });
  });

  describe('analysis', () => {
    it('returns schema-valid output that cites numbers, caches, and audit-logs', async () => {
      const first = await http()
        .post(`/employees/${ids.priya}/analysis`)
        .send(range)
        .set(as('ceo'))
        .expect(200);
      const r = first.body.result;
      expect(['on_standard', 'close', 'below']).toContain(r.verdict);
      for (const s of [...r.strengths, ...r.gaps, r.trend_evidence]) expect(s).toMatch(/\d/);
      expect(first.body.cached).toBe(false);
      const second = await http()
        .post(`/employees/${ids.priya}/analysis`)
        .send(range)
        .set(as('ceo'))
        .expect(200);
      expect(second.body.cached).toBe(true);
      const audit = await http().get('/audit-logs').set(as('ceo')).expect(200);
      expect(
        audit.body.filter(
          (a: { action: string; targetEmployeeId: string }) =>
            a.action === 'VIEW_ANALYSIS' && a.targetEmployeeId === ids.priya,
        ).length,
      ).toBeGreaterThanOrEqual(2);
    });
  });
});
