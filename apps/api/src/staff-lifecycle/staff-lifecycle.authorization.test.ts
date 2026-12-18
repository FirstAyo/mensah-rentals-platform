import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { StaffUserResponse } from '@mensah-rentals/types';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { StaffLifecycleModule } from './staff-lifecycle.module';
import { StaffLifecycleService } from './staff-lifecycle.service';

const origin = 'http://localhost:3001';
const id = 'ck12345678901234567890123';
const safeActor: StaffUserResponse = {
  id,
  createdAt: '',
  updatedAt: '',
  email: 'operator@example.test',
  firstName: 'Operator',
  lastName: 'Test',
  status: 'ACTIVE',
  roles: [],
  permissionKeys: [],
  lastLoginAt: null,
};

describe('staff lifecycle real API guards', () => {
  let app: INestApplication;
  let actor: StaffUserResponse | null;
  const staff = {
    invite: vi.fn().mockResolvedValue({ id }),
    accept: vi.fn().mockResolvedValue(undefined),
    update: vi.fn().mockResolvedValue({ id }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              ADMIN_ORIGIN: origin,
              AUTH_COOKIE_SECURE: false,
              AUTH_LOGIN_RATE_LIMIT: 100,
              AUTH_LOGIN_RATE_WINDOW_SECONDS: 60,
              STAFF_SESSION_COOKIE_NAME: 'mensah_staff_session',
              STAFF_SESSION_TTL_HOURS: 12,
            }),
          ],
        }),
        AuthModule,
        StaffLifecycleModule,
      ],
    })
      .overrideProvider(AuthService)
      .useValue({
        validateSession: vi.fn(async () =>
          actor ? { user: actor, sessionId: 'session-id' } : null,
        ),
      })
      .overrideProvider(StaffLifecycleService)
      .useValue(staff)
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });
  afterAll(async () => app.close());

  it('requires an authorized session for invitations and profile changes', async () => {
    const invite = () =>
      request(app.getHttpServer())
        .post('/admin/team/invitations')
        .set('Origin', origin)
        .set('Cookie', 'mensah_staff_session=test')
        .send({
          firstName: 'Example',
          lastName: 'Employee',
          email: 'EMPLOYEE@example.test',
          roleId: id,
        });
    actor = null;
    await invite().expect(401);
    actor = safeActor;
    await invite().expect(403);
    await request(app.getHttpServer())
      .patch(`/admin/team/${id}/profile`)
      .set('Origin', origin)
      .set('Cookie', 'mensah_staff_session=test')
      .send({ firstName: 'Example', lastName: 'Employee' })
      .expect(403);
    expect(staff.update).not.toHaveBeenCalled();
    expect(staff.invite).not.toHaveBeenCalled();
    actor = { ...safeActor, permissionKeys: ['user.create'] };
    await invite().expect(201).expect('Cache-Control', 'private, no-store');
    expect(staff.invite).toHaveBeenCalledExactlyOnceWith(
      id,
      expect.objectContaining({ email: 'employee@example.test' }),
    );
  });

  it('requires exact origin, JSON and bounded token/password schema for staff setup', async () => {
    actor = null;
    const setup = () => request(app.getHttpServer()).post('/auth/staff-setup');
    const valid = {
      token: 't'.repeat(43),
      password: 'a local example password',
    };
    await setup()
      .set('Origin', 'http://foreign.example')
      .send(valid)
      .expect(403);
    await setup().set('Origin', origin).type('text').send('wrong').expect(415);
    await setup()
      .set('Origin', origin)
      .send({ ...valid, token: 'short' })
      .expect(400);
    expect(staff.accept).not.toHaveBeenCalled();
    await setup()
      .set('Origin', origin)
      .send(valid)
      .expect(204)
      .expect('Cache-Control', 'private, no-store');
    expect(staff.accept).toHaveBeenCalledTimes(1);
  });
});
