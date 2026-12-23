export type { OperationalAssignmentSummary } from './operational-assignment';

export interface ApiHealthResponse {
  service: 'mensah-rentals-api';
  status: 'ok';
}

export interface DatabaseHealthResponse {
  database: 'connected';
  status: 'ok';
}

export type PlatformFeatureKey =
  | 'RENTAL_REQUESTS'
  | 'QUOTES_AND_ORDERS'
  | 'CUSTOMER_ORDER_PORTAL'
  | 'INVENTORY_TRACKING'
  | 'RESERVATIONS'
  | 'FULFILMENT'
  | 'RETURNS'
  | 'DAMAGED_RETURN_HANDLING'
  | 'MAINTENANCE'
  | 'INSPECTIONS'
  | 'OPERATIONAL_REPORTING';
export type PlatformFeatureState = 'DISABLED' | 'INTERNAL_TESTING' | 'ENABLED';
export type PlatformFeaturePreset =
  | 'WEBSITE_ONLY'
  | 'WEBSITE_AND_EMAIL_ENQUIRIES'
  | 'WEBSITE_AND_RENTAL_REQUESTS'
  | 'STAGED_OPERATIONS_TEST'
  | 'FULL_OPERATIONS';

export interface AdminFeatureSettingResponse {
  dependencies: PlatformFeatureKey[];
  dependents: PlatformFeatureKey[];
  description: string;
  key: PlatformFeatureKey;
  label: string;
  state: PlatformFeatureState;
  updatedAt: string;
  version: number;
}

export interface AdminFeatureSettingsResponse {
  environment: 'LOCAL' | 'STAGING' | 'PRODUCTION';
  features: AdminFeatureSettingResponse[];
  customerWorkflow: import('./cart-enquiries').CustomerWorkflowSettingResponse;
}

export interface AdminFeatureAvailabilityResponse {
  features: Array<{
    available: boolean;
    key: PlatformFeatureKey;
    testing: boolean;
  }>;
}

export interface FeatureTransitionChangeResponse {
  featureKey: PlatformFeatureKey;
  from: PlatformFeatureState;
  to: PlatformFeatureState;
}

export interface FeatureTransitionPreviewResponse {
  blockers: string[];
  changes: FeatureTransitionChangeResponse[];
  requiresReason: boolean;
}

export interface PublicPlatformCapabilitiesResponse {
  cartSubmissionsAvailable: boolean;
  customerSubmissionMode: import('@mensah-rentals/validation').CustomerSubmissionMode;
  customerOrderPortal: boolean;
  rentalRequests: boolean;
}

export type StaffUserStatus = 'ACTIVE' | 'DISABLED';

export interface StaffRoleSummary {
  displayName: string;
  id: string;
  name: string;
}

export interface StaffUserResponse {
  createdAt: string;
  email: string;
  firstName: string;
  id: string;
  lastLoginAt: string | null;
  lastName: string;
  permissionKeys: string[];
  roles: StaffRoleSummary[];
  status: StaffUserStatus;
  updatedAt: string;
}

export interface TeamMemberSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: StaffUserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  roles: StaffRoleSummary[];
}

export interface TeamDirectoryResponse {
  members: TeamMemberSummary[];
  roles: StaffRoleSummary[];
  total: number;
  page: number;
  pageSize: number;
  summary: { active: number; disabled: number; pending: number };
}

export interface PermissionResponse {
  createdAt: string;
  description: string;
  id: string;
  key: string;
}

export interface RoleResponse extends StaffRoleSummary {
  createdAt: string;
  description: string | null;
  isSystem: boolean;
  permissionCount: number;
  assignedUserCount: number;
  updatedAt: string;
}

export interface RoleDetailResponse extends RoleResponse {
  permissions: PermissionResponse[];
}

export interface StaffAuthResponse {
  user: StaffUserResponse;
}

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface AdminCategoryResponse {
  createdAt: string;
  description: string | null;
  id: string;
  isActive: boolean;
  name: string;
  productCount: number;
  slug: string;
  sortOrder: number;
  updatedAt: string;
}

export interface DeleteCategoryResponse {
  categoryDeleted: true;
  hardDeletedProductCount: number;
  productsRemovedFromCatalogue: number;
  tombstonedProductCount: number;
}

export interface DeleteProductResponse {
  hardDeleted: boolean;
  inventoryPreserved: boolean;
  mediaCleanup: 'ATTEMPTED_AFTER_COMMIT' | 'NOT_REQUIRED' | 'PRESERVED';
  preservedAsHistoricalTombstone: boolean;
  productRemovedFromCatalogue: true;
}

export interface AdminProductImageResponse {
  altText: string;
  createdAt: string;
  id: string;
  isPrimary: boolean;
  sortOrder: number;
  url: string;
}

export interface AdminProductSpecificationResponse {
  id: string;
  label: string;
  sortOrder: number;
  value: string;
}

export interface AdminProductResponse {
  category: Pick<AdminCategoryResponse, 'id' | 'name' | 'slug'>;
  categoryId: string;
  createdAt: string;
  defaultUnitPriceCents?: number | null;
  description: string | null;
  descriptionDocument: ProductDescriptionDocument | null;
  id: string;
  images: AdminProductImageResponse[];
  isActive: boolean;
  isInHouse: boolean;
  isFeatured: boolean;
  name: string;
  rentalUnit: string;
  shortDescription: string;
  slug: string;
  specifications: AdminProductSpecificationResponse[];
  updatedAt: string;
}

export type ProductDescriptionMark =
  | { type: 'bold' }
  | { type: 'italic' }
  | {
      type: 'link';
      attrs: {
        href: string;
        rel?: string | null;
        target?: '_blank' | '_self' | null;
      };
    };

export interface ProductDescriptionDocument {
  type: string;
  attrs?: { level?: 2 | 3 };
  content?: ProductDescriptionDocument[];
  marks?: ProductDescriptionMark[];
  text?: string;
}

export interface PublicPresentationImage {
  altText: string;
  focalPoint: 'center' | 'top' | 'bottom' | 'left' | 'right';
  isDecorative: boolean;
  url: string;
}

