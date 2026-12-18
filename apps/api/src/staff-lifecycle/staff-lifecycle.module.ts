import { Module } from '@nestjs/common';
import { SmtpOutboundEmailTransport } from '../cart-enquiries/outbound-email.transport';
import {
  StaffLifecycleController,
  StaffSetupController,
} from './staff-lifecycle.controller';
import { StaffLifecycleService } from './staff-lifecycle.service';

@Module({
  controllers: [StaffLifecycleController, StaffSetupController],
  providers: [StaffLifecycleService, SmtpOutboundEmailTransport],
})
export class StaffLifecycleModule {}
