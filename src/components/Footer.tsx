import { ExternalLink, Facebook, MessageCircle, Phone, Youtube } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { DEFAULT_FACEBOOK_URL, DEFAULT_SUPPORT_PHONE } from '../lib/seedData';
import { safeExternalUrl } from '../lib/i18n';

export function Footer() {
  const { locale, setLocale, navigate, siteSettings, user, adminRole } = usePlatform();

  const whatsappClean = (siteSettings.whatsappNumber || '').replace(/[^0-9]/g, '');
  const facebookLink = safeExternalUrl(siteSettings.facebookUrl) || DEFAULT_FACEBOOK_URL;
  const displayPhone =
    siteSettings.supportPhone && siteSettings.supportPhone !== 'Configure via Admin Settings'
      ? siteSettings.supportPhone
      : DEFAULT_SUPPORT_PHONE;

  return (
    <footer className="bg-navy-950 text-slate-300 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          <div className="space-y-3.5">
            <div className="text-xl font-bold text-white font-display tracking-tight">Mamun's EduCare</div>
            <p className="text-sm text-slate-400 leading-relaxed">
              {locale === 'bn'
                ? 'বাংলাদেশের পাবলিক বিশ্ববিদ্যালয়ের মানবিক শাখার ভর্তি প্রস্তুতির জন্য সুনির্দিষ্ট কোর্স, যাচাইকৃত ভর্তি তথ্য ও ডিজিটাল অনুশীলন প্ল্যাটফর্ম।'
                : 'Structured Humanities admission coaching, verified circular tracking, and guided mock testing for public universities in Bangladesh.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <span className="text-xs text-slate-500">{locale === 'bn' ? 'ভাষা:' : 'Language:'}</span>
              <div className="inline-flex p-0.5 bg-navy-900 border border-white/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => setLocale('bn')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    locale === 'bn' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  onClick={() => setLocale('en')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    locale === 'en' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {locale === 'bn' ? 'প্রস্তুতি ও রিসোর্স' : 'Preparation'}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button onClick={() => navigate('courses')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'সকল ভর্তি কোর্স' : 'All Admission Courses'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('admission-hub')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'বিশ্ববিদ্যালয় ভর্তি হাব' : 'University Admission Hub'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('exams')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'পরীক্ষা ও প্র্যাকটিস' : 'Exams & Practice'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('materials')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'স্টাডি ম্যাটেরিয়ালস (PDF)' : 'Study Materials (PDF)'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('ai-lab')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'এআই স্টাডি ল্যাব (ভয়েস ও রিসার্চ)' : 'AI Study Lab (Voice, Docs, Search)'}
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {locale === 'bn' ? 'প্ল্যাটফর্ম' : 'Platform'}
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <button onClick={() => navigate('videos')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'ইউটিউব ভিডিও ক্লাস' : 'YouTube Classes'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('notices')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'ভর্তি নোটিশ বোর্ড' : 'Notice Board'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('about')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'আমাদের সম্পর্কে' : 'About Instructor'}
                </button>
              </li>
              <li>
                <button onClick={() => navigate('contact')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                  {locale === 'bn' ? 'যোগাযোগ ও সাপোর্ট' : 'Contact & Support'}
                </button>
              </li>
              {user && (
                <li>
                  <button onClick={() => navigate('dashboard')} className="hover:text-gold-400 transition-colors cursor-pointer text-left">
                    {locale === 'bn' ? 'স্টুডেন্ট ড্যাশবোর্ড' : 'Student Dashboard'}
                  </button>
                </li>
              )}
              {user?.emailVerified && adminRole && (
                <li>
                  <button onClick={() => navigate('admin')} className="text-gold-400 hover:underline cursor-pointer text-left">
                    {locale === 'bn' ? 'অ্যাডমিন কন্ট্রোল প্যানেল' : 'Admin CMS Console'}
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-3 min-w-0">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {locale === 'bn' ? 'সরাসরি যোগাযোগ' : 'Connect'}
            </h3>
            <div className="space-y-2.5 text-sm text-slate-300">
              <a
                href={`tel:${displayPhone.replace(/[^0-9+]/g, '')}`}
                className="flex items-center gap-2 min-w-0 text-slate-300 hover:text-gold-400 transition-colors"
              >
                <Phone className="w-4 h-4 text-gold-400 shrink-0" />
                <span className="break-words font-mono">{displayPhone}</span>
              </a>
              {whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 text-emerald-400 hover:text-emerald-300 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>WhatsApp Enquiry</span>
                </a>
              )}
              <a
                href="https://www.youtube.com/@Mamun-h8e1b"
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-slate-300 hover:text-gold-400 transition-colors min-w-0"
              >
                <Youtube className="w-4 h-4 text-red-500 shrink-0" />
                <span className="truncate">youtube.com/@Mamun-h8e1b</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
              <a
                href={facebookLink}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 text-slate-300 hover:text-gold-400 transition-colors min-w-0"
              >
                <Facebook className="w-4 h-4 text-blue-400 shrink-0" />
                <span>{locale === 'bn' ? 'ফেসবুক পেজ' : 'Facebook Page'}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            </div>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 text-center sm:text-left">
          <p>© {new Date().getFullYear()} Mamun's EduCare. All rights reserved.</p>
          <p>
            {locale === 'bn'
              ? 'সকল বিশ্ববিদ্যালয় ভর্তি তারিখ ও নীতিমালা অফিশিয়াল সার্কুলার অনুযায়ী যাচাইযোগ্য।'
              : 'All official university dates and GPA rules are cross-referenced with published circulars.'}
          </p>
        </div>
      </div>
    </footer>
  );
}
