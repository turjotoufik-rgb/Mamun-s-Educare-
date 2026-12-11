import { useEffect, useState } from 'react';
import { PlatformErrorBoundary, PlatformProvider, usePlatform } from './context/PlatformContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AiAssistantWidget } from './components/AiAssistantWidget';
import { HomePage } from './pages/HomePage';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { AdmissionHubPage } from './pages/AdmissionHubPage';
import { AiLabPage } from './pages/AiLabPage';
import { ExamsAndMaterialsPage } from './pages/ExamsAndMaterialsPage';
import { VideosPage } from './pages/VideosPage';
import { AboutPage, ContactPage, NoticesPage } from './pages/NoticesAboutContactPages';
import { StudentDashboard } from './pages/StudentDashboard';
import { AdminDashboard } from './pages/AdminDashboard';

function PlatformShell() {
  const { route, toast } = usePlatform();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip flex flex-col bg-slate-50 text-slate-900">
      {mapsQuotaExceeded && !quotaBannerDismissed && (
        <div className="sticky top-0 z-50 bg-amber-50 border-b border-amber-200 px-4 py-3 text-sm text-amber-900 flex items-center justify-between gap-4">
          <span>
            Map quota limit reached. The free Google Maps demo key has hit its daily usage limit and maps are temporarily disabled. To restore them immediately,{' '}
            <a
              href="https://console.cloud.google.com/billing"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline"
            >
              enable billing on Google Cloud
            </a>{' '}
            and re-run Google Maps setup.
          </span>
          <button
            type="button"
            onClick={() => setQuotaBannerDismissed(true)}
            className="text-xs font-semibold px-2.5 py-1 rounded border border-amber-300 hover:bg-amber-100 shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <Navbar />

      <main className="flex-1 min-w-0">
        {route === 'home' && <HomePage />}
        {route === 'courses' && <CoursesPage />}
        {route === 'course-detail' && <CourseDetailPage />}
        {route === 'admission-hub' && <AdmissionHubPage />}
        {route === 'ai-lab' && <AiLabPage />}
        {route === 'exams' && <ExamsAndMaterialsPage initialTab="exams" />}
        {route === 'materials' && <ExamsAndMaterialsPage initialTab="materials" />}
        {route === 'videos' && <VideosPage />}
        {route === 'notices' && <NoticesPage />}
        {route === 'about' && <AboutPage />}
        {route === 'contact' && <ContactPage />}
        {route === 'dashboard' && <StudentDashboard />}
        {route === 'admin' && <AdminDashboard />}
      </main>

      <Footer />
      <AiAssistantWidget />

      {toast && (
        <div
          role="status"
          className={`fixed top-20 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-sm z-50 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold shadow-lg border break-words ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-200'
              : 'bg-navy-900 text-white border-gold-400/50'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <PlatformErrorBoundary>
      <PlatformProvider>
        <PlatformShell />
      </PlatformProvider>
    </PlatformErrorBoundary>
  );
}
