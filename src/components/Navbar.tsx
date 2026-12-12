import { useState } from 'react';
import { Menu, Shield, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { t } from '../lib/i18n';
import type { RouteName } from '../types/platform';

export function Navbar() {
  const { locale, setLocale, route, navigate, user, adminRole, openAuthModal } = usePlatform();
  const copy = t(locale);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isVerifiedAdmin = Boolean(user && user.emailVerified && adminRole);

  const navItems: Array<{ key: RouteName; label: string }> = [
    { key: 'courses', label: copy.navCourses },
    { key: 'admission-hub', label: copy.navAdmission },
    { key: 'exams', label: copy.navExams },
    { key: 'videos', label: copy.navVideos },
    { key: 'ai-lab', label: copy.navAiLab },
  ];

  const handleNav = (key: RouteName) => {
    navigate(key);
    setMobileOpen(false);
  };

  const primaryAction = () => {
    if (user) {
      handleNav('dashboard');
      return;
    }
    openAuthModal('login');
  };

  const primaryLabel = user ? copy.navDashboard : copy.signIn;

  return (
    <header className="sticky top-0 z-40 bg-navy-900/95 backdrop-blur-md border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          onClick={() => handleNav('home')}
          className="font-display text-base sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-gold-400 transition-colors"
        >
          {copy.brand}
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-300">
          {navItems.map((item) => {
            const active = route === item.key || (item.key === 'courses' && route === 'course-detail');
            return (
              <button
                key={item.key}
                onClick={() => handleNav(item.key)}
                className={`whitespace-nowrap shrink-0 py-1.5 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-gold-400 border-gold-400 font-semibold'
                    : 'border-transparent hover:text-white hover:border-white/30'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Language toggle + Primary CTA + conditional verified Admin link */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <div className="hidden sm:inline-flex items-center bg-navy-950/70 border border-white/15 rounded-lg p-0.5 text-xs shrink-0">
            <button
              type="button"
              onClick={() => setLocale('bn')}
              className={`px-2 py-1 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                locale === 'bn' ? 'bg-white/15 text-gold-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setLocale('en')}
              className={`px-2 py-1 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                locale === 'en' ? 'bg-white/15 text-gold-400' : 'text-slate-400 hover:text-white'
              }`}
            >
              EN
            </button>
          </div>

          {isVerifiedAdmin && (
            <button
              onClick={() => handleNav('admin')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-gold-400 bg-navy-800 hover:bg-navy-700 border border-gold-400/40 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.navAdmin}</span>
            </button>
          )}

          <button
            onClick={primaryAction}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs sm:text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-amber-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryLabel}
          </button>

          <button
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-200 hover:text-white rounded-lg border border-white/15 hover:bg-white/5 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-navy-900 border-t border-white/10 px-4 py-4 space-y-1.5 max-h-[calc(100dvh-4rem)] overflow-y-auto">
          <div className="flex items-center justify-between px-3 pb-2 mb-2 border-b border-white/10">
            <span className="text-xs font-medium text-slate-400">
              {locale === 'bn' ? 'ভাষা নির্বাচন' : 'Language'}
            </span>
            <div className="inline-flex items-center bg-navy-950 border border-white/15 rounded-lg p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setLocale('bn')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  locale === 'bn' ? 'bg-gold-400 text-navy-950' : 'text-slate-300'
                }`}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setLocale('en')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  locale === 'en' ? 'bg-gold-400 text-navy-950' : 'text-slate-300'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <button
            onClick={() => handleNav('home')}
            className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
              route === 'home' ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
            }`}
          >
            {locale === 'bn' ? 'হোম' : 'Home'}
          </button>
          {navItems.map((item) => (
            <button
              key={item.key}
              onClick={() => handleNav(item.key)}
              className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
                route === item.key ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            onClick={() => handleNav('notices')}
            className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
              route === 'notices' ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
            }`}
          >
            {copy.navNotices}
          </button>
          <button
            onClick={() => handleNav('materials')}
            className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
              route === 'materials' ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
            }`}
          >
            {locale === 'bn' ? 'স্টাডি ম্যাটেরিয়ালস (PDF)' : 'Study Materials (PDF)'}
          </button>
          <button
            onClick={() => handleNav('about')}
            className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
              route === 'about' ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
            }`}
          >
            {locale === 'bn' ? 'আমাদের সম্পর্কে' : 'About'}
          </button>
          <button
            onClick={() => handleNav('contact')}
            className={`block w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-medium rounded-lg ${
              route === 'contact' ? 'bg-navy-800 text-gold-400 font-semibold' : 'text-slate-200 hover:bg-navy-800'
            }`}
          >
            {locale === 'bn' ? 'যোগাযোগ' : 'Contact'}
          </button>
          {isVerifiedAdmin && (
            <button
              onClick={() => handleNav('admin')}
              className="flex items-center gap-2 w-full text-left px-3 py-2.5 min-h-[44px] text-sm font-semibold text-gold-400 hover:bg-navy-800 rounded-lg"
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span>{copy.navAdmin}</span>
            </button>
          )}
          <div className="pt-2">
            <button
              onClick={primaryAction}
              className="w-full min-h-[44px] px-4 py-2.5 text-sm font-semibold text-navy-950 bg-gold-400 hover:bg-amber-300 rounded-lg cursor-pointer"
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
