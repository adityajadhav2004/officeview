export class AuditEntryDto {
  id: string;
  action: string;
  createdAt: Date;
  targetEmployeeId: string | null;
  actorName: string;
  actorEmail: string;
  targetName: string | null;
}
