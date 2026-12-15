import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { CacheModule } from '@nestjs/cache-manager';
import { validateEnv, Env } from './config/env';
import { typeormOptions } from './database/typeorm-options';
import { HttpExceptionFilter } from './common/http-exception.filter';
import { JwtAuthGuard, PermissionsGuard, RolesGuard } from './auth/guards';
import { AuthModule } from './auth/auth.module';
import { AccessModule } from './access/access.module';
import { UsersModule } from './users/users.module';
import { DepartmentsModule } from './departments/departments.module';
import { EmployeesModule } from './employees/employees.module';
import { MetricsModule } from './metrics/metrics.module';
import { StandardsModule } from './standards/standards.module';
import { OfficeModule } from './office/office.module';
import { CrmModule } from './crm/crm.module';
import { AnalysisModule } from './analysis/analysis.module';
import { AuditModule } from './audit/audit.module';
import { LiveModule } from './live/live.module';
import { HealthController } from './health/health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => typeormOptions(config.get('DATABASE_URL')),
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    CacheModule.register({ isGlobal: true, ttl: 60_000 }),
    AuthModule,
    AccessModule,
    UsersModule,
    DepartmentsModule,
    EmployeesModule,
    MetricsModule,
    StandardsModule,
    LiveModule,
    AuditModule,
    OfficeModule,
    CrmModule,
    AnalysisModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
