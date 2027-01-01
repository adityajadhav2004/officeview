import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Brackets, DataSource, EntityTarget, ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import { AccessService } from '../access/access.service';
import { AuthUser } from '../common/auth-user';
import { Activity, Company, Contact, Deal, DealStage, Employee, Task } from '../database/entities';
import { LiveGateway } from '../live/live.gateway';
import { PageQueryDto } from './crm.dto';
import { AuditService } from '../audit/audit.service';

interface Spec {
  alias: string;
  entity: EntityTarget<ObjectLiteral>;
  /** Column holding the owning employee; rows are then visible only per AccessService. */
  ownerColumn?: string;
  searchColumn: string;
  joins?: (qb: SelectQueryBuilder<ObjectLiteral>) => void;
  order: string;
}

const SPECS = {
  companies: { alias: 'c', entity: Company, searchColumn: 'c.name', order: 'c.name' },
  contacts: {
    alias: 'ct',
    entity: Contact,
    searchColumn: 'ct.name',
    order: 'ct.name',
    joins: (qb) => qb.leftJoinAndSelect('ct.company', 'company'),
  },
  deals: {
    alias: 'd',
    entity: Deal,
    ownerColumn: 'ownerId',
    searchColumn: 'd.title',
    order: 'd.updatedAt',
    joins: (qb) =>
      qb
        .leftJoinAndSelect('d.company', 'company')
        .leftJoinAndSelect('d.owner', 'owner')
        .leftJoinAndSelect('owner.user', 'ownerUser'),
  },
  activities: {
    alias: 'a',
    entity: Activity,
    ownerColumn: 'employeeId',
    searchColumn: 'a.outcome',
    order: 'a.occurredAt',
    joins: (qb) =>
      qb
        .leftJoinAndSelect('a.contact', 'contact')
        .leftJoinAndSelect('a.deal', 'deal')
        .leftJoinAndSelect('a.employee', 'employee')
        .leftJoinAndSelect('employee.user', 'employeeUser'),
  },
  tasks: {
    alias: 't',
    entity: Task,
    ownerColumn: 'employeeId',
    searchColumn: 't.title',
    order: 't.dueAt',
    joins: (qb) =>
      qb
        .leftJoinAndSelect('t.deal', 'deal')
        .leftJoinAndSelect('t.employee', 'employee')
        .leftJoinAndSelect('employee.user', 'employeeUser')
        .leftJoinAndSelect('t.createdBy', 'createdBy')
        .leftJoinAndSelect('t.checker', 'checker')
        .leftJoinAndSelect('checker.user', 'checkerUser'),
  },
} satisfies Record<string, Spec>;

export type CrmKind = keyof typeof SPECS;

/** References in a write payload that must point at rows of the caller's organization. */
const REFS: Record<string, EntityTarget<ObjectLiteral>> = {
  companyId: Company,
  contactId: Contact,
  dealId: Deal,
  ownerId: Employee,
  employeeId: Employee,
  checkerId: Employee,
};

/**
 * One org-scoped CRUD implementation for the five CRM resources.
 * Tenancy: every query filters organizationId. Ownership: deals/activities/tasks
 * are filtered by AccessService (EMPLOYEE: own, MANAGER: own + reports, CEO: all).
 */
