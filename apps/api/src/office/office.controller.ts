import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { RangeQueryDto, toRange } from '../common/range.dto';
import { OfficeService } from './office.service';
import { OfficeDto } from './office.dto';

@ApiTags('office')
@ApiBearerAuth()
@Controller('office')
export class OfficeController {
  constructor(private readonly office: OfficeService) {}

  /** Visible employees with desk position, live status, score and trend vs the previous equal-length period. */
  @Get()
  @RequirePermission('office.view')
  @ApiOkResponse({ type: OfficeDto })
  get(@CurrentUser() user: AuthUser, @Query() q: RangeQueryDto): Promise<OfficeDto> {
    return this.office.get(user, toRange(q));
  }
}
