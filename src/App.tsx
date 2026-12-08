import { useEffect, useState } from 'react';
import { api, clearSession, getSavedSession, saveSession } from './api';
import { AuthPortal } from './components/AuthPortal';
import { BuyerDashboard } from './components/BuyerDashboard';
import { FarmerDashboard } from './components/FarmerDashboard';
import { Navbar } from './components/Navbar';
import type { AppUser, BuyerUser, CropCatalogItem, FarmerUser } from './types';

export function App() {
  const [user, setUser] = useState<AppUser | null>(() => getSavedSession().user);
  const [catalog, setCatalog] = useState<CropCatalogItem[]>([]);
  const [seasons, setSeasons] = useState<string[]>([
    'Kharif (Monsoon)',
    'Rabi (Winter)',
    'Zaid (Summer)',
    'Perennial / Annual',
  ]);
  const [buyerCategories, setBuyerCategories] = useState<string[]>([]);
  const [farmerTab, setFarmerTab] = useState<'market' | 'deals' | 'survey' | 'crops' | 'alerts'>('market');
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [bootstrapping, setBootstrapping] = useState(true);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const catRes = await api.getCatalog();
        if (active) {
          setCatalog(catRes.crops);
          setSeasons(catRes.seasons);
          setBuyerCategories(catRes.buyerCategories);
        }
        const { token } = getSavedSession();
        if (token) {
          try {
            const me = await api.getMe();
            if (active) {
              setUser(me.user);
              saveSession(token, me.user);
            }
          } catch {
            clearSession();
            if (active) setUser(null);
          }
        }
      } catch (err) {
        console.error('Initialization failed:', err);
      } finally {
        if (active) setBootstrapping(false);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  const handleAuthenticated = (token: string, nextUser: AppUser) => {
    saveSession(token, nextUser);
    setUser(nextUser);
    setFarmerTab('market');
  };

  const handleLogout = () => {
    clearSession();
    setUser(null);
    setUnreadAlerts(0);
  };

  const handleUserUpdated = (nextUser: AppUser) => {
    const { token } = getSavedSession();
    if (token) saveSession(token, nextUser);
    setUser(nextUser);
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF] text-stone-900">
      <Navbar
        user={user}
        unreadAlerts={unreadAlerts}
        onLogout={handleLogout}
        onOpenAlerts={() => setFarmerTab('alerts')}
      />

      {bootstrapping ? (
        <div className="flex min-h-[60vh] items-center justify-center text-sm font-medium text-stone-500">
          Loading Agrinexous Market &amp; Crop Intelligence...
        </div>
      ) : !user ? (
        <AuthPortal buyerCategories={buyerCategories} onAuthenticated={handleAuthenticated} />
      ) : user.role === 'farmer' ? (
        <FarmerDashboard
          user={user as FarmerUser}
          catalog={catalog}
          seasons={seasons}
          activeTab={farmerTab}
          onTabChange={setFarmerTab}
          onUserUpdated={handleUserUpdated}
          onUnreadCountChange={setUnreadAlerts}
        />
      ) : (
        <BuyerDashboard
          user={user as BuyerUser}
          catalog={catalog}
          seasons={seasons}
          onUserUpdated={handleUserUpdated}
        />
      )}
    </div>
  );
}

export default App;
