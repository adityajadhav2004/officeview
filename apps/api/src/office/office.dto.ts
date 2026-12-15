import { DepartmentDto } from '../departments/departments.dto';
import { LIVE_STATUSES } from '@officeview/shared';
import type { LiveStatus } from '@officeview/shared';
import { ApiProperty } from '@nestjs/swagger';

export class DeskDto {
  id: string;
  x: number;
  z: number;
  rotation: number;
  room: string;
}

/** Current (not range-bound) workload: what is on the person's plate right now. */
export class WorkloadDto {
  openDeals: number;
  openTasks: number;
  overdueTasks: number;
  @ApiProperty({ enum: ['light', 'balanced', 'heavy'] }) level: 'light' | 'balanced' | 'heavy';
}

export class OfficeEmployeeDto {
  id: string;
  name: string;
  title: string;
  team: string;
  departmentId: string | null;
  desk: DeskDto | null;
  @ApiProperty({ enum: LIVE_STATUSES, enumName: 'LiveStatus' }) status: LiveStatus;
  score: number;
  previousScore: number;
  @ApiProperty({ enum: ['up', 'down', 'flat'] }) trend: 'up' | 'down' | 'flat';
  revenue: number;
  dealsWon: number;
  workload: WorkloadDto;
}

export class PreviousKpisDto {
  totalRevenue: number;
  dealsWon: number;
  averageScore: number;
}

export class OfficeKpisDto {
  totalRevenue: number;
  dealsWon: number;
  dealsLost: number;
  /** % of closed deals that were won; null when nothing closed. */
  winRate: number | null;
  averageScore: number;
  belowStandard: number;
  employees: number;
  meetings: number;
  calls: number;
  /** Same KPIs for the previous equal-length period (for deltas). */
  previous: PreviousKpisDto;
}

export class OfficeDepartmentDto extends DepartmentDto {
  /** KPIs for the people of this department the caller can see. */
  kpis: OfficeKpisDto;
}

export class OfficeDto {
  from: string;
  to: string;
  kpis: OfficeKpisDto;
  employees: OfficeEmployeeDto[];
  /** One office per visible department, in campus order. */
  departments: OfficeDepartmentDto[];
}