export interface PublicCategoryDetailResponse extends PublicCategoryResponse {
  banner: PublicPresentationImage | null;
  supportingVisuals: PublicPresentationImage[];
}

export interface PublicCategoryShowcaseProduct {
  image: PublicProductImageResponse;
  name: string;
  slug: string;
}

export interface PublicCategoryShowcaseItem {
  description: string | null;
  image: PublicPresentationImage | null;
  name: string;
  products: PublicCategoryShowcaseProduct[];
  slug: string;
}

export interface PublicCategoryResponse {
  description: string | null;
  name: string;
  slug: string;
}

export interface PublicProductImageResponse {
  altText: string;
  isPrimary: boolean;
  url: string;
}

export interface PublicProductSummaryResponse {
  category: PublicCategoryResponse;
  images: PublicProductImageResponse[];
  isFeatured: boolean;
  name: string;
  rentalUnit: string;
  shortDescription: string;
  slug: string;
}

export interface PublicProductDetailResponse
  extends PublicProductSummaryResponse {
  description: string | null;
  descriptionDocument?: ProductDescriptionDocument | null;
  relatedProducts: PublicProductSummaryResponse[];
  specifications: Array<{ label: string; value: string }>;
}

export interface PublicCartProductResponse {
  category: Pick<PublicCategoryResponse, 'name' | 'slug'>;
  image: PublicProductImageResponse | null;
  name: string;
  rentalUnit: string;
  requestable: boolean;
  shortDescription: string;
  slug: string;
}

export interface PublicCartItemResponse {
  desiredQuantity: number;
  product: PublicCartProductResponse;
}

export interface PublicCartResponse {
  desiredUnitCount: number;
  distinctItemCount: number;
  items: PublicCartItemResponse[];
}

export type PublicRentalRequestFulfillmentMethod =
  | 'PICKUP'
  | 'DELIVERY'
  | 'DELIVERY_AND_SETUP';

export interface PublicRentalRequestItemResponse {
  approvedQuantity?: number;
  categoryName: string;
  categorySlug: string;
  productName: string;
  productSlug: string;
  rentalUnit: string;
  requestedQuantity: number;
}

export type PublicRentalRequestDecisionOutcome =
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'REJECTED';

export interface PublicRentalRequestDecisionResponse {
  customerExplanation: string | null;
  decidedAt: string;
  notice: string;
  outcome: PublicRentalRequestDecisionOutcome;
}

export type PublicRentalRequestStatus =
  | { key: 'REQUEST_SUBMITTED'; label: 'Request submitted' }
  | { key: 'RE_REVIEW_REQUIRED'; label: 'Changes awaiting review' }
  | { key: 'UNDER_REVIEW'; label: 'Under review' }
  | { key: 'APPROVED'; label: 'Request approved' }
  | { key: 'PARTIALLY_APPROVED'; label: 'Request partially approved' }
  | { key: 'REJECTED'; label: 'Request not approved' };

export interface PublicRentalRequestResponse {
  decision: PublicRentalRequestDecisionResponse | null;
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  items: PublicRentalRequestItemResponse[];
  projectName: string;
  referenceNumber: string;
  rentalEndDate: string;
  rentalStartDate: string;
  status: PublicRentalRequestStatus;
  submittedAt: string;
  currentRevisionNumber?: number;
  amendmentAllowed?: boolean;
  formalChangeRequestAllowed?: boolean;
}

export type AdminRentalRequestStatus =
  | 'SUBMITTED'
  | 'RE_REVIEW_REQUIRED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'REJECTED';

export interface AdminRentalRequestStaffSummary {
  firstName: string;
  id: string;
  lastName: string;
}

export type AdminRentalRequestAssigneeResponse = AdminRentalRequestStaffSummary;

export interface AdminRentalRequestSummaryResponse {
  assignedTo: AdminRentalRequestStaffSummary | null;
  companyName: string | null;
  contactEmail: string;
  contactFirstName: string;
  contactLastName: string;
  contactPhone: string;
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  id: string;
  projectName: string;
  referenceNumber: string;
  rentalEndDate: string;
  rentalStartDate: string;
  reviewVersion: number;
  status: AdminRentalRequestStatus;
  submittedAt: string;
  updatedAt: string;
}

export interface AdminRentalRequestInventoryContext {
  notice: string;
  states: Record<InventoryStateResponse, number>;
  totalQuantity: number;
  trackingMode: InventoryTrackingModeResponse | null;
}

export interface AdminRentalRequestItemResponse {
  categoryName: string;
  categorySlug: string;
  id: string;
  inventoryContext?: AdminRentalRequestInventoryContext;
  productId: string;
  productName: string;
  productSlug: string;
  rentalUnit: string;
  requestedQuantity: number;
}

export interface AdminRentalRequestDetailResponse
  extends AdminRentalRequestSummaryResponse {
  assignedAt: string | null;
  customerNotes: string | null;
  deliveryAddress: string | null;
  items: AdminRentalRequestItemResponse[];
  projectLocation: string;
  projectType: string;
  requestedTimeZone: string;
  reviewStartedAt: string | null;
}

export interface AdminRentalRequestNoteResponse {
  author: AdminRentalRequestStaffSummary;
  body: string;
  createdAt: string;
  id: string;
}

export type AdminRentalRequestActivityType =
  | 'ASSIGNED'
  | 'REASSIGNED'
  | 'UNASSIGNED'
  | 'NOTE_ADDED'
  | 'REVIEW_STARTED'
  | 'APPROVED'
  | 'PARTIALLY_APPROVED'
  | 'REJECTED'
  | 'AMENDMENT_SUBMITTED'
  | 'RE_REVIEW_STARTED'
  | 'DECISION_SUPERSEDED'
  | 'QUOTE_SUPERSEDED'
  | 'QUOTE_ACCESS_REVOKED'
  | 'CHANGE_REQUEST_SUBMITTED'
  | 'CHANGE_REQUEST_REVIEWED';

