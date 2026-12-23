import { createHash, randomUUID } from 'node:crypto';

import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ContactEnquiryStatus, Prisma, prisma } from '@mensah-rentals/database';
import type {
  AdminContactEnquiryResponse,
  AdminContactEnquirySummaryResponse,
  PublicContactEnquiryReceiptResponse,
} from '@mensah-rentals/types';
import type {
  ContactEnquiryListQuery,
  SubmitContactEnquiryInput,
  UpdateContactEnquiryStatusInput,
} from '@mensah-rentals/validation';
import { scopedEnquiryMutation } from '../authorization/enquiry-assignment';
import { liveAssignedSalesActor } from '../authorization/operational-scope';

const RECEIPT_MESSAGE =
  'Thank you. Your enquiry has been received by Mensah Rentals & Services.';
const COMPANY_EMAIL_PURPOSE = 'CONTACT_ENQUIRY_COMPANY' as const;

function companyCopy(
  input: Pick<
    SubmitContactEnquiryInput,
    'name' | 'email' | 'phone' | 'company' | 'enquiryType' | 'message'
  >,
  referenceNumber: string,
) {
  return {
    purpose: COMPANY_EMAIL_PURPOSE,
    recipient: 'info@mensahrentals.com',
    subject: `Contact enquiry ${referenceNumber}`,
    textBody: [
      `Contact enquiry: ${referenceNumber}`,
      `Name: ${input.name}`,
      `Email: ${input.email}`,
      `Phone: ${input.phone ?? 'Not provided'}`,
      `Company: ${input.company ?? 'Not provided'}`,
      `Enquiry type: ${input.enquiryType}`,
      '',
      input.message,
    ].join('\n'),
  };
}

