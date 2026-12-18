import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseInterceptors,
} from '@nestjs/common';
import type { StaffUserResponse } from '@mensah-rentals/types';
import { cuidParamSchema } from '@mensah-rentals/validation';
import type { Request } from 'express';
import { z } from 'zod';
import { CurrentStaffUser } from '../auth/current-staff-user.decorator';
import { Public } from '../auth/public.decorator';
import { ZodBodyPipe } from '../auth/zod-body.pipe';
import { RequirePermissions } from '../authorization/require-permissions.decorator';
import { BoundedRateLimitStore } from '../common/bounded-rate-limit.store';
import { PrivateNoStoreInterceptor } from '../common/private-no-store.interceptor';
import { StaffLifecycleService } from './staff-lifecycle.service';

const name = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .refine((value) => !/\p{Cc}/u.test(value));
const profile = z.object({ firstName: name, lastName: name }).strict();
const invitation = profile.extend({
  email: z
    .string()
    .trim()
    .max(254)
    .email()
    .transform((value) => value.toLowerCase()),
  roleId: cuidParamSchema,
});
const setup = z
  .object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    password: z
      .string()
      .min(12)
      .max(128)
      .refine((value) => /\S/.test(value)),
  })
  .strict();
const actionSchema = z.enum([
  'disable',
  'reactivate',
  'revoke-sessions',
  'recover',
]);
const invitationAction = z.enum(['resend', 'cancel']);
const idPipe = new ZodBodyPipe(cuidParamSchema);

@Controller('admin/team')
@UseInterceptors(PrivateNoStoreInterceptor)
export class StaffLifecycleController {
  private readonly limits = new BoundedRateLimitStore();

  constructor(
    @Inject(StaffLifecycleService)
    private readonly staff: StaffLifecycleService,
  ) {}

  @Get('invitations/list')
  @RequirePermissions('user.view')
  list(@CurrentStaffUser() actor: StaffUserResponse) {
    return this.staff.invitations(actor.id);
  }

  @Post('invitations')
  @RequirePermissions('user.create')
  invite(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Body(new ZodBodyPipe(invitation)) input: z.infer<typeof invitation>,
  ) {
    this.limits.consume(
      actor.id,
      12,
      3600,
      'Staff setup issuance limit reached',
    );
    return this.staff.invite(actor.id, input);
  }

  @Post('invitations/:id/:action')
  @RequirePermissions('user.create')
  changeInvitation(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('id', idPipe) id: string,
    @Param('action', new ZodBodyPipe(invitationAction))
    action: z.infer<typeof invitationAction>,
  ) {
    if (action === 'resend')
      this.limits.consume(
        actor.id,
        12,
        3600,
        'Staff setup issuance limit reached',
      );
    return this.staff.changeInvitation(actor.id, id, action);
  }

  @Patch(':id/profile')
  @RequirePermissions('user.update')
  update(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('id', idPipe) id: string,
    @Body(new ZodBodyPipe(profile)) input: z.infer<typeof profile>,
  ) {
    return this.staff.update(actor.id, id, 'profile', input);
  }

  @Post(':id/:action')
  @RequirePermissions('user.update')
  accountAction(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('id', idPipe) id: string,
    @Param('action', new ZodBodyPipe(actionSchema))
    action: z.infer<typeof actionSchema>,
  ) {
    if (action === 'recover') {
      this.limits.consume(
        actor.id,
        12,
        3600,
        'Staff setup issuance limit reached',
      );
      return this.staff.recover(actor.id, id);
    }
    return this.staff.update(actor.id, id, action);
  }

  @Get(':id/activity')
  @RequirePermissions('user.view')
  activity(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('id', idPipe) id: string,
  ) {
    return this.staff.activity(actor.id, id);
  }
}

@Controller('auth/staff-setup')
@UseInterceptors(PrivateNoStoreInterceptor)
export class StaffSetupController {
  private readonly limits = new BoundedRateLimitStore();

  constructor(
    @Inject(StaffLifecycleService)
    private readonly staff: StaffLifecycleService,
  ) {}

  @Public()
  @Post()
  @HttpCode(204)
  accept(
    @Req() request: Request,
    @Body(new ZodBodyPipe(setup)) input: z.infer<typeof setup>,
  ) {
    this.limits.consume('global', 60, 60, 'Staff setup request limit reached');
    this.limits.consume(
      `ip:${request.ip ?? request.socket.remoteAddress ?? 'unknown'}`,
      15,
      60,
      'Staff setup request limit reached',
    );
    return this.staff.accept(input);
  }
}