export type RentalRequestRevisionSubmittedBy =
  | 'ORIGINAL_SUBMISSION'
  | 'CUSTOMER'
  | 'STAFF';
export type RentalRequestItemChangeKind =
  | 'ADDED'
  | 'REMOVED'
  | 'QUANTITY_INCREASED'
  | 'QUANTITY_DECREASED'
  | 'UNCHANGED';

export interface RentalRequestRevisionItemResponse {
  categoryName: string;
  categorySlug: string;
  id: string;
  productId: string | null;
  productName: string;
  productSlug: string;
  rentalUnit: string;
  requestedQuantity: number;
  sortOrder: number;
}

export interface PublicRentalRequestRevisionResponse {
  amendmentReason: string | null;
  amendmentAllowed: boolean;
  companyName: string | null;
  contactEmail: string;
  contactFirstName: string;
  contactLastName: string;
  contactPhone: string;
  customerNotes: string | null;
  createdAt: string;
  deliveryAddress: string | null;
  formalChangeRequestAllowed: boolean;
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  id: string;
  items: RentalRequestRevisionItemResponse[];
  projectLocation: string;
  projectName: string;
  projectType: string;
  referenceNumber: string;
  rentalEndDate: string;
  rentalStartDate: string;
  requestedTimeZone: string;
  revisionNumber: number;
  status: PublicRentalRequestStatus;
}

export interface RentalRequestRevisionComparisonResponse {
  fields: Array<{
    field: string;
    previousValue: string | null;
    currentValue: string | null;
    kind: 'FIELD_CHANGED';
  }>;
  items: Array<{
    kind: RentalRequestItemChangeKind;
    productName: string;
    productSlug: string;
    previousQuantity: number | null;
    currentQuantity: number | null;
  }>;
}

export interface AdminRentalRequestRevisionResponse
  extends Omit<
    PublicRentalRequestRevisionResponse,
    'amendmentAllowed' | 'formalChangeRequestAllowed' | 'status'
  > {
  submittedByType: RentalRequestRevisionSubmittedBy;
}

export type RentalChangeRequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED_FOR_REQUOTE'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'SUPERSEDED';

export interface PublicRentalChangeRequestResponse {
  companyName: string | null;
  contactEmail: string;
  contactFirstName: string;
  contactLastName: string;
  contactPhone: string;
  createdAt: string;
  customerNotes: string | null;
  deliveryAddress: string | null;
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  id: string;
  items: Array<
    RentalRequestRevisionItemResponse & {
      changeType: 'ADDED' | 'REMOVED' | 'QUANTITY_CHANGED' | 'UNCHANGED';
      previousQuantity: number | null;
      proposedQuantity: number | null;
    }
  >;
  projectLocation: string;
  projectName: string;
  projectType: string;
  reason: string;
  rentalEndDate: string;
  rentalStartDate: string;
  requestedTimeZone: string;
  status: RentalChangeRequestStatus;
  source: 'ACCEPTED_QUOTE' | 'CONFIRMED_ORDER';
}

export interface AdminRentalRequestActivityResponse {
  actor: AdminRentalRequestStaffSummary | null;
  createdAt: string;
  id: string;
  newAssignee: AdminRentalRequestStaffSummary | null;
  newStatus: AdminRentalRequestStatus | null;
  noteId: string | null;
  previousAssignee: AdminRentalRequestStaffSummary | null;
  previousStatus: AdminRentalRequestStatus | null;
  type: AdminRentalRequestActivityType;
}

export interface AdminRentalRequestDecisionItemResponse {
  approvedQuantity: number;
  defaultUnitPriceCents?: number | null;
  id: string;
  rentalRequestItemId: string;
  requestedQuantitySnapshot: number;
}

export interface AdminRentalRequestDecisionResponse {
  customerExplanation: string | null;
  decidedAt: string;
  decidedBy: AdminRentalRequestStaffSummary;
  id: string;
  internalReason: string;
  items: AdminRentalRequestDecisionItemResponse[];
  outcome: PublicRentalRequestDecisionOutcome;
  quoteEligible: boolean;
  reviewVersionAfter: number;
  reviewVersionBefore: number;
}

export type QuoteRevisionStatus =
  | 'DRAFT'
  | 'SENT'
  | 'VIEWED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'SUPERSEDED';

export interface QuoteMoneyResponse {
  chargeTotalCents: number;
  discountCents: number;
  discountBaseCents: number;
  discountRateBasisPoints: number | null;
  discountType: 'FIXED_AMOUNT' | 'PERCENTAGE';
  itemSubtotalCents: number;
  subtotalCents: number;
  taxableSubtotalCents: number;
  taxCents: number;
  totalCents: number;
}

export interface AdminQuoteItemResponse {
  approvedQuantity: number;
  categoryName: string;
  categorySlug: string;
  decisionItemId: string;
  id: string;
  lineSubtotalCents: number;
  productName: string;
  productSlug: string;
  quotedQuantity: number;
  rentalUnit: string;
  sortOrder: number;
  taxable: boolean;
  unitPriceCents: number;
}

export interface AdminQuoteChargeResponse {
  amountCents: number;
  id: string;
  label: string;
  sortOrder: number;
  taxable: boolean;
  type: 'DELIVERY' | 'PICKUP' | 'SETUP' | 'TEARDOWN' | 'LABOUR' | 'OTHER';
}

export interface AdminQuoteRevisionResponse extends QuoteMoneyResponse {
  charges: AdminQuoteChargeResponse[];
  createdAt: string;
  createdBy: AdminRentalRequestStaffSummary;
  currency: 'CAD';
  customerNotes: string | null;
  customerResponse: {
    note: string | null;
    respondedAt: string;
    response: 'ACCEPTED' | 'REJECTED';
  } | null;
  discountTaxable: boolean;
  taxableDiscountCents: number;
  draftVersion: number;
  id: string;
  internalNotes: string | null;
  items: AdminQuoteItemResponse[];
  lifecycleVersion: number;
  revisionNumber: number;
  sentAt: string | null;
  status: QuoteRevisionStatus;
  tax: {
    name: string;
    rateBasisPoints: number;
    taxAmountCents: number;
    taxableAmountCents: number;
  };
  terms: string | null;
  validUntil: string;
  viewedAt: string | null;
}

