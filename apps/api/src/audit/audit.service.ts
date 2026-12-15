import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../database/entities';
import { AuthUser } from '../common/auth-user';

@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async log(user: AuthUser, action: string, targetEmployeeId: string | null) {
    await this.repo.insert({
      organizationId: user.organizationId,
      actorId: user.userId,
      action,
      targetEmployeeId,
    });
  }

  list(organizationId: string, limit: number, offset: number) {
    return this.repo
      .createQueryBuilder('l')
      .innerJoin('l.actor', 'u')
      .leftJoin('employees', 'e', 'e.id = l."targetEmployeeId"')
      .leftJoin('users', 'tu', 'tu.id = e."userId"')
      .select([
        'l.id AS id',
        'l.action AS action',
        'l."createdAt" AS "createdAt"',
        'l."targetEmployeeId" AS "targetEmployeeId"',
      ])
      .addSelect(['u.name AS "actorName"', 'u.email AS "actorEmail"', 'tu.name AS "targetName"'])
      .where('l."organizationId" = :organizationId', { organizationId })
      .orderBy('l."createdAt"', 'DESC')
      .limit(limit)
      .offset(offset)
      .getRawMany<AuditEntryDto>();
  }
}

export class AuditEntryDto {
  id: string;
  action: string;
  createdAt: Date;
  targetEmployeeId: string | null;
  actorName: string;
  actorEmail: string;
  targetName: string | null;
}
