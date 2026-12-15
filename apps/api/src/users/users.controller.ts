import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { UsersService } from './users.service';
import { CreateUserDto, UpdateUserDto, UserAccessDto } from './users.dto';

/** Access management (IT head / ADMIN by default): users, their roles, departments, views and permissions. */
@ApiTags('users')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@RequirePermission('users.manage')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOkResponse({ type: [UserAccessDto] })
  list(@CurrentUser() user: AuthUser): Promise<UserAccessDto[]> {
    return this.users.list(user.organizationId);
  }

  @Post()
  @ApiOkResponse({ type: UserAccessDto })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto): Promise<UserAccessDto> {
    return this.users.create(user, dto);
  }

  /** Change role / view scope / permissions / department. null resets scope or permissions to the role default. */
  @Patch(':id')
  @ApiOkResponse({ type: UserAccessDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserAccessDto> {
    return this.users.update(user, id, dto);
  }
}
