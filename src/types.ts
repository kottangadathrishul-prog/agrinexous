export type UserRole = 'farmer' | 'buyer';

export interface PlaceInfo {
  nation: string;
  state: string;
  district: string;
  taluk: string;
  pincode: string;
  addressLine?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface NotifyChannels {
  whatsapp: boolean;
  sms: boolean;
  email: boolean;
}

export interface FarmerUser {
  id: string;
  role: 'farmer';
  name: string;
  phone: string;
  email: string;
  farmerConfirmed: boolean;
  place: PlaceInfo;
  notifyChannels: NotifyChannels;
  createdAt: string;
}

export interface BuyerUser {
  id: string;
  role: 'buyer';
  name: string;
  phone: string;
  email: string;
  shopName: string;
  buyerCategory: string;
  buyerOptions: string[];
  place: PlaceInfo;
  createdAt: string;
}

export type AppUser = FarmerUser | BuyerUser;

export interface CropCatalogItem {
  id: string;
  name: string;
  localName: string;
  category: string;
  unit: string;
  baseReferencePrice: number;
  seasons: string[];
  primarySellingSeason: string;
  sowingWindow: string;
  harvestWindow: string;
  idealConditions: {
    rainfall: string;
    temperature: string;
    soil: string;
    altitude: string;
  };
  seasonalMaintenance: Record<string, string[]>;
}

export interface SurveyPoint {
  lat: number;
  lng: number;
}

export interface FarmSurvey {
  id: string;
  farmerId: string;
  plotName: string;
  soilType: string;
  irrigationType: string;
  areaAcres: number;
  areaHectares: number;
  perimeterMeters: number;
  center: SurveyPoint;
  polygon: SurveyPoint[];
  notes: string;
  createdAt: string;
}

export interface FarmerCrop {
  id: string;
  farmerId: string;
  surveyId: string;
  cropId: string;
  cropName: string;
  variety: string;
  season: string;
  areaAcres: number;
  expectedYieldQuintals: number;
  plantedDate: string;
  stage: string;
  completedTasks: string[];
  notes: string;
  createdAt: string;
  catalog?: CropCatalogItem | null;
}

export interface BuyerListing {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone?: string;
  buyerEmail?: string;
  shopName: string;
  buyerLocation: string;
  cropId: string;
  cropName: string;
  grade: string;
  season: string;
  pricePerQuintal: number;
  previousQuotePrice?: number;
  minQtyQuintals: number;
  maxQtyQuintals: number;
  notes: string;
  active: boolean;
  priceDate: string;
  updatedAt: string;
}

export interface DailyPricePoint {
  date: string;
  averagePrice: number;
  previousAverage?: number;
  buyerCount: number;
}

export interface CropMarketSummary {
  cropId: string;
  cropName: string;
  unit: string;
  previousAverage: number;
  currentAverage: number;
  minPrice: number;
  maxPrice: number;
  buyerCount: number;
  delta: number;
  deltaPercent: number;
  direction: 'up' | 'down' | 'unchanged';
  lastTriggeredBy: string;
  lastSeason: string;
  lastUpdatedAt: string;
  dailyHistory: DailyPricePoint[];
}

export interface PublicBuyer {
  id: string;
  name: string;
  phone?: string;
  email?: string;
  shopName: string;
  buyerCategory: string;
  buyerOptions: string[];
  place: PlaceInfo;
}

export interface SellInquiry {
  id: string;
  farmerId: string;
  farmerName: string;
  farmerPhone: string;
  farmerEmail: string;
  farmerPlace: string;
  buyerId: string;
  buyerName: string;
  shopName: string;
  buyerPhone: string;
  buyerEmail: string;
  listingId: string;
  cropId: string;
  cropName: string;
  season: string;
  quantityQuintals: number;
  quotedPricePerQuintal: number;
  preferredPickupDate: string;
  contactChannel: 'whatsapp' | 'phone' | 'email';
  message: string;
  status: 'pending' | 'accepted' | 'scheduled' | 'completed' | 'declined';
  buyerReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface FarmerNotification {
  id: string;
  farmerId: string;
  farmerName: string;
  recipientPhone: string;
  recipientEmail: string;
  channel: 'whatsapp' | 'sms' | 'email';
  cropId: string;
  cropName: string;
  season: string;
  buyerShopName: string;
  buyerLocation: string;
  buyerPrice: number;
  previousAverage: number;
  newAverage: number;
  delta: number;
  deltaPercent: number;
  direction: 'up' | 'down' | 'unchanged';
  subject?: string;
  message: string;
  status: string;
  read: boolean;
  createdAt: string;
}
