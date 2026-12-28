import type {
  AccountCapability,
  ListingStatus,
  ProductClassification,
  PublicVerificationSummary,
} from './marketplace';

export type CraftCategory =
  | 'brass'
  | 'glass'
  | 'wood'
  | 'perfume'
  | 'pottery'
  | 'textile'
  | 'metal'
  | 'stone'
  | 'food'
  | 'music'
  | 'leather'
  | 'craft';

export type CraftDistrict = string;

export type VerificationStatus = 'Not Yet Verified' | 'Pending Review' | 'Verified Record';

export type UserRole = 'buyer' | 'artisan';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  provider: 'google.com' | 'password';
  role: UserRole;
  capabilities?: AccountCapability[];
  businessIds?: string[];
  onboardingStatus?: 'incomplete' | 'complete';
  preferredLang: 'en' | 'hi';
  district?: string;
  loginCount: number;
  createdAt: string;
  lastLoginAt: string;
}

export interface Producer {
  id: string;
  name: string;
  nameHi: string;
  district: CraftDistrict;
  state?: string;
  craft: CraftCategory;
  verification: VerificationStatus;
  rating: number;
  isSampleData: boolean;
  createdBy: string;
  businessId?: string;
  supplierRole?: 'producer' | 'distributor' | 'both';
}

export interface Product {
  id: string;
  producerId: string;
  businessId?: string;
  ownerUid?: string;
  name: string;
  nameHi: string;
  category: CraftCategory;
  subcategory?: string;
  productTypes?: ProductClassification[];
  district: CraftDistrict;
  state?: string;
  productionLocation?: string;
  priceInr: number;
  priceUnit?: string;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  readyStock?: number;
  monthlyProductionCapacity?: number;
  committedQuantity?: number;
  reservedQuantity?: number;
  availableToPromise?: number;
  nextAvailableDate?: string;
  leadDays: number;
  available: number;
  capacityUpdatedAt: string;
  imageUrl: string;
  story: string;
  storyHi: string;
  customisationOptions?: string;
  listingStatus?: ListingStatus;
  giClaimId?: string;
  verificationSummary?: PublicVerificationSummary;
  isSampleData: boolean;
  createdBy: string;
  isGiLogo?: boolean;
  giNote?: string;
  giNoteHi?: string;
  isTrending?: boolean;
  trendingTag?: string;
  trendingTagHi?: string;
  isRegistryItem?: boolean;
  supplierRole?: 'producer' | 'distributor' | 'both';
}

export interface CatalogSnapshot {
  producers: Producer[];
  products: Product[];
  source: 'firestore' | 'empty';
}

export type SortOption = 'price_asc' | 'price_desc' | 'lead_asc' | 'rating_desc';
