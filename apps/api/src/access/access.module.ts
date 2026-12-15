import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Employee } from '../database/entities';
import { AccessService } from './access.service';
import { EmployeeAccessGuard } from './employee-access.guard';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Employee])],
  providers: [AccessService, EmployeeAccessGuard],
  exports: [AccessService, EmployeeAccessGuard],
})
export class AccessModule {}
