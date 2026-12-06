import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  LayoutDashboard,
  ShoppingCart,
  ScanBarcode,
  Package,
  Users,
  BarChart3,
  BookOpen,
  LogOut,
  Menu,
  X,
  ShieldCheck,
} from 'lucide-react';
import { AuthUser, StoreInfo } from './types/pos';
import { apiRequest } from './api/client';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PosBillingPage } from './pages/PosBillingPage';
import { StockInPage } from './pages/StockInPage';
import { InventoryPage } from './pages/InventoryPage';
import { PartiesPage } from './pages/PartiesPage';
import { ReportsAndAdminPage } from './pages/ReportsAndAdminPage';
import { ThemeToggle } from './components/ThemeToggle';
import { useTheme } from './context/ThemeContext';

export function App() {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const raw = localStorage.getItem('adm_auth');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [oauthError, setOauthError] = useState<string>('');
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Handle GitHub OAuth redirect fragment (#github_token=... or #github_error=...)
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash) return;

    if (hash.startsWith('#github_token=')) {
      const token = decodeURIComponent(hash.slice('#github_token='.length));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      localStorage.setItem('adm_auth', JSON.stringify({ token }));
      apiRequest<AuthUser>('/auth/me')
        .then((profile) => {
          const authData: AuthUser = { ...profile, token };
          localStorage.setItem('adm_auth', JSON.stringify(authData));
          setUser(authData);
          setActiveTab('dashboard');
        })
        .catch((err) => {
          localStorage.removeItem('adm_auth');
          setOauthError((err as Error).message || 'Failed to complete GitHub sign-in');
        });
    } else if (hash.startsWith('#github_error=')) {
      const msg = decodeURIComponent(hash.slice('#github_error='.length));
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      setOauthError(
        msg === 'github_not_configured'
          ? 'GitHub OAuth is not configured on the server yet. Click "Continue with GitHub" for setup instructions.'
          : msg
      );
    }
  }, []);

  useEffect(() => {
    apiRequest<StoreInfo>('/store-info').then(setStoreInfo).catch(() => {});
    const onUnauthorized = () => setUser(null);
    window.addEventListener('adm:unauthorized', onUnauthorized);
    return () => window.removeEventListener('adm:unauthorized', onUnauthorized);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('adm_auth');
    setUser(null);
  };

  if (!user) {
    return (
      <LoginPage
        oauthError={oauthError}
        onLogin={(u) => {
          setOauthError('');
          setUser(u);
          setActiveTab('dashboard');
        }}
      />
    );
  }

  const navItems = [
    { id: 'dashboard', label: '3D Dashboard', icon: LayoutDashboard, adminOnly: false },
    { id: 'pos', label: 'POS Billing', icon: ShoppingCart, adminOnly: false },
    { id: 'stock-in', label: 'Stock-In & Labels', icon: ScanBarcode, adminOnly: false },
    { id: 'inventory', label: 'Inventory & Products', icon: Package, adminOnly: false },
    { id: 'parties', label: 'Customers & Suppliers', icon: Users, adminOnly: false },
    { id: 'reports', label: 'Reports & Backup', icon: BarChart3, adminOnly: true },
    { id: 'training', label: 'Hardware & Training', icon: BookOpen, adminOnly: false },
  ].filter((item) => !item.adminOnly || user.role === 'ADMIN');

  return (
    <div
      className={`theme-app-bg min-h-screen flex transition-colors duration-300 ${
        isLight ? 'bg-[#f1f5f9] text-slate-900' : 'bg-[#060a12] text-slate-100'
      }`}
    >
      {/* Sidebar */}
      <aside
        className={`theme-sidebar fixed inset-y-0 left-0 z-40 w-64 bg-[#090f1b] border-r border-slate-800/80 flex flex-col transition-all duration-300 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/20">
              <ScanBarcode className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-500">Abhitechdecrypt</div>
              <div className={`text-sm font-extrabold leading-tight ${isLight ? 'text-slate-900' : 'text-white'}`}>
                Supermarket POS
              </div>
            </div>
          </div>
          <button onClick={() => setMobileMenuOpen(false)} className="lg:hidden text-slate-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${
                  active
                    ? isLight
                      ? 'bg-emerald-500/15 text-emerald-700 border border-emerald-500/35 shadow-sm'
                      : 'bg-gradient-to-r from-emerald-500/20 to-cyan-500/10 text-emerald-300 border border-emerald-500/30 shadow-sm'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-950 hover:bg-slate-100'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-emerald-500' : 'text-slate-500'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div
            className={`p-3 rounded-xl border ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="w-8 h-8 rounded-full border border-emerald-500/50 object-cover shrink-0"
                />
              ) : (
                <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
              )}
              <div className="min-w-0">
                <div className={`text-xs font-bold truncate ${isLight ? 'text-slate-900' : 'text-white'}`}>
                  {user.fullName}
                </div>
                <div className="text-[10px] font-mono text-emerald-500 flex items-center gap-1.5">
                  <span>{user.role}</span>
                  {user.githubLogin && <span className="text-slate-400">· @{user.githubLogin}</span>}
                </div>
              </div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className={`w-full py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition ${
              isLight
                ? 'bg-slate-100 hover:bg-rose-50 hover:text-rose-600 border-slate-200 text-slate-600'
                : 'bg-slate-900 hover:bg-rose-500/15 hover:text-rose-300 border-slate-800 text-slate-400'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="theme-header h-14 border-b border-slate-800/80 bg-[#080d18]/90 backdrop-blur-md px-5 flex items-center justify-between sticky top-0 z-30 transition-colors duration-300">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-1.5 rounded-lg bg-slate-900 text-slate-300">
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-400">
              <span className={`font-bold ${isLight ? 'text-slate-900' : 'text-white'}`}>
                {storeInfo?.name || 'Abhitechdecrypt Supermarket'}
              </span>
              <span className="hidden sm:inline"> · GSTIN: {storeInfo?.gstin || '27AABCU9603R1ZM'}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-[11px] font-mono text-emerald-500">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Dual-Barcode Engine Online
            </div>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 max-w-[1600px] w-full mx-auto">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
            >
              {activeTab === 'dashboard' && <DashboardPage onNavigate={setActiveTab} />}
              {activeTab === 'pos' && <PosBillingPage storeInfo={storeInfo} />}
              {activeTab === 'stock-in' && <StockInPage />}
              {activeTab === 'inventory' && <InventoryPage role={user.role} />}
              {activeTab === 'parties' && <PartiesPage />}
              {activeTab === 'reports' && <ReportsAndAdminPage role={user.role} initialSection="reports" />}
              {activeTab === 'training' && <ReportsAndAdminPage role={user.role} initialSection="training" />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export default App;
