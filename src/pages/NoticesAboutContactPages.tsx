import { useState } from 'react';
import { ExternalLink, Facebook, Mail, MessageCircle, Phone, Send, Youtube } from 'lucide-react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { usePlatform } from '../context/PlatformContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_FACEBOOK_URL, DEFAULT_SUPPORT_PHONE, GENERATED_IMAGES } from '../lib/seedData';
import { GROUP_LABELS, safeExternalUrl } from '../lib/i18n';

export function NoticesPage() {
  const { locale, notices } = usePlatform();
  const [catFilter, setCatFilter] = useState<'all' | 'admission' | 'course' | 'exam' | 'general'>('all');

  const filtered = notices
    .filter((n) => !n.isArchived)
    .filter((n) => (catFilter === 'all' ? true : n.category === catFilter));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
          {locale === 'bn' ? 'ভর্তি নোটিশ ও ঘোষণা বোর্ড' : 'Official Notices & Announcements'}
        </h1>
        <p className="text-sm text-slate-600">
          {locale === 'bn'
            ? 'কোর্স, পরীক্ষা ও বিশ্ববিদ্যালয় ভর্তি সংক্রান্ত সকল সর্বশেষ ঘোষণা।'
            : 'Latest course updates, exam schedules, and public university circular alerts.'}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {(['all', 'admission', 'course', 'exam', 'general'] as const).map((cat) => (
          <button
            key={cat}
            onClick={() => setCatFilter(cat)}
            className={`px-3.5 py-2 min-h-[36px] text-xs font-semibold rounded-lg border capitalize cursor-pointer ${
              catFilter === cat
                ? 'bg-navy-900 text-white border-navy-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filtered.map((n) => (
          <article key={n.id} className="editorial-card rounded-xl p-5 sm:p-6 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span className="font-semibold text-blue-700 uppercase">{n.category}</span>
              <span aria-hidden="true">·</span>
              <span>
                {n.targetGroup === 'all'
                  ? locale === 'bn'
                    ? 'সকল বিভাগ'
                    : 'All Groups'
                  : GROUP_LABELS[n.targetGroup][locale]}
              </span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {locale === 'bn' ? n.titleBn : n.titleEn}
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
              {locale === 'bn' ? n.bodyBn : n.bodyEn}
            </p>
            {n.attachmentUrl && (
              <a
                href={n.attachmentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline pt-1"
              >
                <span>{locale === 'bn' ? 'সংযুক্ত লিংক দেখুন' : 'View Attachment / Circular'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function AboutPage() {
  const { locale, siteSettings, navigate } = usePlatform();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-center">
        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-navy-900 max-h-[420px] lg:max-h-none">
            <img
              src={siteSettings.instructorPhotoUrl || GENERATED_IMAGES.instructorPortrait}
              alt={siteSettings.instructorName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5 min-w-0">
          <div className="text-xs font-semibold text-blue-700">
            {locale === 'bn' ? "Mamun's EduCare সম্পর্কে" : "About Mamun's EduCare"}
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-slate-900">{siteSettings.instructorName}</h1>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
            {locale === 'bn' ? siteSettings.instructorBioBn : siteSettings.instructorBioEn}
          </p>
          <p className="text-sm text-slate-600 leading-relaxed">
            {locale === 'bn'
              ? 'আমাদের লক্ষ্য বাংলাদেশের প্রত্যন্ত অঞ্চলের HSC শিক্ষার্থীদের জন্যও মানসম্মত বিশ্ববিদ্যালয় ভর্তি কোচিং, নির্ভুল তথ্য এবং নিয়মিত অনুশীলন সহজলভ্য করা—যাতে স্বল্প গতির ইন্টারনেট ও সাধারণ অ্যান্ড্রয়েড ফোনেও প্রস্তুতি থেমে না থাকে।'
              : 'Our mission is to make structured public university admission coaching, verified circular guidance, and regular mock testing accessible across Bangladesh—optimized for mobile devices and everyday internet connections.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={() => navigate('courses')}
              className="px-5 py-2.5 min-h-[44px] bg-navy-900 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              {locale === 'bn' ? 'কোর্সসমূহ দেখুন' : 'Explore Batches'}
            </button>
            <a
              href="https://www.youtube.com/@Mamun-h8e1b"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-red-600 text-white text-sm font-semibold rounded-xl"
            >
              <Youtube className="w-4 h-4 shrink-0" />
              <span>YouTube Channel</span>
            </a>
            <a
              href={safeExternalUrl(siteSettings.facebookUrl) || DEFAULT_FACEBOOK_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl"
            >
              <Facebook className="w-4 h-4 shrink-0" />
              <span>{locale === 'bn' ? 'ফেসবুক পেজ' : 'Facebook Page'}</span>
            </a>
          </div>
        </div>
      </div>

      {/* Teaching Pillars */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
        {[
          {
            num: '01',
            title: locale === 'bn' ? 'ইউনিটভিত্তিক সিলেবাস বিশ্লেষণ' : 'Unit-Specific Syllabus Mastery',
            desc:
              locale === 'bn'
                ? 'ঢাবি খ (লিখিত ও MCQ), চবি B/D (বিশ্লেষণী দক্ষতা), রাবি A এবং গুচ্ছের ভিন্ন ভিন্ন প্রশ্নকাঠামো অনুযায়ী আলাদা কৌশল।'
                : 'Separate preparation blueprints tailored for DU Kha written, CU B/D analytical skills, RU A speed, and GST.',
          },
          {
            num: '02',
            title: locale === 'bn' ? 'যাচাইকৃত সার্কুলার ও তথ্য' : 'Verified Circular Accuracy',
            desc:
              locale === 'bn'
                ? 'গুজব এড়িয়ে প্রতিটি বিশ্ববিদ্যালয়ের অফিশিয়াল পোর্টাল অনুযায়ী জিপিএ শর্ত ও পরীক্ষার তারিখ আপডেট রাখা হয়।'
                : 'Every GPA cutoff, marks distribution, and exam countdown links directly to official university admission portals.',
          },
          {
            num: '03',
            title: locale === 'bn' ? 'এআই সহায়ক ও মডেল টেস্ট' : 'Timed Mocks & AI Study Lab',
            desc:
              locale === 'bn'
                ? 'সাপ্তাহিক মডেল টেস্টের পাশাপাশি ২৪/৭ এআই ভয়েস টিউটর, পিডিএফ বিশ্লেষণ ও ডিপ রিসার্চ সুবিধা।'
                : 'Weekly model assessments paired with 24/7 AI voice tutoring, circular PDF analysis, and deep research.',
          },
        ].map((pillar) => (
          <div key={pillar.num} className="editorial-card rounded-xl p-6 space-y-2.5">
            <div className="font-mono text-xs font-bold text-blue-700">{pillar.num}</div>
            <h2 className="text-base font-bold text-slate-900">{pillar.title}</h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{pillar.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { locale, siteSettings, showToast } = usePlatform();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappClean = (siteSettings.whatsappNumber || '').replace(/[^0-9]/g, '');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !subject.trim() || !message.trim()) return;
    setSending(true);
    const id = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    try {
      await setDoc(doc(db, 'contact_messages', id), {
        id,
        name: name.trim().slice(0, 120),
        email: email.trim().slice(0, 200),
        phone: phone.trim().slice(0, 40),
        subject: subject.trim().slice(0, 200),
        message: message.trim().slice(0, 2000),
        status: 'new',
        createdAt: serverTimestamp(),
      });
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      showToast(locale === 'bn' ? 'আপনার বার্তা পাঠানো হয়েছে!' : 'Your enquiry has been submitted!');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contact_messages/${id}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
      <div className="lg:col-span-5 space-y-6 min-w-0">
        <div className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn' ? 'যোগাযোগ ও ভর্তি সহায়তা' : 'Contact & Admission Enquiry'}
          </h1>
          <p className="text-sm text-slate-600">
            {locale === 'bn'
              ? 'কোর্স ভর্তি, পেমেন্ট যাচাই বা ব্যাচ সংক্রান্ত যেকোনো তথ্যের জন্য যোগাযোগ করুন।'
              : 'Reach out for course enrolment help, payment verification, or batch schedules.'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4 text-sm">
          <a
            href={`tel:${(siteSettings.supportPhone || DEFAULT_SUPPORT_PHONE).replace(/[^0-9+]/g, '')}`}
            className="flex items-center gap-3 min-w-0 text-slate-800 hover:text-blue-700 transition-colors"
          >
            <Phone className="w-4 h-4 text-blue-700 shrink-0" />
            <span className="break-words font-mono">{siteSettings.supportPhone || DEFAULT_SUPPORT_PHONE}</span>
          </a>
          <div className="flex items-center gap-3 min-w-0">
            <Mail className="w-4 h-4 text-blue-700 shrink-0" />
            <span className="break-all sm:break-words">{siteSettings.contactEmail || 'contact@mamunseducare.com'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {whatsappClean && (
              <a
                href={`https://wa.me/${whatsappClean}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{locale === 'bn' ? 'হোয়াটসঅ্যাপে মেসেজ করুন' : 'Message on WhatsApp'}</span>
              </a>
            )}
            <a
              href={safeExternalUrl(siteSettings.facebookUrl) || DEFAULT_FACEBOOK_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              <Facebook className="w-4 h-4 shrink-0" />
              <span>{locale === 'bn' ? 'ফেসবুক পেজ' : 'Facebook Page'}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 min-w-0">
        {sent ? (
          <div className="py-10 text-center space-y-3">
            <h2 className="text-xl font-bold text-slate-900">
              {locale === 'bn' ? 'ধন্যবাদ! আপনার বার্তা সংরক্ষিত হয়েছে' : 'Thank you! Message received'}
            </h2>
            <p className="text-sm text-slate-600">
              {locale === 'bn'
                ? 'আমাদের টিম শীঘ্রই আপনার ইমেইল বা ফোনে যোগাযোগ করবে।'
                : 'Our team will review your message and respond soon.'}
            </p>
            <button
              onClick={() => setSent(false)}
              className="px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {locale === 'bn' ? 'আরেকটি বার্তা পাঠান' : 'Send Another Message'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? 'আপনার নাম' : 'Full Name'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? 'মোবাইল নম্বর (ঐচ্ছিক)' : 'Phone (Optional)'}
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {locale === 'bn' ? 'বিষয়' : 'Subject'}
                </label>
                <input
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {locale === 'bn' ? 'বিস্তারিত বার্তা' : 'Message'}
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center justify-center gap-2 w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl cursor-pointer"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>{sending ? '...' : locale === 'bn' ? 'বার্তা পাঠান' : 'Send Message'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
