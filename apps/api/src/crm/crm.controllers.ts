import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, RequirePermission } from '../common/decorators';
import { AuthUser } from '../common/auth-user';
import { ErrorResponseDto } from '../common/error.dto';
import { Activity, Company, Contact, Deal, Task } from '../database/entities';
import { CrmService } from './crm.service';
import {
  CreateActivityDto,
  CreateCompanyDto,
  CreateContactDto,
  CreateDealDto,
  CreateTaskDto,
  ContactQueryDto,
  DealQueryDto,
  ReviewTaskDto,
  OwnerQueryDto,
  PageQueryDto,
  UpdateActivityDto,
  UpdateCompanyDto,
  UpdateContactDto,
  UpdateDealDto,
  UpdateTaskDto,
} from './crm.dto';

// Five small explicit controllers (rather than a generic factory) so the Swagger
// plugin and ValidationPipe see real parameter types. All logic is in CrmService.

@ApiTags('crm')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@ApiBadRequestResponse({ type: ErrorResponseDto })
@Controller('companies')
export class CompaniesController {
  constructor(private readonly crm: CrmService) {}
  @Get() @ApiOkResponse({ type: [Company] }) list(
    @CurrentUser() u: AuthUser,
    @Query() q: PageQueryDto,
  ) {
    return this.crm.list('companies', u, q) as Promise<Company[]>;
  }
  @Get(':id')
  @ApiOkResponse({ type: Company })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.get('companies', u, id) as Promise<Company>;
  }
  @Post() @ApiOkResponse({ type: Company }) create(
    @CurrentUser() u: AuthUser,
    @Body() dto: CreateCompanyDto,
  ) {
    return this.crm.create('companies', u, { ...dto }) as Promise<Company>;
  }
  @Patch(':id') @ApiOkResponse({ type: Company }) update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
  ) {
    return this.crm.update('companies', u, id, { ...dto }) as Promise<Company>;
  }
  @Delete(':id')
  @RequirePermission('crm.delete')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.remove('companies', u, id);
  }
}

@ApiTags('crm')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@ApiBadRequestResponse({ type: ErrorResponseDto })
@Controller('contacts')
export class ContactsController {
  constructor(private readonly crm: CrmService) {}
  @Get() @ApiOkResponse({ type: [Contact] }) list(
    @CurrentUser() u: AuthUser,
    @Query() q: ContactQueryDto,
  ) {
    return this.crm.list('contacts', u, q, { companyId: q.companyId }) as Promise<Contact[]>;
  }
  @Get(':id')
  @ApiOkResponse({ type: Contact })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.get('contacts', u, id) as Promise<Contact>;
  }
  @Post() @ApiOkResponse({ type: Contact }) create(
    @CurrentUser() u: AuthUser,
    @Body() dto: CreateContactDto,
  ) {
    return this.crm.create('contacts', u, { ...dto }) as Promise<Contact>;
  }
  @Patch(':id') @ApiOkResponse({ type: Contact }) update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.crm.update('contacts', u, id, { ...dto }) as Promise<Contact>;
  }
  @Delete(':id')
  @RequirePermission('crm.delete')
  @HttpCode(204)
  @ApiNoContentResponse()
  remove(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.remove('contacts', u, id);
  }
}

@ApiTags('crm')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@ApiBadRequestResponse({ type: ErrorResponseDto })
@Controller('deals')
export class DealsController {
  constructor(private readonly crm: CrmService) {}
  @Get() @ApiOkResponse({ type: [Deal] }) list(
    @CurrentUser() u: AuthUser,
    @Query() q: DealQueryDto,
  ) {
    return this.crm.list('deals', u, q, {
      stage: q.stage,
      ownerId: q.ownerId,
      companyId: q.companyId,
    }) as Promise<Deal[]>;
  }
  @Get(':id') @ApiOkResponse({ type: Deal }) @ApiNotFoundResponse({ type: ErrorResponseDto }) get(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.crm.get('deals', u, id) as Promise<Deal>;
  }
  @Post() @ApiOkResponse({ type: Deal }) create(
    @CurrentUser() u: AuthUser,
    @Body() dto: CreateDealDto,
  ) {
    return this.crm.create('deals', u, { ...dto }) as Promise<Deal>;
  }
  /** Moving a deal to WON or LOST sets closedAt; moving it back clears it. */
  @Patch(':id') @ApiOkResponse({ type: Deal }) update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDealDto,
  ) {
    return this.crm.update('deals', u, id, { ...dto }) as Promise<Deal>;
  }
  @Delete(':id') @HttpCode(204) @ApiNoContentResponse() remove(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.crm.remove('deals', u, id);
  }
}

@ApiTags('crm')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@ApiBadRequestResponse({ type: ErrorResponseDto })
@Controller('activities')
export class ActivitiesController {
  constructor(private readonly crm: CrmService) {}
  @Get() @ApiOkResponse({ type: [Activity] }) list(
    @CurrentUser() u: AuthUser,
    @Query() q: OwnerQueryDto,
  ) {
    return this.crm.list('activities', u, q, { employeeId: q.employeeId }) as Promise<Activity[]>;
  }
  @Get(':id')
  @ApiOkResponse({ type: Activity })
  @ApiNotFoundResponse({ type: ErrorResponseDto })
  get(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.get('activities', u, id) as Promise<Activity>;
  }
  @Post() @ApiOkResponse({ type: Activity }) create(
    @CurrentUser() u: AuthUser,
    @Body() dto: CreateActivityDto,
  ) {
    return this.crm.create('activities', u, { ...dto }) as Promise<Activity>;
  }
  @Patch(':id') @ApiOkResponse({ type: Activity }) update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateActivityDto,
  ) {
    return this.crm.update('activities', u, id, { ...dto }) as Promise<Activity>;
  }
  @Delete(':id') @HttpCode(204) @ApiNoContentResponse() remove(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.crm.remove('activities', u, id);
  }
}

@ApiTags('crm')
@ApiBearerAuth()
@ApiForbiddenResponse({ type: ErrorResponseDto })
@ApiBadRequestResponse({ type: ErrorResponseDto })
@Controller('tasks')
export class TasksController {
  constructor(private readonly crm: CrmService) {}
  @Get() @ApiOkResponse({ type: [Task] }) list(
    @CurrentUser() u: AuthUser,
    @Query() q: OwnerQueryDto,
  ) {
    return this.crm.list('tasks', u, q, { employeeId: q.employeeId }) as Promise<Task[]>;
  }
  @Get(':id') @ApiOkResponse({ type: Task }) @ApiNotFoundResponse({ type: ErrorResponseDto }) get(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.crm.get('tasks', u, id) as Promise<Task>;
  }
  @Post() @ApiOkResponse({ type: Task }) create(
    @CurrentUser() u: AuthUser,
    @Body() dto: CreateTaskDto,
  ) {
    return this.crm.create('tasks', u, { ...dto }) as Promise<Task>;
  }
  @Patch(':id') @ApiOkResponse({ type: Task }) update(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.crm.update('tasks', u, id, { ...dto }) as Promise<Task>;
  }
  /** Checker approves the completed task, or sends it back to the assignee. */
  @Post(':id/review')
  @HttpCode(200)
  @ApiOkResponse({ type: Task })
  review(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTaskDto,
  ) {
    return this.crm.reviewTask(u, id, dto.approve) as Promise<Task>;
  }
  @Delete(':id') @HttpCode(204) @ApiNoContentResponse() remove(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.crm.remove('tasks', u, id);
  }
}
