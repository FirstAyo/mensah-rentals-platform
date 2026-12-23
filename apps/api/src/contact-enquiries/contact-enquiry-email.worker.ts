import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { prisma } from '@mensah-rentals/database';
import {
  OutboundEmailDeliveryService,
  PROCESSING_LOCK_TIMEOUT_MS,
} from '../cart-enquiries/outbound-email-delivery.service';
import {
  OUTBOUND_EMAIL_TRANSPORT,
  type OutboundEmailTransport,
} from '../cart-enquiries/outbound-email.transport';

@Injectable()
export class ContactEnquiryEmailWorker
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(ContactEnquiryEmailWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;

  constructor(
    @Inject(OutboundEmailDeliveryService)
    private readonly delivery: OutboundEmailDeliveryService,
    @Inject(OUTBOUND_EMAIL_TRANSPORT)
    private readonly transport: OutboundEmailTransport,
  ) {}

  onModuleInit() {
    if (!this.transport.isAvailable()) return;
    this.timer = setInterval(() => void this.flush(), 30_000);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async flush() {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date();
      const emails = await prisma.outboundEmail.findMany({
        where: {
          purpose: 'CONTACT_ENQUIRY_COMPANY',
          OR: [
            { status: 'QUEUED' },
            {
              status: 'FAILED',
              nextAttemptAt: { lte: now },
              attemptCount: { lt: 5 },
            },
            {
              status: 'PROCESSING',
              lockedAt: {
                lt: new Date(now.getTime() - PROCESSING_LOCK_TIMEOUT_MS),
              },
            },
          ],
        },
        select: { id: true },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 10,
      });
      for (const email of emails) await this.delivery.attempt(email.id, now);
    } catch {
      this.logger.warn(
        'Could not process queued contact enquiry notifications.',
      );
    } finally {
      this.running = false;
    }
  }
}
