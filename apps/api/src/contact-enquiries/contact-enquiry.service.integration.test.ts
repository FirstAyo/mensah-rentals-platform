import { randomUUID } from 'node:crypto';

import { ConflictException } from '@nestjs/common';
import { prisma, runRbacSeed } from '@mensah-rentals/database';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { ContactEnquiryService } from './contact-enquiry.service';
import { ContactEnquiryEmailWorker } from './contact-enquiry-email.worker';
import { OutboundEmailDeliveryService } from '../cart-enquiries/outbound-email-delivery.service';
import {
  assignEnquiry,
  enquiryAssignment,
} from '../authorization/enquiry-assignment';

const service = new ContactEnquiryService();
const marker = randomUUID().replaceAll('-', '');
const actorId = `c${marker.slice(0, 24)}`;
function input(operationId = randomUUID()) {
  return {
    company: 'Test Production',
    email: `customer-${marker}@example.test`,
    enquiryType: 'RENTAL_PROJECT' as const,
    message: 'We need equipment for a guarded integration test production.',
    name: 'Test Customer',
    operationId,
    phone: null,
    website: '',
  };
}

beforeAll(async () => {
  await runRbacSeed(prisma);
  const manager = await prisma.role.findUniqueOrThrow({
    where: { name: 'ADMIN' },
  });
  await prisma.user.create({
    data: {
      email: `contact-staff-${marker}@example.test`,
      firstName: 'Contact',
      id: actorId,
      lastName: 'Reviewer',
      passwordHash: 'not-a-real-password-hash',
      status: 'ACTIVE',
      roles: { create: { roleId: manager.id } },
    },
  });
});

afterAll(async () => {
  // Audit events and their source enquiry are deliberately immutable. The
  // guarded test database is reset before each repository test run, so this
  // suite must not weaken production integrity merely to delete its fixture.
  await prisma.$disconnect();
});

