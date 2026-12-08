import { Bell, LogOut, Sprout, Store, Tractor } from 'lucide-react';
import type { AppUser } from '../types';

interface NavbarProps {
  user: AppUser | null;
  unreadAlerts?: number;
  onLogout: () => void;
  onOpenAlerts?: () => void;
}

export function Navbar({ user, unreadAlerts = 0, onLogout, onOpenAlerts }: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF9F4]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-amber-100 shadow-sm">
            <Sprout className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-xl font-bold tracking-tight text-stone-900">
                Agrinexous
              </span>
              <span className="hidden rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 sm:inline-block">
                Farm-to-Market Live
              </span>
            </div>
            <p className="text-xs text-stone-500">
              GPS Land Survey • Seasonal Crop Advisor • Daily Avg Price Alerts
            </p>
          </div>
        </div>

        {user && (
          <div className="flex items-center gap-2.5">
            {user.role === 'farmer' && onOpenAlerts && (
              <button
                type="button"
                onClick={onOpenAlerts}
                className="relative flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50"
              >
                <Bell className="h-4 w-4 text-emerald-700" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadAlerts > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1.5 text-[11px] font-bold text-white">
                    {unreadAlerts}
                  </span>
                )}
              </button>
            )}

            <div className="flex items-center gap-2.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 shadow-xs">
              {user.role === 'farmer' ? (
                <Tractor className="h-4 w-4 text-emerald-700" />
              ) : (
                <Store className="h-4 w-4 text-amber-700" />
              )}
              <div className="text-left leading-tight">
                <div className="text-xs font-semibold text-stone-900">
                  {user.role === 'buyer' ? user.shopName : user.name}
                </div>
                <div className="text-[11px] text-stone-500">
                  {user.role === 'farmer' ? 'Verified Farmer (Seller)' : `Buyer • ${user.name}`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
