import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import { z } from 'zod';
import type { StaffUserResponse } from '@mensah-rentals/types';
import {
  cuidParamSchema,
  replaceRolePermissionsSchema,
  replaceUserRolesSchema,
  type ReplaceRolePermissionsInput,
  type ReplaceUserRolesInput,
} from '@mensah-rentals/validation';

import { CurrentStaffUser } from '../auth/current-staff-user.decorator';
import { ZodBodyPipe } from '../auth/zod-body.pipe';
import { PrivateNoStoreInterceptor } from '../common/private-no-store.interceptor';
import { AuthorizationRepository } from './authorization.repository';
import { AuthorizationService } from './authorization.service';
import { RequirePermissions } from './require-permissions.decorator';
import { getTeamMember, listTeam, teamDirectoryQuery } from './team-directory';

const createRoleSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(3)
      .max(60)
      .regex(/^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/),
    displayName: z.string().trim().min(2).max(80),
    description: z.string().trim().max(250).optional(),
  })
  .strict();

@Controller('admin')
@UseInterceptors(PrivateNoStoreInterceptor)
export class AuthorizationController {
  constructor(
    @Inject(AuthorizationService)
    private readonly authorization: AuthorizationService,
    @Inject(AuthorizationRepository)
    private readonly repository: AuthorizationRepository,
  ) {}

  @Get('team')
  @RequirePermissions('user.view')
  directory(
    @Query(new ZodBodyPipe(teamDirectoryQuery))
    query: z.infer<typeof teamDirectoryQuery>,
  ) {
    return listTeam(this.repository.prisma, query);
  }

  @Get('team/:userId')
  @RequirePermissions('user.view')
  async teamMember(
    @Param('userId', new ZodBodyPipe(cuidParamSchema)) userId: string,
  ) {
    const member = await getTeamMember(this.repository.prisma, userId);
    if (!member) throw new NotFoundException('Staff member not found');
    return member;
  }

  @Get('roles')
  @RequirePermissions('role.view')
  listRoles() {
    return this.authorization.listRoles();
  }

  @Post('roles')
  @RequirePermissions('role.create')
  createRole(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Body(new ZodBodyPipe(createRoleSchema))
    input: z.infer<typeof createRoleSchema>,
  ) {
    return this.authorization.createCustomRole(actor.id, input);
  }

  @Get('permissions')
  @RequirePermissions('role.view')
  listPermissions() {
    return this.authorization.listPermissions();
  }

  @Get('roles/:roleId')
  @RequirePermissions('role.view')
  getRole(@Param('roleId', new ZodBodyPipe(cuidParamSchema)) roleId: string) {
    return this.authorization.getRole(roleId);
  }

  @Put('roles/:roleId/permissions')
  @RequirePermissions('role.manage_permissions')
  replaceRolePermissions(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('roleId', new ZodBodyPipe(cuidParamSchema)) roleId: string,
    @Body(new ZodBodyPipe(replaceRolePermissionsSchema))
    input: ReplaceRolePermissionsInput,
  ) {
    return this.authorization.replaceRolePermissions(
      actor.id,
      roleId,
      input.permissionIds,
    );
  }

  @Put('users/:userId/roles')
  @RequirePermissions('user.role.manage')
  replaceUserRoles(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('userId', new ZodBodyPipe(cuidParamSchema)) userId: string,
    @Body(new ZodBodyPipe(replaceUserRolesSchema)) input: ReplaceUserRolesInput,
  ) {
    return this.authorization.replaceUserRoles(actor.id, userId, input.roleIds);
  }

  @Delete('users/:userId/roles/:roleId')
  @RequirePermissions('user.role.manage')
  removeUserRole(
    @CurrentStaffUser() actor: StaffUserResponse,
    @Param('userId', new ZodBodyPipe(cuidParamSchema)) userId: string,
    @Param('roleId', new ZodBodyPipe(cuidParamSchema)) roleId: string,
  ) {
    return this.authorization.removeUserRole(actor.id, userId, roleId);
  }
}