describe('contact enquiry persistence', () => {
  it('queues one inbox copy, preserves the enquiry on delivery failure and retries', async () => {
    const data = input();
    const receipt = await service.submit(data);
    expect(await service.submit(data)).toEqual(receipt);
    const enquiry = await prisma.contactEnquiry.findUniqueOrThrow({
      where: { operationId: data.operationId },
      include: { outboundEmails: true },
    });
    expect(enquiry.outboundEmails).toHaveLength(1);
    const email = enquiry.outboundEmails[0]!;
    expect(email.recipient).toBe('info@mensahrentals.com');
    expect(email.textBody).toContain(data.message);
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error('SMTP unavailable'))
      .mockResolvedValue({ providerMessageId: 'test-contact' });
    const transport = { isAvailable: () => true, send };
    const worker = new ContactEnquiryEmailWorker(
      new OutboundEmailDeliveryService(transport),
      transport,
    );
    await worker.flush();
    expect(
      await prisma.outboundEmail.findUnique({ where: { id: email.id } }),
    ).toMatchObject({ status: 'FAILED' });
    expect(
      await prisma.contactEnquiry.count({ where: { id: enquiry.id } }),
    ).toBe(1);
    await worker.flush();
    expect(send).toHaveBeenCalledTimes(1);
    await prisma.outboundEmail.update({
      where: { id: email.id },
      data: { nextAttemptAt: new Date(0) },
    });
    await worker.flush();
    expect(
      await prisma.outboundEmail.findUnique({ where: { id: email.id } }),
    ).toMatchObject({ status: 'SENT', attemptCount: 2 });
    expect(send).toHaveBeenLastCalledWith(
      expect.objectContaining({
        replyTo: { address: data.email, name: data.name },
      }),
    );
  });

  it('queues one copy for an older enquiry without changing its original message', async () => {
    const { website: _website, ...data } = input();
    const enquiry = await prisma.contactEnquiry.create({
      data: {
        ...data,
        referenceNumber: `LEGACY-${marker.slice(0, 12)}`,
        payloadHash: 'a'.repeat(64),
      },
    });
    await Promise.all([
      service.sendCopy(enquiry.id, actorId),
      service.sendCopy(enquiry.id, actorId),
    ]);
    const copies = await prisma.outboundEmail.findMany({
      where: { contactEnquiryId: enquiry.id },
    });
    expect(copies).toHaveLength(1);
    expect(copies[0]).toMatchObject({
      recipient: 'info@mensahrentals.com',
      status: 'QUEUED',
    });
    expect(copies[0]?.textBody).toContain(data.message);
    expect(await service.get(enquiry.id)).toMatchObject({
      message: data.message,
      emailStatus: 'QUEUED',
    });
    await prisma.outboundEmail.update({
      where: { id: copies[0]!.id },
      data: {
        status: 'SENT',
        sentAt: new Date(0),
        attemptCount: 5,
        updatedAt: new Date(0),
      },
    });
    await service.sendCopy(enquiry.id, actorId);
    expect(await service.get(enquiry.id)).toMatchObject({
      emailStatus: 'QUEUED',
    });
  });

  it('keeps a new enquiry manager-only and revokes the former assignee after reassignment', async () => {
    const submitted = await service.submit({
      ...input(),
      email: `assigned-contact-${marker}@example.test`,
    });
    const row = await prisma.contactEnquiry.findUniqueOrThrow({
      where: { referenceNumber: submitted.referenceNumber! },
    });
    const role = await prisma.role.findUniqueOrThrow({
      where: { name: 'SALES_PERSON' },
    });
    const staff = await Promise.all(
      ['a', 'b'].map((suffix) =>
        prisma.user.create({
          data: {
            email: `contact-scope-${suffix}-${marker}@example.test`,
            firstName: 'Contact',
            lastName: `Sales ${suffix}`,
            passwordHash: 'not-used',
            status: 'ACTIVE',
            roles: { create: { roleId: role.id } },
          },
        }),
      ),
    );
    const [first, second] = staff as [
      (typeof staff)[number],
      (typeof staff)[number],
    ];
    await expect(service.get(row.id, first.id)).rejects.toThrow('not found');
    await expect(
      enquiryAssignment('contact', row.id, first.id),
    ).rejects.toThrow('Only managers');
    await expect(
      assignEnquiry('contact', row.id, actorId, first.id),
    ).resolves.toMatchObject({ assignedToUserId: first.id });
    await expect(service.get(row.id, first.id)).resolves.toMatchObject({
      id: row.id,
    });
    await expect(service.get(row.id, second.id)).rejects.toThrow('not found');
    await expect(
      service.updateStatus(row.id, second.id, {
        status: 'READ',
        operationId: randomUUID(),
      }),
    ).rejects.toThrow('not found');
    await assignEnquiry('contact', row.id, actorId, second.id);
    await expect(service.get(row.id, first.id)).rejects.toThrow('not found');
    await expect(service.get(row.id, second.id)).resolves.toMatchObject({
      id: row.id,
    });
  });
  it('stores one allowlisted enquiry and returns only a safe receipt', async () => {
    const before = await operationalCounts();
    const result = await service.submit(input());
    expect(result).toMatchObject({ accepted: true });
    expect(result.referenceNumber).toMatch(/^ENQ-\d{8}-[A-F0-9]{8}$/);
    expect(JSON.stringify(result)).not.toMatch(
      /payloadHash|operationId|inventory|permission|staff|session|capability/i,
    );
    expect(await operationalCounts()).toEqual(before);
  });

  it('is concurrency-safe and rejects conflicting operation reuse', async () => {
    const operationId = randomUUID();
    const payload = input(operationId);
    const [first, second] = await Promise.all([
      service.submit(payload),
      service.submit(payload),
    ]);
    expect(first.referenceNumber).toBe(second.referenceNumber);
    expect(await prisma.contactEnquiry.count({ where: { operationId } })).toBe(
      1,
    );
    await expect(
      service.submit({
        ...payload,
        message: 'A different sufficiently long message.',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('silently accepts the honeypot without storing a record', async () => {
    const payload = input();
    const result = await service.submit({
      ...payload,
      website: 'https://spam.example',
    });
    expect(result).toEqual(
      expect.objectContaining({ accepted: true, referenceNumber: null }),
    );
    expect(
      await prisma.contactEnquiry.findUnique({
        where: { operationId: payload.operationId },
      }),
    ).toBeNull();
  });

  it('supports audited staff status changes while submission fields remain immutable', async () => {
    const receipt = await service.submit(input());
    const enquiry = await prisma.contactEnquiry.findUniqueOrThrow({
      where: { referenceNumber: receipt.referenceNumber! },
    });
    const operationId = randomUUID();
    const updated = await service.updateStatus(enquiry.id, actorId, {
      operationId,
      status: 'READ',
    });
    expect(updated.status).toBe('READ');
    expect(updated.statusUpdatedBy?.id).toBe(actorId);
    expect(
      await prisma.platformAuditEvent.count({
        where: { sourceKey: `contact-enquiry-status:${operationId}` },
      }),
    ).toBe(1);
    await service.updateStatus(enquiry.id, actorId, {
      operationId,
      status: 'READ',
    });
    expect(
      await prisma.platformAuditEvent.count({
        where: { sourceKey: `contact-enquiry-status:${operationId}` },
      }),
    ).toBe(1);
    await expect(
      prisma.contactEnquiry.update({
        data: { name: 'Rewritten customer' },
        where: { id: enquiry.id },
      }),
    ).rejects.toThrow(/immutable/i);
  });
});

async function operationalCounts() {
  const [inventory, items, transactions, reservations] = await Promise.all([
    prisma.inventory.count(),
    prisma.inventoryItem.count(),
    prisma.inventoryTransaction.count(),
    prisma.inventoryReservation.count(),
  ]);
  return { inventory, items, reservations, transactions };
}
