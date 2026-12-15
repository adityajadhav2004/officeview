// Aliases into the GENERATED schema (never hand-written shapes).
import type { components } from './schema';

type S = components['schemas'];
export type Me = S['MeDto'];
export type Office = S['OfficeDto'];
export type OfficeEmployee = S['OfficeEmployeeDto'];
export type EmployeeMetrics = S['EmployeeMetricsDto'];
export type Standards = S['StandardsDto'];
export type UpdateStandards = S['UpdateStandardsDto'];
export type AnalysisReport = S['AnalysisReportDto'];
export type Deal = S['Deal'];
export type DealStage = Deal['stage'];
export type CreateDeal = S['CreateDealDto'];
export type Contact = S['Contact'];
export type Company = S['Company'];
export type Activity = S['Activity'];
export type Task = S['Task'];
export type CreateTask = S['CreateTaskDto'];
export type Workload = S['WorkloadDto'];
export type AuditEntry = S['AuditEntryDto'];
export type EmployeeSummary = S['EmployeeSummaryDto'];
export type LiveStatus = OfficeEmployee['status'];
export type UserAccess = S['UserAccessDto'];
export type CreateUser = S['CreateUserDto'];
export type UpdateUser = S['UpdateUserDto'];
export type Department = S['DepartmentDto'];
export type CreateDepartment = S['CreateDepartmentDto'];
