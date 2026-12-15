import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalysisReport } from '../database/entities';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';

@Module({
  imports: [TypeOrmModule.forFeature([AnalysisReport])],
  controllers: [AnalysisController],
  providers: [AnalysisService],
})
export class AnalysisModule {}
