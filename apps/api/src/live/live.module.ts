import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { Employee } from '../database/entities';
import { LiveGateway } from './live.gateway';
import { LiveStatusService } from './live-status.service';

@Global()
@Module({
  imports: [AuthModule, TypeOrmModule.forFeature([Employee])],
  providers: [LiveGateway, LiveStatusService],
  exports: [LiveGateway, LiveStatusService],
})
export class LiveModule {}
