import { useState } from 'react';
import { ExternalLink, Play, RefreshCw, Search, X, Youtube } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { usePlatform } from '../context/PlatformContext';
import { db } from '../lib/firebase';

export function VideosPage() {
  const { locale, youtubeVideos, adminRole, getIdToken, showToast } = usePlatform();
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState<'all' | 'du' | 'cu' | 'english' | 'admission'>('all');

  const visibleVideos = youtubeVideos
    .filter((v) => !v.isHidden && (v.targetGroup === 'all' || v.targetGroup === 'humanities'))
    .filter((v) => {
      if (tagFilter === 'all') return true;
      const hay = `${v.title} ${v.universityTag || ''} ${v.subjectTag || ''} ${v.description || ''}`.toLowerCase();
      if (tagFilter === 'du') return hay.includes('du') || hay.includes('dhaka') || hay.includes('ঢাবি');
      if (tagFilter === 'cu') return hay.includes('cu') || hay.includes('chittagong') || hay.includes('চবি');
      if (tagFilter === 'english') return hay.includes('english') || hay.includes('article') || hay.includes('participle');
      return hay.includes('admission') || hay.includes('ভর্তি');
    })
    .filter((v) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        v.title.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.universityTag || '').toLowerCase().includes(q)
      );
    });

  const activeTheaterVideo = visibleVideos.find(
    (v) => v.id === activeVideoId && v.youtubeVideoId && v.youtubeVideoId !== 'CHANNEL_PREVIEW'
  );

  const handleSyncFromYoutube = async () => {
    setSyncing(true);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/youtube/videos?refresh=1', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = await res.json();
      if (!data.synced || !Array.isArray(data.videos) || data.videos.length === 0) {
        showToast(
          data.reason ||
            (locale === 'bn'
              ? 'ইউটিউব চ্যানেল ফিড থেকে ভিডিও পাওয়া যায়নি।'
              : 'Could not load videos from the YouTube channel feed.'),
          'error'
        );
        return;
      }

      if (adminRole) {
        for (const v of data.videos) {
          const id = `yt_${v.youtubeVideoId}`;
          await setDoc(
            doc(db, 'youtube_videos', id),
            {
              id,
              youtubeVideoId: v.youtubeVideoId,
              title: v.title,
              description: v.description || '',
              thumbnailUrl: v.thumbnailUrl,
              publishedAt: v.publishedAt,
              universityTag: v.universityTag || 'Admission',
              subjectTag: 'Lecture',
              targetGroup: 'all',
              isFeatured: false,
              isHidden: false,
              source: 'api_sync',
            },
            { merge: true }
          );
        }
        showToast(locale === 'bn' ? `${data.videos.length}টি ভিডিও সিঙ্ক হয়েছে!` : `Synced ${data.videos.length} videos!`);
      }
    } catch {
      showToast('YouTube sync failed.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <div className="font-mono text-xs font-semibold text-red-600">youtube.com/@Mamun-h8e1b</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            {locale === 'bn' ? 'ইউটিউব ভিডিও ক্লাস ও গাইডলাইন হাব' : 'YouTube Video Classes Hub'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600">
            {locale === 'bn'
              ? "Mamun's EduCare ইউটিউব চ্যানেলের সাম্প্রতিক ক্লাস ও ভর্তি দিকনির্দেশনা সরাসরি এখানেই দেখুন।"
              : "Watch curated university admission lectures directly from Mamun's EduCare YouTube channel."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {adminRole && (
            <button
              onClick={handleSyncFromYoutube}
              disabled={syncing}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing...' : 'Sync @Mamun-h8e1b'}</span>
            </button>
          )}
          <a
            href="https://www.youtube.com/@Mamun-h8e1b"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg transition-colors"
          >
            <Youtube className="w-4 h-4 shrink-0" />
            <span>{locale === 'bn' ? 'চ্যানেল ভিজিট করুন' : 'Visit Channel'}</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>
      </div>

      {/* Featured Theater Player when a video is selected */}
      {activeTheaterVideo && (
        <div className="bg-navy-950 text-white rounded-2xl overflow-hidden border border-white/10 shadow-xl">
          <div className="aspect-video w-full max-h-[540px] bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${activeTheaterVideo.youtubeVideoId}?autoplay=1`}
              title={activeTheaterVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
          <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <div className="font-mono text-xs text-gold-400">
                {activeTheaterVideo.universityTag || 'Admission'} · {activeTheaterVideo.publishedAt}
              </div>
              <h2 className="text-base sm:text-lg font-bold text-white break-words">
                {activeTheaterVideo.title}
              </h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`https://www.youtube.com/watch?v=${activeTheaterVideo.youtubeVideoId}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold rounded-lg"
              >
                <span>YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setActiveVideoId(null)}
                aria-label="Close theater player"
                className="inline-flex items-center gap-1 px-3 py-2 bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{locale === 'bn' ? 'বন্ধ' : 'Close'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Topic Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 justify-between">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={locale === 'bn' ? 'ভিডিও ক্লাস খুঁজুন...' : 'Search video lectures...'}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {(
            [
              { id: 'all', bn: 'সকল ক্লাস', en: 'All' },
              { id: 'du', bn: 'ঢাবি (DU)', en: 'DU' },
              { id: 'cu', bn: 'চবি (CU)', en: 'CU' },
              { id: 'english', bn: 'ইংরেজি', en: 'English' },
              { id: 'admission', bn: 'গাইডলাইন', en: 'Admission' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTagFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                tagFilter === f.id
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              {locale === 'bn' ? f.bn : f.en}
            </button>
          ))}
        </div>
      </div>

      {visibleVideos.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
          {locale === 'bn' ? 'এই ফিল্টারে কোনো ভিডিও পাওয়া যায়নি।' : 'No lectures match your filter.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleVideos.map((vid) => {
            const isRealId = vid.youtubeVideoId && vid.youtubeVideoId !== 'CHANNEL_PREVIEW';
            const isActive = activeVideoId === vid.id && isRealId;
            return (
              <article
                key={vid.id}
                className={`editorial-card rounded-xl overflow-hidden flex flex-col ${
                  isActive ? 'ring-2 ring-blue-600' : ''
                }`}
              >
                <div className="aspect-video w-full bg-navy-950 relative overflow-hidden">
                  {isRealId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveVideoId(vid.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      aria-label={`Play ${vid.title}`}
                      className="w-full h-full relative block cursor-pointer group"
                    >
                      <img
                        src={`/api/youtube/thumb/${vid.youtubeVideoId}`}
                        alt={vid.title}
                        loading="eager"
                        decoding="sync"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (vid.thumbnailUrl && img.src !== vid.thumbnailUrl) {
                            img.src = vid.thumbnailUrl;
                          }
                        }}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-navy-950/60 via-transparent to-transparent flex items-center justify-center">
                        <span className="w-12 h-12 rounded-full bg-gold-400 group-hover:bg-amber-300 text-navy-950 flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
                          <Play className="w-5 h-5 fill-current ml-0.5" />
                        </span>
                      </div>
                    </button>
                  ) : (
                    <>
                      <img
                        src={vid.thumbnailUrl}
                        alt={vid.title}
                        loading="eager"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-navy-950/35 flex items-center justify-center">
                        <a
                          href="https://www.youtube.com/@Mamun-h8e1b"
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2 bg-gold-400 hover:bg-amber-300 text-navy-950 text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                        >
                          <Youtube className="w-4 h-4" />
                          <span>{locale === 'bn' ? 'ইউটিউবে দেখুন' : 'Watch on YouTube'}</span>
                        </a>
                      </div>
                    </>
                  )}
                </div>
                <div className="p-4 sm:p-5 space-y-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1 tabular-nums">
                      <span className="font-semibold text-blue-700">{vid.universityTag || 'Admission'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{vid.publishedAt}</span>
                    </div>
                    <h2 className="text-base font-bold text-slate-900 line-clamp-2 leading-snug">{vid.title}</h2>
                    {vid.description && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">{vid.description}</p>
                    )}
                  </div>
                  {isRealId && (
                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveVideoId(vid.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        {locale === 'bn' ? 'থিয়েটারে প্লে করুন' : 'Play in Theater'}
                      </button>
                      <a
                        href={`https://www.youtube.com/watch?v=${vid.youtubeVideoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-slate-600 hover:text-slate-900"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
