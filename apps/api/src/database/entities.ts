import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { ApiHideProperty } from '@nestjs/swagger';
import { SCOPES, type Scope as ScopeKey } from '@officeview/shared';
import { decimal } from '../common/decimal.transformer';

export enum Role {
  CEO = 'CEO',
  /** IT head: every permission, manages users / departments / access. */
  ADMIN = 'ADMIN',
  MANAGER = 'MANAGER',
  EMPLOYEE = 'EMPLOYEE',
}
export enum DealStage {
  LEAD = 'LEAD',
  QUALIFIED = 'QUALIFIED',
  PROPOSAL = 'PROPOSAL',
  NEGOTIATION = 'NEGOTIATION',
  WON = 'WON',
  LOST = 'LOST',
}
export enum ActivityType {
  CALL = 'CALL',
  EMAIL = 'EMAIL',
  MEETING = 'MEETING',
  TASK = 'TASK',
}
export enum MetricKey {
  REVENUE_TARGET = 'REVENUE_TARGET',
  MIN_FOLLOWUP_RATE = 'MIN_FOLLOWUP_RATE',
  MAX_RESPONSE_HOURS = 'MAX_RESPONSE_HOURS',
}

// Exported so the Swagger metadata includes the inherited columns.
export abstract class Base {
  @PrimaryGeneratedColumn('uuid') id: string;
  @CreateDateColumn({ type: 'timestamptz' }) createdAt: Date;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}

/** Every tenant-owned row carries organizationId; all queries filter on it. */
export abstract class OrgBase extends Base {
  @Index() @Column('uuid') organizationId: string;
}

@Entity('organizations')
export class Organization extends Base {
  @Column() name: string;
  @Column({ default: 'free' }) plan: string;
}

@Entity('users')
export class User extends OrgBase {
  @Column({ unique: true }) email: string;
  @Column() name: string;
  @ApiHideProperty() @Column({ select: false }) passwordHash: string;
  @Column({ type: 'enum', enum: Role, enumName: 'user_role' }) role: Role;
  /** Override of the role's default scope; null = role default. */
  @Column({ type: 'enum', enum: SCOPES, enumName: 'user_scope', nullable: true })
  scope: ScopeKey | null;
  /** Override of the role's default permissions (keys from @officeview/shared PERMISSIONS); null = role default. */
  @Column('text', { array: true, nullable: true }) permissions: string[] | null;
  /** Blocks sign-in and every request. */
  @ApiHideProperty() @Column({ default: false, select: false }) disabled: boolean;
}

@Entity('departments')
@Unique(['organizationId', 'name'])
export class Department extends OrgBase {
  @Column() name: string;
  /** Accent colour for the department's office and chips. */
  @Column({ default: '#5b5bf0' }) color: string;
  /** Sales-style departments are scored on revenue; others on follow-up + response only. */
  @Column({ default: true }) tracksRevenue: boolean;
  /** Order of the department's office in the 3D campus. */
  @Column('int', { default: 0 }) position: number;
}

@Entity('desks')
export class Desk extends OrgBase {
  @Column('real') x: number;
  @Column('real') z: number;
  @Column('real', { default: 0 }) rotation: number;
  @Column() room: string;
}

@Entity('employees')
export class Employee extends OrgBase {
  @Column('uuid') userId: string;
  @OneToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'userId' }) user?: User;
  @Column() team: string;
  @Column() title: string;
  @Index() @Column('uuid', { nullable: true }) departmentId: string | null;
  @ManyToOne(() => Department, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'departmentId' })
  department?: Department | null;
  @Column('uuid', { nullable: true }) managerId: string | null;
  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'managerId' })
  manager?: Employee | null;
  @Column('uuid', { nullable: true }) deskId: string | null;
  @OneToOne(() => Desk, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'deskId' })
  desk?: Desk | null;
}

@Entity('companies')
export class Company extends OrgBase {
  @Column() name: string;
  @Column() industry: string;
  @Column({ type: 'varchar', nullable: true }) website: string | null;
}

@Entity('contacts')
export class Contact extends OrgBase {
  @Column('uuid') companyId: string;
  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;
  @Column() name: string;
  @Column() email: string;
  @Column({ type: 'varchar', nullable: true }) phone: string | null;
  @Column({ type: 'timestamptz', nullable: true }) lastContactedAt: Date | null;
}