export interface AdminQuoteSummaryResponse {
  createdAt: string;
  customerName: string;
  id: string;
  quoteNumber: string;
  rentalRequestId: string;
  rentalRequestReference: string;
  revisionNumber: number;
  status: QuoteRevisionStatus;
  totalCents: number;
  validUntil: string;
}

export interface AdminQuoteDetailResponse {
  createdAt: string;
  customer: { companyName: string | null; name: string };
  customerRevisionId: string | null;
  id: string;
  latestRevisionId: string;
  notice: string;
  order: { id: string; orderNumber: string } | null;
  quoteNumber: string;
  rentalRequest: {
    id: string;
    referenceNumber: string;
    rentalEndDate: string;
    rentalStartDate: string;
  };
  revisions: AdminQuoteRevisionResponse[];
}

export interface AdminQuoteSendResponse {
  accessLink: string;
  accessId: string;
  deliveryMode: 'SECURE_TEST_LINK';
  expiresAt: string;
  quoteId: string;
  revisionId: string;
  status: 'SENT' | 'VIEWED';
}

export interface PublicQuoteResponse extends QuoteMoneyResponse {
  charges: Array<{
    amountCents: number;
    label: string;
    taxable: boolean;
    type: AdminQuoteChargeResponse['type'];
  }>;
  currency: 'CAD';
  customerName: string;
  customerNotes: string | null;
  items: Array<{
    approvedQuantity: number;
    lineSubtotalCents: number;
    productName: string;
    productSlug: string;
    quotedQuantity: number;
    rentalUnit: string;
    taxable: boolean;
    unitPriceCents: number;
  }>;
  notice: string;
  quoteNumber: string;
  rentalEndDate: string;
  rentalStartDate: string;
  revisionNumber: number;
  status: Exclude<QuoteRevisionStatus, 'DRAFT'>;
  tax: {
    name: string;
    rateBasisPoints: number;
    taxAmountCents: number;
    taxableAmountCents: number;
  };
  terms: string | null;
  validUntil: string;
}

export type RentalOrderStatusResponse = 'CONFIRMED';
export type RentalOrderReservationStatusResponse =
  | 'NOT_RESERVED'
  | 'PARTIALLY_RESERVED'
  | 'RESERVED'
  | 'RESERVATION_FAILED'
  | 'RELEASED'
  | 'PARTIALLY_CONSUMED'
  | 'CONSUMED';

export interface AdminRentalOrderSummaryResponse extends QuoteMoneyResponse {
  assignedAt: string | null;
  assignedTo: AdminRentalRequestStaffSummary | null;
  assignmentVersion: number;
  confirmedAt: string;
  companyName: string | null;
  customerName: string;
  fulfilmentStatus:
    | 'NOT_STARTED'
    | 'PREPARING'
    | 'READY'
    | 'PARTIALLY_CHECKED_OUT'
    | 'CHECKED_OUT';
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  id: string;
  nextAction:
    | 'CREATE_RESERVATION'
    | 'COMPLETE_RESERVATION'
    | 'START_PREPARATION'
    | 'CONTINUE_PREPARATION'
    | 'CHECK_OUT'
    | 'VIEW_ACTIVE_RENTAL'
    | 'VIEW_RETURN';
  orderNumber: string;
  projectName: string;
  quoteId: string;
  quoteNumber: string;
  rentalEndDate: string;
  rentalRequestId: string;
  rentalRequestReference: string;
  rentalStartDate: string;
  reservationCoverageStatus?:
    | 'FULLY_INTERNAL'
    | 'SHORTFALL_REQUIRES_PLAN'
    | 'SHORTFALL_ACKNOWLEDGED';
  reservationStatus?: RentalOrderReservationStatusResponse;
  status: RentalOrderStatusResponse;
}

export interface AdminRentalOrderItemResponse
  extends Omit<AdminQuoteItemResponse, 'decisionItemId'> {
  sourceQuoteRevisionItemId: string;
}

export interface AdminRentalOrderDetailResponse
  extends AdminRentalOrderSummaryResponse {
  acceptedQuoteRevisionId: string;
  acceptedRevisionNumber: number;
  reservationVersion: number;
  officialOrderFormAvailable: boolean;
  activities: Array<{
    actor: AdminRentalRequestStaffSummary | null;
    createdAt: string;
    id: string;
    newAssignee: AdminRentalRequestStaffSummary | null;
    previousAssignee: AdminRentalRequestStaffSummary | null;
    type:
      | 'ORDER_CREATED'
      | 'ORDER_ASSIGNED'
      | 'ORDER_REASSIGNED'
      | 'ORDER_UNASSIGNED'
      | 'ORDER_CUSTOMER_ACCESS_CREATED'
      | 'ORDER_VIEWED'
      | 'ORDER_CUSTOMER_ACCESS_REVOKED'
      | 'ORDER_CUSTOMER_ACCESS_ROTATED'
      | 'ORDER_CUSTOMER_ACCESS_RESENT';
  }>;
  charges: AdminQuoteChargeResponse[];
  confirmedBy: AdminRentalRequestStaffSummary;
  currency: 'CAD';
  customer: {
    companyName: string | null;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
  };
  deliveryAddress: string | null;
  discountTaxable: boolean;
  taxableDiscountCents: number;
  customerAccess: AdminCustomerAccessStatus;
  items: AdminRentalOrderItemResponse[];
  notice: string;
  project: {
    customerNotes: string | null;
    location: string;
    name: string;
    requestedTimeZone: string;
    type: string;
  };
  quoteCustomerNotes: string | null;
  rentalRequestDecisionId: string;
  tax: AdminQuoteRevisionResponse['tax'];
  terms: string | null;
}

export interface AdminRentalOrderCreateResponse {
  order: { id: string; orderNumber: string };
}

