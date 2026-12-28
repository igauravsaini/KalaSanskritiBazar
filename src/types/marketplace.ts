import type { CraftCategory } from './catalog';

export type AccountCapability =
  | 'consumer'
  | 'business_buyer'
  | 'artisan'
  | 'manufacturer'
  | 'wholesaler'
  | 'distributor'
  | 'retailer'
  | 'cooperative'
  | 'exporter';

export type BusinessType =
  | 'artisan'
  | 'manufacturer'
  | 'wholesaler'
  | 'distributor'
  | 'retailer'
  | 'cooperative'
  | 'producer_group'
  | 'exporter';

export type BusinessVerificationStatus =
  | 'draft'
  | 'submitted'
  | 'under_review'
  | 'needs_more_information'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type BusinessMemberRole =
  | 'owner'
  | 'manager'
  | 'inventory_manager'
  | 'order_manager'
  | 'viewer';

export type ProductClassification = 'gi' | 'odop' | 'regional' | 'standard';

export type ListingStatus =
  | 'draft'
  | 'pending'
  | 'active'
  | 'rejected'
  | 'paused'
  | 'archived';

export type GiClaimStatus =
  | 'pending'
  | 'under_review'
  | 'needs_more_information'
  | 'verified_record'
  | 'rejected';

export type PassportVerificationLabel =
  | 'seller_identity_verified'
  | 'business_profile_verified'
  | 'producer_details_verified'
  | 'gi_registration_checked'
  | 'authorised_user_checked'
  | 'batch_records_reviewed'
  | 'pending_review'
  | 'not_verified';

export interface PublicVerificationSummary {
  identityVerified: boolean;
  businessVerified: boolean;
  producerVerified: boolean;
  giRecordChecked: boolean;
  authorisedUserChecked: boolean;
  reviewedAt?: string;
  scopeNote?: string;
}