@Entity('deals')
@Index(['ownerId', 'closedAt'])
@Index(['stage'])
export class Deal extends OrgBase {
  @Column('uuid') companyId: string;
  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'companyId' })
  company?: Company;
  @Column('uuid') ownerId: string;
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'ownerId' })
  owner?: Employee;
  @Column() title: string;
  @Column({ type: 'enum', enum: DealStage, enumName: 'deal_stage', default: DealStage.LEAD })
  stage: DealStage;
  @Column({ type: 'decimal', precision: 14, scale: 2, transformer: decimal }) value: number;
  @Column({ type: 'timestamptz', nullable: true }) closedAt: Date | null;
}

@Entity('activities')
@Index(['employeeId', 'occurredAt'])
export class Activity extends OrgBase {
  @Column('uuid') employeeId: string;
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employeeId' })
  employee?: Employee;
  @Column('uuid', { nullable: true }) dealId: string | null;
  @ManyToOne(() => Deal, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'dealId' })
  deal?: Deal | null;
  @Column('uuid', { nullable: true }) contactId: string | null;
  @ManyToOne(() => Contact, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'contactId' })
  contact?: Contact | null;
  @Column({ type: 'enum', enum: ActivityType, enumName: 'activity_type' }) type: ActivityType;
  @Column({ type: 'timestamptz' }) occurredAt: Date;
  @Column('int', { default: 0 }) durationSec: number;
  @Column({ default: '' }) outcome: string;
  @Column('int', { nullable: true }) responseTimeMinutes: number | null;
}

@Entity('tasks')
@Index(['employeeId', 'dueAt'])
export class Task extends OrgBase {
  @Column('uuid') employeeId: string;
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employeeId' })
  employee?: Employee;
  @Column('uuid', { nullable: true }) dealId: string | null;
  @ManyToOne(() => Deal, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'dealId' })
  deal?: Deal | null;
  @Column() title: string;
  @Column({ type: 'timestamptz' }) dueAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) doneAt: Date | null;
  /** Maker: the user who created / assigned the task. */
  @Column('uuid', { nullable: true }) createdById: string | null;
  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdById' })
  createdBy?: User | null;
  /** Checker: the person who must verify the work once it is done (optional). */
  @Index() @Column('uuid', { nullable: true }) checkerId: string | null;
  @ManyToOne(() => Employee, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'checkerId' })
  checker?: Employee | null;
  /** Set when the checker approves; cleared when work is reopened. */
  @Column({ type: 'timestamptz', nullable: true }) verifiedAt: Date | null;
  @Column('uuid', { nullable: true }) verifiedById: string | null;
}

@Entity('standards')
@Unique(['organizationId', 'metricKey'])
export class Standard extends OrgBase {
  @Column({ type: 'enum', enum: MetricKey, enumName: 'metric_key' }) metricKey: MetricKey;
  @Column({ type: 'decimal', precision: 14, scale: 2, transformer: decimal }) target: number;
  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: decimal }) weight: number;
}

@Entity('analysis_reports')
@Index(['employeeId', 'periodStart', 'periodEnd', 'standardsHash'])
export class AnalysisReport extends OrgBase {
  @Column('uuid') employeeId: string;
  @ManyToOne(() => Employee, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'employeeId' })
  employee?: Employee;
  @Column({ type: 'timestamptz' }) periodStart: Date;
  @Column({ type: 'timestamptz' }) periodEnd: Date;
  @Column() standardsHash: string;
  @Column('int') score: number;
  @Column('jsonb') result: Record<string, unknown>;
}

@Entity('audit_logs')
@Index(['organizationId', 'createdAt'])
export class AuditLog extends OrgBase {
  @Column('uuid') actorId: string;
  @ManyToOne(() => User, { onDelete: 'CASCADE' }) @JoinColumn({ name: 'actorId' }) actor?: User;
  @Column() action: string;
  @Column('uuid', { nullable: true }) targetEmployeeId: string | null;
}

export const ENTITIES = [
  Organization,
  User,
  Department,
  Desk,
  Employee,
  Company,
  Contact,
  Deal,
  Activity,
  Task,
  Standard,
  AnalysisReport,
  AuditLog,
];
