import { Injectable } from '@nestjs/common';
import { SCORE_THRESHOLDS } from '@officeview/shared';
import { AuthUser } from '../common/auth-user';
import { previousRange, Range } from '../common/range.dto';
import { EmployeesService } from '../employees/employees.service';
import { Aggregate, MetricsService } from '../metrics/metrics.service';
import { StandardsService, standardsFor } from '../standards/standards.service';
import { LiveStatusService } from '../live/live-status.service';
import { AccessService } from '../access/access.service';
import { DepartmentsService } from '../departments/departments.service';
import { OfficeDto, OfficeEmployeeDto, OfficeKpisDto } from './office.dto';

type Summable = 'revenue' | 'dealsWon' | 'dealsLost' | 'meetings' | 'calls';
const sum = (xs: Aggregate[], k: Summable) => xs.reduce((t, x) => t + x[k], 0);

@Injectable()
export class OfficeService {
  constructor(
    private readonly employees: EmployeesService,
    private readonly metrics: MetricsService,
    private readonly standards: StandardsService,
    private readonly live: LiveStatusService,
    private readonly access: AccessService,
    private readonly departments: DepartmentsService,
  ) {}

  /** Every visible employee (across visible departments) + org-level and per-department KPIs. */
  async get(user: AuthUser, range: Range): Promise<OfficeDto> {
    const ids = await this.access.visibleEmployeeIds(user);
    const prev = previousRange(range);
    const [emps, standards, cur, before, load, departments] = await Promise.all([
      this.employees.listVisible(user),
      this.standards.get(user.organizationId),
      this.metrics.aggregate(user.organizationId, range, ids),
      this.metrics.aggregate(user.organizationId, prev, ids),
      this.metrics.workload(user.organizationId, ids),
      this.departments.listVisible(user),
    ]);
    const curBy = new Map(cur.map((a) => [a.employeeId, a]));
    const prevBy = new Map(before.map((a) => [a.employeeId, a]));

    const employees: OfficeEmployeeDto[] = emps.map((e) => {
      const a = curBy.get(e.id)!;
      const p = prevBy.get(e.id)!;
      const std = standardsFor(standards, e.department?.tracksRevenue ?? true);
      const score = this.metrics.score(a, range, std).score;
      const previousScore = this.metrics.score(p, prev, std).score;
      const delta = score - previousScore;
      return {
        id: e.id,
        name: e.user!.name, // user relation is always loaded by listVisible
        title: e.title,
        team: e.team,
        departmentId: e.departmentId,
        desk: e.desk
          ? {
              id: e.desk.id,
              x: e.desk.x,
              z: e.desk.z,
              rotation: e.desk.rotation,
              room: e.desk.room,
            }
          : null,
        status: this.live.get(e.id),
        score,
        previousScore,
        trend: delta >= 3 ? 'up' : delta <= -3 ? 'down' : 'flat',
        revenue: a.revenue,
        dealsWon: a.dealsWon,
        workload: load.get(e.id) ?? { openDeals: 0, openTasks: 0, overdueTasks: 0, level: 'light' },
      };
    });

    const kpisFor = (people: OfficeEmployeeDto[]): OfficeKpisDto => {
      const n = people.length;
      const curList = people.map((e) => curBy.get(e.id)!);
      const prevList = people.map((e) => prevBy.get(e.id)!);
      const won = sum(curList, 'dealsWon');
      const lost = sum(curList, 'dealsLost');
      return {
        totalRevenue: sum(curList, 'revenue'),
        dealsWon: won,
        dealsLost: lost,
        winRate: won + lost ? Math.round((1000 * won) / (won + lost)) / 10 : null,
        averageScore: n ? Math.round(people.reduce((s, e) => s + e.score, 0) / n) : 0,
        belowStandard: people.filter((e) => e.score < SCORE_THRESHOLDS.amber).length,
        employees: n,
        meetings: sum(curList, 'meetings'),
        calls: sum(curList, 'calls'),
        previous: {
          totalRevenue: sum(prevList, 'revenue'),
          dealsWon: sum(prevList, 'dealsWon'),
          averageScore: n ? Math.round(people.reduce((t, e) => t + e.previousScore, 0) / n) : 0,
        },
      };
    };

    return {
      from: range.from.toISOString(),
      to: range.to.toISOString(),
      employees,
      kpis: kpisFor(employees),
      departments: departments
        .map((d) => ({ ...d, kpis: kpisFor(employees.filter((e) => e.departmentId === d.id)) }))
        // a department the caller can see but has nobody visible in it (e.g. TEAM scope) is still listed
        .filter((d) => d.kpis.employees > 0 || user.scope === 'ALL' || d.id === user.departmentId),
    };
  }
}