export type CustomerAccessState = 'NONE' | 'ACTIVE' | 'EXPIRED' | 'REVOKED';

export interface AdminCustomerAccessStatus {
  accessId: string | null;
  createdAt: string | null;
  expiresAt: string | null;
  firstViewedAt: string | null;
  state: CustomerAccessState;
}

export interface AdminCustomerAccessMutationResponse {
  access: AdminCustomerAccessStatus;
  accessLink: string | null;
  deliveryMode: 'SECURE_TEST_LINK' | null;
}

export interface PublicRentalOrderResponse extends QuoteMoneyResponse {
  charges: Array<{
    amountCents: number;
    label: string;
    taxable: boolean;
    type: AdminQuoteChargeResponse['type'];
  }>;
  companyName: string | null;
  confirmedAt: string;
  currency: 'CAD';
  customerName: string;
  customerNotes: string | null;
  deliveryAddress: string | null;
  fulfillmentMethod: PublicRentalRequestFulfillmentMethod;
  items: Array<{
    approvedQuantity: number;
    lineSubtotalCents: number;
    productName: string;
    productSlug: string;
    quotedQuantity: number;
    rentalUnit: string;
    taxable: boolean;
    unitPriceCents: number;
  }>;
  notice: string;
  orderNumber: string;
  projectLocation: string;
  projectName: string;
  projectNotes: string | null;
  projectType: string;
  rentalEndDate: string;
  rentalStartDate: string;
  status: RentalOrderStatusResponse;
  tax: AdminQuoteRevisionResponse['tax'];
  terms: string | null;
  customerFulfilmentStatus?: {
    key:
      | 'CONFIRMED'
      | 'PREPARING'
      | 'READY_FOR_PICKUP'
      | 'READY_FOR_DELIVERY'
      | 'OUT_FOR_DELIVERY'
      | 'RENTAL_ACTIVE'
      | 'PARTIALLY_RECEIVED'
      | 'RECEIVED_REVIEWING'
      | 'ISSUE_UNDER_REVIEW'
      | 'COMPLETED';
    label: string;
  };
  expectedReturnDate?: string | null;
  checkedOutItems?: Array<{
    productName: string;
    quantity: number;
    rentalUnit: string;
  }>;
  returnSummary?: {
    returnedQuantity: number;
    outstandingQuantity: number;
    status:
      | 'PARTIALLY_RECEIVED'
      | 'RECEIVED_REVIEWING'
      | 'ISSUE_UNDER_REVIEW'
      | 'COMPLETED';
    customerSafeMessage: string;
  } | null;
}

export interface AdminWorkSummaryResponse {
  generatedAt: string;
  maintenance?: {
    dueToday: number;
    equipmentInMaintenance: number;
    open: number;
    overdue: number;
    readyForInspection: number;
    unassigned: number;
    waitingForParts: number;
  };
  inspections?: {
    failedRequiringAction: number;
    overdue: number;
    upcoming: number;
  };
  rentalRequests?: {
    approvedAwaitingQuote?: number;
    submittedAwaitingReview: number;
    underReview: number;
  };
  quotes?: {
    acceptedAwaitingOrder?: number;
    sentAwaitingResponse: number;
  };
  orders?: {
    upcomingRentalDates: number;
  };
  reservations?: {
    awaitingReservation: number;
    fullyReserved: number;
    partiallyReserved: number;
    unresolvedShortfallQuantity: number;
    upcomingReservations: number;
  };
  fulfilment?: {
    awaitingPreparation: number;
    preparing: number;
    readyForPickup: number;
    readyForDelivery: number;
    partiallyCheckedOut: number;
  };
  activeRentals?: {
    active: number;
    expectedReturnsToday: number;
    overdue: number;
  };
  returns?: {
    partiallyReturned: number;
    awaitingReconciliation: number;
    readyToComplete: number;
  };
  returnIssues?: {
    missing: number;
    damaged: number;
    unresolved: number;
  };
}

export type OrderFulfilmentStatusResponse =
  | 'PREPARING'
  | 'READY'
  | 'PARTIALLY_CHECKED_OUT'
  | 'CHECKED_OUT';
export type ActiveRentalStatusResponse =
  | 'PARTIALLY_ACTIVE'
  | 'ACTIVE'
  | 'PARTIALLY_RETURNED'
  | 'AWAITING_RECONCILIATION'
  | 'COMPLETED';

export interface AdminFulfilmentItemResponse {
  id: string;
  rentalOrderItemId: string;
  productName: string;
  trackingMode: InventoryTrackingModeResponse | null;
  orderedQuantity: number;
  reservedQuantity: number;
  consumedQuantity: number;
  shortfallQuantity: number;
  preparedQuantity: number;
  checkedOutQuantity: number;
  internalCheckedOutQuantity: number;
  externalCheckedOutQuantity: number;
  acknowledgedExternalQuantity: number;
  remainingCommercialQuantity: number;
  serializedAllocations: Array<{
    allocationId: string;
    assetNumber: string;
    prepared: boolean;
    serialNumber: string | null;
    status: 'ACTIVE' | 'CONSUMED';
  }>;
}

export interface AdminFulfilmentResponse {
  id: string;
  orderId: string;
  orderNumber: string;
  status: OrderFulfilmentStatusResponse;
  fulfilmentMethod: PublicRentalRequestFulfillmentMethod;
  version: number;
  reservationVersion: number;
  preparationStartedAt: string;
  readyAt: string | null;
  firstCheckedOutAt: string | null;
  fullyCheckedOutAt: string | null;
  items: AdminFulfilmentItemResponse[];
  activities: Array<{
    id: string;
    type:
      | 'PREPARATION_STARTED'
      | 'PREPARATION_UPDATED'
      | 'MARKED_READY'
      | 'CHECKOUT';
    createdAt: string;
    actor: AdminRentalRequestStaffSummary;
    internalReason: string | null;
  }>;
  activeRental: {
    id: string;
    status: ActiveRentalStatusResponse;
    expectedReturnAt: string;
  } | null;
  handoffs: Array<{
    actor: AdminRentalRequestStaffSummary;
    handoffAt: string;
    id: string;
    items: Array<{
      productName: string;
      quantity: number;
    }>;
    recipientCompany: string | null;
    recipientName: string | null;
    status: 'PARTIAL' | 'COMPLETE';
    type: 'PICKUP' | 'DELIVERY';
  }>;
  notice: string;
}

