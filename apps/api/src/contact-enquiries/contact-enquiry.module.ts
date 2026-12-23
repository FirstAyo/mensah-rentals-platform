import { Module } from '@nestjs/common';
import { CartEnquiryModule } from '../cart-enquiries/cart-enquiry.module';
import { ContactEnquiryEmailWorker } from './contact-enquiry-email.worker';

import {
  AdminContactEnquiryController,
  PublicContactEnquiryController,
} from './contact-enquiry.controller';
import { ContactEnquiryRateLimitGuard } from './contact-enquiry-rate-limit.guard';
import { ContactEnquiryService } from './contact-enquiry.service';

@Module({
  imports: [CartEnquiryModule],
  controllers: [AdminContactEnquiryController, PublicContactEnquiryController],
  providers: [
    ContactEnquiryRateLimitGuard,
    ContactEnquiryService,
    ContactEnquiryEmailWorker,
  ],
})
export class ContactEnquiryModule {}
