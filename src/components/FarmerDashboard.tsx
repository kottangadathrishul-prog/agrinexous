import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  Calendar,
  CheckCircle2,
  Circle,
  Compass,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Send,
  Smartphone,
  Sprout,
  Store,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import { api } from '../api';
import type {
  BuyerListing,
  CropCatalogItem,
  CropMarketSummary,
  FarmerCrop,
  FarmerNotification,
  FarmerUser,
  FarmSurvey,
  PublicBuyer,
  SellInquiry,
} from '../types';
import { FarmSurveyMap } from './FarmSurveyMap';

interface FarmerDashboardProps {
  user: FarmerUser;
  catalog: CropCatalogItem[];
  seasons: string[];
  activeTab: 'market' | 'deals' | 'survey' | 'crops' | 'alerts';
  onTabChange: (tab: 'market' | 'deals' | 'survey' | 'crops' | 'alerts') => void;
  onUserUpdated: (user: FarmerUser) => void;
  onUnreadCountChange: (count: number) => void;
}

function formatInr(value: number) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

function Sparkline({ points }: { points: { date: string; averagePrice: number }[] }) {
  if (!points || points.length < 2) return null;
  const values = points.map((p) => p.averagePrice);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 130;
  const h = 34;
  const coords = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * w;
      const y = h - ((v - min) / range) * (h - 6) - 3;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const rising = values[values.length - 1] >= values[0];

  return (
    <svg width={w} height={h} className="overflow-visible">
      <polyline
        fill="none"
        stroke={rising ? '#15803d' : '#b91c1c'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={coords}
      />
    </svg>
  );
}

export function FarmerDashboard({
  user,
  catalog,
  seasons,
  activeTab,
  onTabChange,
  onUserUpdated,
  onUnreadCountChange,
}: FarmerDashboardProps) {
  const [summaries, setSummaries] = useState<CropMarketSummary[]>([]);
  const [listings, setListings] = useState<BuyerListing[]>([]);
  const [buyers, setBuyers] = useState<PublicBuyer[]>([]);
  const [inquiries, setInquiries] = useState<SellInquiry[]>([]);
  const [surveys, setSurveys] = useState<FarmSurvey[]>([]);
  const [farmerCrops, setFarmerCrops] = useState<FarmerCrop[]>([]);
  const [notifications, setNotifications] = useState<FarmerNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Sell Inquiry Modal State
  const [sellTarget, setSellTarget] = useState<{
    listing?: BuyerListing;
    buyer?: PublicBuyer;
  } | null>(null);
  const [sellCropId, setSellCropId] = useState('robusta-coffee');
  const [sellSeason, setSellSeason] = useState('Rabi (Winter)');
  const [sellQty, setSellQty] = useState('10');
  const [sellPickupDate, setSellPickupDate] = useState(new Date().toISOString().slice(0, 10));
  const [sellChannel, setSellChannel] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [sellMessage, setSellMessage] = useState('');
  const [sendingSell, setSendingSell] = useState(false);
  const [sellBanner, setSellBanner] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [seasonFilter, setSeasonFilter] = useState<string>('All');
  const [cropSearch, setCropSearch] = useState('');
  const [expandedCropId, setExpandedCropId] = useState<string | null>('robusta-coffee');
  const [channelFilter, setChannelFilter] = useState<'all' | 'whatsapp' | 'sms' | 'email'>('all');

  // Add Crop form state
  const [newCropId, setNewCropId] = useState('robusta-coffee');
  const [newSurveyId, setNewSurveyId] = useState('');
  const [newVariety, setNewVariety] = useState('');
  const [newSeason, setNewSeason] = useState(seasons[1] || 'Rabi (Winter)');
  const [newAreaAcres, setNewAreaAcres] = useState('1.5');
  const [newExpectedYield, setNewExpectedYield] = useState('15');
  const [newPlantedDate, setNewPlantedDate] = useState(new Date().toISOString().slice(0, 10));
  const [newStage, setNewStage] = useState('Vegetative / Growing');
  const [newNotes, setNewNotes] = useState('');
  const [addingCrop, setAddingCrop] = useState(false);

  const [advisorSeason, setAdvisorSeason] = useState<string>(seasons[1] || 'Rabi (Winter)');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [marketRes, surveyRes, cropsRes, notifRes, inqRes] = await Promise.all([
        api.getMarketSummary(),
        api.getSurveys(),
        api.getFarmerCrops(),
        api.getNotifications(),
        api.getFarmerInquiries(),
      ]);
      setSummaries(marketRes.summaries);
      setListings(marketRes.listings);
      setBuyers(marketRes.buyers);
      setSurveys(surveyRes.surveys);
      setFarmerCrops(cropsRes.crops);
      setNotifications(notifRes.notifications);
      setInquiries(inqRes.inquiries);
      setUnreadCount(notifRes.unreadCount);
      onUnreadCountChange(notifRes.unreadCount);
      if (surveyRes.surveys.length > 0 && !newSurveyId) {
        setNewSurveyId(surveyRes.surveys[0].id);
      }
    } catch (err) {
      console.error('Failed to load farmer dashboard:', err);
    } finally {
      setLoading(false);
    }
  }, [newSurveyId, onUnreadCountChange]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalSurveyedAcres = useMemo(
    () => Number(surveys.reduce((sum, s) => sum + Number(s.areaAcres || 0), 0).toFixed(2)),
    [surveys]
  );

  const filteredSummaries = useMemo(() => {
    return summaries.filter((s) => {
      const cat = catalog.find((c) => c.id === s.cropId);
      const matchesSearch =
        !cropSearch.trim() ||
        s.cropName.toLowerCase().includes(cropSearch.toLowerCase()) ||
        (cat?.localName || '').toLowerCase().includes(cropSearch.toLowerCase());
      const matchesSeason =
        seasonFilter === 'All' || (cat?.seasons || []).includes(seasonFilter) || s.lastSeason === seasonFilter;
      return matchesSearch && matchesSeason;
    });
  }, [summaries, catalog, cropSearch, seasonFilter]);

  const advisorCrops = useMemo(() => {
    if (advisorSeason === 'All') return catalog;
    return catalog.filter((c) => c.seasons.includes(advisorSeason));
  }, [catalog, advisorSeason]);

  const visibleNotifications = useMemo(() => {
    if (channelFilter === 'all') return notifications;
    return notifications.filter((n) => n.channel === channelFilter);
  }, [notifications, channelFilter]);

  const handleSaveSurvey = async (payload: {
    plotName: string;
    soilType: string;
    irrigationType: string;
    areaAcres: number;
    areaHectares: number;
    perimeterMeters: number;
    center: { lat: number; lng: number };
    polygon: { lat: number; lng: number }[];
    notes: string;
  }) => {
    const res = await api.createSurvey(payload);
    setSurveys((prev) => [res.survey, ...prev]);
    if (!newSurveyId) setNewSurveyId(res.survey.id);
  };

  const handleDeleteSurvey = async (id: string) => {
    await api.deleteSurvey(id);
    setSurveys((prev) => prev.filter((s) => s.id !== id));
  };

  const handleAddCrop = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingCrop(true);
    try {
      const cat = catalog.find((c) => c.id === newCropId);
      const res = await api.addFarmerCrop({
        cropId: newCropId,
        cropName: cat?.name || newCropId,
        surveyId: newSurveyId,
        variety: newVariety,
        season: newSeason,
        areaAcres: Number(newAreaAcres),
        expectedYieldQuintals: Number(newExpectedYield),
        plantedDate: newPlantedDate,
        stage: newStage,
        notes: newNotes,
      });
      setFarmerCrops((prev) => [res.crop, ...prev]);
      setNewVariety('');
      setNewNotes('');
    } finally {
      setAddingCrop(false);
    }
  };

  const handleToggleMaintenanceTask = async (cropId: string, task: string) => {
    const res = await api.updateFarmerCrop(cropId, { toggleTask: task });
    setFarmerCrops((prev) => prev.map((c) => (c.id === cropId ? res.crop : c)));
  };

  const handleDeleteCrop = async (id: string) => {
    await api.deleteFarmerCrop(id);
    setFarmerCrops((prev) => prev.filter((c) => c.id !== id));
  };

  const handleMarkAllRead = async () => {
    await api.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    onUnreadCountChange(0);
  };

  const handleToggleNotifyChannel = async (channel: 'whatsapp' | 'sms' | 'email') => {
    const nextChannels = {
      ...user.notifyChannels,
      [channel]: !user.notifyChannels?.[channel],
    };
    const res = await api.updateProfile({ notifyChannels: nextChannels });
    onUserUpdated(res.user as FarmerUser);
  };

  const openSellModal = (target: { listing?: BuyerListing; buyer?: PublicBuyer }) => {
    setSellTarget(target);
    setSellBanner(null);
    if (target.listing) {
      setSellCropId(target.listing.cropId);
      setSellSeason(target.listing.season);
    } else if (farmerCrops.length > 0) {
      setSellCropId(farmerCrops[0].cropId);
      setSellSeason(farmerCrops[0].season);
    }
    setSellMessage('');
  };

  const handleSendSellInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellTarget) return;
    setSendingSell(true);
    try {
      const cat = catalog.find((c) => c.id === sellCropId);
      const res = await api.createFarmerInquiry({
        listingId: sellTarget.listing?.id,
        buyerId: sellTarget.buyer?.id || sellTarget.listing?.buyerId,
        cropId: sellTarget.listing?.cropId || sellCropId,
        cropName: sellTarget.listing?.cropName || cat?.name || sellCropId,
        season: sellTarget.listing?.season || sellSeason,
        quantityQuintals: Number(sellQty || 1),
        preferredPickupDate: sellPickupDate,
        contactChannel: sellChannel,
        message: sellMessage,
      });
      setInquiries((prev) => [res.inquiry, ...prev]);
      setSellBanner(
        `Sell request sent to ${res.inquiry.shopName}! You can also call or WhatsApp ${res.inquiry.buyerPhone} directly.`
      );
      setSellTarget(null);
      onTabChange('deals');
    } finally {
      setSendingSell(false);
    }
  };

  const defaultMapCenter = {
    lat: user.place?.lat ?? 13.1362,
    lng: user.place?.lng ?? 75.6401,
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Farmer Header & Place Summary */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl border border-emerald-900/15 bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 p-6 text-white shadow-md md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-200">
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-amber-200">
              Confirmed Farmer (Seller)
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {[user.place.taluk, user.place.district, user.place.state, user.place.nation]
                .filter(Boolean)
                .join(', ')}{' '}
              ({user.place.pincode})
            </span>
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Welcome back, {user.name}
          </h1>
          <p className="mt-1 text-xs text-emerald-100/85">
            Phone: {user.phone} • Email: {user.email} • Live WhatsApp, SMS &amp; Email price alerts active
          </p>
        </div>

        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-2 self-start rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/25 md:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Live Market</span>
        </button>
      </div>

      {/* 4-Column Farmer Data Overview Grid */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {/* Column 1: My Farm Profile & GPS Surveys */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                1. Farm &amp; Land Surveys
              </span>
              <Compass className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-stone-900">
              {totalSurveyedAcres} <span className="text-sm font-medium text-stone-500">Acres</span>
            </div>
            <div className="mt-1 text-xs text-stone-600">
              {surveys.length} mapped GPS plot(s) • {[user.place.taluk, user.place.district].filter(Boolean).join(', ')}
            </div>
            {surveys.length > 0 ? (
              <ul className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-700">
                {surveys.slice(0, 3).map((s) => (
                  <li key={s.id} className="flex items-center justify-between">
                    <span className="truncate pr-2 font-medium">{s.plotName}</span>
                    <span className="tabular-nums shrink-0 text-emerald-800 font-semibold">
                      {s.areaAcres} Ac
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11px] text-stone-400">
                No GPS land plots mapped yet.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onTabChange('survey')}
            className="mt-3 w-full rounded-xl bg-emerald-50 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Open Map Survey →
          </button>
        </div>

        {/* Column 2: My Cultivated Crops & Seasonal Care */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                2. My Crops &amp; Seasons
              </span>
              <Sprout className="h-4 w-4 text-emerald-700" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-stone-900">
              {farmerCrops.length} <span className="text-sm font-medium text-stone-500">Crops</span>
            </div>
            <div className="mt-1 text-xs text-stone-600">
              Est. total yield:{' '}
              <strong className="tabular-nums">
                {farmerCrops.reduce((s, c) => s + Number(c.expectedYieldQuintals || 0), 0)} Qtl
              </strong>
            </div>
            {farmerCrops.length > 0 ? (
              <ul className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-700">
                {farmerCrops.slice(0, 3).map((fc) => (
                  <li key={fc.id} className="flex items-center justify-between">
                    <span className="truncate pr-2 font-medium">{fc.cropName}</span>
                    <span className="shrink-0 text-stone-500">{fc.season.split(' ')[0]}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11px] text-stone-400">
                Add Coffee, Arecanut, Pepper, Paddy &amp; more.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onTabChange('crops')}
            className="mt-3 w-full rounded-xl bg-emerald-50 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Manage Crops &amp; Care →
          </button>
        </div>

        {/* Column 3: Live Market & Buyer Quotes */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
                3. Live Buyer Market
              </span>
              <TrendingUp className="h-4 w-4 text-amber-700" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-stone-900">
              {listings.length} <span className="text-sm font-medium text-stone-500">Quotes</span>
            </div>
            <div className="mt-1 text-xs text-stone-600">
              From {buyers.length} registered buyer shop(s)
            </div>
            {listings.length > 0 ? (
              <ul className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-700">
                {listings.slice(0, 3).map((l) => (
                  <li key={l.id} className="flex items-center justify-between">
                    <span className="truncate pr-2 font-medium">{l.cropName}</span>
                    <span className="tabular-nums shrink-0 font-bold text-emerald-900">
                      {formatInr(l.pricePerQuintal)}/Qtl
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11px] text-stone-400">
                Waiting for buyers to list daily prices.
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onTabChange('market')}
            className="mt-3 w-full rounded-xl bg-amber-50 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
          >
            Compare Prices &amp; Buyers →
          </button>
        </div>

        {/* Column 4: Sell Requests & Alerts */}
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-amber-800">
                4. Deals &amp; Price Alerts
              </span>
              <Bell className="h-4 w-4 text-amber-700" />
            </div>
            <div className="tabular-nums mt-2 text-2xl font-bold text-stone-900">
              {inquiries.length} <span className="text-sm font-medium text-stone-500">Deals</span>
            </div>
            <div className="mt-1 text-xs font-semibold text-amber-700">
              {unreadCount} unread alert(s) • {notifications.length} total
            </div>
            {inquiries.length > 0 ? (
              <ul className="mt-2.5 space-y-1 border-t border-stone-100 pt-2 text-[11px] text-stone-700">
                {inquiries.slice(0, 3).map((inq) => (
                  <li key={inq.id} className="flex items-center justify-between">
                    <span className="truncate pr-2 font-medium">{inq.shopName}</span>
                    <span className="shrink-0 uppercase text-emerald-800 font-semibold">
                      {inq.status}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[11px] text-stone-400">
                Contact buyers to sell your harvest directly.
              </p>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onTabChange('deals')}
              className="rounded-xl bg-stone-100 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-200"
            >
              Sell Deals
            </button>
            <button
              type="button"
              onClick={() => onTabChange('alerts')}
              className="rounded-xl bg-amber-50 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Alerts ({unreadCount})
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xs">
        {[
          { id: 'market', label: 'Daily Avg Market & Buyer Prices', icon: TrendingUp },
          { id: 'deals', label: `Contact Buyers & Sell (${inquiries.length})`, icon: Store },
          { id: 'survey', label: 'Google Map Land Survey', icon: Compass },
          { id: 'crops', label: 'My Crops & Seasonal Care', icon: Sprout },
          { id: 'alerts', label: `WhatsApp / SMS / Email (${unreadCount})`, icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id as typeof activeTab)}
              className={`flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                active
                  ? 'bg-emerald-800 text-white shadow-xs'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MARKET PRICES */}
      {activeTab === 'market' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-stone-600">Season:</span>
              {['All', ...seasons].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeasonFilter(s)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    seasonFilter === s
                      ? 'bg-emerald-800 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <input
              type="text"
              value={cropSearch}
              onChange={(e) => setCropSearch(e.target.value)}
              placeholder="Search crop (Coffee, Addike, Pepper, Paddy...)"
              className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-1.5 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none sm:w-72"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredSummaries.map((summary) => {
              const cat = catalog.find((c) => c.id === summary.cropId);
              const cropListings = listings.filter((l) => l.cropId === summary.cropId);
              const isExpanded = expandedCropId === summary.cropId;
              const isMyCrop = farmerCrops.some((fc) => fc.cropId === summary.cropId);

              return (
                <div
                  key={summary.cropId}
                  className={`rounded-2xl border bg-white p-5 shadow-xs transition ${
                    isMyCrop ? 'border-emerald-300 ring-1 ring-emerald-200/70' : 'border-stone-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-stone-900">
                          {summary.cropName}
                        </h3>
                        {cat?.localName && (
                          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                            {cat.localName}
                          </span>
                        )}
                        {isMyCrop && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            On My Farm
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-stone-500">
                        {cat?.category || 'Crop'} • {summary.buyerCount} active buyer quote(s) • Season:{' '}
                        {summary.lastSeason}
                      </div>
                    </div>

                    <Sparkline points={summary.dailyHistory} />
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-[#F7F5EF] p-3">
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                        Today&apos;s Daily Avg
                      </div>
                      {summary.buyerCount > 0 ? (
                        <>
                          <div className="tabular-nums text-lg font-extrabold text-stone-900">
                            {formatInr(summary.currentAverage)}
                            <span className="text-xs font-normal text-stone-500">/Qtl</span>
                          </div>
                          <div className="tabular-nums text-[11px] text-stone-500">
                            {formatInr(Number((summary.currentAverage / 100).toFixed(2)))}/kg
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="mt-1 text-xs font-bold text-stone-600">
                            Awaiting Buyers
                          </div>
                          {cat?.baseReferencePrice && (
                            <div className="tabular-nums text-[11px] text-stone-500">
                              Guide: {formatInr(cat.baseReferencePrice)}/Qtl
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                        Previous Avg
                      </div>
                      <div className="tabular-nums text-base font-semibold text-stone-700">
                        {summary.previousAverage > 0 ? formatInr(summary.previousAverage) : '—'}
                      </div>
                      <div className="text-[11px] text-stone-500">
                        {summary.previousAverage > 0 ? 'Replaced by new avg' : 'First quote baseline'}
                      </div>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                        Price Trigger
                      </div>
                      <div
                        className={`tabular-nums mt-0.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${
                          summary.direction === 'up'
                            ? 'bg-emerald-100 text-emerald-800'
                            : summary.direction === 'down'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {summary.direction === 'up' ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : summary.direction === 'down' ? (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        ) : (
                          <Minus className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {summary.delta > 0 ? '+' : ''}
                          {summary.deltaPercent}%
                        </span>
                      </div>
                      <div className="tabular-nums mt-0.5 text-[11px] text-stone-500">
                        {summary.delta > 0 ? '+' : ''}
                        {formatInr(summary.delta)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-stone-500">
                      Last trigger: <strong className="text-stone-700">{summary.lastTriggeredBy}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedCropId(isExpanded ? null : summary.cropId)
                      }
                      className="font-semibold text-emerald-800 hover:underline"
                    >
                      {isExpanded
                        ? 'Hide Buyer Quotes'
                        : `Compare ${cropListings.length} Buyer Quote(s)`}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 space-y-2 border-t border-stone-200 pt-3">
                      {cropListings.length === 0 ? (
                        <p className="text-xs text-stone-500">
                          No active buyer bids for this crop yet. Using baseline reference rate.
                        </p>
                      ) : (
                        cropListings.map((l) => {
                          const cleanWaPhone = (l.buyerPhone || '').replace(/\D/g, '');
                          const waText = encodeURIComponent(
                            `Hello ${l.shopName}, I am ${user.name} (${user.place.taluk}, ${user.place.district}). I would like to sell ${l.cropName} (${l.season}) at your Agrinexous quote of ₹${l.pricePerQuintal}/Qtl.`
                          );
                          return (
                            <div
                              key={l.id}
                              className="space-y-2 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5 font-bold text-stone-900">
                                    <Store className="h-3.5 w-3.5 text-amber-700" />
                                    <span>{l.shopName}</span>
                                  </div>
                                  <div className="mt-0.5 text-stone-600">
                                    {l.buyerLocation} • {l.grade} • Season: {l.season}
                                  </div>
                                  {l.notes && (
                                    <div className="mt-0.5 text-[11px] text-stone-500">{l.notes}</div>
                                  )}
                                </div>
                                <div className="text-right">
                                  <div className="tabular-nums text-sm font-extrabold text-emerald-900">
                                    {formatInr(l.pricePerQuintal)}/Qtl
                                  </div>
                                  <div className="tabular-nums text-[11px] text-stone-500">
                                    Lot: {l.minQtyQuintals}–{l.maxQtyQuintals} Qtl
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-2 border-t border-stone-200/70 pt-2">
                                <button
                                  type="button"
                                  onClick={() => openSellModal({ listing: l })}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900"
                                >
                                  <Send className="h-3 w-3" />
                                  <span>Sell Crop / Request Pickup</span>
                                </button>
                                {l.buyerPhone && (
                                  <>
                                    <a
                                      href={`tel:${l.buyerPhone}`}
                                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                                    >
                                      <Phone className="h-3 w-3 text-emerald-700" />
                                      <span>Call {l.buyerPhone}</span>
                                    </a>
                                    <a
                                      href={`https://wa.me/${cleanWaPhone}?text=${waText}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 rounded-lg border border-green-300 bg-green-50 px-2.5 py-1 text-[11px] font-semibold text-green-800 hover:bg-green-100"
                                    >
                                      <MessageCircle className="h-3 w-3" />
                                      <span>WhatsApp</span>
                                    </a>
                                  </>
                                )}
                                {l.buyerEmail && (
                                  <a
                                    href={`mailto:${l.buyerEmail}?subject=${encodeURIComponent(`Selling ${l.cropName} via Agrinexous`)}`}
                                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                                  >
                                    <Mail className="h-3 w-3 text-amber-700" />
                                    <span>Email</span>
                                  </a>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: CONTACT BUYERS & MY SELL REQUESTS */}
      {activeTab === 'deals' && (
        <div className="space-y-6">
          {sellBanner && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-medium text-emerald-950">
              {sellBanner}
            </div>
          )}

          {/* Sent Sell Requests */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <h3 className="font-display text-base font-bold text-stone-900">
              My Sell Crop Requests ({inquiries.length})
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Track buyer responses, scheduled pickup dates, and confirmed rates.
            </p>
            {inquiries.length === 0 ? (
              <p className="mt-3 rounded-xl bg-stone-50 p-4 text-xs text-stone-500">
                No sell requests sent yet. Pick a buyer below or compare quotes under Daily Avg Market.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {inquiries.map((inq) => (
                  <div
                    key={inq.id}
                    className="rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm font-bold text-stone-900">
                            {inq.cropName} ({inq.quantityQuintals} Qtl)
                          </span>
                          <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                            {inq.season}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              inq.status === 'accepted' || inq.status === 'scheduled' || inq.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : inq.status === 'declined'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <div className="mt-1 text-stone-600">
                          Buyer: <strong>{inq.shopName}</strong> ({inq.buyerName}) •{' '}
                          {inq.quotedPricePerQuintal > 0
                            ? `Quoted: ${formatInr(inq.quotedPricePerQuintal)}/Qtl`
                            : 'Custom Quote'}
                          {inq.preferredPickupDate && ` • Pickup: ${inq.preferredPickupDate}`}
                        </div>
                        {inq.message && (
                          <div className="mt-1 text-stone-700">Your note: {inq.message}</div>
                        )}
                        {inq.buyerReply && (
                          <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-2.5 font-medium text-emerald-950">
                            Buyer Reply: {inq.buyerReply}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {inq.buyerPhone && (
                          <a
                            href={`tel:${inq.buyerPhone}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            <Phone className="h-3 w-3 text-emerald-700" />
                            <span>{inq.buyerPhone}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* All Registered Buyer Shops Directory */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <h3 className="font-display text-base font-bold text-stone-900">
              Verified Buyers Directory ({buyers.length} Shops Available)
            </h3>
            <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {buyers.map((b) => {
                const cleanWa = (b.phone || '').replace(/\D/g, '');
                return (
                  <div
                    key={b.id}
                    className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-bold text-stone-900">
                        <Store className="h-4 w-4 text-amber-700" />
                        <span className="text-sm">{b.shopName}</span>
                      </div>
                      <div className="mt-1 text-xs text-stone-600">
                        {b.name} • {b.buyerCategory}
                      </div>
                      <div className="mt-1 text-[11px] text-stone-500">
                        {[b.place.addressLine, b.place.taluk, b.place.district, b.place.state]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                      {b.buyerOptions?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {b.buyerOptions.map((opt) => (
                            <span
                              key={opt}
                              className="rounded-md border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600"
                            >
                              {opt}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-stone-200 pt-3">
                      <button
                        type="button"
                        onClick={() => openSellModal({ buyer: b })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900"
                      >
                        <Send className="h-3 w-3" />
                        <span>Sell Crop</span>
                      </button>
                      {b.phone && (
                        <>
                          <a
                            href={`tel:${b.phone}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            <Phone className="h-3 w-3 text-emerald-700" />
                            <span>Call</span>
                          </a>
                          <a
                            href={`https://wa.me/${cleanWa}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-green-300 bg-green-50 px-2 py-1 text-[11px] font-semibold text-green-800 hover:bg-green-100"
                          >
                            <MessageCircle className="h-3 w-3" />
                            <span>WhatsApp</span>
                          </a>
                        </>
                      )}
                      {b.email && (
                        <a
                          href={`mailto:${b.email}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <Mail className="h-3 w-3 text-amber-700" />
                          <span>Email</span>
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE MAP LAND SURVEY */}
      {activeTab === 'survey' && (
        <FarmSurveyMap
          defaultCenter={defaultMapCenter}
          savedSurveys={surveys}
          onSaveSurvey={handleSaveSurvey}
          onDeleteSurvey={handleDeleteSurvey}
        />
      )}

      {/* TAB 3: MY CROPS & SEASONAL MAINTENANCE */}
      {activeTab === 'crops' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Add Crop Form */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-4">
            <h3 className="font-display text-base font-bold text-stone-900">
              Add Crop to Your Farm
            </h3>
            <p className="mt-1 text-xs text-stone-500">
              Register crops you grow so you get seasonal care checklists and targeted market price alerts.
            </p>

            <form onSubmit={handleAddCrop} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Select Crop *
                </label>
                <select
                  value={newCropId}
                  onChange={(e) => setNewCropId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                >
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.localName})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Surveyed Plot / Land
                </label>
                <select
                  value={newSurveyId}
                  onChange={(e) => setNewSurveyId(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                >
                  <option value="">General Farm (No specific plot)</option>
                  {surveys.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.plotName} ({s.areaAcres} Ac)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Growing Season *
                  </label>
                  <select
                    value={newSeason}
                    onChange={(e) => setNewSeason(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-emerald-700 focus:bg-white focus:outline-none"
                  >
                    {seasons.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Variety
                  </label>
                  <input
                    type="text"
                    value={newVariety}
                    onChange={(e) => setNewVariety(e.target.value)}
                    placeholder="e.g. CxR / Panniyur-1"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Area (Acres)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={newAreaAcres}
                    onChange={(e) => setNewAreaAcres(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Est. Yield (Quintals)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={newExpectedYield}
                    onChange={(e) => setNewExpectedYield(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Planted Date
                  </label>
                  <input
                    type="date"
                    value={newPlantedDate}
                    onChange={(e) => setNewPlantedDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Growth Stage
                  </label>
                  <input
                    type="text"
                    value={newStage}
                    onChange={(e) => setNewStage(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">Notes</label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Shade, spacing, fertilizer notes..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={addingCrop}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                <span>{addingCrop ? 'Adding Crop...' : 'Add Crop Detail'}</span>
              </button>
            </form>
          </div>

          {/* Right: Farmer Crops + Seasonal Advisor */}
          <div className="space-y-6 lg:col-span-8">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <h3 className="font-display text-base font-bold text-stone-900">
                My Crops Data Columns &amp; Seasonal Maintenance ({farmerCrops.length})
              </h3>
              {farmerCrops.length === 0 ? (
                <p className="mt-2 text-xs text-stone-500">
                  No crops added yet. Use the form on the left to add Coffee, Arecanut, Pepper, Paddy, or other crops.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {/* Structured Multi-Column Summary Table */}
                  <div className="overflow-x-auto rounded-xl border border-stone-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-100 text-[11px] uppercase text-stone-600">
                        <tr>
                          <th className="px-3 py-2">Crop</th>
                          <th className="px-3 py-2">Plot</th>
                          <th className="px-3 py-2">Season</th>
                          <th className="px-3 py-2">Area</th>
                          <th className="px-3 py-2">Est. Yield</th>
                          <th className="px-3 py-2">Stage</th>
                          <th className="px-3 py-2">Market Avg</th>
                          <th className="px-3 py-2">Tasks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100 bg-white">
                        {farmerCrops.map((fc) => {
                          const linkedPlot = surveys.find((s) => s.id === fc.surveyId);
                          const market = summaries.find((s) => s.cropId === fc.cropId);
                          const cat = fc.catalog || catalog.find((c) => c.id === fc.cropId);
                          const tasks = cat?.seasonalMaintenance?.[fc.season] || [];
                          return (
                            <tr key={`row-${fc.id}`} className="hover:bg-stone-50">
                              <td className="px-3 py-2 font-bold text-stone-900">
                                {fc.cropName}
                                {fc.variety && (
                                  <span className="block text-[10px] font-normal text-stone-500">
                                    {fc.variety}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-stone-600">
                                {linkedPlot?.plotName || 'General Farm'}
                              </td>
                              <td className="px-3 py-2 text-emerald-800 font-medium">
                                {fc.season}
                              </td>
                              <td className="tabular-nums px-3 py-2 text-stone-700">
                                {fc.areaAcres} Ac
                              </td>
                              <td className="tabular-nums px-3 py-2 text-stone-700">
                                {fc.expectedYieldQuintals} Qtl
                              </td>
                              <td className="px-3 py-2 text-stone-600">{fc.stage}</td>
                              <td className="tabular-nums px-3 py-2 font-semibold text-stone-900">
                                {market && market.buyerCount > 0
                                  ? `${formatInr(market.currentAverage)}/Qtl`
                                  : 'Awaiting buyers'}
                              </td>
                              <td className="tabular-nums px-3 py-2 text-stone-600">
                                {(fc.completedTasks || []).length}/{tasks.length}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  {farmerCrops.map((fc) => {
                    const cat = fc.catalog || catalog.find((c) => c.id === fc.cropId);
                    const tasksBySeason = cat?.seasonalMaintenance || {};
                    const seasonTasks =
                      tasksBySeason[fc.season] ||
                      Object.values(tasksBySeason).flat().slice(0, 4);

                    return (
                      <div
                        key={fc.id}
                        className="rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="font-display text-base font-bold text-stone-900">
                                {fc.cropName}
                              </h4>
                              {fc.variety && (
                                <span className="rounded-md bg-white px-2 py-0.5 text-xs font-medium text-stone-700 border border-stone-200">
                                  {fc.variety}
                                </span>
                              )}
                              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                                {fc.season}
                              </span>
                            </div>
                            <div className="mt-1 text-xs text-stone-600">
                              {fc.areaAcres} Acres • Est. {fc.expectedYieldQuintals} Quintals • Stage:{' '}
                              <strong>{fc.stage}</strong>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDeleteCrop(fc.id)}
                            className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                            title="Remove Crop"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        {seasonTasks.length > 0 && (
                          <div className="mt-3 space-y-1.5 border-t border-stone-200/80 pt-3">
                            <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
                              {fc.season} Maintenance Tasks
                            </div>
                            {seasonTasks.map((task) => {
                              const done = (fc.completedTasks || []).includes(task);
                              return (
                                <button
                                  key={task}
                                  type="button"
                                  onClick={() => handleToggleMaintenanceTask(fc.id, task)}
                                  className="flex w-full items-start gap-2 rounded-lg px-2 py-1 text-left text-xs transition hover:bg-white"
                                >
                                  {done ? (
                                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                                  ) : (
                                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
                                  )}
                                  <span
                                    className={
                                      done ? 'text-stone-400 line-through' : 'text-stone-800'
                                    }
                                  >
                                    {task}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Seasonal Crop Recommender */}
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display flex items-center gap-2 text-base font-bold text-stone-900">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    <span>Seasonal Crop Planner — Which Crop Should Be Grown?</span>
                  </h3>
                  <p className="text-xs text-stone-500">
                    Select a season to check ideal crops, sowing/harvest windows, and climate needs.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {['All', ...seasons].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setAdvisorSeason(s)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                        advisorSeason === s
                          ? 'bg-amber-700 text-white'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {advisorCrops.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-xl border border-stone-200 bg-stone-50/60 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-stone-900">
                          {c.name}{' '}
                          <span className="text-xs font-normal text-stone-500">({c.localName})</span>
                        </div>
                        <div className="text-[11px] font-medium text-emerald-800">
                          {c.category} • Sow: {c.sowingWindow}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setNewCropId(c.id);
                          setNewSeason(
                            advisorSeason !== 'All' ? advisorSeason : c.primarySellingSeason
                          );
                        }}
                        className="rounded-lg bg-emerald-100 px-2.5 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-200"
                      >
                        Select
                      </button>
                    </div>
                    <div className="mt-2 space-y-0.5 text-[11px] text-stone-600">
                      <div>
                        <strong>Harvest:</strong> {c.harvestWindow}
                      </div>
                      <div>
                        <strong>Soil:</strong> {c.idealConditions.soil}
                      </div>
                      <div>
                        <strong>Climate:</strong> {c.idealConditions.temperature} •{' '}
                        {c.idealConditions.rainfall}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WHATSAPP / SMS / EMAIL NOTIFICATIONS */}
      {activeTab === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'All Channels' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'sms', label: 'Phone SMS' },
                { id: 'email', label: 'Email' },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannelFilter(ch.id as typeof channelFilter)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    channelFilter === ch.id
                      ? 'bg-emerald-800 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-stone-600">Delivery Channels:</span>
                {(['whatsapp', 'sms', 'email'] as const).map((ch) => {
                  const enabled = user.notifyChannels?.[ch] !== false;
                  return (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => handleToggleNotifyChannel(ch)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase transition ${
                        enabled
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-stone-300 bg-stone-100 text-stone-400'
                      }`}
                    >
                      {ch}: {enabled ? 'ON' : 'OFF'}
                    </button>
                  );
                })}
              </div>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  Mark All Read
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            {visibleNotifications.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
                No notifications yet for this channel. When a buyer posts or updates a crop price,
                your WhatsApp, SMS, and Email alerts appear here automatically.
              </div>
            ) : (
              visibleNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border bg-white p-4 shadow-xs ${
                    !n.read ? 'border-amber-300 ring-1 ring-amber-200/60' : 'border-stone-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {n.channel === 'whatsapp' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-bold text-green-800">
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </span>
                      )}
                      {n.channel === 'sms' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-800">
                          <Smartphone className="h-3.5 w-3.5" />
                          Phone SMS
                        </span>
                      )}
                      {n.channel === 'email' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                          <Mail className="h-3.5 w-3.5" />
                          Email
                        </span>
                      )}

                      <span className="text-sm font-bold text-stone-900">
                        {n.cropName} ({n.season})
                      </span>
                      <span className="text-xs text-stone-500">by {n.buyerShopName}</span>
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] text-stone-600">
                        {n.channel === 'email' ? n.recipientEmail : n.recipientPhone}
                      </span>
                      <span className="text-stone-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <pre className="mt-2.5 whitespace-pre-wrap rounded-xl bg-[#F7F5EF] p-3 font-sans text-xs leading-relaxed text-stone-800">
                    {n.message}
                  </pre>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-[11px] text-stone-600">
                    <span>
                      Buyer Price: <strong className="text-stone-900">{formatInr(n.buyerPrice)}/Qtl</strong>
                    </span>
                    <span>
                      Previous Avg: <strong>{formatInr(n.previousAverage)}</strong> → New Daily Avg:{' '}
                      <strong className="text-emerald-800">{formatInr(n.newAverage)}</strong>
                    </span>
                    <span className="ml-auto rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-800">
                      Status: {n.status}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SELL CROP / CONTACT BUYER MODAL */}
      {sellTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-stone-200 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-stone-900">
                  Sell Crop to {sellTarget.listing?.shopName || sellTarget.buyer?.shopName}
                </h3>
                <p className="text-xs text-stone-500">
                  Send your harvest quantity &amp; pickup details directly to this buyer.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSellTarget(null)}
                className="rounded-lg p-1 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendSellInquiry} className="mt-4 space-y-3">
              {!sellTarget.listing && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">Crop</label>
                    <select
                      value={sellCropId}
                      onChange={(e) => setSellCropId(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
                    >
                      {catalog.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-stone-700">Season</label>
                    <select
                      value={sellSeason}
                      onChange={(e) => setSellSeason(e.target.value)}
                      className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs"
                    >
                      {seasons.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {sellTarget.listing && (
                <div className="rounded-xl bg-emerald-50 p-3 text-xs text-emerald-900">
                  <strong>{sellTarget.listing.cropName}</strong> ({sellTarget.listing.season}) •
                  Buyer Asking Rate:{' '}
                  <strong>{formatInr(sellTarget.listing.pricePerQuintal)}/Qtl</strong>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Quantity to Sell (Quintals) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.5"
                    step="0.5"
                    value={sellQty}
                    onChange={(e) => setSellQty(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Ready / Pickup Date
                  </label>
                  <input
                    type="date"
                    value={sellPickupDate}
                    onChange={(e) => setSellPickupDate(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Preferred Buyer Reply Channel
                </label>
                <div className="flex gap-2">
                  {(['whatsapp', 'phone', 'email'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setSellChannel(ch)}
                      className={`flex-1 rounded-xl border py-1.5 text-xs font-semibold uppercase ${
                        sellChannel === ch
                          ? 'border-emerald-700 bg-emerald-800 text-white'
                          : 'border-stone-300 bg-stone-50 text-stone-700'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Message / Quality &amp; Moisture Notes
                </label>
                <textarea
                  rows={3}
                  value={sellMessage}
                  onChange={(e) => setSellMessage(e.target.value)}
                  placeholder="e.g. Sun-dried lot packed in 20 bags, farm pickup needed..."
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={sendingSell}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span>{sendingSell ? 'Sending Request...' : 'Send Sell Request to Buyer'}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
