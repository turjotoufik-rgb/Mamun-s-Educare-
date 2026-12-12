import React, { useEffect, useState } from 'react';
import { Lock, Mail, ShieldCheck, UserPlus, X } from 'lucide-react';
import { apiFetch, setAuthToken } from '../lib/api';
import type { AdminRoleType, Locale, UserProfile } from '../types/platform';

export type AuthModalMode = 'login' | 'register' | 'super_admin';

export interface AuthUserSession {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
}

interface AuthResponse {
  token: string;
  user: AuthUserSession;
  profile: UserProfile | null;
  adminRole: AdminRoleType | null;
  adminVerifiedServerSide: boolean;
  adminVerificationSource: string | null;
}

interface SetupStatusResponse {
  mongoConfigured: boolean;
  superAdminClaimed: boolean;
  bootstrapPasscodeRequired: boolean;
  ownerEmail: string;
}

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthModalMode;
  locale: Locale;
  onClose: () => void;
  onAuthenticated: (payload: AuthResponse) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

export function AuthModal({
  open,
  initialMode = 'login',
  locale,
  onClose,
  onAuthenticated,
  showToast,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [hscYear, setHscYear] = useState('2026');
  const [inviteCode, setInviteCode] = useState('');
  const [showInviteField, setShowInviteField] = useState(false);
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    apiFetch<SetupStatusResponse>('/api/auth/admin-setup-status')
      .then((res) => setSetupStatus(res))
      .catch(() => {});
  }, [open, initialMode]);

  if (!open) return null;

  const ownerEmail = setupStatus?.ownerEmail || 'turjotoufik@gmail.com';
  const showSuperAdminTab = setupStatus ? !setupStatus.superAdminClaimed : false;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      let data: AuthResponse;
      if (mode === 'login') {
        data = await apiFetch<AuthResponse>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim(), password }),
        });
        showToast(locale === 'bn' ? 'সফলভাবে লগইন সম্পন্ন হয়েছে।' : 'Signed in successfully.');
      } else if (mode === 'register') {
        data = await apiFetch<AuthResponse>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email: email.trim(),
            password,
            fullName: fullName.trim(),
            phone: phone.trim(),
            hscYear: hscYear.trim(),
            inviteCode: inviteCode.trim() || undefined,
          }),
        });
        showToast(locale === 'bn' ? 'নতুন অ্যাকাউন্ট তৈরি হয়েছে!' : 'Account created and signed in!');
      } else {
        data = await apiFetch<AuthResponse>('/api/auth/claim-super-admin', {
          method: 'POST',
          body: JSON.stringify({
            email: ownerEmail,
            password,
            fullName: fullName.trim() || 'Mamun Sir (Super Admin)',
            bootstrapPasscode: bootstrapPasscode.trim() || undefined,
          }),
        });
        showToast(locale === 'bn' ? 'সুপার অ্যাডমিন অ্যাকাউন্ট সেটআপ সম্পন্ন!' : 'Super Admin account initialized!');
      }

      setAuthToken(data.token);
      onAuthenticated(data);
      setPassword('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {mode === 'login'
                ? locale === 'bn'
                  ? 'লগইন করুন'
                  : 'Sign In to Your Account'
                : mode === 'register'
                ? locale === 'bn'
                  ? 'স্টুডেন্ট অ্যাকাউন্ট খুলুন'
                  : 'Create Student Account'
                : 'Super Admin First-Time Setup'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {locale === 'bn'
                ? "Mamun's EduCare-এর স্টুডেন্ট পোর্টাল ও ভর্তি ব্যাচে প্রবেশ করুন"
                : "Access your Mamun's EduCare batches, exams, and study library"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-1.5 text-slate-400 hover:text-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {setupStatus && !setupStatus.mongoConfigured && (
          <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs leading-relaxed">
            <strong>MongoDB setup pending:</strong> Set <code className="font-mono">MONGODB_URI</code> in your server
            environment variables / Secrets before signing in or creating accounts.
          </div>
        )}

        {/* Mode Switcher */}
        <div className="flex p-1 bg-slate-100 rounded-xl gap-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {locale === 'bn' ? 'লগইন' : 'Sign In'}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`flex-1 py-2 px-3 rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {locale === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Register'}
          </button>
          {showSuperAdminTab && (
            <button
              type="button"
              onClick={() => {
                setMode('super_admin');
                setError(null);
              }}
              className={`flex-1 py-2 px-2 rounded-lg transition-colors cursor-pointer ${
                mode === 'super_admin' ? 'bg-gold-400 text-navy-950' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin Setup
            </button>
          )}
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'super_admin' && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-950 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-700" />
                <span>Claim Protected Owner Account</span>
              </div>
              <p>
                Set your password once for <strong className="font-mono">{ownerEmail}</strong> to initialize the MongoDB Super Admin console.
              </p>
            </div>
          )}

          {(mode === 'register' || mode === 'super_admin') && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
              </label>
              <input
                type="text"
                required={mode === 'register'}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={mode === 'super_admin' ? 'Mamun Sir' : locale === 'bn' ? 'আপনার নাম' : 'Your full name'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'bn' ? 'ইমেইল' : 'Email Address'}
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                disabled={mode === 'super_admin'}
                value={mode === 'super_admin' ? ownerEmail : email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@gmail.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 disabled:bg-slate-50 disabled:text-slate-600"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? 'মোবাইল নম্বর' : 'Mobile Number'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? 'HSC পাসের সাল' : 'HSC Year'}
                </label>
                <input
                  type="text"
                  required
                  value={hscYear}
                  onChange={(e) => setHscYear(e.target.value)}
                  placeholder="2026"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {locale === 'bn' ? 'পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)' : 'Password (min 8 characters)'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          {mode === 'super_admin' && setupStatus?.bootstrapPasscodeRequired && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Admin Bootstrap Passcode
              </label>
              <input
                type="password"
                required
                value={bootstrapPasscode}
                onChange={(e) => setBootstrapPasscode(e.target.value)}
                placeholder="Enter ADMIN_BOOTSTRAP_PASSCODE"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          )}

          {mode === 'register' && (
            <div>
              {!showInviteField ? (
                <button
                  type="button"
                  onClick={() => setShowInviteField(true)}
                  className="text-[11px] font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  {locale === 'bn' ? 'অ্যাডমিন ইনভাইট কোড আছে?' : 'Have an Admin Invite Code?'}
                </button>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Admin Invite Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="e.g. A1B2C3D4"
                    className="w-full px-3 py-2 text-sm font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 bg-navy-900 hover:bg-navy-800 disabled:opacity-60 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {mode === 'register' && <UserPlus className="w-4 h-4" />}
            <span>
              {loading
                ? locale === 'bn'
                  ? 'অপেক্ষা করুন...'
                  : 'Please wait...'
                : mode === 'login'
                ? locale === 'bn'
                  ? 'লগইন করুন'
                  : 'Sign In'
                : mode === 'register'
                ? locale === 'bn'
                  ? 'অ্যাকাউন্ট তৈরি করুন'
                  : 'Create Account'
                : 'Initialize Super Admin'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
