import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Department } from '../database/entities';
import { AuthUser } from '../common/auth-user';
import { CreateDepartmentDto, DepartmentDto, UpdateDepartmentDto } from './departments.dto';

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectRepository(Department) private readonly repo: Repository<Department>,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  /** ALL scope sees every department; everyone else sees only their own. */
  async listVisible(user: AuthUser): Promise<DepartmentDto[]> {
    const rows: (Department & { headcount: string })[] = await this.db.query(
      `SELECT d.id, d.name, d.color, d."tracksRevenue", d.position, count(e.id) AS headcount
       FROM departments d LEFT JOIN employees e ON e."departmentId" = d.id
       WHERE d."organizationId" = $1 AND ($2::uuid IS NULL OR d.id = $2::uuid)
       GROUP BY d.id ORDER BY d.position, d.name`,
      [
        user.organizationId,
        user.scope === 'ALL' ? null : (user.departmentId ?? '00000000-0000-0000-0000-000000000000'),
      ],
    );
    return rows.map((r) => ({ ...r, headcount: Number(r.headcount) }));
  }

  async create(user: AuthUser, dto: CreateDepartmentDto): Promise<DepartmentDto> {
    if (await this.repo.exists({ where: { organizationId: user.organizationId, name: dto.name } }))
      throw new ConflictException('A department with this name already exists');
    const position =
      dto.position ?? (await this.repo.count({ where: { organizationId: user.organizationId } }));
    const d = await this.repo.save({
      organizationId: user.organizationId,
      name: dto.name,
      color: dto.color ?? '#5b5bf0',
      tracksRevenue: dto.tracksRevenue ?? true,
      position,
    });
    return {
      id: d.id,
      name: d.name,
      color: d.color,
      tracksRevenue: d.tracksRevenue,
      position: d.position,
      headcount: 0,
    };
  }

  async update(user: AuthUser, id: string, dto: UpdateDepartmentDto): Promise<DepartmentDto> {
    const res = await this.repo.update({ id, organizationId: user.organizationId }, { ...dto });
    if (!res.affected) throw new NotFoundException('Department not found');
    return (await this.listVisible({ ...user, scope: 'ALL' })).find((d) => d.id === id)!;
  }
}
