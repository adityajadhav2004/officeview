import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { PageQueryDto } from '../crm/crm.dto';
import { AuditService } from './audit.service';
import { AuditEntryDto } from './audit.dto';

@ApiTags('audit')
@ApiBearerAuth()
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @RequirePermission('audit.view')
  @ApiOkResponse({ type: [AuditEntryDto] })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  list(@CurrentUser() user: AuthUser, @Query() q: PageQueryDto): Promise<AuditEntryDto[]> {
    return this.audit.list(user.organizationId, q.limit ?? 100, q.offset ?? 0);
  }
}
