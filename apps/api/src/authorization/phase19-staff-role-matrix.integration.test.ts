import type { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { hashPassword } from '@mensah-rentals/auth';
import { prisma, runRbacSeed } from '@mensah-rentals/database';
import { SYSTEM_ROLES } from '@mensah-rentals/rbac';
import cookieParser from 'cookie-parser';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, expect, it, describe } from 'vitest';
import { AuthModule } from '../auth/auth.module';
import { InventoryExportService } from '../inventory/inventory-export.service';

function isIsolatedDatabase() {
  try {
    const url = new URL(process.env.DATABASE_URL ?? '');
    return (
      process.env.NODE_ENV === 'test' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      url.pathname === '/mensah_rentals_test'
    );
  } catch {
    return false;
  }
}

describe.runIf(isIsolatedDatabase())(
  'Phase 19.3 isolated staff role matrix',
  () => {
    let app: INestApplication;
    const users = new Map<string, { id: string; email: string }>();
    const password = `Local-fixture-${randomUUID()}`;
    const exportService = new InventoryExportService();
    const origin = 'http://localhost:3001';
    beforeAll(async () => {
      await runRbacSeed(prisma, { NODE_ENV: 'test' });
      const passwordHash = await hashPassword(password);
      for (const definition of SYSTEM_ROLES) {
        const role = await prisma.role.findUniqueOrThrow({
          where: { name: definition.name },
        });
        const user = await prisma.user.create({
          data: {
            email: `phase193-${randomUUID()}@example.test`,
            firstName: 'Phase19',
            lastName: definition.name,
            passwordHash,
            status: 'ACTIVE',
            roles: { create: { roleId: role.id } },
          },
          select: { id: true, email: true },
        });
        users.set(definition.name, user);
      }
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
        ],
      }).compile();
      app = module.createNestApplication();
      app.use(cookieParser());
      await app.init();
    }, 30_000);

    afterAll(async () => {
      if (app) await app.close();
      if (users.size && isIsolatedDatabase())
        await prisma.user.deleteMany({
          where: { id: { in: [...users.values()].map(({ id }) => id) } },
        });
      await prisma.$disconnect();
    });

    it.each(['SUPER_ADMIN', 'ADMIN', 'EDITOR', 'STAFF', 'SALES_PERSON'])(
      'signs in as a separate %s account and enforces Team/export access',
      async (name) => {
        const user = users.get(name)!;
        const privileged = ['SUPER_ADMIN', 'ADMIN'].includes(name);
        const signedIn = await request(app.getHttpServer())
          .post('/auth/login')
          .set('Origin', origin)
          .send({ email: user.email, password })
          .expect(200);
        expect(
          signedIn.body.user.roles.map(
            ({ name: role }: { name: string }) => role,
          ),
        ).toEqual([name]);
        const cookie = (
          signedIn.headers['set-cookie'] as unknown as string[]
        )[0]!.split(';')[0]!;
        await request(app.getHttpServer())
          .get('/admin/team')
          .set('Cookie', cookie)
          .expect(privileged ? 200 : 403);
        const preview = exportService.preview(user.id, {
          format: 'csv',
          lifecycle: 'ACTIVE',
        });
        if (privileged)
          await expect(preview).resolves.toMatchObject({
            count: expect.any(Number),
          });
        else await expect(preview).rejects.toThrow('Inventory export requires');
      },
    );
  },
);