export interface AdminActiveRentalSummaryResponse {
  id: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  projectName: string;
  status: ActiveRentalStatusResponse;
  fulfilmentMethod: PublicRentalRequestFulfillmentMethod;
  rentalStartAt: string;
  expectedReturnAt: string;
  checkedOutAt: string;
  overdue: boolean;
  itemCount: number;
}

export interface AdminActiveRentalDetailResponse
  extends AdminActiveRentalSummaryResponse {
  items: Array<{
    productName: string;
    rentalUnit: string;
    checkedOutQuantity: number;
    internalCheckedOutQuantity: number;
    externalCheckedOutQuantity: number;
    serializedAssets: Array<{
      assetNumber: string;
      serialNumber: string | null;
    }>;
  }>;
  handoffs: Array<{
    id: string;
    type: 'PICKUP' | 'DELIVERY';
    recipientName: string | null;
    recipientCompany: string | null;
    destination: string | null;
    acknowledgementReference: string | null;
    handoffAt: string;
    actor: AdminRentalRequestStaffSummary;
    internalNotes: string | null;
  }>;
  expectedReturnDate: string;
  notice: string;
}

export interface AdminActiveRentalListResponse {
  items: AdminActiveRentalSummaryResponse[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export type InventoryReservationStatusResponse =
  | 'PENDING'
  | 'NOT_RESERVED'
  | 'PARTIALLY_RESERVED'
  | 'RESERVED'
  | 'RELEASED'
  | 'RESERVATION_FAILED'
  | 'PARTIALLY_CONSUMED'
  | 'CONSUMED';

export interface AdminAvailabilityItemResponse {
  alreadyReservedQuantity: number;
  availableToReserve: number;
  eligibleSerializedAssetCount: number | null;
  inventoryId: string | null;
  orderedQuantity: number;
  requiredRemainingQuantity: number;
  reservableNowQuantity: number;
  remainingShortfallQuantity: number;
  overlappingReservedQuantity: number;
  physicalRentableQuantity: number;
  productId: string;
  productName: string;
  rentalOrderItemId: string;
  shortfallQuantity: number;
  trackingMode: InventoryTrackingModeResponse | null;
}

export interface AdminOrderAvailabilityResponse {
  calculatedAt: string;
  items: AdminAvailabilityItemResponse[];
  notice: string;
  orderId: string;
  rentalEndDate: string;
  rentalStartDate: string;
  requestedTimeZone: string;
}

export interface AdminReservationShortageItemResponse {
  alreadyReservedQuantity: number;
  currentlyAvailableQuantity: number;
  missingQuantity: number;
  orderedQuantity: number;
  productName: string;
  quantityCanBeReservedNow: number;
  rentalOrderItemId: string;
  serializedAssetShortage: number | null;
  trackingMode: InventoryTrackingModeResponse | null;
}

export interface AdminReservationErrorResponse {
  code:
    | 'FULL_RESERVATION_UNAVAILABLE'
    | 'INVALID_RENTAL_DATES'
    | 'MISSING_OVERRIDE_REASON'
    | 'OPERATION_CONFLICT'
    | 'ORDER_CHANGE_REQUEST_PENDING'
    | 'ORDER_NOT_CONFIRMED'
    | 'RESERVATION_ALREADY_EXISTS'
    | 'RESERVATION_STALE';
  items?: AdminReservationShortageItemResponse[];
  message: string;
}

export interface AdminReservationAllocationResponse {
  allocatedAt: string;
  allocationId: string;
  assetNumber: string;
  releasedAt: string | null;
  serialNumber: string | null;
  serializedAssetId: string;
  status: 'ACTIVE' | 'RELEASED' | 'CONSUMED';
}

export interface AdminReservationItemResponse {
  allocations: AdminReservationAllocationResponse[];
  productId: string;
  productName: string;
  rentalOrderItemId: string;
  requestedQuantity: number;
  reservedQuantity: number;
  shortfallQuantity: number;
  trackingMode: InventoryTrackingModeResponse | null;
  shortfallPlan: {
    acknowledgedAt: string | null;
    acknowledgedQuantity: number;
    resolutionNote: string | null;
    resolutionType: 'SUBRENT' | 'PARTNER_SOURCE' | 'TRANSFER' | 'OTHER' | null;
    status: 'OPEN' | 'ACKNOWLEDGED' | 'RESOLVED';
    version: number;
  } | null;
}

export interface AdminReservationActivityResponse {
  actor: AdminRentalRequestStaffSummary | null;
  createdAt: string;
  id: string;
  metadata: Record<string, unknown> | null;
  reason: string | null;
  type:
    | 'RESERVATION_CREATED'
    | 'RESERVATION_PARTIALLY_CREATED'
    | 'RESERVATION_COMPLETED'
    | 'RESERVATION_QUANTITY_ADDED'
    | 'SERIALIZED_ASSET_ALLOCATED'
    | 'SERIALIZED_ASSET_RELEASED'
    | 'RESERVATION_QUANTITY_RELEASED'
    | 'RESERVATION_RELEASED'
    | 'RESERVATION_FAILED'
    | 'RESERVATION_OVERRIDE_RECORDED'
    | 'SHORTFALL_IDENTIFIED'
    | 'SHORTFALL_ACKNOWLEDGED'
    | 'SHORTFALL_PLAN_UPDATED'
    | 'SHORTFALL_RESOLVED';
}

export interface AdminInventoryReservationResponse {
  activities: AdminReservationActivityResponse[];
  createdAt: string;
  id: string;
  items: AdminReservationItemResponse[];
  orderId: string;
  orderNumber: string;
  overrideReason: string | null;
  rentalEndDate: string;
  rentalStartDate: string;
  reservationNumber: string;
  status: InventoryReservationStatusResponse;
  coverageStatus:
    | 'FULLY_INTERNAL'
    | 'SHORTFALL_REQUIRES_PLAN'
    | 'SHORTFALL_ACKNOWLEDGED';
  updatedAt: string;
  version: number;
}

export interface AdminEligibleSerializedAssetResponse {
  assetNumber: string;
  id: string;
  serialNumber: string | null;
}

export interface AdminEligibleAssetsResponse {
  items: AdminEligibleSerializedAssetResponse[];
  rentalOrderItemId: string;
}

export type InventoryTrackingModeResponse = 'BULK' | 'SERIALIZED';
export type InventoryStateResponse =
  | 'RENTABLE'
  | 'RENTED'
  | 'MAINTENANCE'
  | 'DAMAGED'
  | 'MISSING'
  | 'LOST'
  | 'RETIRED';

export interface AdminInventoryMetadataResponse {
  archivedAt: string | null;
  createdAt: string;
  id: string;
  internalNotes: string | null;
  isActive: boolean;
  product: { id: string; name: string; slug: string };
  trackingMode: InventoryTrackingModeResponse;
  updatedAt: string;
}

export interface AdminInventoryQuantityResponse {
  inventoryId: string;
  reservedCommitmentQuantity: number;
  states: Record<InventoryStateResponse, number>;
  totalQuantity: number;
}

export interface AdminInventoryItemResponse {
  assetNumber: string;
  createdAt: string;
  id: string;
  serialNumber: string | null;
  status: InventoryStateResponse;
  updatedAt: string;
}

export interface AdminInventoryTransactionResponse {
  action: string;
  actor: { firstName: string; id: string; lastName: string };
  createdAt: string;
  fromState: InventoryStateResponse | null;
  id: string;
  inventoryItemId: string | null;
  kind:
    | 'INITIAL_STOCK'
    | 'BULK_MOVEMENT'
    | 'SERIALIZED_ITEM_CREATED'
    | 'SERIALIZED_ITEM_STATE_CHANGED'
    | 'STOCK_ADDITION'
    | 'STOCK_REDUCTION';
  operationId: string;
  quantity: number;
  reason: string;
  reasonType:
    | 'PURCHASE'
    | 'ACQUISITION'
    | 'SOLD'
    | 'RETIRED'
    | 'DISPOSED'
    | 'LOST'
    | 'INVENTORY_CORRECTION'
    | 'OTHER'
    | null;
  reference: string | null;
  toState: InventoryStateResponse | null;
}

export interface AdminInventoryLifecycleResponse {
  archiveBlockers: string[];
  canArchive: boolean;
  canHardDelete: boolean;
  canRestore: boolean;
  hardDeleteBlockers: string[];
  inventoryId: string;
  isActive: boolean;
  restoreBlockers: string[];
}

export type RentalReturnStatusResponse =
  | 'PARTIALLY_RETURNED'
  | 'RECONCILIATION_REQUIRED'
  | 'READY_TO_COMPLETE'
  | 'COMPLETED';

export interface AdminRentalReturnItemResponse {
  id: string;
  activeRentalItemId: string;
  productName: string;
  rentalUnit: string;
  trackingMode: InventoryTrackingModeResponse | null;
  expectedCheckedOutQuantity: number;
  expectedInternalQuantity: number;
  expectedExternalQuantity: number;
  receivedQuantity: number;
  rentableQuantity: number;
  damagedQuantity: number;
  maintenanceQuantity: number;
  missingQuantity: number;
  outstandingQuantity: number;
  externalReceivedQuantity: number;
  externalMissingQuantity: number;
  externalOutstandingQuantity: number;
  serializedAssets: Array<{
    activeRentalSerializedAssetId: string;
    assetNumber: string;
    serialNumber: string | null;
    accounted: boolean;
    disposition: 'RENTABLE' | 'DAMAGED' | 'MAINTENANCE' | 'MISSING' | null;
  }>;
}

export interface AdminRentalReturnResponse {
  id: string;
  returnNumber: string;
  activeRentalId: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  projectName: string;
  status: RentalReturnStatusResponse;
  version: number;
  firstReturnAt: string;
  fullyAccountedAt: string | null;
  reconciledAt: string | null;
  completedAt: string | null;
  items: AdminRentalReturnItemResponse[];
  issueCount: number;
  blockingIssueCount: number;
  notice: string;
}

export interface AdminRentalReturnListResponse {
  items: Array<
    Pick<
      AdminRentalReturnResponse,
      | 'id'
      | 'returnNumber'
      | 'activeRentalId'
      | 'orderId'
      | 'orderNumber'
      | 'customerName'
      | 'projectName'
      | 'status'
      | 'version'
      | 'firstReturnAt'
      | 'completedAt'
      | 'issueCount'
      | 'blockingIssueCount'
    >
  >;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface AdminRentalIssueResponse {
  id: string;
  returnId: string;
  returnNumber: string;
  orderNumber: string;
  type:
    | 'MISSING'
    | 'DAMAGED'
    | 'MAINTENANCE_REQUIRED'
    | 'LATE_RETURN'
    | 'WRONG_ITEM_RETURNED'
    | 'UNRESOLVED_QUANTITY';
  status: string;
  version: number;
  quantity: number;
  openQuantity: number;
  blocksCompletion: boolean;
  internalDescription: string;
  customerSafeDescription: string | null;
  amountAssessedCents: string;
  amountPaidCents: string;
  productName: string | null;
  assetNumber: string | null;
  serialNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MaintenanceWorkOrderSourceResponse =
  | 'MANUAL'
  | 'RETURN_ISSUE'
  | 'RETURN_DISPOSITION'
  | 'FAILED_INSPECTION';
export type MaintenanceWorkOrderTypeResponse =
  | 'CORRECTIVE'
  | 'PREVENTIVE'
  | 'INSPECTION_FOLLOWUP';
export type MaintenanceWorkOrderStatusResponse =
  | 'OPEN'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'WAITING_FOR_PARTS'
  | 'READY_FOR_INSPECTION'
  | 'COMPLETED'
  | 'CANCELLED';
export type MaintenancePriorityResponse = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
export type MaintenanceCompletionOutcomeResponse =
  | 'RETURN_TO_SERVICE'
  | 'REMAINS_DAMAGED';
export type EquipmentInspectionTypeResponse = 'ROUTINE' | 'POST_MAINTENANCE';
export type EquipmentInspectionStatusResponse =
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'PASSED'
  | 'FAILED'
  | 'CANCELLED';
export type EquipmentInspectionResultResponse = 'PASSED' | 'FAILED';

export interface AdminMaintenanceStaffSummary {
  firstName: string;
  id: string;
  lastName: string;
  status: StaffUserStatus;
}

export interface AdminMaintenanceOperationResponse {
  actor: AdminMaintenanceStaffSummary;
  createdAt: string;
  id: string;
  summary: string;
  type:
    | 'CREATED'
    | 'ASSIGNED'
    | 'UNASSIGNED'
    | 'PRIORITY_CHANGED'
    | 'SCHEDULE_CHANGED'
    | 'STARTED'
    | 'WAITING_FOR_PARTS'
    | 'WORK_RESUMED'
    | 'READY_FOR_INSPECTION'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'NOTE_ADDED'
    | 'INVENTORY_MOVED'
    | 'INSPECTION_SCHEDULED'
    | 'INSPECTION_STARTED'
    | 'INSPECTION_PASSED'
    | 'INSPECTION_FAILED'
    | 'INSPECTION_CANCELLED'
    | 'ISSUE_RESOLVED';
}

export interface AdminMaintenanceNoteResponse {
  author: AdminMaintenanceStaffSummary;
  body: string;
  createdAt: string;
  id: string;
}

export interface AdminMaintenanceWorkOrderSummaryResponse {
  assetNumber: string | null;
  assignedStaff: AdminMaintenanceStaffSummary | null;
  createdAt: string;
  dueAt: string | null;
  id: string;
  inventoryId: string;
  inventoryItemId: string | null;
  overdue: boolean;
  priority: MaintenancePriorityResponse;
  productName: string;
  quantity: number;
  scheduledFor: string | null;
  source: MaintenanceWorkOrderSourceResponse;
  status: MaintenanceWorkOrderStatusResponse;
  title: string;
  type: MaintenanceWorkOrderTypeResponse;
  updatedAt: string;
  version: number;
  workOrderNumber: string;
}

export interface AdminMaintenanceWorkOrderResponse
  extends AdminMaintenanceWorkOrderSummaryResponse {
  cancellationReason: string | null;
  cancelledAt: string | null;
  completedAt: string | null;
  completedBy: AdminMaintenanceStaffSummary | null;
  completionOutcome: MaintenanceCompletionOutcomeResponse | null;
  completionSummary: string | null;
  description: string;
  inspections: AdminEquipmentInspectionSummaryResponse[];
  notes: AdminMaintenanceNoteResponse[];
  operations: AdminMaintenanceOperationResponse[];
  readyForInspectionAt: string | null;
  serialNumber: string | null;
  sourceInspectionId: string | null;
  sourceRentalIssueId: string | null;
  sourceRentalReturnItemId: string | null;
  startedAt: string | null;
}

export type AdminMaintenanceWorkOrderListResponse =
  PaginatedResponse<AdminMaintenanceWorkOrderSummaryResponse>;

export interface AdminEquipmentInspectionSummaryResponse {
  assetNumber: string | null;
  assignedStaff: AdminMaintenanceStaffSummary | null;
  completedAt: string | null;
  createdAt: string;
  id: string;
  inspectionNumber: string;
  inventoryId: string;
  inventoryItemId: string | null;
  overdue: boolean;
  productName: string;
  quantity: number;
  result: EquipmentInspectionResultResponse | null;
  scheduledFor: string;
  sourceWorkOrderId: string | null;
  status: EquipmentInspectionStatusResponse;
  type: EquipmentInspectionTypeResponse;
  updatedAt: string;
  version: number;
}

export interface AdminEquipmentInspectionResponse
  extends AdminEquipmentInspectionSummaryResponse {
  cancelledAt: string | null;
  completedBy: AdminMaintenanceStaffSummary | null;
  generatedWorkOrderId: string | null;
  ingressMoved: boolean;
  operations: AdminMaintenanceOperationResponse[];
  serialNumber: string | null;
  startedAt: string | null;
  summary: string | null;
}

export type AdminEquipmentInspectionListResponse =
  PaginatedResponse<AdminEquipmentInspectionSummaryResponse>;

export type ContactEnquiryTypeResponse =
  | 'GENERAL'
  | 'RENTAL_PROJECT'
  | 'DELIVERY_PICKUP'
  | 'EXISTING_REQUEST'
  | 'OTHER';

export type ContactEnquiryStatusResponse = 'NEW' | 'READ' | 'RESOLVED';

export interface PublicContactEnquiryReceiptResponse {
  accepted: true;
  message: string;
  referenceNumber: string | null;
}

export interface AdminContactEnquirySummaryResponse {
  company: string | null;
  createdAt: string;
  email: string;
  enquiryType: ContactEnquiryTypeResponse;
  id: string;
  name: string;
  phone: string | null;
  referenceNumber: string;
  status: ContactEnquiryStatusResponse;
  updatedAt: string;
}

export interface AdminContactEnquiryResponse
  extends AdminContactEnquirySummaryResponse {
  emailStatus?: 'QUEUED' | 'PROCESSING' | 'SENT' | 'FAILED' | null;
  message: string;
  statusUpdatedBy: {
    firstName: string;
    id: string;
    lastName: string;
  } | null;
}

export type AdminContactEnquiryListResponse =
  PaginatedResponse<AdminContactEnquirySummaryResponse>;
export * from './official-customer-form-terms';
export * from './public-pages';
export * from './gallery';
export * from './cart-enquiries';
