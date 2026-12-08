import { useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  LocateFixed,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Sprout,
  Store,
  Tractor,
  User,
} from 'lucide-react';
import { api } from '../api';
import type { AppUser, UserRole } from '../types';

interface AuthPortalProps {
  buyerCategories: string[];
  onAuthenticated: (token: string, user: AppUser) => void;
}

const BUYER_OPTION_TAGS = [
  'Instant UPI/NEFT Settlement',
  'Farm-Gate Pickup',
  'Digital Weighbridge',
  'Moisture Testing Lab',
  'Gunny Bag Supply',
  'Bulk Lot Premium',
  'Contract Seasonal Buying',
];

export function AuthPortal({ buyerCategories, onAuthenticated }: AuthPortalProps) {
  const [role, setRole] = useState<UserRole>('farmer');
  const [mode, setMode] = useState<'login' | 'register'>('register');

  // Shared auth state
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);

  // Farmer confirmation & location (blank until user enters their own details)
  const [farmerConfirmed, setFarmerConfirmed] = useState(false);
  const [nation, setNation] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [taluk, setTaluk] = useState('');
  const [pincode, setPincode] = useState('');
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  // Buyer specific
  const [shopName, setShopName] = useState('');
  const [buyerCategory, setBuyerCategory] = useState(
    buyerCategories[0] || 'Wholesale Mandi Trader'
  );
  const [buyerOptions, setBuyerOptions] = useState<string[]>([
    'Instant UPI/NEFT Settlement',
    'Digital Weighbridge',
  ]);
  const [addressLine, setAddressLine] = useState('');

  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setOtpSent(false);
    setOtpCode('');
    setDemoOtpHint(null);
    setError(null);
    setInfoMsg(null);
  };

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setOtpSent(false);
    setOtpCode('');
    setDemoOtpHint(null);
    setError(null);
    setInfoMsg(null);
  };

  const detectCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }
    setGpsLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(Number(pos.coords.latitude.toFixed(6)));
        setLng(Number(pos.coords.longitude.toFixed(6)));
        setGpsLoading(false);
        setInfoMsg(
          `GPS coordinates captured: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`
        );
      },
      (err) => {
        setGpsLoading(false);
        setError(`Could not access GPS location (${err.message}). You can still fill area details.`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const toggleBuyerOption = (opt: string) => {
    setBuyerOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const handleRequestOtp = async () => {
    setError(null);
    setInfoMsg(null);

    if (role === 'farmer' && !farmerConfirmed) {
      setError('Please check the confirmation box confirming you are a Farmer (Seller).');
      return;
    }

    setLoading(true);
    try {
      const res = await api.requestOtp({
        phone,
        role,
        purpose: mode,
      });
      setOtpSent(true);
      if (res.demoOtp) {
        setDemoOtpHint(res.demoOtp);
        setOtpCode(res.demoOtp);
      }
      setInfoMsg(
        res.demoOtp
          ? `OTP sent to ${res.phone} (Simulator Mode code: ${res.demoOtp})`
          : `6-digit OTP sent via SMS to ${res.phone}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!otpSent) {
      await handleRequestOtp();
      return;
    }

    setLoading(true);
    try {
      if (role === 'farmer') {
        if (!farmerConfirmed) {
          throw new Error('You must confirm that you are a Farmer (Seller) to proceed.');
        }
        if (mode === 'register') {
          const res = await api.registerFarmer({
            name,
            phone,
            email,
            otpCode,
            farmerConfirmed,
            place: { nation, state: stateName, district, taluk, pincode, lat, lng },
          });
          onAuthenticated(res.token, res.user);
        } else {
          const res = await api.loginFarmer({
            phone,
            otpCode,
            farmerConfirmed,
          });
          onAuthenticated(res.token, res.user);
        }
      } else {
        if (mode === 'register') {
          const res = await api.registerBuyer({
            name,
            phone,
            email,
            otpCode,
            shopName,
            buyerCategory,
            buyerOptions,
            place: {
              nation,
              state: stateName,
              district,
              taluk,
              pincode,
              addressLine,
              lat,
              lng,
            },
          });
          onAuthenticated(res.token, res.user);
        } else {
          const res = await api.loginBuyer({ phone, otpCode });
          onAuthenticated(res.token, res.user);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-12">
      {/* Left Hero Column */}
      <div className="flex flex-col justify-between rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-stone-900 p-7 text-stone-100 shadow-xl lg:col-span-5 lg:p-9">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-amber-200 backdrop-blur-sm">
            <Sprout className="h-3.5 w-3.5" />
            <span>Agrinexous Agricultural Network</span>
          </div>

          <h1 className="font-display mt-5 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            Direct Harvest Pricing, GPS Land Survey &amp; Seasonal Crop Care.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-emerald-100/90">
            Connecting Coffee, Arecanut (Addike), Black Pepper, and Paddy growers directly with
            verified regional shops, mills, and exporters with transparent daily average rates.
          </p>

          <div className="mt-8 space-y-4">
            <div className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <div className="text-sm font-semibold text-white">Google Maps &amp; GPS Farm Survey</div>
                <div className="text-xs text-emerald-100/80">
                  Trace plot boundaries from your live GPS location and calculate acreage instantly.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5">
              <Sprout className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <div className="text-sm font-semibold text-white">Season-by-Season Crop Maintenance</div>
                <div className="text-xs text-emerald-100/80">
                  Robusta &amp; Arabica Coffee, Arecanut, Pepper, Paddy, Cardamom &amp; more across Kharif, Rabi &amp; Zaid.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-2xl bg-white/10 p-3.5">
              <BellIcon />
              <div>
                <div className="text-sm font-semibold text-white">WhatsApp, SMS &amp; Email Price Triggers</div>
                <div className="text-xs text-emerald-100/80">
                  Every buyer quote recalculates the daily average, updates prior prices, and alerts farmers.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-white/15 bg-black/20 p-4 text-xs text-emerald-100/85">
          <div className="font-semibold text-amber-200">
            Verified Farmers &amp; Registered Buyers Only
          </div>
          <p className="mt-1.5 leading-relaxed text-emerald-100/80">
            Every farmer and buyer registers with their own verified phone number, OTP, and real
            farm or shop address. No pre-filled or unknown trader accounts exist in the marketplace.
          </p>
        </div>
      </div>

      {/* Right Form Column */}
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
        {/* Role Switcher */}
        <div className="grid grid-cols-2 gap-3 rounded-2xl bg-stone-100 p-1.5">
          <button
            type="button"
            onClick={() => switchRole('farmer')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              role === 'farmer'
                ? 'bg-emerald-800 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Tractor className="h-4 w-4" />
            <span>Farmer (Seller)</span>
          </button>
          <button
            type="button"
            onClick={() => switchRole('buyer')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition ${
              role === 'buyer'
                ? 'bg-amber-700 text-white shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <Store className="h-4 w-4" />
            <span>Buyer / Shop</span>
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-5 flex items-center justify-between border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-stone-900">
              {role === 'farmer' ? 'Farmer (Seller)' : 'Buyer'} {mode === 'login' ? 'OTP Sign In' : 'Registration'}
            </h2>
            <p className="text-xs text-stone-500">
              {mode === 'login'
                ? 'Enter your registered phone number to receive an OTP and access your dashboard.'
                : role === 'farmer'
                ? 'Register with phone, email, area details, and farmer confirmation.'
                : 'Register your shop name, current location, and buyer options.'}
            </p>
          </div>
          <div className="flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === 'login' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-md px-3 py-1.5 transition ${
                mode === 'register' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
              }`}
            >
              Register
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {error}
          </div>
        )}

        {infoMsg && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <span>{infoMsg}</span>
            {demoOtpHint && (
              <span className="shrink-0 rounded-md bg-emerald-800 px-2 py-0.5 font-mono text-xs font-bold text-white">
                OTP: {demoOtpHint}
              </span>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={role === 'farmer' ? 'e.g. Karthik Gowda' : 'e.g. Ramesh Pai'}
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700">
                  Email Address {role === 'farmer' ? '*' : '(Optional)'}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                  <input
                    type="email"
                    required={role === 'farmer'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Buyer Shop Name & Options */}
          {role === 'buyer' && mode === 'register' && (
            <div className="space-y-4 rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Shop / Mandi / Company Name *
                  </label>
                  <div className="relative">
                    <Store className="absolute left-3 top-2.5 h-4 w-4 text-amber-700" />
                    <input
                      type="text"
                      required
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="e.g. Western Ghats Spice Traders"
                      className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-stone-700">
                    Buyer Type / Category
                  </label>
                  <select
                    value={buyerCategory}
                    onChange={(e) => setBuyerCategory(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm focus:border-amber-700 focus:outline-none"
                  >
                    {(buyerCategories.length
                      ? buyerCategories
                      : [
                          'Wholesale Mandi Trader',
                          'Coffee & Spice Exporter',
                          'APMC Commission Agent',
                          'Processing Mill & Huller',
                        ]
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Buyer Options &amp; Facilities Offered
                </label>
                <div className="flex flex-wrap gap-2">
                  {BUYER_OPTION_TAGS.map((opt) => {
                    const selected = buyerOptions.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleBuyerOption(opt)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          selected
                            ? 'border-amber-700 bg-amber-700 text-white'
                            : 'border-stone-300 bg-white text-stone-600 hover:border-amber-400'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Place / Location Block on Register */}
          {mode === 'register' && (
            <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
                  <MapPin className="h-4 w-4 text-emerald-700" />
                  <span>
                    {role === 'farmer'
                      ? 'Farm Place Details (Nation, State, District, Taluk, Pincode)'
                      : 'Shop Current Location & Address'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={detectCurrentLocation}
                  disabled={gpsLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700/30 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>{gpsLoading ? 'Locating...' : 'Use Current GPS Location'}</span>
                </button>
              </div>

              {lat !== null && lng !== null && (
                <div className="rounded-lg bg-emerald-100/70 px-3 py-1.5 text-[11px] font-medium text-emerald-900">
                  GPS Locked: Lat {lat}, Lng {lng}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                    Nation *
                  </label>
                  <input
                    type="text"
                    required
                    value={nation}
                    onChange={(e) => setNation(e.target.value)}
                    placeholder="e.g. India"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                    State *
                  </label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="e.g. Karnataka"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                    District *
                  </label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="Your District"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                    Taluk *
                  </label>
                  <input
                    type="text"
                    required
                    value={taluk}
                    onChange={(e) => setTaluk(e.target.value)}
                    placeholder="Your Taluk"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                    Pincode *
                  </label>
                  <input
                    type="text"
                    required
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value)}
                    placeholder="6-digit Pincode"
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                {role === 'buyer' && (
                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-stone-600">
                      Full Shop Address (Manual Entry: Door/Shop No, Street, APMC Market Yard)
                    </label>
                    <input
                      type="text"
                      value={addressLine}
                      onChange={(e) => setAddressLine(e.target.value)}
                      placeholder="e.g. Shop #14, APMC Market Yard, KM Road"
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm focus:border-amber-700 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Phone Number + OTP */}
          <div className="grid gap-4 sm:grid-cols-12">
            <div className="sm:col-span-7">
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Phone Number (for OTP verification) *
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setOtpSent(false);
                  }}
                  placeholder="+91 98450 11223"
                  className="w-full rounded-xl border border-stone-300 bg-stone-50 py-2 pl-9 pr-3 text-sm focus:border-emerald-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-end sm:col-span-5">
              <button
                type="button"
                onClick={handleRequestOtp}
                disabled={loading || !phone.trim()}
                className="w-full rounded-xl border border-stone-300 bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-50"
              >
                {otpSent ? 'Resend OTP' : 'Send OTP to Phone'}
              </button>
            </div>
          </div>

          {otpSent && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Enter 6-Digit Phone OTP *
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-emerald-700" />
                <input
                  type="text"
                  required
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="6-digit OTP"
                  maxLength={6}
                  className="w-full rounded-xl border-2 border-emerald-600/40 bg-emerald-50/40 py-2 pl-9 pr-3 font-mono text-base font-bold tracking-widest text-stone-900 focus:border-emerald-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Mandatory Farmer Confirmation Option */}
          {role === 'farmer' && (
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3.5 transition hover:bg-emerald-50">
              <input
                type="checkbox"
                checked={farmerConfirmed}
                onChange={(e) => setFarmerConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-emerald-600 text-emerald-700 focus:ring-emerald-600"
              />
              <div className="text-xs leading-relaxed text-stone-800">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <ShieldCheck className="h-4 w-4 text-emerald-700" />
                  <span>Confirm Farmer (Seller) Account</span>
                </div>
                <span className="text-stone-600">
                  I confirm that I am a Farmer / Agricultural Producer selling my own farm produce
                  and subscribing to crop price alerts via WhatsApp, SMS, and Email.
                </span>
              </div>
            </label>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-white shadow-sm transition disabled:opacity-60 ${
              role === 'farmer'
                ? 'bg-emerald-800 hover:bg-emerald-900'
                : 'bg-amber-700 hover:bg-amber-800'
            }`}
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>
              {loading
                ? 'Verifying...'
                : !otpSent
                ? `Send OTP & Continue`
                : mode === 'register'
                ? `Verify OTP & Enter ${role === 'farmer' ? 'Farmer' : 'Buyer'} Dashboard`
                : `Verify OTP & Open ${role === 'farmer' ? 'Farmer' : 'Buyer'} Dashboard`}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}

function BellIcon() {
  return (
    <svg
      className="mt-0.5 h-5 w-5 shrink-0 text-amber-300"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}
