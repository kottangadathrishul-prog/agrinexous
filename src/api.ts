import type {
  AppUser,
  BuyerListing,
  CropCatalogItem,
  CropMarketSummary,
  FarmerCrop,
  FarmerNotification,
  FarmSurvey,
  PublicBuyer,
  SellInquiry,
  UserRole,
} from './types';

const TOKEN_KEY = 'agrinexous_token';
const USER_KEY = 'agrinexous_user';

export function getSavedSession(): { token: string | null; user: AppUser | null } {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? (JSON.parse(rawUser) as AppUser) : null;
    return { token, user };
  } catch {
    return { token: null, user: null };
  }
}

export function saveSession(token: string, user: AppUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const { token } = getSavedSession();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  requestOtp(payload: { phone: string; role: UserRole; purpose: 'register' | 'login' }) {
    return request<{
      ok: boolean;
      phone: string;
      role: UserRole;
      deliveryMode: string;
      demoOtp?: string;
    }>('/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  registerFarmer(payload: Record<string, unknown>) {
    return request<{ token: string; user: AppUser }>('/api/auth/farmer/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginFarmer(payload: { phone: string; otpCode: string; farmerConfirmed: boolean }) {
    return request<{ token: string; user: AppUser }>('/api/auth/farmer/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  registerBuyer(payload: Record<string, unknown>) {
    return request<{ token: string; user: AppUser }>('/api/auth/buyer/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  loginBuyer(payload: { phone: string; otpCode: string }) {
    return request<{ token: string; user: AppUser }>('/api/auth/buyer/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getMe() {
    return request<{ user: AppUser }>('/api/auth/me');
  },

  updateProfile(payload: Record<string, unknown>) {
    return request<{ user: AppUser }>('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getCatalog(season?: string) {
    const q = season && season !== 'All' ? `?season=${encodeURIComponent(season)}` : '';
    return request<{
      seasons: string[];
      buyerCategories: string[];
      crops: CropCatalogItem[];
    }>(`/api/crops/catalog${q}`);
  },

  getMarketSummary(params?: { cropId?: string; season?: string }) {
    const qs = new URLSearchParams();
    if (params?.cropId) qs.set('cropId', params.cropId);
    if (params?.season && params.season !== 'All') qs.set('season', params.season);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      summaries: CropMarketSummary[];
      listings: BuyerListing[];
      farmerCount: number;
      buyers: PublicBuyer[];
    }>(`/api/market/summary${suffix}`);
  },

  // Farmer endpoints
  getSurveys() {
    return request<{ surveys: FarmSurvey[] }>('/api/farmer/surveys');
  },

  createSurvey(payload: Record<string, unknown>) {
    return request<{ survey: FarmSurvey }>('/api/farmer/surveys', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteSurvey(id: string) {
    return request<{ ok: boolean }>(`/api/farmer/surveys/${id}`, { method: 'DELETE' });
  },

  getFarmerCrops() {
    return request<{ crops: FarmerCrop[] }>('/api/farmer/crops');
  },

  addFarmerCrop(payload: Record<string, unknown>) {
    return request<{ crop: FarmerCrop }>('/api/farmer/crops', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateFarmerCrop(id: string, payload: Record<string, unknown>) {
    return request<{ crop: FarmerCrop }>(`/api/farmer/crops/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteFarmerCrop(id: string) {
    return request<{ ok: boolean }>(`/api/farmer/crops/${id}`, { method: 'DELETE' });
  },

  getNotifications(channel?: string) {
    const q = channel && channel !== 'all' ? `?channel=${encodeURIComponent(channel)}` : '';
    return request<{ notifications: FarmerNotification[]; unreadCount: number }>(
      `/api/farmer/notifications${q}`
    );
  },

  markAllNotificationsRead() {
    return request<{ ok: boolean }>('/api/farmer/notifications/read-all', { method: 'POST' });
  },

  getFarmerInquiries() {
    return request<{ inquiries: SellInquiry[] }>('/api/farmer/inquiries');
  },

  createFarmerInquiry(payload: {
    listingId?: string;
    buyerId?: string;
    cropId: string;
    cropName: string;
    season: string;
    quantityQuintals: number;
    preferredPickupDate?: string;
    contactChannel: 'whatsapp' | 'phone' | 'email';
    message?: string;
  }) {
    return request<{ inquiry: SellInquiry }>('/api/farmer/inquiries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getBuyerInquiries() {
    return request<{ inquiries: SellInquiry[] }>('/api/buyer/inquiries');
  },

  updateBuyerInquiry(
    id: string,
    payload: {
      status?: 'pending' | 'accepted' | 'scheduled' | 'completed' | 'declined';
      buyerReply?: string;
    }
  ) {
    return request<{ inquiry: SellInquiry }>(`/api/buyer/inquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Buyer endpoints
  getBuyerListings() {
    return request<{ listings: BuyerListing[] }>('/api/buyer/listings');
  },

  upsertBuyerListing(payload: Record<string, unknown>) {
    return request<{
      listing: BuyerListing;
      marketSummary: CropMarketSummary;
      notificationsSent: number;
    }>('/api/buyer/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateBuyerListing(id: string, payload: Record<string, unknown>) {
    return request<{
      listing: BuyerListing;
      marketSummary: CropMarketSummary;
      notificationsSent: number;
    }>(`/api/buyer/listings/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteBuyerListing(id: string) {
    return request<{ ok: boolean; marketSummary: CropMarketSummary }>(
      `/api/buyer/listings/${id}`,
      { method: 'DELETE' }
    );
  },
};