@Injectable()
export class CrmService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly access: AccessService,
    private readonly live: LiveGateway,
    private readonly audit: AuditService,
  ) {}

  private async query(kind: CrmKind, user: AuthUser) {
    const s: Spec = SPECS[kind];
    const qb = this.db.getRepository(s.entity).createQueryBuilder(s.alias);
    s.joins?.(qb);
    qb.where(`${s.alias}.organizationId = :org`, { org: user.organizationId });
    if (s.ownerColumn) {
      const ids = await this.access.visibleEmployeeIds(user);
      if (ids) {
        const visible = ids.length ? ids : ['00000000-0000-0000-0000-000000000000'];
        // A task's checker can always see it, even when the assignee is outside their view.
        if (kind === 'tasks' && user.employeeId)
          qb.andWhere(
            new Brackets((b) =>
              b
                .where(`t.employeeId IN (:...ids)`, { ids: visible })
                .orWhere('t.checkerId = :me', { me: user.employeeId }),
            ),
          );
        else qb.andWhere(`${s.alias}.${s.ownerColumn} IN (:...ids)`, { ids: visible });
      }
    }
    return { qb, s };
  }

  async list(
    kind: CrmKind,
    user: AuthUser,
    page: PageQueryDto,
    filters: Record<string, string | undefined> = {},
  ) {
    const { qb, s } = await this.query(kind, user);
    if (page.q) qb.andWhere(`${s.searchColumn} ILIKE :q`, { q: `%${page.q}%` });
    for (const [col, val] of Object.entries(filters)) {
      if (val !== undefined)
        qb.andWhere(new Brackets((b) => b.where(`${s.alias}.${col} = :${col}`, { [col]: val })));
    }
    return qb
      .orderBy(s.order, kind === 'companies' || kind === 'contacts' ? 'ASC' : 'DESC')
      .addOrderBy(`${s.alias}.id`) // ties must not move between pages
      .take(page.limit ?? 100)
      .skip(page.offset ?? 0)
      .getMany();
  }

  async get(kind: CrmKind, user: AuthUser, id: string) {
    const { qb, s } = await this.query(kind, user);
    const row = await qb
      .andWhere(`${s.alias}.id = :id`, { id })
      .getOne()
      .catch(() => null);
    if (!row) throw new NotFoundException(`${kind} ${id} not found`);
    return row;
  }

  async create(kind: CrmKind, user: AuthUser, dto: Record<string, unknown>) {
    const s: Spec = SPECS[kind];
    const data: Record<string, unknown> = { ...dto, organizationId: user.organizationId };
    if (s.ownerColumn)
      data[s.ownerColumn] = await this.resolveOwner(user, dto[s.ownerColumn] as string | undefined);
    if (kind === 'deals') applyDealClose(data);
    if (kind === 'tasks') {
      data.createdById = user.userId; // maker
      if (data.checkerId && data.checkerId === data.employeeId)
        throw new BadRequestException('The checker must be someone other than the assignee');
    }
    await this.assertRefs(user, data);
    const saved = await this.db.getRepository(s.entity).save(data);
    this.afterWrite(kind, user, saved);
    return this.get(kind, user, String(saved.id));
  }

  async update(kind: CrmKind, user: AuthUser, id: string, dto: Record<string, unknown>) {
    const s: Spec = SPECS[kind];
    const existing = await this.get(kind, user, id);
    const data: Record<string, unknown> = { ...dto };
    if (s.ownerColumn && dto[s.ownerColumn] !== undefined)
      data[s.ownerColumn] = await this.resolveOwner(user, dto[s.ownerColumn] as string);
    if (kind === 'deals' && dto.stage && dto.stage !== existing.stage) applyDealClose(data);
    if (kind === 'tasks' && 'doneAt' in dto) data.verifiedAt = null; // re-done or reopened work needs a fresh check
    if (kind === 'tasks') this.assertTaskChange(user, existing as Task, data);
    await this.assertRefs(user, data);
    await this.db.getRepository(s.entity).update({ id, organizationId: user.organizationId }, data);
    const updated = await this.get(kind, user, id);
    if (kind === 'deals' && dto.stage && dto.stage !== existing.stage)
      this.afterWrite(kind, user, updated);
    return updated;
  }

  /** Checker approves completed work, or sends it back to the assignee. */
  async reviewTask(user: AuthUser, id: string, approve: boolean) {
    const task = (await this.get('tasks', user, id)) as Task;
    const isChecker = !!task.checkerId && task.checkerId === user.employeeId;
    if (!isChecker && user.scope !== 'ALL')
      throw new ForbiddenException('Only the checker can review this task');
    if (!task.doneAt) throw new BadRequestException('The task is not done yet');
    await this.db
      .getRepository(Task)
      .update(
        { id, organizationId: user.organizationId },
        approve
          ? { verifiedAt: new Date(), verifiedById: user.userId }
          : { doneAt: null, verifiedAt: null, verifiedById: null },
      );
    await this.audit.log(user, approve ? 'TASK_APPROVED' : 'TASK_SENT_BACK', task.employeeId);
    return this.get('tasks', user, id);
  }

  async remove(kind: CrmKind, user: AuthUser, id: string) {
    const row = await this.get(kind, user, id);
    if (kind === 'tasks' && !canManageTask(user, row as Task))
      throw new ForbiddenException('Only the person who created the task can delete it');
    await this.db
      .getRepository(SPECS[kind].entity)
      .delete({ id, organizationId: user.organizationId });
  }

  /** Only the maker decides who does a task, who checks it and when it is due. */
  private assertTaskChange(user: AuthUser, task: Task, data: Record<string, unknown>) {
    const { employeeId = task.employeeId, checkerId = task.checkerId, dueAt } = data;
    const changed =
      employeeId !== task.employeeId ||
      checkerId !== task.checkerId ||
      (dueAt !== undefined && new Date(dueAt as string).getTime() !== task.dueAt.getTime());
    if (!changed) return;
    if (!canManageTask(user, task))
      throw new ForbiddenException('Only the person who created the task can change that');
    if (checkerId && checkerId === employeeId)
      throw new BadRequestException('The checker must be someone other than the assignee');
  }

  private async resolveOwner(user: AuthUser, requested: string | undefined): Promise<string> {
    const owner = requested ?? user.employeeId;
    if (!owner) throw new BadRequestException('An owner employee is required');
    if (user.scope === 'OWN' && owner !== user.employeeId)
      throw new ForbiddenException('Employees can only assign records to themselves');
    const visible = await this.access.visibleEmployeeIds(user);
    if (visible && !visible.includes(owner))
      throw new ForbiddenException('You cannot assign records to this employee');
    return owner;
  }

  private async assertRefs(user: AuthUser, data: Record<string, unknown>) {
    for (const [key, entity] of Object.entries(REFS)) {
      const id = data[key];
      if (typeof id !== 'string') continue;
      const ok = await this.db
        .getRepository(entity)
        .exists({ where: { id, organizationId: user.organizationId } });
      if (!ok) throw new BadRequestException(`${key} does not exist`);
    }
  }

  /** A deal moving to WON makes the owner's character celebrate in the 3D office. */
  private afterWrite(kind: CrmKind, user: AuthUser, row: ObjectLiteral) {
    if (kind === 'deals' && row.stage === DealStage.WON) {
      this.live.emitStatus(user.organizationId, String(row.ownerId), 'DEAL_WON');
      setTimeout(
        () => this.live.emitStatus(user.organizationId, String(row.ownerId), 'WORKING'),
        3000,
      );
    }
  }
}

const canManageTask = (user: AuthUser, task: Task) =>
  task.createdById === user.userId || user.scope === 'ALL';

function applyDealClose(data: Record<string, unknown>) {
  if (data.stage === DealStage.WON || data.stage === DealStage.LOST) data.closedAt = new Date();
  else if (data.stage) data.closedAt = null;
}
