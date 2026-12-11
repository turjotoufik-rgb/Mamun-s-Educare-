import { useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Building2,
  Clock,
  Compass,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import type { CampusLocation, Locale } from '../types/platform';

export const UNIVERSITY_CAMPUSES: CampusLocation[] = [
  {
    id: 'campus_du',
    universityId: 'uni_du',
    shortCode: 'DU',
    nameEn: 'University of Dhaka (Kala Bhaban)',
    nameBn: 'ঢাকা বিশ্ববিদ্যালয় (কলা ভবন)',
    cityEn: 'Shahbagh / Nilkhet, Dhaka',
    cityBn: 'শাহবাগ / নীলক্ষেত, ঢাকা',
    address: 'Nilkhet Rd, Dhaka 1000, Bangladesh',
    lat: 23.7336,
    lng: 90.3929,
    unitsLabel: 'Kha Unit · Arts, Law & Social Sciences',
    officialPortal: 'https://admission.eis.du.ac.bd',
    transitTipEn: 'Nearest MRT: Dhaka University Metro Station (TSC Exit).',
    transitTipBn: 'নিকটতম মেট্রো স্টেশন: ঢাকা বিশ্ববিদ্যালয় (টিএসসি গেট)।',
  },
  {
    id: 'campus_cu',
    universityId: 'uni_cu',
    shortCode: 'CU',
    nameEn: 'University of Chittagong',
    nameBn: 'চট্টগ্রাম বিশ্ববিদ্যালয়',
    cityEn: 'Hathazari, Chattogram',
    cityBn: 'হাটহাজারী, চট্টগ্রাম',
    address: 'University of Chittagong, Hathazari, Chattogram 4331',
    lat: 22.4716,
    lng: 91.7877,
    unitsLabel: 'B & D Units · Humanities & Law/Social Science',
    officialPortal: 'https://admission.cu.ac.bd',
    transitTipEn: 'Accessible via Shuttle Train from Bot-toli / Sholoshahar Station.',
    transitTipBn: 'বটতলী ও ষোলশহর স্টেশন থেকে বিশ্ববিদ্যালয় শাটল ট্রেনে যাওয়া যায়।',
  },
  {
    id: 'campus_ru',
    universityId: 'uni_ru',
    shortCode: 'RU',
    nameEn: 'University of Rajshahi',
    nameBn: 'রাজশাহী বিশ্ববিদ্যালয়',
    cityEn: 'Motihar, Rajshahi',
    cityBn: 'মতিহার, রাজশাহী',
    address: 'Motihar, Rajshahi 6205, Bangladesh',
    lat: 24.3696,
    lng: 88.6377,
    unitsLabel: 'A Unit · Arts, Law, Social Sciences & Fine Arts',
    officialPortal: 'https://admission.ru.ac.bd',
    transitTipEn: '20 mins from Rajshahi Railway Station along Dhaka-Rajshahi Highway.',
    transitTipBn: 'রাজশাহী রেলওয়ে স্টেশন থেকে বিনোদপুর/কাজলা গেট হয়ে ২০ মিনিট।',
  },
  {
    id: 'campus_ju',
    universityId: 'uni_ju',
    shortCode: 'JU',
    nameEn: 'Jahangirnagar University',
    nameBn: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়',
    cityEn: 'Savar, Dhaka',
    cityBn: 'সাভার, ঢাকা',
    address: 'Savar Union, Dhaka 1342, Bangladesh',
    lat: 23.8824,
    lng: 90.2673,
    unitsLabel: 'B & C Units · Social Sciences & Humanities',
    officialPortal: 'https://ju-admission.org',
    transitTipEn: 'Located along Dhaka-Aricha Highway at Savar Dairy Gate.',
    transitTipBn: 'ঢাকা-আরিচা মহাসড়কের সাভার ডেইরি গেট সংলগ্ন।',
  },
  {
    id: 'campus_jnu',
    universityId: 'uni_jnu',
    shortCode: 'JnU',
    nameEn: 'Jagannath University (GST Hub)',
    nameBn: 'জগন্নাথ বিশ্ববিদ্যালয় (গুচ্ছ কেন্দ্র)',
    cityEn: 'Sadarghat, Old Dhaka',
    cityBn: 'সদরঘাট, পুরান ঢাকা',
    address: '9-10 Chittaranjan Ave, Dhaka 1100',
    lat: 23.7104,
    lng: 90.4109,
    unitsLabel: 'GST Humanities & Arts Center',
    officialPortal: 'https://gstadmission.ac.bd',
    transitTipEn: 'Adjacent to Bahadur Shah Park near Gulistan / Sadarghat.',
    transitTipBn: 'গুলিস্তান ও সদরঘাটের নিকট বাহাদুর শাহ পার্ক সংলগ্ন।',
  },
  {
    id: 'campus_sust',
    universityId: 'uni_sust',
    shortCode: 'SUST',
    nameEn: 'Shahjalal University (Sylhet GST Center)',
    nameBn: 'শাহজালাল বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়',
    cityEn: 'Kumargaon, Sylhet',
    cityBn: 'কুমারগাঁও, সিলেট',
    address: 'Kumargaon, Sylhet 3114, Bangladesh',
    lat: 24.9172,
    lng: 91.8319,
    unitsLabel: 'GST Humanities Exam Center (Sylhet)',
    officialPortal: 'https://gstadmission.ac.bd',
    transitTipEn: '25 mins from Sylhet Railway Station via Ambarkhana-Sunamganj Rd.',
    transitTipBn: 'সিলেট রেলস্টেশন থেকে আম্বরখানা হয়ে কুমারগাঁও রোডে ২৫ মিনিট।',
  },
];

interface OriginOption {
  id: string;
  labelEn: string;
  labelBn: string;
  lat: number;
  lng: number;
}

const PRESET_ORIGINS: OriginOption[] = [
  { id: 'dhaka_kamalapur', labelEn: 'Kamalapur Railway Station, Dhaka', labelBn: 'কমলাপুর রেলওয়ে স্টেশন, ঢাকা', lat: 23.7313, lng: 90.4264 },
  { id: 'dhaka_farmgate', labelEn: 'Farmgate Exam Coaching Hub, Dhaka', labelBn: 'ফার্মগেট, ঢাকা', lat: 23.7573, lng: 90.3897 },
  { id: 'ctg_station', labelEn: 'Chattogram Railway Station', labelBn: 'চট্টগ্রাম রেলওয়ে স্টেশন', lat: 22.3347, lng: 91.8256 },
  { id: 'raj_station', labelEn: 'Rajshahi Railway Station', labelBn: 'রাজশাহী রেলওয়ে স্টেশন', lat: 24.3746, lng: 88.6104 },
];

type TravelModeChoice = 'DRIVING' | 'TRANSIT' | 'WALKING';

interface NearbySpot {
  id: string;
  name: string;
  address: string;
  rating?: number;
  lat: number;
  lng: number;
}

function checkQuotaError(err: unknown) {
  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('over_query_limit') ||
    lower.includes('quota') ||
    lower.includes('request_denied')
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}

function CampusMarker({
  campus,
  isSelected,
  locale,
  onSelect,
}: {
  campus: CampusLocation;
  isSelected: boolean;
  locale: Locale;
  onSelect: () => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: campus.lat, lng: campus.lng }}
        onClick={onSelect}
        title={locale === 'bn' ? campus.nameBn : campus.nameEn}
      >
        <Pin
          background={isSelected ? '#f59e0b' : '#1d4ed8'}
          borderColor={isSelected ? '#78350f' : '#ffffff'}
          glyphColor={isSelected ? '#0b142e' : '#ffffff'}
          scale={isSelected ? 1.2 : 1}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={onSelect}>
          <div className="max-w-[230px] p-1 space-y-1.5 text-slate-900">
            <div className="text-[11px] font-bold text-blue-700">{campus.shortCode}</div>
            <div className="text-xs font-bold leading-snug">
              {locale === 'bn' ? campus.nameBn : campus.nameEn}
            </div>
            <div className="text-[11px] text-slate-600">{campus.unitsLabel}</div>
            <div className="text-[11px] text-slate-500">
              {locale === 'bn' ? campus.transitTipBn : campus.transitTipEn}
            </div>
            <a
              href={campus.officialPortal}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
            >
              <span>{locale === 'bn' ? 'অফিশিয়াল পোর্টাল' : 'Official Portal'}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface PolylineInstance {
  setMap: (map: unknown) => void;
}

interface LatLngValueLike {
  lat: (() => number) | number;
  lng: (() => number) | number;
}

function InteractiveMapInner({
  locale,
  selectedCampus,
  onSelectCampus,
  originCoords,
  travelMode,
  routeRequestNonce,
  nearbyQuery,
  nearbyNonce,
  onRouteResult,
  onNearbyResults,
}: {
  locale: Locale;
  selectedCampus: CampusLocation;
  onSelectCampus: (campus: CampusLocation) => void;
  originCoords: { lat: number; lng: number; label: string } | null;
  travelMode: TravelModeChoice;
  routeRequestNonce: number;
  nearbyQuery: string;
  nearbyNonce: number;
  onRouteResult: (info: { distanceKm: string; durationText: string; error?: string } | null) => void;
  onNearbyResults: (spots: NearbySpot[], error?: string) => void;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const routesLib = useMapsLibrary('routes');
  const placesLib = useMapsLibrary('places');

  const polylineRef = useRef<PolylineInstance | null>(null);
  const lastRouteKeyRef = useRef<string>('');
  const lastNearbyKeyRef = useRef<string>('');
  const [nearbySpots, setNearbySpots] = useState<NearbySpot[]>([]);

  // Pan smoothly to selected campus when user switches campus without active route
  useEffect(() => {
    if (!map) return;
    if (!originCoords || routeRequestNonce === 0) {
      map.panTo({ lat: selectedCampus.lat, lng: selectedCampus.lng });
      map.setZoom(14);
    }
  }, [map, selectedCampus.id, selectedCampus.lat, selectedCampus.lng, originCoords, routeRequestNonce]);

  // Compute route using Routes API (`Route.computeRoutes`) with primitive deps and latch guard
  const originLat = originCoords?.lat ?? null;
  const originLng = originCoords?.lng ?? null;

  useEffect(() => {
    if (!map || !mapsLib || !routesLib || routeRequestNonce === 0 || originLat === null || originLng === null) {
      return;
    }

    const requestKey = `${originLat.toFixed(4)},${originLng.toFixed(4)}->${selectedCampus.id}:${travelMode}:${routeRequestNonce}`;
    if (lastRouteKeyRef.current === requestKey) return;
    lastRouteKeyRef.current = requestKey;

    let cancelled = false;

    const compute = async () => {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                path?: Array<{ lat: number; lng: number }>;
                distanceMeters?: number;
                durationMillis?: number;
                viewport?: unknown;
                createPolylines?: (opts?: Record<string, unknown>) => PolylineInstance[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass?.computeRoutes) {
          onRouteResult({
            distanceKm: '',
            durationText: '',
            error:
              locale === 'bn'
                ? 'এই ব্রাউজারে Routes API লাইব্রেরি লোড হয়নি।'
                : 'Routes API library is still loading.',
          });
          return;
        }

        const res = await RouteClass.computeRoutes({
          origin: { lat: originLat, lng: originLng },
          destination: { lat: selectedCampus.lat, lng: selectedCampus.lng },
          travelMode,
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        });

        if (cancelled) return;

        // Clear any prior polyline before drawing the updated route
        if (polylineRef.current) {
          polylineRef.current.setMap(null);
          polylineRef.current = null;
        }

        const route = res.routes?.[0];
        if (!route) {
          onRouteResult({
            distanceKm: '',
            durationText: '',
            error:
              locale === 'bn'
                ? 'এই ভ্রমণ মোডে রুট পাওয়া যায়নি। ড্রাইভিং বা হাঁটার মোড চেষ্টা করুন।'
                : 'No direct route found for this travel mode. Try Driving or Walking.',
          });
          return;
        }

        if (typeof route.createPolylines === 'function') {
          const lines = route.createPolylines({
            strokeColor: '#2563eb',
            strokeWeight: 5,
            strokeOpacity: 0.9,
          });
          if (lines[0]) {
            lines[0].setMap(map);
            polylineRef.current = lines[0];
          }
        } else if (Array.isArray(route.path) && route.path.length > 0) {
          const line = new mapsLib.Polyline({
            path: route.path,
            strokeColor: '#2563eb',
            strokeWeight: 5,
            strokeOpacity: 0.9,
            map,
          });
          polylineRef.current = line;
        }

        if (route.viewport) {
          (map as unknown as { fitBounds: (bounds: unknown, padding: Record<string, number>) => void }).fitBounds(
            route.viewport,
            { top: 48, bottom: 48, left: 48, right: 48 }
          );
        }

        const distMeters = route.distanceMeters || 0;
        const durMins = Math.max(1, Math.round((route.durationMillis || 0) / 60000));
        const distanceKm = `${(distMeters / 1000).toFixed(1)} km`;
        const hrs = Math.floor(durMins / 60);
        const mins = durMins % 60;
        const durationText = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} min`;

        onRouteResult({ distanceKm, durationText });
      } catch (err) {
        if (cancelled) return;
        checkQuotaError(err);
        onRouteResult({
          distanceKm: '',
          durationText: '',
          error:
            locale === 'bn'
              ? 'রুট হিসাব করা যায়নি (সম্ভবত ট্রানজিট তথ্য উপলব্ধ নয়)। ড্রাইভিং নির্বাচন করে চেষ্টা করুন।'
              : 'Could not compute route for this origin/mode. Try Driving mode.',
        });
      }
    };

    compute();

    return () => {
      cancelled = true;
    };
  }, [
    map,
    mapsLib,
    routesLib,
    originLat,
    originLng,
    selectedCampus.id,
    selectedCampus.lat,
    selectedCampus.lng,
    travelMode,
    routeRequestNonce,
    locale,
    onRouteResult,
  ]);

  // Cleanup polyline on unmount
  useEffect(() => {
    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, []);

  // Nearby Exam Center Landmarks & Study Hubs using New Places API (Place.searchByText)
  useEffect(() => {
    if (!placesLib || nearbyNonce === 0 || !nearbyQuery.trim()) return;
    const key = `${selectedCampus.id}:${nearbyQuery.trim()}:${nearbyNonce}`;
    if (lastNearbyKeyRef.current === key) return;
    lastNearbyKeyRef.current = key;

    let cancelled = false;

    const searchPlaces = async () => {
      try {
        const PlaceClass = (placesLib as unknown as {
          Place?: {
            searchByText: (req: Record<string, unknown>) => Promise<{
              places?: Array<{
                id?: string;
                displayName?: string;
                formattedAddress?: string;
                rating?: number;
                location?: LatLngValueLike;
              }>;
            }>;
          };
        }).Place;

        if (!PlaceClass?.searchByText) {
          onNearbyResults([], 'Places library unavailable.');
          return;
        }

        const res = await PlaceClass.searchByText({
          textQuery: `${nearbyQuery.trim()} near ${selectedCampus.nameEn}`,
          locationBias: {
            center: { lat: selectedCampus.lat, lng: selectedCampus.lng },
            radius: 3000,
          },
          maxResultCount: 5,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating'],
        });

        if (cancelled) return;

        const spots: NearbySpot[] = (res.places || [])
          .map((p, idx) => {
            const loc = p.location;
            if (!loc) return null;
            return {
              id: p.id || `spot_${idx}`,
              name: p.displayName || 'Exam Area Landmark',
              address: p.formattedAddress || selectedCampus.cityEn,
              rating: typeof p.rating === 'number' ? p.rating : undefined,
              lat: typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat),
              lng: typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng),
            };
          })
          .filter((s): s is NonNullable<typeof s> => s !== null);

        setNearbySpots(spots);
        onNearbyResults(spots);
      } catch (err) {
        if (cancelled) return;
        checkQuotaError(err);
        onNearbyResults([], 'Could not fetch nearby exam landmarks.');
      }
    };

    searchPlaces();

    return () => {
      cancelled = true;
    };
  }, [
    placesLib,
    selectedCampus.id,
    selectedCampus.nameEn,
    selectedCampus.lat,
    selectedCampus.lng,
    nearbyQuery,
    nearbyNonce,
    onNearbyResults,
  ]);

  return (
    <GoogleMap
      defaultCenter={{ lat: UNIVERSITY_CAMPUSES[0].lat, lng: UNIVERSITY_CAMPUSES[0].lng }}
      defaultZoom={14}
      mapId="DEMO_MAP_ID"
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      gestureHandling="greedy"
      className="w-full h-full"
    >
      {UNIVERSITY_CAMPUSES.map((campus) => (
        <CampusMarker
          key={campus.id}
          campus={campus}
          isSelected={campus.id === selectedCampus.id}
          locale={locale}
          onSelect={() => onSelectCampus(campus)}
        />
      ))}

      {originCoords && (
        <AdvancedMarker
          position={{ lat: originCoords.lat, lng: originCoords.lng }}
          title={originCoords.label}
        >
          <Pin background="#059669" borderColor="#ffffff" glyphColor="#ffffff" scale={0.95} />
        </AdvancedMarker>
      )}

      {nearbySpots.map((spot) => (
        <AdvancedMarker
          key={spot.id}
          position={{ lat: spot.lat, lng: spot.lng }}
          title={`${spot.name} — ${spot.address}`}
        >
          <Pin background="#7c3aed" borderColor="#ffffff" glyphColor="#ffffff" scale={0.85} />
        </AdvancedMarker>
      ))}
    </GoogleMap>
  );
}

export function CampusMapSection({ locale }: { locale: Locale }) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const [selectedCampus, setSelectedCampus] = useState<CampusLocation>(UNIVERSITY_CAMPUSES[0]);
  const [selectedOriginId, setSelectedOriginId] = useState<string>(PRESET_ORIGINS[0].id);
  const [customOrigin, setCustomOrigin] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [travelMode, setTravelMode] = useState<TravelModeChoice>('DRIVING');
  const [routeRequestNonce, setRouteRequestNonce] = useState<number>(0);
  const [routeResult, setRouteResult] = useState<{ distanceKm: string; durationText: string; error?: string } | null>(null);

  const [nearbyQuery, setNearbyQuery] = useState<string>('Central Library & Bookstores');
  const [nearbyNonce, setNearbyNonce] = useState<number>(0);
  const [nearbyResults, setNearbyResults] = useState<NearbySpot[]>([]);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const activeOrigin = useMemo(() => {
    if (customOrigin) return customOrigin;
    const found = PRESET_ORIGINS.find((o) => o.id === selectedOriginId) || PRESET_ORIGINS[0];
    return {
      lat: found.lat,
      lng: found.lng,
      label: locale === 'bn' ? found.labelBn : found.labelEn,
    };
  }, [customOrigin, selectedOriginId, locale]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoError(locale === 'bn' ? 'ব্রাউজার লোকেশন সাপোর্ট করে না।' : 'Geolocation is not supported by your browser.');
      return;
    }
    setGeoLoading(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCustomOrigin({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: locale === 'bn' ? 'আমার বর্তমান অবস্থান' : 'My Current Location',
        });
        setGeoLoading(false);
        setRouteRequestNonce((n) => n + 1);
      },
      () => {
        setGeoLoading(false);
        setGeoError(
          locale === 'bn'
            ? 'লোকেশন অনুমতি পাওয়া যায়নি। নিচের তালিকা থেকে শুরু স্থান বেছে নিন।'
            : 'Location permission denied. Choose a preset hub below.'
        );
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="bg-navy-900 text-white px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-gold-400">
            <Compass className="w-4 h-4 shrink-0" />
            <span>{locale === 'bn' ? 'ইন্টারঅ্যাক্টিভ ক্যাম্পাস ও পরীক্ষার কেন্দ্র ম্যাপ' : 'Interactive University Campus & Exam Route Explorer'}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold mt-1">
            {locale === 'bn'
              ? 'ক্যাম্পাস লোকেশন, যাতায়াত রুট ও নিকটবর্তী স্থান'
              : 'Find Exam Centers, Travel Routes & Campus Landmarks'}
          </h2>
        </div>

        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${selectedCampus.lat},${selectedCampus.lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-gold-400 hover:bg-gold-500 text-navy-950 text-xs font-bold rounded-lg shrink-0"
        >
          <Navigation className="w-3.5 h-3.5 shrink-0" />
          <span>{locale === 'bn' ? 'গুগল ম্যাপে দিকনির্দেশনা' : 'Open in Google Maps'}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      </div>

      {/* University Campus Switcher */}
      <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap gap-2">
        {UNIVERSITY_CAMPUSES.map((c) => {
          const active = c.id === selectedCampus.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setSelectedCampus(c);
                setRouteResult(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-navy-900 text-white border-navy-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-blue-500'
              }`}
            >
              {c.shortCode} · {locale === 'bn' ? c.nameBn.split('(')[0].trim() : c.nameEn.split('(')[0].trim()}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Controls & Info Sidebar */}
        <div className="lg:col-span-5 p-4 sm:p-6 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-200">
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>{selectedCampus.shortCode} · {locale === 'bn' ? selectedCampus.cityBn : selectedCampus.cityEn}</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              {locale === 'bn' ? selectedCampus.nameBn : selectedCampus.nameEn}
            </h3>
            <p className="text-xs text-slate-600">{selectedCampus.address}</p>
            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5">
              {locale === 'bn' ? selectedCampus.transitTipBn : selectedCampus.transitTipEn}
            </p>
          </div>

          {/* Route Planner */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <RouteIcon className="w-4 h-4 text-blue-600" />
                <span>{locale === 'bn' ? 'যাতায়াত সময় ও দূরত্ব হিসাব' : 'Plan Exam-Day Route'}</span>
              </label>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={geoLoading}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>
                  {geoLoading
                    ? '...'
                    : locale === 'bn'
                    ? 'আমার লোকেশন ব্যবহার করুন'
                    : 'Use My Location'}
                </span>
              </button>
            </div>

            {geoError && <p className="text-[11px] text-amber-700">{geoError}</p>}

            <select
              value={customOrigin ? '__custom__' : selectedOriginId}
              onChange={(e) => {
                setCustomOrigin(null);
                setSelectedOriginId(e.target.value);
              }}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {customOrigin && (
                <option value="__custom__">{customOrigin.label}</option>
              )}
              {PRESET_ORIGINS.map((o) => (
                <option key={o.id} value={o.id}>
                  {locale === 'bn' ? o.labelBn : o.labelEn}
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-2">
              {(['DRIVING', 'TRANSIT', 'WALKING'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTravelMode(mode)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    travelMode === mode
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  {mode === 'DRIVING'
                    ? locale === 'bn'
                      ? 'গাড়ি / বাইক'
                      : 'Driving'
                    : mode === 'TRANSIT'
                    ? locale === 'bn'
                      ? 'বাস / ট্রেন'
                      : 'Transit'
                    : locale === 'bn'
                    ? 'হাঁটা'
                    : 'Walking'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRouteRequestNonce((n) => n + 1)}
                className="ml-auto px-4 py-1.5 bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                {locale === 'bn' ? 'রুট দেখুন' : 'Calculate Route'}
              </button>
            </div>

            {routeResult && (
              <div
                className={`p-3 rounded-xl border text-xs ${
                  routeResult.error
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-blue-50 border-blue-200 text-blue-950'
                }`}
              >
                {routeResult.error ? (
                  <span>{routeResult.error}</span>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-bold flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-blue-700" />
                      {routeResult.distanceKm}
                    </span>
                    <span className="font-bold flex items-center gap-1.5 tabular-nums">
                      <Clock className="w-4 h-4 text-blue-700" />
                      {routeResult.durationText}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Nearby Landmarks (Places API) */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-800 block">
              {locale === 'bn' ? 'ক্যাম্পাসের আশেপাশে খুঁজুন (লাইব্রেরি / হল / বাসস্ট্যান্ড)' : 'Search Nearby Landmarks & Study Hubs'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={nearbyQuery}
                onChange={(e) => setNearbyQuery(e.target.value)}
                placeholder={locale === 'bn' ? 'যেমন: Library, Mosque, Metro' : 'e.g., Central Library, Student Hall'}
                className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => setNearbyNonce((n) => n + 1)}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{locale === 'bn' ? 'খুঁজুন' : 'Search'}</span>
              </button>
            </div>
            {nearbyError && <p className="text-[11px] text-amber-700">{nearbyError}</p>}
            {nearbyResults.length > 0 && (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {nearbyResults.map((spot) => (
                  <li key={spot.id} className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2">
                    <div className="font-semibold text-slate-900 flex items-center justify-between gap-2">
                      <span className="truncate">{spot.name}</span>
                      {spot.rating && <span className="text-[11px] font-mono text-amber-700 shrink-0">★ {spot.rating}</span>}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">{spot.address}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Map Canvas Container */}
        <div className="lg:col-span-7 relative h-[380px] sm:h-[460px] bg-slate-100">
          {apiKey ? (
            <APIProvider
              apiKey={apiKey}
              language={locale === 'bn' ? 'bn' : 'en'}
              region="BD"
            >
              <InteractiveMapInner
                locale={locale}
                selectedCampus={selectedCampus}
                onSelectCampus={setSelectedCampus}
                originCoords={activeOrigin}
                travelMode={travelMode}
                routeRequestNonce={routeRequestNonce}
                nearbyQuery={nearbyQuery}
                nearbyNonce={nearbyNonce}
                onRouteResult={setRouteResult}
                onNearbyResults={(spots, err) => {
                  setNearbyResults(spots);
                  setNearbyError(err || null);
                }}
              />
            </APIProvider>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Compass className="w-8 h-8 text-slate-400" />
              <div className="text-sm font-semibold text-slate-800">
                {locale === 'bn'
                  ? 'Google Maps প্রদর্শনের জন্য VITE_GOOGLE_MAPS_API_KEY প্রয়োজন।'
                  : 'Google Maps API key (VITE_GOOGLE_MAPS_API_KEY) is not configured yet.'}
              </div>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedCampus.lat},${selectedCampus.lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-navy-900 text-white text-xs font-semibold rounded-lg"
              >
                <span>{locale === 'bn' ? 'সরাসরি Google Maps-এ খুলুন' : 'Open Campus in Google Maps'}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
