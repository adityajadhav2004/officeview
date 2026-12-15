import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { DepartmentsService } from './departments.service';
import { CreateDepartmentDto, DepartmentDto, UpdateDepartmentDto } from './departments.dto';

@ApiTags('departments')
@ApiBearerAuth()
@Controller('departments')
export class DepartmentsController {
  constructor(private readonly departments: DepartmentsService) {}

  /** Departments the caller can see (ALL scope: every one; otherwise their own). */
  @Get()
  @ApiOkResponse({ type: [DepartmentDto] })
  list(@CurrentUser() user: AuthUser): Promise<DepartmentDto[]> {
    return this.departments.listVisible(user);
  }

  @Post()
  @RequirePermission('departments.manage')
  @ApiOkResponse({ type: DepartmentDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateDepartmentDto): Promise<DepartmentDto> {
    return this.departments.create(user, dto);
  }

  @Patch(':id')
  @RequirePermission('departments.manage')
  @ApiOkResponse({ type: DepartmentDto })
  @ApiForbiddenResponse({ type: ErrorResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto,
  ): Promise<DepartmentDto> {
    return this.departments.update(user, id, dto);
  }
}
