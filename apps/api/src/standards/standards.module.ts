import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Standard } from '../database/entities';
import { StandardsController } from './standards.controller';
import { StandardsService } from './standards.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Standard])],
  controllers: [StandardsController],
  providers: [StandardsService],
  exports: [StandardsService],
})
export class StandardsModule {}
