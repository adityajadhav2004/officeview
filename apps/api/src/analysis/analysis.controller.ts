import { Body, Controller, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { toRange } from '../common/range.dto';
import { EmployeeAccessGuard } from '../access/employee-access.guard';
import { AnalysisService } from './analysis.service';
import { AnalysisReportDto, AnalysisRequestDto } from './analysis.dto';

@ApiTags('analysis')
@ApiBearerAuth()
@Controller('employees')
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  /** AI performance analysis against the CEO's standards. Cached per (employee, period, standards); rate-limited. */
  @Post(':id/analysis')
  @HttpCode(200)
  @UseGuards(EmployeeAccessGuard)
  @RequirePermission('analysis.run')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOkResponse({ type: AnalysisReportDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  @ApiTooManyRequestsResponse({ type: ErrorResponseDto })
  analyse(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AnalysisRequestDto,
  ): Promise<AnalysisReportDto> {
    return this.analysis.analyse(user, id, toRange(dto));
  }
}
