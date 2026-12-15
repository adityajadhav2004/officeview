import { Injectable } from '@nestjs/common';
import type { LiveStatus } from '@officeview/shared';

/** In-memory live status per employee. Not persisted: it is presence, not history. */
@Injectable()
export class LiveStatusService {
  private readonly statuses = new Map<string, LiveStatus>();

  get(employeeId: string): LiveStatus {
    return this.statuses.get(employeeId) ?? 'WORKING';
  }

  set(employeeId: string, status: LiveStatus) {
    this.statuses.set(employeeId, status);
  }
}
