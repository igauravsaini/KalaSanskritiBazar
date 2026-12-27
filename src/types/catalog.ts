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

export type VerificationStatus = 'Not Yet Verified';

export type UserRole = 'buyer' | 'artisan';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  provider: 'google.com' | 'password';
  role: UserRole;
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
  craft: CraftCategory;
  verification: VerificationStatus;
  rating: number;
  isSampleData: boolean;
  createdBy: string;
}

export interface Product {
  id: string;
  producerId: string;
  name: string;
  nameHi: string;
  category: CraftCategory;
  district: CraftDistrict;
  priceInr: number;
  leadDays: number;
  available: number;
  capacityUpdatedAt: string;
  imageUrl: string;
  story: string;
  storyHi: string;
  isSampleData: boolean;
  createdBy: string;
  isGiLogo?: boolean;
  giNote?: string;
  giNoteHi?: string;
  isTrending?: boolean;
  trendingTag?: string;
  trendingTagHi?: string;
  isRegistryItem?: boolean;
}

export interface CatalogSnapshot {
  producers: Producer[];
  products: Product[];
  source: 'firestore' | 'empty';
}

export type SortOption = 'price_asc' | 'price_desc' | 'lead_asc' | 'rating_desc';
