import {
  Body,
  Controller,
  Inject,
  Post,
  Res,
  UseInterceptors,
} from '@nestjs/common';
import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { StaffUserResponse } from '@mensah-rentals/types';
import type { z } from 'zod';
import { CurrentStaffUser } from '../auth/current-staff-user.decorator';
import { ZodBodyPipe } from '../auth/zod-body.pipe';
import { RequirePermissions } from '../authorization/require-permissions.decorator';
import { RequireFeature } from '../feature-settings/requires-feature.decorator';
import { InventoryNoStoreInterceptor } from './inventory-no-store.interceptor';
import {
  INVENTORY_EXPORT_PERMISSIONS,
  InventoryExportService,
  inventoryExportSchema,
} from './inventory-export.service';

@Controller('admin/inventory/exports')
@RequireFeature('INVENTORY_TRACKING')
@RequirePermissions(...INVENTORY_EXPORT_PERMISSIONS)
@UseInterceptors(InventoryNoStoreInterceptor)
@UseGuards(ThrottlerGuard)
@Throttle({ default: { limit: 12, ttl: 60_000 } })
export class InventoryExportController {
  constructor(
    @Inject(InventoryExportService)
    private readonly service: InventoryExportService,
  ) {}

  @Post('preview')
  preview(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Body(new ZodBodyPipe(inventoryExportSchema))
    input: z.infer<typeof inventoryExportSchema>,
  ) {
    return this.service.preview(actor.id, input);
  }

  @Post()
  async download(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Body(new ZodBodyPipe(inventoryExportSchema))
    input: z.infer<typeof inventoryExportSchema>,
    @Res() response: Response,
  ) {
    const result = await this.service.download(actor.id, input);
    response.setHeader('Content-Type', result.mime);
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="${result.filename}"`,
    );
    response.status(200).send(result.content);
  }
}
