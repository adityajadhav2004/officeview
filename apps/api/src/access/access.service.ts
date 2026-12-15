import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Employee } from '../database/entities';
import { AuthUser } from '../common/auth-user';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The single place for "who may see whose data", driven by the user's effective scope
 * (role default or a per-user override set on the Access page):
 *   ALL -> everyone in the org · DEPARTMENT -> their department · TEAM -> self + direct reports · OWN -> self.
 */
@Injectable()
export class AccessService {
  constructor(@InjectRepository(Employee) private readonly employees: Repository<Employee>) {}

  /** null means "no restriction inside the org". */
  async visibleEmployeeIds(user: AuthUser): Promise<string[] | null> {
    if (user.scope === 'ALL') return null;
    if (user.scope === 'DEPARTMENT' && user.departmentId) {
      const rows = await this.employees.find({
        where: { organizationId: user.organizationId, departmentId: user.departmentId },
        select: { id: true },
      });
      return rows.map((r) => r.id);
    }
    if (!user.employeeId) return [];
    if (user.scope === 'OWN') return [user.employeeId];
    const reports = await this.employees.find({
      where: { organizationId: user.organizationId, managerId: user.employeeId },
      select: { id: true },
    });
    return [user.employeeId, ...reports.map((r) => r.id)];
  }

  async assertCanView(user: AuthUser, employeeId: string): Promise<void> {
    if (!UUID.test(employeeId)) throw new NotFoundException('Employee not found');
    const exists = await this.employees.exists({
      where: { id: employeeId, organizationId: user.organizationId },
    });
    if (!exists) throw new NotFoundException('Employee not found');
    const visible = await this.visibleEmployeeIds(user);
    if (visible && !visible.includes(employeeId))
      throw new ForbiddenException('You cannot view this employee');
  }
}
