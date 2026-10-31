/**
 * Finance Portal — Professional Login Page
 * JWT Authentication with role-based quick-login and premium dark design
 */
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import logoIcon from '../assets/logo-icon.png';

const DEMO_ACCOUNTS = [
  {
    role:     'admin',
    label:    'Admin',
    email:    'admin@finance.com',
    password: 'Admin@1234',
    color:    'from-red-500 to-rose-600',
    badge:    'bg-red-500/20 text-red-400 border-red-500/30',
    icon:     '🛡️',
    desc:     'Full system access',
  },
  {
    role:     'cfo',
    label:    'CFO',
    email:    'cfo@finance.com',
    password: 'CFO@12345',
    color:    'from-amber-500 to-orange-600',
    badge:    'bg-amber-500/20 text-amber-400 border-amber-500/30',
    icon:     '👑',
    desc:     'Approve & manage all',
  },
  {
    role:     'manager',
    label:    'Manager',
    email:    'manager@finance.com',
    password: 'Manager@123',
    color:    'from-blue-500 to-indigo-600',
    badge:    'bg-blue-500/20 text-blue-400 border-blue-500/30',
    icon:     '📊',
    desc:     'Department oversight',
  },
  {
    role:     'staff',
    label:    'Staff',
    email:    'staff@finance.com',
    password: 'Staff@1234',
    color:    'from-emerald-500 to-teal-600',
    badge:    'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    icon:     '💼',
    desc:     'Submit & track',
  },
];

export const LoginPage = ({ onLogin }) => {
  const { login, isLoggingIn, authError, setAuthError } = useAuth();
  const [email,       setEmail]       = useState('');
  const [password,    setPassword]    = useState('');
  const [showPass,    setShowPass]    = useState(false);
  const [activeDemo,  setActiveDemo]  = useState(null);
  const [shake,       setShake]       = useState(false);

  // Reset error when typing
  useEffect(() => { if (authError) setAuthError(null); }, [email, password]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;
    const result = await login(email, password);
    if (result.success) {
      onLogin?.();
    } else {
      setShake(true);
      setTimeout(() => setShake(false), 600);
    }
  };

  const handleDemoLogin = async (account) => {
    setActiveDemo(account.role);
    setEmail(account.email);
    setPassword(account.password);
    const result = await login(account.email, account.password);
    if (result.success) {
      onLogin?.();
    } else {
      setActiveDemo(null);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* ── Animated Background ── */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-3xl" />
        {/* Grid lines */}
        <div className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'linear-gradient(#10b981 1px, transparent 1px), linear-gradient(to right, #10b981 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <div className={`w-full max-w-md relative z-10 transition-all duration-300 ${shake ? 'animate-bounce' : ''}`}
           style={{ animation: shake ? 'shake 0.5s ease-in-out' : 'none' }}>

        {/* ── Header / Branding ── */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-slate-900/90 border border-blue-500/30 p-2.5 mb-4 shadow-2xl shadow-blue-500/25 backdrop-blur-xl ring-1 ring-white/10 hover:scale-105 transition-transform duration-200">
            <img src={logoIcon} alt="Novu Labs Logo" className="w-full h-full object-contain filter drop-shadow-[0_4px_12px_rgba(37,99,235,0.4)]" />
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center justify-center gap-2">
            <span>Novu</span>
            <span className="bg-gradient-to-r from-blue-400 via-sky-400 to-cyan-400 bg-clip-text text-transparent">Labs</span>
          </h1>
          <p className="text-slate-400 mt-1 text-sm font-medium">Enterprise Financial Management Portal</p>
        </div>

        {/* ── Login Card ── */}
        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/50 rounded-2xl p-8 shadow-2xl">
          
          {/* Error Banner */}
          {authError && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-3">
              <span className="text-red-400 text-lg flex-shrink-0">⚠️</span>
              <div>
                <p className="text-red-400 font-semibold text-sm">Authentication Failed</p>
                <p className="text-red-300/70 text-xs mt-0.5">{authError}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-2">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
                  </svg>
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@finance.com"
                  required
                  autoComplete="email"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all text-sm"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-2">
                Password
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </span>
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-12 py-3 rounded-xl bg-slate-800/60 border border-slate-700/60 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPass ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoggingIn || !email || !password}
              className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 text-white font-semibold text-sm shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2 mt-2"
            >
              {isLoggingIn ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Authenticating...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                  </svg>
                  Sign In to Finance Portal
                </>
              )}
            </button>
          </form>

          {/* ── Demo Quick Login (local development only; demo users are not seeded in production) ── */}
          {import.meta.env.DEV && (
          <div className="mt-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-slate-800" />
              <span className="text-xs text-slate-500 font-medium">Quick Demo Access</span>
              <div className="flex-1 h-px bg-slate-800" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.role}
                  onClick={() => handleDemoLogin(account)}
                  disabled={isLoggingIn}
                  className={`relative group p-3 rounded-xl border transition-all duration-200 text-left
                    ${activeDemo === account.role
                      ? `bg-gradient-to-br ${account.color} border-transparent shadow-lg`
                      : 'bg-slate-800/40 border-slate-700/50 hover:border-slate-600 hover:bg-slate-800/70'
                    } disabled:opacity-50 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-start gap-2">
                    <span className="text-lg leading-none">{account.icon}</span>
                    <div className="min-w-0">
                      <div className={`text-xs font-bold leading-tight ${activeDemo === account.role ? 'text-white' : 'text-slate-200'}`}>
                        {account.label}
                      </div>
                      <div className={`text-xs leading-tight mt-0.5 ${activeDemo === account.role ? 'text-white/70' : 'text-slate-500'}`}>
                        {account.desc}
                      </div>
                    </div>
                  </div>
                  {activeDemo === account.role && isLoggingIn && (
                    <div className="absolute inset-0 rounded-xl flex items-center justify-center bg-black/20">
                      <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
          )}
        </div>

        {/* ── Footer ── */}
        <div className="text-center mt-6">
          <p className="text-xs text-slate-600">
            Finance Portal v1.0 · Enterprise Edition · Secured with JWT
          </p>
          <div className="flex items-center justify-center gap-4 mt-2">
            <span className="flex items-center gap-1 text-xs text-slate-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              7 Microservices Active
            </span>
            <span className="text-slate-700">·</span>
            <span className="text-xs text-slate-600">DRF + JWT + SQLite</span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          10%, 30%, 50%, 70%, 90% { transform: translateX(-6px); }
          20%, 40%, 60%, 80% { transform: translateX(6px); }
        }
      `}</style>
    </div>
  );
};
