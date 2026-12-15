import { Module } from '@nestjs/common';
import {
  ActivitiesController,
  CompaniesController,
  ContactsController,
  DealsController,
  TasksController,
} from './crm.controllers';
import { CrmService } from './crm.service';

@Module({
  controllers: [
    CompaniesController,
    ContactsController,
    DealsController,
    ActivitiesController,
    TasksController,
  ],
  providers: [CrmService],
})
export class CrmModule {}