@Injectable()
export class ContactEnquiryService {
  async submit(
    input: SubmitContactEnquiryInput,
  ): Promise<PublicContactEnquiryReceiptResponse> {
    if (input.website) {
      return {
        accepted: true,
        message: RECEIPT_MESSAGE,
        referenceNumber: null,
      };
    }
    const payloadHash = this.hash({
      company: input.company,
      email: input.email,
      enquiryType: input.enquiryType,
      message: input.message,
      name: input.name,
      phone: input.phone,
    });
    const existing = await prisma.contactEnquiry.findUnique({
      where: { operationId: input.operationId },
    });
    if (existing)
      return this.replayReceipt(
        existing.payloadHash,
        payloadHash,
        existing.referenceNumber,
      );

    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        const referenceNumber = this.referenceNumber();
        const created = await prisma.contactEnquiry.create({
          data: {
            company: input.company,
            email: input.email,
            enquiryType: input.enquiryType,
            message: input.message,
            name: input.name,
            operationId: input.operationId,
            payloadHash,
            phone: input.phone,
            referenceNumber,
            outboundEmails: {
              create: companyCopy(input, referenceNumber),
            },
          },
        });
        return {
          accepted: true,
          message: RECEIPT_MESSAGE,
          referenceNumber: created.referenceNumber,
        };
      } catch (error) {
        if (
          !(error instanceof Prisma.PrismaClientKnownRequestError) ||
          error.code !== 'P2002'
        )
          throw error;
        const replay = await prisma.contactEnquiry.findUnique({
          where: { operationId: input.operationId },
        });
        if (replay)
          return this.replayReceipt(
            replay.payloadHash,
            payloadHash,
            replay.referenceNumber,
          );
      }
    }
    throw new ConflictException(
      'The enquiry could not be accepted. Please retry.',
    );
  }

  async list(query: ContactEnquiryListQuery, assignee?: string) {
    const where: Prisma.ContactEnquiryWhereInput = {
      ...(assignee ? { AND: [{ assignedToUserId: assignee }] } : {}),
      ...(query.assignment === 'UNASSIGNED'
        ? { assignedToUserId: null }
        : query.assignment === 'ASSIGNED'
          ? { assignedToUserId: { not: null } }
          : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { company: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
              { name: { contains: query.search, mode: 'insensitive' } },
              {
                referenceNumber: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.contactEnquiry.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        where,
      }),
      prisma.contactEnquiry.count({ where }),
    ]);
    return {
      items: items.map((item) => this.summary(item)),
      meta: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: total ? Math.ceil(total / query.pageSize) : 0,
      },
    };
  }

  async get(
    id: string,
    assignee?: string,
  ): Promise<AdminContactEnquiryResponse> {
    const enquiry = await prisma.contactEnquiry.findFirst({
      include: {
        outboundEmails: {
          where: { purpose: COMPANY_EMAIL_PURPOSE },
          select: { status: true },
        },
        statusUpdatedBy: {
          select: { firstName: true, id: true, lastName: true },
        },
      },
      where: { id, ...(assignee ? { assignedToUserId: assignee } : {}) },
    });
    if (!enquiry) throw new NotFoundException('Contact enquiry was not found');
    return {
      ...this.summary(enquiry),
      message: enquiry.message,
      emailStatus: enquiry.outboundEmails[0]?.status ?? null,
      statusUpdatedBy: enquiry.statusUpdatedBy,
    };
  }

  async sendCopy(id: string, actorUserId: string) {
    await prisma.$transaction(async (tx) => {
      await scopedEnquiryMutation(tx, 'contact', id, actorUserId);
      const enquiry = await tx.contactEnquiry.findUniqueOrThrow({
        where: { id },
        include: {
          outboundEmails: { where: { purpose: COMPANY_EMAIL_PURPOSE } },
        },
      });
      const email = enquiry.outboundEmails[0];
      if (!email) {
        await tx.outboundEmail.create({
          data: {
            ...companyCopy(enquiry, enquiry.referenceNumber),
            contactEnquiryId: id,
          },
        });
      } else {
        if (email.status === 'QUEUED' || email.status === 'PROCESSING') return;
        if (email.updatedAt.getTime() > Date.now() - 60_000)
          throw new ConflictException(
            'Please wait a minute after the last email attempt before sending another copy.',
          );
        const queued = await tx.outboundEmail.updateMany({
          where: {
            id: email.id,
            status: email.status,
            attemptCount: email.attemptCount,
          },
          data: {
            status: 'QUEUED',
            lockedAt: null,
            nextAttemptAt: null,
            sentAt: null,
            providerMessageId: null,
          },
        });
        if (queued.count !== 1) return;
      }
      await tx.platformAuditEvent.create({
        data: {
          action: 'CONTACT_ENQUIRY_EMAIL_COPY_QUEUED',
          actorUserId,
          domain: 'CONTACT_ENQUIRY',
          entityId: id,
          entityReference: enquiry.referenceNumber,
          entityType: 'CONTACT_ENQUIRY',
          summary:
            'A copy of the contact enquiry was queued for the company inbox.',
        },
      });
    });
    return { queued: true };
  }

  async updateStatus(
    id: string,
    actorUserId: string,
    input: UpdateContactEnquiryStatusInput,
  ): Promise<AdminContactEnquiryResponse> {
    const payloadHash = this.hash({ id, status: input.status });
    await prisma.$transaction(async (tx) => {
      await scopedEnquiryMutation(tx, 'contact', id, actorUserId);
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`contact-enquiry:${id}`}))`;
      const replay = await tx.platformAuditEvent.findUnique({
        where: { sourceKey: `contact-enquiry-status:${input.operationId}` },
      });
      if (replay) {
        const metadata = replay.metadata as { payloadHash?: string } | null;
        if (metadata?.payloadHash !== payloadHash)
          throw new ConflictException(
            'This operation ID was already used for a different change.',
          );
        return;
      }
      const enquiry = await tx.contactEnquiry.findUnique({ where: { id } });
      if (!enquiry)
        throw new NotFoundException('Contact enquiry was not found');
      await tx.contactEnquiry.update({
        data: { status: input.status, statusUpdatedByUserId: actorUserId },
        where: { id },
      });
      await tx.platformAuditEvent.create({
        data: {
          action: 'CONTACT_ENQUIRY_STATUS_CHANGED',
          actorUserId,
          domain: 'CONTACT_ENQUIRY',
          entityId: id,
          entityReference: enquiry.referenceNumber,
          entityType: 'CONTACT_ENQUIRY',
          metadata: {
            fromStatus: enquiry.status,
            payloadHash,
            toStatus: input.status,
          },
          sourceKey: `contact-enquiry-status:${input.operationId}`,
          summary: `Contact enquiry ${enquiry.referenceNumber} status changed from ${enquiry.status} to ${input.status}.`,
        },
      });
    });
    const assignee = await prisma.$transaction((tx) =>
      liveAssignedSalesActor(tx, actorUserId),
    );
    return this.get(id, assignee);
  }

  private summary(enquiry: {
    company: string | null;
    createdAt: Date;
    email: string;
    enquiryType: string;
    id: string;
    name: string;
    phone: string | null;
    referenceNumber: string;
    status: ContactEnquiryStatus;
    updatedAt: Date;
  }): AdminContactEnquirySummaryResponse {
    return {
      company: enquiry.company,
      createdAt: enquiry.createdAt.toISOString(),
      email: enquiry.email,
      enquiryType:
        enquiry.enquiryType as AdminContactEnquirySummaryResponse['enquiryType'],
      id: enquiry.id,
      name: enquiry.name,
      phone: enquiry.phone,
      referenceNumber: enquiry.referenceNumber,
      status: enquiry.status,
      updatedAt: enquiry.updatedAt.toISOString(),
    };
  }

  private replayReceipt(
    existingHash: string,
    payloadHash: string,
    referenceNumber: string,
  ) {
    if (existingHash !== payloadHash)
      throw new ConflictException(
        'This operation ID was already used for a different enquiry.',
      );
    return {
      accepted: true as const,
      message: RECEIPT_MESSAGE,
      referenceNumber,
    };
  }

  private hash(value: unknown) {
    return createHash('sha256').update(JSON.stringify(value)).digest('hex');
  }

  private referenceNumber() {
    const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
    return `ENQ-${date}-${randomUUID().replaceAll('-', '').slice(0, 8).toUpperCase()}`;
  }
}
