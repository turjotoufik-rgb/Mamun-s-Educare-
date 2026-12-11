import { useState } from 'react';
import { ArrowUpDown, Search } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { CourseCard } from '../components/CourseCard';
import { UniversityCrest } from '../components/UniversityCrest';

const UNI_QUICK_FILTERS = [
  { id: 'all', labelBn: 'সকল বিশ্ববিদ্যালয়', labelEn: 'All Universities' },
  { id: 'du', labelBn: 'ঢাবি (DU)', labelEn: 'DU' },
  { id: 'cu', labelBn: 'চবি (CU)', labelEn: 'CU' },
  { id: 'ru', labelBn: 'রাবি (RU)', labelEn: 'RU' },
  { id: 'ju', labelBn: 'জাবি / জবি (JU/JnU)', labelEn: 'JU / JnU' },
  { id: 'gst', labelBn: 'গুচ্ছ (GST)', labelEn: 'GST' },
] as const;

export function CoursesPage() {
  const { locale, courses, categories } = usePlatform();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [uniFilter, setUniFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const filtered = courses
    .filter((c) => c.isVisible && c.eligibleGroups.includes('humanities'))
    .filter((c) => (selectedCategory === 'all' ? true : c.categoryId === selectedCategory))
    .filter((c) => {
      if (uniFilter === 'all') return true;
      const hay = `${c.university} ${c.titleEn} ${c.unit}`.toLowerCase();
      if (uniFilter === 'du') return hay.includes('du') || hay.includes('dhaka');
      if (uniFilter === 'cu') return hay.includes('cu') || hay.includes('chittagong');
      if (uniFilter === 'ru') return hay.includes('ru') || hay.includes('rajshahi');
      if (uniFilter === 'ju') return hay.includes('ju') || hay.includes('jnu') || hay.includes('jahangir');
      if (uniFilter === 'gst') return hay.includes('gst');
      return true;
    })
    .filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.titleEn.toLowerCase().includes(q) ||
        c.titleBn.toLowerCase().includes(q) ||
        c.university.toLowerCase().includes(q) ||
        c.unit.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'price_asc') return a.discountedPrice - b.discountedPrice;
      if (sortBy === 'price_desc') return b.discountedPrice - a.discountedPrice;
      return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
    });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            {locale === 'bn' ? 'মানবিক শাখা · ২০২৬–২৭ সেশন' : 'Humanities Track · 2026–27 Session'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn' ? 'মানবিক ভর্তি প্রস্তুতি কোর্স ও ব্যাচ' : 'Humanities Admission Courses & Batches'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            {locale === 'bn'
              ? 'বিশ্ববিদ্যালয় ও ক্যাটাগরি অনুযায়ী মানবিক ভর্তি প্রস্তুতির উপযুক্ত ব্যাচ খুঁজে নিন।'
              : 'Filter Humanities admission batches by university, category, or fee.'}
          </p>
        </div>

        <div className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
          {locale === 'bn' ? `${filtered.length}টি ব্যাচ প্রদর্শিত` : `Showing ${filtered.length} batches`}
        </div>
      </div>

      {/* Target Publician Exam Batch Offer & Admission Summary */}
      <div className="bg-navy-900 text-white rounded-2xl p-5 sm:p-6 border border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-gold-400">
            Target Publician Exam Batch · Study Buddy Offer
          </div>
          <h2 className="text-lg sm:text-xl font-bold leading-snug">
            {locale === 'bn'
              ? 'বান্ডেল অফার মাত্র ২৯৯৳ (৩০০+ পরীক্ষা) ও আলাদা ব্যাচ মাত্র ১৯৯৳ (২৫০+ পরীক্ষা)'
              : 'All-in-One Bundle ৳299 (300+ Exams) & Individual DU, RU, CU, JnU Batches ৳199 (250+ Exams)'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {locale === 'bn'
              ? 'সব ব্যাচে থাকছে ডেইলি-উইকলি-মান্থলি এক্সাম, আনলিমিটেড আর্কাইভ ও মিস হওয়া এক্সাম সুবিধা, চ্যাপ্টারভিত্তিক প্রশ্নব্যাংক, বুস্টার সাজেশন PDF, সলভ শীট, লিডারবোর্ড, ২৪/৭ ডাউট সলভিং ও সপ্তাহে ১টি লাইভ গাইডলাইন সেশন।'
              : 'Every batch includes Daily/Weekly/Monthly exams, unlimited archive & missed-exam access, chapter-wise question bank, booster suggestion PDFs, solve sheets, leaderboard, 24/7 doubt solving & weekly live guideline sessions.'}
          </p>
        </div>
        <div className="lg:col-span-5 bg-navy-950/70 border border-white/10 rounded-xl p-4 space-y-1.5 text-xs text-slate-200">
          <div className="font-semibold text-gold-400">
            {locale === 'bn' ? 'ভর্তির নিয়ম (বিকাশ / নগদ সেন্ড মানি)' : 'Admission Payment (Send Money)'}
          </div>
          <div>
            bKash: <span className="font-mono font-bold text-white">01719858124</span> · Nagad:{' '}
            <span className="font-mono font-bold text-white">01861265234</span>
          </div>
          <div className="text-slate-300">
            {locale === 'bn'
              ? "স্ক্রিনশট WhatsApp (01861-265234) / Mamun's EduCare মেসেঞ্জারে পাঠান অথবা কোর্স পেজে TrxID সাবমিট করুন।"
              : "Send screenshot on WhatsApp (01861-265234) or Mamun's EduCare Messenger, or submit TrxID on the batch page."}
          </div>
        </div>
      </div>

      {/* Filters & Sort */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === 'bn'
                  ? 'বিশ্ববিদ্যালয়, ইউনিট বা কোর্সের নাম দিয়ে খুঁজুন...'
                  : 'Search by university, unit, or course title...'
              }
              className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ArrowUpDown className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              aria-label="Sort courses"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="px-3 py-2.5 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="featured">{locale === 'bn' ? 'প্রস্তাবিত আগে' : 'Featured First'}</option>
              <option value="price_asc">{locale === 'bn' ? 'ফি: কম থেকে বেশি' : 'Fee: Low to High'}</option>
              <option value="price_desc">{locale === 'bn' ? 'ফি: বেশি থেকে কম' : 'Fee: High to Low'}</option>
            </select>
          </div>
        </div>

        {/* University quick filter */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            {locale === 'bn' ? 'বিশ্ববিদ্যালয়:' : 'University:'}
          </span>
          {UNI_QUICK_FILTERS.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setUniFilter(u.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                uniFilter === u.id
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {u.id !== 'all' && <UniversityCrest codeOrName={u.id} size="xs" />}
              <span>{locale === 'bn' ? u.labelBn : u.labelEn}</span>
            </button>
          ))}
        </div>

        {/* Category tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 mr-1">
            {locale === 'bn' ? 'ক্যাটাগরি:' : 'Category:'}
          </span>
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-blue-50 border-blue-600 text-blue-700'
                : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
            }`}
          >
            {locale === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-blue-50 border-blue-600 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              {locale === 'bn' ? cat.nameBn : cat.nameEn}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600">
            {locale === 'bn' ? 'এই ফিল্টারে কোনো কোর্স পাওয়া যায়নি।' : 'No courses match your selected filters.'}
          </p>
          <button
            onClick={() => {
              setSearch('');
              setSelectedCategory('all');
              setUniFilter('all');
            }}
            className="px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            {locale === 'bn' ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}
    </div>
  );
}
