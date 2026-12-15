import { Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Repository } from 'typeorm';
import type { Server, Socket } from 'socket.io';
import { LIVE_STATUSES, LiveStatus, SOCKET_EVENTS } from '@officeview/shared';
import { AuthService } from '../auth/auth.service';
import { Employee } from '../database/entities';
import { Env } from '../config/env';
import { LiveStatusService } from './live-status.service';

export interface StatusEvent {
  employeeId: string;
  status: LiveStatus;
  at: string;
}

/**
 * socket.io gateway. Clients authenticate with { auth: { token: <access token> } }
 * and are put in the room `org:<organizationId>`; nothing crosses tenants.
 */
@WebSocketGateway({ cors: { origin: true, credentials: true } })
export class LiveGateway implements OnGatewayConnection, OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server: Server;
  private readonly logger = new Logger(LiveGateway.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly auth: AuthService,
    private readonly statuses: LiveStatusService,
    private readonly config: ConfigService<Env, true>,
    @InjectRepository(Employee) private readonly employees: Repository<Employee>,
  ) {}

  async handleConnection(client: Socket) {
    try {
      const token = (client.handshake.auth as { token?: string }).token ?? '';
      const p = await this.auth.verifyAccess(token);
      await client.join(`org:${p.org}`);
    } catch {
      client.emit('error', 'unauthorized');
      client.disconnect(true);
    }
  }

  emitStatus(organizationId: string, employeeId: string, status: LiveStatus) {
    this.statuses.set(employeeId, status);
    const evt: StatusEvent = { employeeId, status, at: new Date().toISOString() };
    this.server?.to(`org:${organizationId}`).emit(SOCKET_EVENTS.status, evt);
  }

  emitStandardsUpdated(organizationId: string) {
    this.server
      ?.to(`org:${organizationId}`)
      .emit(SOCKET_EVENTS.rescored, { at: new Date().toISOString() });
  }

  onModuleInit() {
    if (!this.config.get('LIVE_SIMULATOR')) return;
    this.logger.log('Live status simulator on (LIVE_SIMULATOR=true)');
    // One status change every 5 s: lively, but calm enough for the office to hold a stand-up.
    this.timer = setInterval(() => void this.tick(), 5000);
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /** Demo simulator: flips one random employee to a new status every few seconds. */
  private async tick() {
    const all = await this.employees.find({ select: { id: true, organizationId: true } });
    for (let i = 0; i < Math.min(1, all.length); i++) {
      const e = all[Math.floor(Math.random() * all.length)]!;
      const r = Math.random();
      const status: LiveStatus =
        r < 0.05
          ? 'DEAL_WON'
          : (LIVE_STATUSES.filter((s) => s !== 'DEAL_WON')[Math.floor(r * 3) % 3] ?? 'WORKING');
      this.emitStatus(e.organizationId, e.id, status);
      if (status === 'DEAL_WON')
        setTimeout(() => this.emitStatus(e.organizationId, e.id, 'WORKING'), 3000);
    }
  }
}