export interface BusinessPublicProfile {
  businessId: string;
  ownerUid: string;
  businessType: BusinessType;
  displayName: string;
  slug: string;
  publicDescription: string;
  logoUrl?: string;
  publicImages: string[];
  categories: CraftCategory[];
  district: string;
  state: string;
  serviceAreas: string[];
  supplierRole: 'producer' | 'distributor' | 'both';
  brandsRepresented?: string;
  memberCount?: number;
  yearsActive?: number;
  productionCapacitySummary?: string;
  publicVerificationSummary: PublicVerificationSummary;
  profileStatus: BusinessVerificationStatus;
  reviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BusinessPrivateProfile {
  businessId: string;
  ownerUid: string;
  legalName: string;
  registeredAddress: string;
  representativeName: string;
  phone: string;
  email: string;
  taxRef?: string;
  documentRefs: string[];
  contactPreference: 'platform_only' | 'phone' | 'email';
  verificationNotes?: string;
  updatedAt: string;
}

export interface BusinessMember {
  id: string;
  businessId: string;
  uid: string;
  memberRole: BusinessMemberRole;
  status: 'active' | 'invited' | 'revoked';
  invitedBy: string;
  createdAt: string;
}

export interface GiClaim {
  id: string;
  businessId: string;
  ownerUid: string;
  productId?: string;
  giName: string;
  registrationReference: string;
  registeredProprietor: string;
  authorisedUserRef?: string;
  sourceUrls: string[];
  evidenceNotes: string;
  status: GiClaimStatus;
  reviewerUid?: string;
  reviewReason?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type RequirementStatus =
  | 'draft'
  | 'open'
  | 'matching'
  | 'quotes_received'
  | 'under_negotiation'
  | 'awarded'
  | 'partially_awarded'
  | 'fulfilled'
  | 'cancelled'
  | 'expired';

export interface MarketplaceRequirement {
  id: string;
  buyerUid: string;
  buyerBusinessId?: string;
  rawText: string;
  category: CraftCategory;
  specifications?: string;
  quantity: number;
  budgetInr?: number;
  budgetUnit?: 'total' | 'per_unit';
  strictBudget?: boolean;
  preferredDistrict?: string;
  deliveryCity: string;
  neededBy: string;
  customPackaging?: boolean;
  preferGi?: boolean;
  visibility: 'invited' | 'open_to_suppliers';
  status: RequirementStatus;
  createdAt: string;
  updatedAt: string;
}

export type RfqStatus =
  | 'invited'
  | 'viewed'
  | 'interested'
  | 'quoted'
  | 'declined'
  | 'expired'
  | 'withdrawn';

export interface RfqInvitation {
  id: string;
  requirementId: string;
  buyerUid: string;
  businessId: string;
  businessOwnerUid: string;
  businessName: string;
  category: CraftCategory;
  quantityRequested: number;
  neededBy: string;
  deliveryCity: string;
  status: RfqStatus;
  sentAt: string;
  viewedAt?: string;
  respondBy: string;
  note?: string;
}

export type QuoteStatus =
  | 'submitted'
  | 'revised'
  | 'clarification_requested'
  | 'awarded'
  | 'partially_awarded'
  | 'rejected'
  | 'withdrawn'
  | 'expired';

export interface SupplierQuote {
  id: string;
  requirementId: string;
  buyerUid: string;
  businessId: string;
  businessName: string;
  submittedByUid: string;
  productId?: string;
  productName?: string;
  revision: number;
  quantityOffered: number;
  unitPriceInr: number;
  subtotalInr: number;
  shippingEstimateInr?: number;
  taxEstimateInr?: number;
  leadDays: number;
  dispatchEstimate?: string;
  moq: number;
  customisationDetails?: string;
  validUntil: string;
  notes?: string;
  buyerClarificationNote?: string;
  status: QuoteStatus;
  createdAt: string;
  updatedAt: string;
}

export type CapacityReservationStatus = 'held' | 'confirmed' | 'released' | 'expired';

export interface CapacityReservation {
  id: string;
  businessId: string;
  productId: string;
  orderId: string;
  allocationId: string;
  quantity: number;
  status: CapacityReservationStatus;
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
}

export type BatchEventType =
  | 'batch_created'
  | 'production_started'
  | 'production_completed'
  | 'quality_check'
  | 'packaging'
  | 'dispatched'
  | 'delivered'
  | 'correction';

export interface BatchEvent {
  id: string;
  batchCode: string;
  eventType: BatchEventType;
  actorLabel: string;
  location?: string;
  description: string;
  referenceNote?: string;
  createdAt: string;
}

/**
 * Strictly sanitized public view model for /p/:publicCode QR scans.
 * NEVER includes buyerUid, sellerUid, phone, email, address, orderId, quoteId, or internal prices.
 */
export interface PublicPassportDTO {
  publicCode: string;
  batchNumber: string;
  productName: string;
  productNameHi?: string;
  category: CraftCategory;
  productTypes: ProductClassification[];
  imageUrl?: string;
  originDistrict: string;
  originState: string;
  productionLocation?: string;
  businessId?: string;
  businessPublicName: string;
  productionPeriod?: string;
  story?: string;
  giName?: string;
  giRegistrationRef?: string;
  registeredProprietor?: string;
  authorisedUserLabel?: string;
  verificationLabels: PassportVerificationLabel[];
  verificationScopeNote: string;
  reviewedAt?: string;
  isSampleData: boolean;
  updatedAt: string;
  events: BatchEvent[];
}

export type NotificationType =
  | 'rfq_invited'
  | 'quote_received'
  | 'quote_revised'
  | 'quote_clarification'
  | 'quote_awarded'
  | 'allocation_accepted'
  | 'allocation_declined'
  | 'order_status'
  | 'verification_status';

export interface AppNotification {
  id: string;
  recipientUid: string;
  type: NotificationType;
  titleEn: string;
  titleHi: string;
  bodyEn: string;
  bodyHi: string;
  entityType: string;
  entityId: string;
  read: boolean;
  createdAt: string;
}

export interface ModerationReport {
  id: string;
  reporterUid?: string;
  entityType: 'product' | 'business' | 'passport' | 'gi_claim';
  entityId: string;
  reason: string;
  details: string;
  status: 'open' | 'under_review' | 'resolved' | 'dismissed';
  reviewerUid?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  previousStatus?: string;
  newStatus?: string;
  createdAt: string;
}

export type BusinessPostStatus = 'draft' | 'published';

export type BusinessPostType =
  | 'workshop_update'
  | 'new_batch'
  | 'capacity_alert'
  | 'craft_story';

export interface BusinessPost {
  id: string;
  businessId: string;
  ownerUid: string;
  businessName: string;
  district: string;
  postType: BusinessPostType;
  title: string;
  body: string;
  imageUrl?: string;
  category?: CraftCategory;
  status: BusinessPostStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MultiSupplierCartItem {
  productId: string;
  businessId: string;
  supplierOwnerUid?: string;
  businessName: string;
  name: string;
  nameHi: string;
  category: CraftCategory;
  district: string;
  unitPriceInr: number;
  leadDays: number;
  moq: number;
  maxQty?: number;
  available: number;
  quantity: number;
  isLiveListing: boolean;
  imageUrl?: string;
}

export interface MultiSupplierGroup {
  businessId: string;
  businessName: string;
  supplierOwnerUid?: string;
  district: string;
  isLiveListing: boolean;
  categories: CraftCategory[];
  totalQuantity: number;
  subtotalInr: number;
  maxLeadDays: number;
  items: MultiSupplierCartItem[];
}

