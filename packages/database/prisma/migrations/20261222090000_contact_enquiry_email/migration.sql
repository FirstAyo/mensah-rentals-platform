ALTER TYPE "OutboundEmailPurpose" ADD VALUE 'CONTACT_ENQUIRY_COMPANY';

ALTER TABLE "OutboundEmail"
  ALTER COLUMN "cartEnquiryId" DROP NOT NULL,
  ADD COLUMN "contactEnquiryId" TEXT,
  ADD CONSTRAINT "OutboundEmail_contactEnquiryId_fkey"
    FOREIGN KEY ("contactEnquiryId") REFERENCES "ContactEnquiry"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "OutboundEmail_enquiry_source_check" CHECK (
    ("cartEnquiryId" IS NOT NULL AND "contactEnquiryId" IS NULL AND "purpose"::text <> 'CONTACT_ENQUIRY_COMPANY')
    OR
    ("cartEnquiryId" IS NULL AND "contactEnquiryId" IS NOT NULL AND "purpose"::text = 'CONTACT_ENQUIRY_COMPANY')
  );

CREATE UNIQUE INDEX "OutboundEmail_contactEnquiryId_purpose_key"
  ON "OutboundEmail"("contactEnquiryId", "purpose");
