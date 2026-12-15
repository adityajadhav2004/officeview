import { ActivityType, DealStage } from '../database/entities';

export class EmployeeSummaryDto {
  id: string;
  name: string;
  email: string;
  title: string;
  team: string;
  managerId: string | null;
  departmentId: string | null;
  departmentName: string | null;
  /** false = scored on follow-up + response only (non-sales department). */
  tracksRevenue: boolean;
}

export class MonthlyPointDto {
  /** YYYY-MM */
  month: string;
  revenue: number;
  dealsWon: number;
  activities: number;
  /** monthly revenue target from standards */
  target: number;
}

export class RecentActivityDto {
  id: string;
  type: ActivityType;
  occurredAt: Date;
  outcome: string;
  durationSec: number;
  contactName: string | null;
  dealTitle: string | null;
}

export class StageCountDto {
  stage: DealStage;
  count: number;
  value: number;
}

export class TimelineDealDto {
  id: string;
  title: string;
  stage: DealStage;
  value: number;
  companyName: string;
  createdAt: Date;
  closedAt: Date | null;
}

export class ScoreRatiosDto {
  revenue: number;
  followUp: number;
  response: number;
}

export class EmployeeMetricsDto {
  employee: EmployeeSummaryDto;
  from: string;
  to: string;
  revenue: number;
  dealsWon: number;
  meetings: number;
  calls: number;
  /** % of follow-up tasks completed on time, null when none were due */
  followUpRate: number | null;
  avgResponseHours: number | null;
  score: number;
  ratios: ScoreRatiosDto;
  monthly: MonthlyPointDto[];
  recentActivities: RecentActivityDto[];
  dealsByStage: StageCountDto[];
  deals: TimelineDealDto[];
}
