import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  Check,
  LocateFixed,
  Mail,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Store,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../api';
import type {
  BuyerListing,
  BuyerUser,
  CropCatalogItem,
  CropMarketSummary,
  PublicBuyer,
  SellInquiry,
} from '../types';

interface BuyerDashboardProps {
  user: BuyerUser;
  catalog: CropCatalogItem[];
  seasons: string[];
  onUserUpdated: (user: BuyerUser) => void;
}

function formatInr(value: number) {
  return `₹${Number(value || 0).toLocaleString('en-IN')}`;
}

export function BuyerDashboard({
  user,
  catalog,
  seasons,
  onUserUpdated,
}: BuyerDashboardProps) {
  const [myListings, setMyListings] = useState<BuyerListing[]>([]);
  const [allListings, setAllListings] = useState<BuyerListing[]>([]);
  const [summaries, setSummaries] = useState<CropMarketSummary[]>([]);
  const [buyers, setBuyers] = useState<PublicBuyer[]>([]);
  const [farmerCount, setFarmerCount] = useState(0);
  const [inquiries, setInquiries] = useState<SellInquiry[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Publish new price listing form
  const [cropId, setCropId] = useState('robusta-coffee');
  const [grade, setGrade] = useState('FAQ / Grade-1');
  const [season, setSeason] = useState(seasons[1] || 'Rabi (Winter)');
  const [pricePerQuintal, setPricePerQuintal] = useState('22000');
  const [minQty, setMinQty] = useState('2');
  const [maxQty, setMaxQty] = useState('150');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Inline daily price edit map
  const [inlinePrices, setInlinePrices] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Profile / Shop Location editing
  const [editingShop, setEditingShop] = useState(false);
  const [shopNameEdit, setShopNameEdit] = useState(user.shopName);
  const [nationEdit, setNationEdit] = useState(user.place.nation || 'India');
  const [stateEdit, setStateEdit] = useState(user.place.state || '');
  const [districtEdit, setDistrictEdit] = useState(user.place.district);
  const [talukEdit, setTalukEdit] = useState(user.place.taluk);
  const [pincodeEdit, setPincodeEdit] = useState(user.place.pincode || '');
  const [addressEdit, setAddressEdit] = useState(user.place.addressLine || '');
  const [latEdit, setLatEdit] = useState<number | null>(user.place.lat ?? null);
  const [lngEdit, setLngEdit] = useState<number | null>(user.place.lng ?? null);

  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [mineRes, marketRes, inqRes] = await Promise.all([
        api.getBuyerListings(),
        api.getMarketSummary(),
        api.getBuyerInquiries(),
      ]);
      setMyListings(mineRes.listings);
      setAllListings(marketRes.listings);
      setSummaries(marketRes.summaries);
      setBuyers(marketRes.buyers);
      setFarmerCount(marketRes.farmerCount || 0);
      setInquiries(inqRes.inquiries);

      const drafts: Record<string, string> = {};
      for (const inq of inqRes.inquiries) {
        drafts[inq.id] = inq.buyerReply || '';
      }
      setReplyDrafts(drafts);

      const priceMap: Record<string, string> = {};
      for (const l of mineRes.listings) {
        priceMap[l.id] = String(l.pricePerQuintal);
      }
      setInlinePrices(priceMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load buyer data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectedSummary = useMemo(
    () => summaries.find((s) => s.cropId === cropId),
    [summaries, cropId]
  );

  const handleSelectCrop = (nextCropId: string) => {
    setCropId(nextCropId);
    const sum = summaries.find((s) => s.cropId === nextCropId);
    const cat = catalog.find((c) => c.id === nextCropId);
    if (sum && sum.currentAverage > 0) {
      setPricePerQuintal(String(sum.currentAverage));
    } else if (cat) {
      setPricePerQuintal(String(cat.baseReferencePrice));
    }
    if (cat?.primarySellingSeason) {
      setSeason(cat.primarySellingSeason);
    }
  };

  const handlePublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBanner(null);
    setSubmitting(true);
    try {
      const cat = catalog.find((c) => c.id === cropId);
      const res = await api.upsertBuyerListing({
        cropId,
        cropName: cat?.name || cropId,
        grade,
        season,
        pricePerQuintal: Number(pricePerQuintal),
        minQtyQuintals: Number(minQty),
        maxQtyQuintals: Number(maxQty),
        notes,
      });

      const ms = res.marketSummary;
      setBanner(
        `Published ${formatInr(res.listing.pricePerQuintal)}/Qtl for ${res.listing.cropName} (${res.listing.season}). ` +
          `Daily Avg recalculated: ${formatInr(ms.previousAverage)} → ${formatInr(ms.currentAverage)}/Qtl. ` +
          `${res.notificationsSent} farmer notification(s) dispatched via WhatsApp, SMS & Email.`
      );
      setNotes('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish crop price');
    } finally {
      setSubmitting(false);
    }
  };

  const handleInlinePriceUpdate = async (listing: BuyerListing) => {
    const nextPrice = Number(inlinePrices[listing.id]);
    if (!nextPrice || nextPrice <= 0) return;
    setUpdatingId(listing.id);
    setError(null);
    setBanner(null);
    try {
      const res = await api.updateBuyerListing(listing.id, {
        pricePerQuintal: nextPrice,
      });
      const ms = res.marketSummary;
      setBanner(
        `Updated today's asking price for ${listing.cropName} to ${formatInr(nextPrice)}/Qtl. ` +
          `Daily Avg updated: ${formatInr(ms.previousAverage)} → ${formatInr(ms.currentAverage)}/Qtl (${res.notificationsSent} WhatsApp/SMS/Email alerts sent).`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update price');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteListing = async (id: string) => {
    await api.deleteBuyerListing(id);
    await loadAll();
  };

  const handleDetectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatEdit(Number(pos.coords.latitude.toFixed(6)));
        setLngEdit(Number(pos.coords.longitude.toFixed(6)));
      },
      (err) => setError(`GPS error: ${err.message}`),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSaveShopLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await api.updateProfile({
      shopName: shopNameEdit,
      place: {
        ...user.place,
        nation: nationEdit,
        state: stateEdit,
        district: districtEdit,
        taluk: talukEdit,
        pincode: pincodeEdit,
        addressLine: addressEdit,
        lat: latEdit,
        lng: lngEdit,
      },
    });
    onUserUpdated(res.user as BuyerUser);
    setEditingShop(false);
    setBanner('Shop name and manual address updated.');
  };

  const handleUpdateInquiry = async (
    inqId: string,
    status: 'accepted' | 'scheduled' | 'completed' | 'declined'
  ) => {
    setRespondingId(inqId);
    try {
      const res = await api.updateBuyerInquiry(inqId, {
        status,
        buyerReply: replyDrafts[inqId] || '',
      });
      setInquiries((prev) => prev.map((i) => (i.id === inqId ? res.inquiry : i)));
      setBanner(
        `Updated sell request from ${res.inquiry.farmerName} to "${status.toUpperCase()}" and notified the farmer.`
      );
    } finally {
      setRespondingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Buyer Header */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-r from-amber-900 via-amber-800 to-stone-900 p-6 text-white shadow-md md:flex-row md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-200">
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-white">
              {user.buyerCategory}
            </span>
            <span>•</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {[user.place.addressLine, user.place.taluk, user.place.district, user.place.state]
                .filter(Boolean)
                .join(', ')}
            </span>
          </div>
          <h1 className="font-display mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            {user.shopName}
          </h1>
          <p className="mt-1 text-xs text-amber-100/90">
            Buyer: {user.name} • {user.phone} • {farmerCount} Registered Farmers Receive Your Price Alerts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditingShop((v) => !v)}
            className="rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            {editingShop ? 'Close Location Editor' : 'Edit Shop & Location'}
          </button>
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Board</span>
          </button>
        </div>
      </div>

      {/* Shop Name & Manual Address Editor */}
      {editingShop && (
        <form
          onSubmit={handleSaveShopLocation}
          className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50/60 p-4"
        >
          <div className="text-xs font-bold text-stone-800">
            Update Shop Name &amp; Full Manual Address (or Capture GPS)
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">Shop Name *</label>
              <input
                type="text"
                required
                value={shopNameEdit}
                onChange={(e) => setShopNameEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">Nation *</label>
              <input
                type="text"
                required
                value={nationEdit}
                onChange={(e) => setNationEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">State *</label>
              <input
                type="text"
                required
                value={stateEdit}
                onChange={(e) => setStateEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">District *</label>
              <input
                type="text"
                required
                value={districtEdit}
                onChange={(e) => setDistrictEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">Taluk</label>
              <input
                type="text"
                value={talukEdit}
                onChange={(e) => setTalukEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">Pincode</label>
              <input
                type="text"
                value={pincodeEdit}
                onChange={(e) => setPincodeEdit(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                Full Street / Shop / APMC Market Yard Address
              </label>
              <input
                type="text"
                value={addressEdit}
                onChange={(e) => setAddressEdit(e.target.value)}
                placeholder="Shop No., Road, Market Yard, Landmark..."
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm"
              />
            </div>
            <button
              type="button"
              onClick={handleDetectGps}
              className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              <span>Use GPS</span>
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-amber-800"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Address</span>
            </button>
          </div>
        </form>
      )}

      {banner && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs font-medium text-emerald-950">
          <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>{banner}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-800">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Publish / Update Crop Asking Price */}
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="font-display text-lg font-bold text-stone-900">
            List Daily Crop Asking Price
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Specify the crop, selling season, and today&apos;s buying price. Farmers receive instant
            WhatsApp, SMS &amp; Email notifications and the daily average updates automatically.
          </p>

          <form onSubmit={handlePublishListing} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">Crop *</label>
              <select
                value={cropId}
                onChange={(e) => handleSelectCrop(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
              >
                {catalog.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.localName})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Selling Season *
                </label>
                <select
                  value={season}
                  onChange={(e) => setSeason(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-xs focus:border-amber-700 focus:bg-white focus:outline-none"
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
                  Grade / Quality
                </label>
                <input
                  type="text"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  placeholder="e.g. Parchment AB / Bold"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-amber-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Your Asking Price (₹ per Quintal = 100 kg) *
              </label>
              <input
                type="number"
                required
                min="1"
                step="10"
                value={pricePerQuintal}
                onChange={(e) => setPricePerQuintal(e.target.value)}
                className="tabular-nums w-full rounded-xl border-2 border-amber-500/40 bg-amber-50/40 px-3 py-2 text-lg font-bold text-stone-900 focus:border-amber-700 focus:bg-white focus:outline-none"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  Per Kg equivalent:{' '}
                  <strong className="text-stone-800">
                    {formatInr(Number((Number(pricePerQuintal || 0) / 100).toFixed(2)))}/kg
                  </strong>
                </span>
                {selectedSummary && (
                  <span>
                    Current Daily Avg:{' '}
                    <strong className="text-emerald-800">
                      {formatInr(selectedSummary.currentAverage)}/Qtl
                    </strong>
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Min Lot (Qtl)
                </label>
                <input
                  type="number"
                  min="1"
                  value={minQty}
                  onChange={(e) => setMinQty(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Max Lot (Qtl)
                </label>
                <input
                  type="number"
                  min="1"
                  value={maxQty}
                  onChange={(e) => setMaxQty(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Procurement Notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Moisture spec, spot payment, pickup details..."
                className="w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-700 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-amber-800 disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Recalculating Avg & Notifying Farmers...'
                  : 'Publish Price & Notify Farmers (WhatsApp / SMS / Email)'}
              </span>
            </button>
          </form>
        </div>

        {/* Right: My Active Daily Quotes */}
        <div className="space-y-6 lg:col-span-7">
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-stone-900">
                  My Active Crop Price Listings ({myListings.length})
                </h2>
                <p className="text-xs text-stone-500">
                  Adjust today&apos;s asking price manually each day — clicking Update recalculates the
                  crop average and alerts farmers immediately.
                </p>
              </div>
            </div>

            {myListings.length === 0 ? (
              <p className="mt-4 rounded-xl bg-stone-50 p-4 text-xs text-stone-500">
                You haven&apos;t listed any crop prices yet. Use the form on the left to post your
                first buying rate.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {myListings.map((l) => (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-stone-900">
                          {l.cropName}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 border border-stone-200">
                          {l.grade}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                          {l.season}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-stone-500">
                        Lot: {l.minQtyQuintals}–{l.maxQtyQuintals} Qtl • Updated:{' '}
                        {new Date(l.updatedAt).toLocaleString()}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <span className="absolute left-2.5 top-1.5 text-xs font-bold text-stone-500">
                          ₹
                        </span>
                        <input
                          type="number"
                          value={inlinePrices[l.id] ?? String(l.pricePerQuintal)}
                          onChange={(e) =>
                            setInlinePrices((prev) => ({ ...prev, [l.id]: e.target.value }))
                          }
                          className="tabular-nums w-28 rounded-xl border border-stone-300 bg-white py-1.5 pl-6 pr-2 text-sm font-bold text-stone-900"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleInlinePriceUpdate(l)}
                        disabled={updatingId === l.id}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{updatingId === l.id ? 'Saving...' : 'Update Day Price'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(l.id)}
                        className="rounded-xl p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove Listing"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Daily Average Market Tracker Table */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <h3 className="font-display flex items-center gap-2 text-base font-bold text-stone-900">
              <TrendingUp className="h-4 w-4 text-emerald-700" />
              <span>Daily Average Crop Price Tracker (All Buyers Combined)</span>
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-[11px] uppercase text-stone-500">
                    <th className="py-2 pr-3">Crop</th>
                    <th className="py-2 pr-3">Prev Avg</th>
                    <th className="py-2 pr-3">New Daily Avg</th>
                    <th className="py-2 pr-3">Change Trigger</th>
                    <th className="py-2">Buyers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {summaries.slice(0, 8).map((s) => (
                    <tr key={s.cropId} className="hover:bg-stone-50">
                      <td className="py-2.5 pr-3 font-semibold text-stone-900">{s.cropName}</td>
                      <td className="tabular-nums py-2.5 pr-3 text-stone-500">
                        {s.previousAverage > 0 ? formatInr(s.previousAverage) : '—'}
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 font-bold text-stone-900">
                        {s.buyerCount > 0 ? `${formatInr(s.currentAverage)}/Qtl` : 'Awaiting buyers'}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`tabular-nums inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            s.direction === 'up'
                              ? 'bg-emerald-100 text-emerald-800'
                              : s.direction === 'down'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {s.direction === 'up' ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : s.direction === 'down' ? (
                            <ArrowDownRight className="h-3 w-3" />
                          ) : (
                            <Minus className="h-3 w-3" />
                          )}
                          {s.delta > 0 ? '+' : ''}
                          {s.deltaPercent}%
                        </span>
                      </td>
                      <td className="tabular-nums py-2.5 text-stone-600">
                        {s.buyerCount} buyer(s)
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Incoming Farmer Sell Inquiries */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-stone-900">
              <Users className="h-5 w-5 text-emerald-700" />
              <span>Incoming Farmer Sell Inquiries ({inquiries.length})</span>
            </h2>
            <p className="text-xs text-stone-500">
              Farmers wanting to sell their harvest to {user.shopName}. Call, WhatsApp, or confirm pickup below.
            </p>
          </div>
        </div>

        {inquiries.length === 0 ? (
          <p className="mt-3 rounded-xl bg-stone-50 p-4 text-xs text-stone-500">
            No farmer sell requests yet. When farmers click &quot;Sell Crop / Request Pickup&quot; on your quotes, they appear here.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {inquiries.map((inq) => {
              const cleanWa = (inq.farmerPhone || '').replace(/\D/g, '');
              return (
                <div
                  key={inq.id}
                  className="space-y-3 rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-base font-bold text-stone-900">
                          {inq.farmerName}
                        </span>
                        <span className="rounded-md bg-white px-2 py-0.5 font-semibold text-emerald-900 border border-emerald-200">
                          {inq.cropName} • {inq.quantityQuintals} Qtl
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
                        Place: <strong>{inq.farmerPlace}</strong> • Season: {inq.season}
                        {inq.preferredPickupDate && ` • Ready Date: ${inq.preferredPickupDate}`}
                      </div>
                      {inq.message && (
                        <div className="mt-1 text-stone-800">
                          Farmer Note: &quot;{inq.message}&quot;
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <a
                        href={`tel:${inq.farmerPhone}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                      >
                        <Phone className="h-3 w-3 text-emerald-700" />
                        <span>{inq.farmerPhone}</span>
                      </a>
                      <a
                        href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(`Hello ${inq.farmerName}, regarding your ${inq.quantityQuintals} Qtl ${inq.cropName} offer on Agrinexous.`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-green-300 bg-green-50 px-2.5 py-1 font-semibold text-green-800 hover:bg-green-100"
                      >
                        <MessageCircle className="h-3 w-3" />
                        <span>WhatsApp</span>
                      </a>
                      {inq.farmerEmail && (
                        <a
                          href={`mailto:${inq.farmerEmail}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          <Mail className="h-3 w-3 text-amber-700" />
                          <span>Email</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 border-t border-stone-200/80 pt-3">
                    <input
                      type="text"
                      value={replyDrafts[inq.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [inq.id]: e.target.value }))
                      }
                      placeholder="Reply to farmer (pickup time, moisture terms, final rate)..."
                      className="min-w-[220px] flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={respondingId === inq.id}
                      onClick={() => handleUpdateInquiry(inq.id, 'accepted')}
                      className="rounded-xl bg-emerald-800 px-3 py-1.5 font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === inq.id}
                      onClick={() => handleUpdateInquiry(inq.id, 'scheduled')}
                      className="rounded-xl bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800 disabled:opacity-50"
                    >
                      Schedule Pickup
                    </button>
                    <button
                      type="button"
                      disabled={respondingId === inq.id}
                      onClick={() => handleUpdateInquiry(inq.id, 'completed')}
                      className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Complete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Competing Buyers Directory */}
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
        <h3 className="font-display text-base font-bold text-stone-900">
          Active Buyers on Agrinexous ({buyers.length} Registered Shops &amp; {allListings.length}{' '}
          Live Quotes)
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {buyers.map((b) => (
            <div key={b.id} className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
              <div className="flex items-center gap-2 font-bold text-stone-900">
                <Store className="h-4 w-4 text-amber-700" />
                <span className="text-sm">{b.shopName}</span>
              </div>
              <div className="mt-1 text-xs text-stone-600">
                {b.name} • {b.buyerCategory}
              </div>
              <div className="mt-1 text-[11px] text-stone-500">
                {[b.place.taluk, b.place.district, b.place.state].filter(Boolean).join(', ')}
              </div>
              {b.buyerOptions?.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {b.buyerOptions.map((opt) => (
                    <span
                      key={opt}
                      className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-stone-600 border border-stone-200"
                    >
                      {opt}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
