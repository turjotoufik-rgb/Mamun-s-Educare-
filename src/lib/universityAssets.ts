export type UniversityCode =
  | 'DU'
  | 'CU'
  | 'RU'
  | 'JU'
  | 'JnU'
  | 'SUST'
  | 'HSTU'
  | 'CoU'
  | 'KU'
  | 'GST';

export interface PublicUniversityVisual {
  code: UniversityCode;
  nameEn: string;
  nameBn: string;
  cityEn: string;
  cityBn: string;
  founded: string;
  landmarkEn: string;
  landmarkBn: string;
  imageUrl: string;
  logoUrl?: string;
  primaryColor: string;
  accentColor: string;
  portalUrl: string;
  courseSlug: string;
}

export const CAMPUS_IMAGES = {
  duCurzon: '/assets/aistudio/image_ef702fe3.png',
  cuHilltop: '/src/assets/images/campus_cu_hilltop_1796566042044.jpg',
  ruParisRoad: '/src/assets/images/campus_ru_paris_road_1796566042485.jpg',
  juShaheedMinar: '/src/assets/images/campus_ju_shaheed_minar_1796566042085.jpg',
  jnuOldDhaka: '/src/assets/images/campus_jnu_old_dhaka_1796566042818.jpg',
  sustHills: '/src/assets/images/campus_sust_sylhet_hills_1796566042758.jpg',
  duArts: '/src/assets/images/campus_du_kala_bhaban_1796570257878.jpg',
  ruAdmin: '/src/assets/images/course_rajshahi_unit_1795714979978.jpg',
  cuCampus: '/src/assets/images/course_chittagong_unit_1795714979531.jpg',
  twilightCampus: '/src/assets/images/hero_academy_campus_1795714979125.jpg',
} as const;

