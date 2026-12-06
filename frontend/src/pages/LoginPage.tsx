import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ScanBarcode, ShieldCheck, UserCheck, ArrowRight, Sparkles, Check, Copy, ExternalLink } from 'lucide-react';
import { HeroSupermarket3D } from '../components/three/HeroSupermarket3D';
import { ThemeToggle } from '../components/ThemeToggle';
import { apiRequest } from '../api/client';
import { AuthProviders, AuthUser } from '../types/pos';
import { useTheme } from '../context/ThemeContext';

interface LoginPageProps {
  onLogin: (user: AuthUser) => void;
  oauthError?: string;
}

const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, oauthError }) => {
  const { theme } = useTheme();
  const isLight = theme === 'light';

  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(oauthError || '');
  const [providers, setProviders] = useState<AuthProviders | null>(null);
  const [showGithubGuide, setShowGithubGuide] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [ghClientId, setGhClientId] = useState('');
  const [ghClientSecret, setGhClientSecret] = useState('');
  const [ghAdminUser, setGhAdminUser] = useState('');
  const [savingGithub, setSavingGithub] = useState(false);

  useEffect(() => {
    if (oauthError) setError(oauthError);
  }, [oauthError]);

  useEffect(() => {
    apiRequest<AuthProviders>('/auth/providers').then(setProviders).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const user = await apiRequest<AuthUser>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      localStorage.setItem('adm_auth', JSON.stringify(user));
      onLogin(user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleGithubSignIn = () => {
    if (providers?.githubConfigured) {
      window.location.href = providers.githubAuthUrl || '/api/auth/github';
    } else {
      setShowGithubGuide((prev) => !prev);
    }
  };

  const handleSaveAndRedirectGithub = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGithub(true);
    setError('');
    try {
      const updated = await apiRequest<AuthProviders>('/auth/github/setup', {
        method: 'POST',
        body: JSON.stringify({
          clientId: ghClientId,
          clientSecret: ghClientSecret,
          adminUsernames: ghAdminUser,
        }),
      });
      setProviders(updated);
      window.location.href = updated.githubAuthUrl || '/api/auth/github';
    } catch (err) {
      setError((err as Error).message);
      setSavingGithub(false);
    }
  };

  const copyCallback = () => {
    const url = providers?.callbackUrl || 'http://localhost:8080/api/auth/github/callback';
    navigator.clipboard?.writeText(url);
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 1800);
  };

  return (
    <div
      className={`theme-app-bg min-h-screen flex flex-col lg:flex-row overflow-hidden transition-colors duration-300 ${
        isLight ? 'bg-[#eef4f8] text-slate-900' : 'bg-[#060a12] text-slate-100'
      }`}
    >
      {/* Left 3D Interactive Diorama */}
      <div
        className={`relative lg:w-7/12 min-h-[380px] lg:min-h-screen flex flex-col justify-between p-6 lg:p-10 border-b lg:border-b-0 lg:border-r ${
          isLight ? 'border-slate-300/80' : 'border-slate-800/70'
        }`}
      >
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/25">
              <ScanBarcode className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-500">
                Abhitechdecrypt Retail Systems
              </div>
              <h1 className="text-xl font-bold tracking-tight">
                Abhitechdecrypt Supermarket — Dual-Barcode Billing &amp; Inventory
              </h1>
            </div>
          </div>
          <div className="lg:hidden">
            <ThemeToggle compact />
          </div>
        </div>

        <div className="absolute inset-0">
          <HeroSupermarket3D />
        </div>

        <div className="relative z-10 mt-auto pt-60 lg:pt-0">
          <div className="glass-panel rounded-2xl p-4 max-w-xl">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400 mb-1.5">
              <Sparkles className="w-4 h-4" />
              Dual-Barcode Zero-Error Architecture (Drag 3D Model to Inspect)
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>Stock-In:</strong> Scan manufacturer barcode
              (EAN-13 / GS1-128) → auto-load item &amp; mfg/expiry dates → print unique{' '}
              <span className="font-mono text-emerald-400 font-semibold">ADM</span> store label.{' '}
              <strong className={isLight ? 'text-slate-900' : 'text-white'}>Checkout:</strong> Scan store label → instant
              GST invoice &amp; batch-accurate stock deduction.
            </p>
          </div>
        </div>
      </div>

      {/* Right Login Panel */}
      <div
        className={`relative lg:w-5/12 flex items-center justify-center p-6 lg:p-12 ${
          isLight
            ? 'bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.14),transparent_60%)]'
            : 'bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.12),transparent_60%)]'
        }`}
      >
        <div className="hidden lg:block absolute top-6 right-6 z-20">
          <ThemeToggle />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="glass-panel rounded-3xl p-8 w-full max-w-md"
        >
          <h2 className="text-2xl font-extrabold text-white tracking-tight">Counter Sign In</h2>
          <p className="text-sm text-slate-400 mt-1">
            Sign in with GitHub OAuth or local store credentials.
          </p>

          {/* GitHub OAuth Primary Action */}
          <div className="mt-5">
            <button
              type="button"
              onClick={handleGithubSignIn}
              className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2.5 border transition shadow-md ${
                isLight
                  ? 'bg-[#24292f] hover:bg-[#1b1f23] text-white border-slate-800'
                  : 'bg-[#161b22] hover:bg-[#21262d] text-white border-slate-700 hover:border-slate-500'
              }`}
            >
              <GitHubIcon className="w-5 h-5" />
              <span>Continue with GitHub</span>
              <span
                className={`ml-auto text-[10px] font-mono px-2 py-0.5 rounded-full ${
                  providers?.githubConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                }`}
              >
                {providers?.githubConfigured ? 'OAuth Ready' : 'Setup'}
              </span>
            </button>

            {showGithubGuide && !providers?.githubConfigured && (
              <form
                onSubmit={handleSaveAndRedirectGithub}
                className="mt-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-2.5"
              >
                <div className="font-bold text-amber-400 flex items-center justify-between">
                  <span>Connect Your GitHub OAuth App</span>
                  <a
                    href="https://github.com/settings/developers"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 underline text-[11px]"
                  >
                    Create OAuth App <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Paste your GitHub OAuth credentials below (Callback URL must match):
                </p>
                <div className="flex items-center gap-2 p-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-[10.5px] text-cyan-300">
                  <span className="truncate flex-1">
                    {providers?.callbackUrl || 'http://localhost:8080/api/auth/github/callback'}
                  </span>
                  <button
                    type="button"
                    onClick={copyCallback}
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-white shrink-0 flex items-center gap-1"
                  >
                    {copiedCallback ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedCallback ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <input
                  required
                  placeholder="GitHub Client ID (e.g. Ov23li...)"
                  value={ghClientId}
                  onChange={(e) => setGhClientId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs outline-none focus:border-emerald-500"
                />
                <input
                  required
                  type="password"
                  placeholder="GitHub Client Secret"
                  value={ghClientSecret}
                  onChange={(e) => setGhClientSecret(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs outline-none focus:border-emerald-500"
                />
                <input
                  placeholder="Admin GitHub username (optional, default role: CASHIER)"
                  value={ghAdminUser}
                  onChange={(e) => setGhAdminUser(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 font-mono text-xs outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={savingGithub}
                  className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                >
                  {savingGithub ? 'Saving & Redirecting...' : 'Save & Redirect to GitHub'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
            )}
          </div>

          <div className="relative my-5 flex items-center">
            <div className="flex-grow border-t border-slate-700/60" />
            <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              or counter credentials
            </span>
            <div className="flex-grow border-t border-slate-700/60" />
          </div>

          <div className="grid grid-cols-2 gap-2.5 mb-4">
            <button
              type="button"
              onClick={() => {
                setUsername('admin');
                setPassword('admin123');
              }}
              className={`p-3 rounded-xl border text-left transition ${
                username === 'admin'
                  ? 'border-emerald-500/60 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-emerald-400 mb-1" />
              <div className="text-xs font-bold text-white">Store Admin</div>
              <div className="text-[11px] font-mono text-slate-400">admin / admin123</div>
            </button>

            <button
              type="button"
              onClick={() => {
                setUsername('cashier');
                setPassword('cashier123');
              }}
              className={`p-3 rounded-xl border text-left transition ${
                username === 'cashier'
                  ? 'border-cyan-500/60 bg-cyan-500/10'
                  : 'border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-700'
              }`}
            >
              <UserCheck className="w-4 h-4 text-cyan-400 mb-1" />
              <div className="text-xs font-bold text-white">POS Cashier</div>
              <div className="text-[11px] font-mono text-slate-400">cashier / cashier123</div>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-sm focus:border-emerald-500 outline-none transition"
                placeholder="Enter username"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 text-sm focus:border-emerald-500 outline-none transition"
                placeholder="Enter password"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : 'Launch Supermarket Workspace'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
            <span>Spring Boot 3 + MySQL 8 + React 3D</span>
            <span>GitHub OAuth2 + Dual Theme</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
