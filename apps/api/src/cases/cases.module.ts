import { Module } from '@nestjs/common';
import { CasesController, DocumentsController, ProofsController, FormsController, MessagesController } from './cases.controller';
import { CasesService } from './cases.service';
import { DocumentsService } from './documents.service';
import { FormsService } from './forms.service';
import { MessagesService } from './messages.service';
import { ProofsService } from './proofs.service';
import { ReaderAdminController, ReaderAdminService } from './reader-admin';
import { ReaderService } from './reader.service';
import { CasePaymentController, PaymentHistoryController, FeesController, PaymentWebhookController } from '../payments/payments.controller';
import { FeesService } from '../payments/fees.service';
import { PaymentsService } from '../payments/payments.service';
import { PointsController } from '../points/points.controller';
import { PointsService } from '../points/points.service';
import { ChatController } from '../chat/chat.controller';
import { ProfileController } from './profile.controller';
import { ProfileService } from './profile.service';
import { ChatService } from '../chat/chat.service';
import { storageProvider } from './storage.service';
import { ChecksService } from '../verification/checks.service';
import { CaseVerificationController, IssuerController, SharedReportController, VerificationController } from '../verification/verification.controller';
import { VerificationService } from '../verification/verification.service';

@Module({
  controllers: [PointsController, ReaderAdminController, CasesController, DocumentsController, ProofsController, FormsController, MessagesController, FeesController, PaymentHistoryController, CasePaymentController, PaymentWebhookController, ChatController, CaseVerificationController, VerificationController, IssuerController, SharedReportController, ProfileController],
  providers: [PointsService, ReaderAdminService, CasesService, ReaderService, ProfileService, ChecksService, VerificationService, DocumentsService, ProofsService, FormsService, MessagesService, FeesService, PaymentsService, ChatService, storageProvider],
})
export class CasesModule {}
