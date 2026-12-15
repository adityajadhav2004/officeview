import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { RangeQueryDto, toRange } from '../common/range.dto';
import { EmployeeAccessGuard } from '../access/employee-access.guard';
import { MetricsService } from '../metrics/metrics.service';
import { EmployeeMetricsDto, EmployeeSummaryDto } from '../metrics/metrics.dto';
import { StandardsService, standardsFor } from '../standards/standards.service';
import { EmployeesService, toSummary } from './employees.service';

@ApiTags('employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employees: EmployeesService,
    private readonly metrics: MetricsService,
    private readonly standards: StandardsService,
  ) {}

  /** Employees visible to the caller (CEO: all, MANAGER: self + reports, EMPLOYEE: self). */
  @Get()
  @ApiOkResponse({ type: [EmployeeSummaryDto] })
  async list(@CurrentUser() user: AuthUser): Promise<EmployeeSummaryDto[]> {
    return (await this.employees.listVisible(user)).map(toSummary);
  }

  @Get(':id/metrics')
  @UseGuards(EmployeeAccessGuard)
  @ApiOkResponse({ type: EmployeeMetricsDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  async metricsFor(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query() q: RangeQueryDto,
  ): Promise<EmployeeMetricsDto> {
    const [summary, standards] = await Promise.all([
      this.employees.summary(user.organizationId, id),
      this.standards.get(user.organizationId),
    ]);
    return this.metrics.employeeMetrics(
      user.organizationId,
      summary,
      toRange(q),
      standardsFor(standards, summary.tracksRevenue),
    );
  }
}