export const PUBLIC_UNIVERSITY_VISUALS: PublicUniversityVisual[] = [
  {
    code: 'DU',
    nameEn: 'University of Dhaka',
    nameBn: 'ঢাকা বিশ্ববিদ্যালয়',
    cityEn: 'Dhaka',
    cityBn: 'ঢাকা',
    founded: '1921',
    landmarkEn: 'Curzon Hall & Aparajeyo Bangla',
    landmarkBn: 'কার্জন হল ও অপরাজেয় বাংলা',
    imageUrl: CAMPUS_IMAGES.duCurzon,
    logoUrl: '/assets/universities/du.png',
    primaryColor: '#002B5C',
    accentColor: '#F59E0B',
    portalUrl: 'https://admission.eis.du.ac.bd',
    courseSlug: 'target-dhaka-university-exam-batch',
  },
  {
    code: 'RU',
    nameEn: 'University of Rajshahi',
    nameBn: 'রাজশাহী বিশ্ববিদ্যালয়',
    cityEn: 'Rajshahi',
    cityBn: 'রাজশাহী',
    founded: '1953',
    landmarkEn: 'Paris Road & Senate Bhaban',
    landmarkBn: 'প্যারিস রোড ও সিনেট ভবন',
    imageUrl: CAMPUS_IMAGES.ruParisRoad,
    logoUrl: '/assets/universities/ru.png',
    primaryColor: '#B91C1C',
    accentColor: '#FBBF24',
    portalUrl: 'https://admission.ru.ac.bd',
    courseSlug: 'target-rajshahi-university-exam-batch',
  },
  {
    code: 'CU',
    nameEn: 'University of Chittagong',
    nameBn: 'চট্টগ্রাম বিশ্ববিদ্যালয়',
    cityEn: 'Chattogram',
    cityBn: 'চট্টগ্রাম',
    founded: '1966',
    landmarkEn: 'Hilltop Central Library & Shuttle Campus',
    landmarkBn: 'পাহাড়ি ক্যাম্পাস ও কেন্দ্রীয় গ্রন্থাগার',
    imageUrl: CAMPUS_IMAGES.cuHilltop,
    logoUrl: '/assets/universities/cu.png',
    primaryColor: '#0D2D62',
    accentColor: '#F59E0B',
    portalUrl: 'https://admission.cu.ac.bd',
    courseSlug: 'target-chittagong-university-exam-batch',
  },
  {
    code: 'JU',
    nameEn: 'Jahangirnagar University',
    nameBn: 'জাহাঙ্গীরনগর বিশ্ববিদ্যালয়',
    cityEn: 'Savar, Dhaka',
    cityBn: 'সাভার, ঢাকা',
    founded: '1970',
    landmarkEn: 'Shaheed Minar & Lotus Lake',
    landmarkBn: 'শহীদ মিনার ও পদ্ম পুকুর',
    imageUrl: CAMPUS_IMAGES.juShaheedMinar,
    logoUrl: '/assets/universities/ju.png',
    primaryColor: '#065F46',
    accentColor: '#FBBF24',
    portalUrl: 'https://juniv-admission.org',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
  {
    code: 'JnU',
    nameEn: 'Jagannath University',
    nameBn: 'জগন্নাথ বিশ্ববিদ্যালয়',
    cityEn: 'Old Dhaka',
    cityBn: 'পুরান ঢাকা',
    founded: '2005',
    landmarkEn: 'Sadarghat Heritage Academic Courtyard',
    landmarkBn: 'পুরান ঢাকার ঐতিহ্যবাহী ক্যাম্পাস',
    imageUrl: CAMPUS_IMAGES.jnuOldDhaka,
    logoUrl: '/assets/universities/jnu.png',
    primaryColor: '#991B1B',
    accentColor: '#FBBF24',
    portalUrl: 'https://admission.jnu.ac.bd',
    courseSlug: 'target-jagannath-university-exam-batch',
  },
  {
    code: 'SUST',
    nameEn: 'Shahjalal University of Science & Technology',
    nameBn: 'শাহজালাল বিজ্ঞান ও প্রযুক্তি বিশ্ববিদ্যালয়',
    cityEn: 'Sylhet',
    cityBn: 'সিলেট',
    founded: '1986',
    landmarkEn: 'Hilltop Shaheed Minar Avenue',
    landmarkBn: 'টিলার ওপর শহীদ মিনার',
    imageUrl: CAMPUS_IMAGES.sustHills,
    logoUrl: '/assets/universities/sust.png',
    primaryColor: '#0F766E',
    accentColor: '#FBBF24',
    portalUrl: 'https://admission.sust.edu',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
  {
    code: 'KU',
    nameEn: 'Khulna University',
    nameBn: 'খুলনা বিশ্ববিদ্যালয়',
    cityEn: 'Khulna',
    cityBn: 'খুলনা',
    founded: '1991',
    landmarkEn: 'Odommo Bangla & Academic Courtyard',
    landmarkBn: 'অদম্য বাংলা চত্বর',
    imageUrl: CAMPUS_IMAGES.twilightCampus,
    logoUrl: '/assets/universities/ku.png',
    primaryColor: '#1E40AF',
    accentColor: '#FBBF24',
    portalUrl: 'https://ku.ac.bd',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
  {
    code: 'HSTU',
    nameEn: 'Hajee Mohammad Danesh University',
    nameBn: 'হাজী মোহাম্মদ দানেশ বিশ্ববিদ্যালয়',
    cityEn: 'Dinajpur',
    cityBn: 'দিনাজপুর',
    founded: '1999',
    landmarkEn: 'Northern Green Campus',
    landmarkBn: 'সবুজ দিনাজপুর ক্যাম্পাস',
    imageUrl: CAMPUS_IMAGES.ruAdmin,
    logoUrl: '/assets/universities/hstu.png',
    primaryColor: '#166534',
    accentColor: '#FBBF24',
    portalUrl: 'https://hstu.ac.bd',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
  {
    code: 'CoU',
    nameEn: 'Comilla University',
    nameBn: 'কুমিল্লা বিশ্ববিদ্যালয়',
    cityEn: 'Cumilla',
    cityBn: 'কুমিল্লা',
    founded: '2006',
    landmarkEn: 'Lalmai Hills Campus',
    landmarkBn: 'লালমাই পাহাড় ক্যাম্পাস',
    imageUrl: CAMPUS_IMAGES.cuCampus,
    logoUrl: '/assets/universities/cou.png',
    primaryColor: '#0369A1',
    accentColor: '#FBBF24',
    portalUrl: 'https://cou.ac.bd',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
  {
    code: 'GST',
    nameEn: 'GST Integrated Cluster',
    nameBn: 'গুচ্ছ (GST) সমন্বিত ভর্তি',
    cityEn: '24+ Universities',
    cityBn: '২৪+ বিশ্ববিদ্যালয়',
    founded: 'Cluster',
    landmarkEn: 'Unified General, Science & Tech Cluster',
    landmarkBn: 'সমন্বিত গুচ্ছ ভর্তি ব্যবস্থা',
    imageUrl: CAMPUS_IMAGES.duArts,
    primaryColor: '#0B142E',
    accentColor: '#FBBF24',
    portalUrl: 'https://gstadmission.ac.bd',
    courseSlug: 'target-publician-exam-batch-bundle',
  },
];

export function resolveUniversityCode(text?: string): UniversityCode {
  const hay = (text || '').toLowerCase();
  if (hay.includes('jnu') || hay.includes('jagannath') || hay.includes('জগন্নাথ')) return 'JnU';
  if (hay.includes('sust') || hay.includes('shahjalal') || hay.includes('শাহজালাল')) return 'SUST';
  if (hay.includes('hstu') || hay.includes('danesh')) return 'HSTU';
  if (hay.includes('cou') || hay.includes('comilla') || hay.includes('কুমিল্লা')) return 'CoU';
  if (hay.includes('khulna') || /\bku\b/.test(hay) || hay.includes('খুলনা')) return 'KU';
  if (hay.includes('jahangir') || /\bju\b/.test(hay) || hay.includes('জাহাঙ্গীর')) return 'JU';
  if (hay.includes('chittagong') || /\bcu\b/.test(hay) || hay.includes('চট্টগ্রাম')) return 'CU';
  if (hay.includes('rajshahi') || /\bru\b/.test(hay) || hay.includes('রাজশাহী')) return 'RU';
  if (hay.includes('dhaka') || /\bdu\b/.test(hay) || hay.includes('ঢাকা')) return 'DU';
  if (hay.includes('gst') || hay.includes('গুচ্ছ') || hay.includes('bundle')) return 'GST';
  return 'DU';
}

export function getUniversityVisual(codeOrText?: string): PublicUniversityVisual {
  const code = resolveUniversityCode(codeOrText);
  return PUBLIC_UNIVERSITY_VISUALS.find((u) => u.code === code) || PUBLIC_UNIVERSITY_VISUALS[0];
}
