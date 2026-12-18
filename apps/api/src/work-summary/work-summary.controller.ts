import {
  Controller,
  Get,
  Header,
  Inject,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import type { StaffUserResponse } from '@mensah-rentals/types';

import { CurrentStaffUser } from '../auth/current-staff-user.decorator';
import { ZodBodyPipe } from '../auth/zod-body.pipe';
import { RequirePermissions } from '../authorization/require-permissions.decorator';
import { RequireFeature } from '../feature-settings/requires-feature.decorator';
import { PrivateNoStoreInterceptor } from '../common/private-no-store.interceptor';
import {
  OperationalAssignmentService,
  operationalAssignmentPermission,
  operationalAssignmentQuery,
} from './operational-assignment.service';
import { WorkSummaryService } from './work-summary.service';

@Controller('admin/work-summary')
export class WorkSummaryController {
  constructor(
    @Inject(WorkSummaryService) private readonly summary: WorkSummaryService,
  ) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  get(@CurrentStaffUser() actor: StaffUserResponse) {
    return this.summary.get(actor);
  }
}

@Controller('admin/work-summary/assignments')
@RequirePermissions(operationalAssignmentPermission)
@UseInterceptors(PrivateNoStoreInterceptor)
export class OperationalAssignmentController {
  constructor(
    @Inject(OperationalAssignmentService)
    private readonly assignments: OperationalAssignmentService,
  ) {}

  @Get('rental-requests')
  @RequireFeature('RENTAL_REQUESTS')
  requests(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Query(new ZodBodyPipe(operationalAssignmentQuery)) query: { page: number },
  ) {
    return this.assignments.list(actor.id, 'rental-requests', query.page);
  }

  @Get('rental-orders')
  @RequireFeature('QUOTES_AND_ORDERS')
  orders(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Query(new ZodBodyPipe(operationalAssignmentQuery)) query: { page: number },
  ) {
    return this.assignments.list(actor.id, 'rental-orders', query.page);
  }
}
