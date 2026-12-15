import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { LiveGateway } from '../live/live.gateway';
import { StandardsService } from './standards.service';
import { StandardsDto, UpdateStandardsDto } from './standards.dto';

@ApiTags('standards')
@ApiBearerAuth()
@Controller('standards')
export class StandardsController {
  constructor(
    private readonly standards: StandardsService,
    private readonly live: LiveGateway,
  ) {}

  /** Everyone can read the standards they are measured against. */
  @Get()
  @ApiOkResponse({ type: StandardsDto })
  get(@CurrentUser() user: AuthUser): Promise<StandardsDto> {
    return this.standards.get(user.organizationId);
  }

  @Put()
  @RequirePermission('standards.edit')
  @ApiOkResponse({ type: StandardsDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  async update(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateStandardsDto,
  ): Promise<StandardsDto> {
    const s = await this.standards.update(user.organizationId, dto);
    this.live.emitStandardsUpdated(user.organizationId);
    return s;
  }
}
