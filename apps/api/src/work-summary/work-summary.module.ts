import { Module } from '@nestjs/common';

import {
  OperationalAssignmentController,
  WorkSummaryController,
} from './work-summary.controller';
import { OperationalAssignmentService } from './operational-assignment.service';
import { WorkSummaryService } from './work-summary.service';

@Module({
  controllers: [WorkSummaryController, OperationalAssignmentController],
  providers: [WorkSummaryService, OperationalAssignmentService],
})
export class WorkSummaryModule {}
