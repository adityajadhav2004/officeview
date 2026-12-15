import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Employee } from '../database/entities';
import { AuthUser } from '../common/auth-user';
import { AccessService } from '../access/access.service';
import { EmployeeSummaryDto } from '../metrics/metrics.dto';

@Injectable()
export class EmployeesService {
  constructor(
    @InjectRepository(Employee) private readonly repo: Repository<Employee>,
    private readonly access: AccessService,
  ) {}

  /** Employees the caller may see, with user + desk loaded. */
  async listVisible(user: AuthUser): Promise<Employee[]> {
    const ids = await this.access.visibleEmployeeIds(user);
    return this.repo.find({
      where: { organizationId: user.organizationId, ...(ids ? { id: In(ids) } : {}) },
      relations: { user: true, desk: true, department: true },
      order: { user: { name: 'ASC' } },
    });
  }

  peers(organizationId: string, departmentId: string | null) {
    return departmentPeers(this.repo, organizationId, departmentId);
  }

  async summary(organizationId: string, id: string): Promise<EmployeeSummaryDto> {
    const e = await this.repo.findOne({
      where: { id, organizationId },
      relations: { user: true, department: true },
    });
    if (!e) throw new NotFoundException('Employee not found');
    return toSummary(e);
  }
}

/** Ids of everyone in a department (for department averages); null when there is no department. */
export async function departmentPeers(
  repo: Repository<Employee>,
  organizationId: string,
  departmentId: string | null,
) {
  if (!departmentId) return null;
  return (await repo.find({ where: { organizationId, departmentId }, select: { id: true } })).map(
    (e) => e.id,
  );
}

export const toSummary = (e: Employee): EmployeeSummaryDto => ({
  id: e.id,
  name: e.user!.name, // user relation is always loaded by listVisible/summary
  email: e.user!.email,
  title: e.title,
  team: e.team,
  managerId: e.managerId,
  departmentId: e.departmentId,
  departmentName: e.department?.name ?? null,
  tracksRevenue: e.department?.tracksRevenue ?? true,
});
