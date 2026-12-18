import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { StaffUserResponse } from '@mensah-rentals/types';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { FeatureSettingsService } from '../feature-settings/feature-settings.service';
import { OperationalAssignmentService } from './operational-assignment.service';
import { OperationalAssignmentController } from './work-summary.controller';

const user: StaffUserResponse = {
  id: 'staff-one',
  email: 'one@example.test',
  firstName: 'Test',
  lastName: 'Staff',
  status: 'ACTIVE',
  roles: [],
  permissionKeys: [],
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
  lastLoginAt: null,
};

describe('personal rental assignment HTTP boundary', () => {
  let app: INestApplication;
  let actor: StaffUserResponse | null;
  const list = vi.fn(async () => ({
    items: [],
    meta: { page: 1, pageSize: 15, total: 0, totalPages: 0 },
  }));
  const cookies = ['mensah_staff_session=test-token'];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [() => ({ STAFF_SESSION_COOKIE_NAME: 'mensah_staff_session' })],
        }),
        AuthModule,
      ],
      controllers: [OperationalAssignmentController],
      providers: [
        { provide: OperationalAssignmentService, useValue: { list } },
      ],
    })
      .overrideProvider(AuthService)
      .useValue({
        validateSession: vi.fn(async () =>
          actor ? { sessionId: 'test', user: actor } : null,
        ),
      })
      .overrideProvider(FeatureSettingsService)
      .useValue({ assertAvailable: vi.fn() })
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => app?.close());

  it('authenticates, requires its own capability, and rejects direct assignee filters', async () => {
    const server = request(app.getHttpServer());
    actor = null;
    await server
      .get('/admin/work-summary/assignments/rental-orders')
      .set('Cookie', cookies)
      .expect(401);
    actor = { ...user, permissionKeys: ['order.view'] };
    await server
      .get('/admin/work-summary/assignments/rental-orders')
      .set('Cookie', cookies)
      .expect(403);
    actor = { ...user, permissionKeys: ['operations.assignment.view'] };
    await server
      .get(
        '/admin/work-summary/assignments/rental-orders?assignedToUserId=staff-two',
      )
      .set('Cookie', cookies)
      .expect(400);
    await server
      .get('/admin/work-summary/assignments/rental-requests?page=2')
      .set('Cookie', cookies)
      .expect('Cache-Control', 'private, no-store')
      .expect(200);
    expect(list).toHaveBeenCalledExactlyOnceWith(user.id, 'rental-requests', 2);
  });
});
