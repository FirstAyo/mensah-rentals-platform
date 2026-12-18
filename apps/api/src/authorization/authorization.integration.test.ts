import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { StaffUserResponse } from '@mensah-rentals/types';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { AuthorizationRepository } from './authorization.repository';
import { AuthorizationService } from './authorization.service';

const baseUser: StaffUserResponse = {
  createdAt: '2026-07-18T00:00:00.000Z',
  email: 'staff@example.com',
  firstName: 'Staff',
  id: 'staff-id',
  lastLoginAt: null,
  lastName: 'Member',
  permissionKeys: [],
  roles: [],
  status: 'ACTIVE',
  updatedAt: '2026-07-18T00:00:00.000Z',
};

describe('real administrative RBAC route guards', () => {
  let app: INestApplication;
  let currentUser: StaffUserResponse | null = null;
  const findTeam = vi.fn(async () => []);
  const findMember = vi.fn(async () => ({
    id: 'ck12345678901234567890123',
    firstName: 'Test',
    lastName: 'Member',
    email: 'member@example.test',
    lastLoginAt: null,
    createdAt: new Date('2026-07-18T00:00:00Z'),
    status: 'ACTIVE',
    roles: [
      {
        role: {
          id: 'role-id',
          name: 'SUPER_ADMIN',
          displayName: 'Legacy label',
        },
      },
    ],
  }));
  const listRoles = vi.fn(async () => [
    {
      createdAt: baseUser.createdAt,
      description: 'Test role',
      displayName: 'Test Role',
      id: 'role-id',
      isSystem: false,
      name: 'TEST_ROLE',
      permissionCount: 1,
      assignedUserCount: 0,
      updatedAt: baseUser.updatedAt,
    },
  ]);

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              ADMIN_ORIGIN: 'http://localhost:3001',
              AUTH_COOKIE_SECURE: false,
              AUTH_LOGIN_RATE_LIMIT: 100,
              AUTH_LOGIN_RATE_WINDOW_SECONDS: 60,
              STAFF_SESSION_COOKIE_NAME: 'mensah_staff_session',
              STAFF_SESSION_TTL_HOURS: 12,
            }),
          ],
        }),
        AuthModule,
      ],
    })
      .overrideProvider(AuthService)
      .useValue({
        validateSession: vi.fn(async () =>
          currentUser ? { sessionId: 'session-id', user: currentUser } : null,
        ),
      })
      .overrideProvider(AuthorizationService)
      .useValue({ listRoles })
      .overrideProvider(AuthorizationRepository)
      .useValue({
        prisma: {
          $transaction: (queries: Promise<unknown>[]) => Promise.all(queries),
          role: { findMany: vi.fn(async () => []) },
          staffSetup: { count: vi.fn(async () => 0) },
          user: {
            count: vi.fn(async () => 0),
            findMany: findTeam,
            findUnique: findMember,
          },
        },
      })
      .compile();

    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();
  });

  afterAll(async () => app.close());

  it('returns 401 without a valid staff session', async () => {
    currentUser = null;
    await request(app.getHttpServer())
      .get('/admin/roles')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(401);
  });

  it('returns 403 when the authenticated staff user lacks role.view', async () => {
    currentUser = baseUser;
    await request(app.getHttpServer())
      .get('/admin/roles')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(403);
    expect(listRoles).not.toHaveBeenCalled();
  });

  it('calls the real controller only when role.view is effective', async () => {
    currentUser = { ...baseUser, permissionKeys: ['role.view'] };
    const response = await request(app.getHttpServer())
      .get('/admin/roles')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(200);
    expect(response.body[0]).toMatchObject({ name: 'TEST_ROLE' });
    expect(JSON.stringify(response.body)).not.toMatch(/passwordHash|tokenHash/);
  });

  it('requires user.view and protects private directory responses', async () => {
    const server = app.getHttpServer();
    currentUser = { ...baseUser, permissionKeys: ['role.view'] };
    await request(server)
      .get('/admin/team')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(403);
    expect(findTeam).not.toHaveBeenCalled();
    currentUser = { ...baseUser, permissionKeys: ['user.view'] };
    await request(server)
      .get('/admin/team?page=0')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(400);
    const response = await request(server)
      .get('/admin/team?page=2&status=ACTIVE&search=staff%20member')
      .set('Cookie', 'mensah_staff_session=opaque')
      .expect(200)
      .expect('Cache-Control', 'private, no-store');
    expect(response.body).toEqual({
      members: [],
      roles: [],
      total: 0,
      page: 2,
      pageSize: 25,
      summary: { active: 0, disabled: 0, pending: 0 },
    });
    expect(findTeam).toHaveBeenCalledWith(
      expect.objectContaining({
        skip: 25,
        take: 25,
        where: expect.objectContaining({
          status: 'ACTIVE',
          AND: [
            expect.objectContaining({ OR: expect.any(Array) }),
            expect.objectContaining({ OR: expect.any(Array) }),
          ],
        }),
      }),
    );
    const [query] = findTeam.mock.calls.at(-1) as unknown as [
      { select: object },
    ];
    expect(query.select).not.toHaveProperty('passwordHash');
    expect(query.select).not.toHaveProperty('sessions');
  });

  it('protects direct Team member access and maps the legacy Owner label', async () => {
    const getMember = () =>
      request(app.getHttpServer())
        .get('/admin/team/ck12345678901234567890123')
        .set('Cookie', 'mensah_staff_session=opaque');
    currentUser = { ...baseUser, permissionKeys: ['role.view'] };
    await getMember().expect(403);
    expect(findMember).not.toHaveBeenCalled();
    currentUser = { ...baseUser, permissionKeys: ['user.view'] };
    const result = await getMember()
      .expect(200)
      .expect('Cache-Control', 'private, no-store');
    expect(result.body).toMatchObject({
      email: 'member@example.test',
      roles: [{ name: 'SUPER_ADMIN', displayName: 'Owner' }],
    });
  });
});
