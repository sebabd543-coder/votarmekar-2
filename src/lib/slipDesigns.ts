import type {
  CandidateProfile,
  ColorThemeId,
  ColorThemeMeta,
  SlipCategoryId,
  SlipDesignId,
  SlipDesignMeta,
  VoterRecord,
} from '../types';

export const COLOR_THEMES: ColorThemeMeta[] = [
  {
    id: 'emerald',
    name: 'এমারেল্ড সবুজ',
    primary: '#047857',
    primaryDark: '#064e3b',
    accent: '#dc2626',
    lightBg: '#ecfdf5',
    border: '#10b981',
  },
  {
    id: 'crimson',
    name: 'লাল-সবুজ',
    primary: '#b91c1c',
    primaryDark: '#7f1d1d',
    accent: '#047857',
    lightBg: '#fef2f2',
    border: '#ef4444',
  },
  {
    id: 'blue',
    name: 'রয়্যাল নীল',
    primary: '#1d4ed8',
    primaryDark: '#1e3a8a',
    accent: '#d97706',
    lightBg: '#eff6ff',
    border: '#3b82f6',
  },
  {
    id: 'indigo',
    name: 'ইন্ডিগো ভায়োলেট',
    primary: '#4338ca',
    primaryDark: '#312e81',
    accent: '#db2777',
    lightBg: '#eef2ff',
    border: '#6366f1',
  },
  {
    id: 'teal',
    name: 'টিল নেভি',
    primary: '#0f766e',
    primaryDark: '#115e59',
    accent: '#0284c7',
    lightBg: '#f0fdfa',
    border: '#14b8a6',
  },
  {
    id: 'bw',
    name: 'সাদা-কালো (ফটোকপি)',
    primary: '#111827',
    primaryDark: '#000000',
    accent: '#374151',
    lightBg: '#f9fafb',
    border: '#111827',
    isBw: true,
  },
];

export const SLIP_CATEGORIES: Array<{ id: SlipCategoryId; label: string }> = [
  { id: 'all', label: 'সব (১৬টি)' },
  { id: 'wave', label: '১. কালার ওয়েভ (৪)' },
  { id: 'photocopy', label: '২. ফটোকপি প্রেস (৪)' },
  { id: 'classic', label: '৩. প্রিমিয়াম ক্লাসিক (৪)' },
  { id: 'modern', label: '৪. মডার্ন প্রো (৪)' },
];

export const SLIP_DESIGNS: SlipDesignMeta[] = [
  // 1. কালার ওয়েভ (4)
  {
    id: 'emerald-wave',
    name: 'এমারেল্ড ও লাল ওয়েভ',
    category: 'wave',
    categoryLabel: 'কালার ওয়েভ',
    badge: 'সবচেয়ে জনপ্রিয়',
    inkNote: 'কালার প্রিন্ট',
  },
  {
    id: 'royal-wave',
    name: 'ডুয়াল ওয়েভ প্রিমিয়াম',
    category: 'wave',
    categoryLabel: 'কালার ওয়েভ',
    badge: 'আকর্ষণীয়',
    inkNote: 'কালার প্রিন্ট',
  },
  {
    id: 'ribbon-banner',
    name: 'রিবন ব্যানার স্লিপ',
    category: 'wave',
    categoryLabel: 'কালার ওয়েভ',
    badge: 'স্পষ্ট হেডার',
    inkNote: 'কালার প্রিন্ট',
  },
  {
    id: 'dual-arc',
    name: 'ডায়াগনাল কার্ভ প্রো',
    category: 'wave',
    categoryLabel: 'কালার ওয়েভ',
    badge: 'স্মার্ট লেআউট',
    inkNote: 'কালার প্রিন্ট',
  },

  // 2. ফটোকপি প্রেস (4)
  {
    id: 'left-press-master',
    name: 'বাম-কলাম প্রেস মাস্টার',
    category: 'photocopy',
    categoryLabel: 'ফটোকপি প্রেস',
    badge: 'ফটোকপি সেরা',
    inkNote: 'কম কালি',
  },
  {
    id: 'press-header-ultra',
    name: 'প্রেস হেডার আল্ট্রা',
    category: 'photocopy',
    categoryLabel: 'ফটোকপি প্রেস',
    badge: '৯৯% সাদা',
    inkNote: 'প্রেস মান',
  },
  {
    id: 'light-minimal-card',
    name: 'হালকা মিনিমাল কার্ড',
    category: 'photocopy',
    categoryLabel: 'ফটোকপি প্রেস',
    badge: '৯৭% সাদা',
    inkNote: 'কম কালি',
  },
  {
    id: 'super-compact-eco',
    name: 'সুপার কম্প্যাক্ট ইকো',
    category: 'photocopy',
    categoryLabel: 'ফটোকপি প্রেস',
    badge: '৮/১২ স্লিপ',
    inkNote: 'সাশ্রয়ী',
  },

  // 3. প্রিমিয়াম ক্লাসিক (4)
  {
    id: 'classic-frame',
    name: 'ক্লাসিক ফ্রেম কার্ড',
    category: 'classic',
    categoryLabel: 'প্রিমিয়াম ক্লাসিক',
    badge: 'অফিসিয়াল',
    inkNote: 'পরিচ্ছন্ন',
  },
  {
    id: 'official-seal',
    name: 'সিলমোহর ব্যাজ স্লিপ',
    category: 'classic',
    categoryLabel: 'প্রিমিয়াম ক্লাসিক',
    badge: 'প্রতীক হাইলাইট',
    inkNote: 'মানসম্মত',
  },
  {
    id: 'heritage-border',
    name: 'হেরিটেজ ডবল বর্ডার',
    category: 'classic',
    categoryLabel: 'প্রিমিয়াম ক্লাসিক',
    badge: 'মার্জিত',
    inkNote: 'ক্লাসিক',
  },
  {
    id: 'prestige-double',
    name: 'প্রেস্টিজ গ্রিড কার্ড',
    category: 'classic',
    categoryLabel: 'প্রিমিয়াম ক্লাসিক',
    badge: 'সহজ পাঠ্য',
    inkNote: 'সুস্পষ্ট',
  },

  // 4. মডার্ন প্রো (4)
  {
    id: 'modern-nightline',
    name: 'মডার্ন নাইট-লাইন প্রো',
    category: 'modern',
    categoryLabel: 'মডার্ন প্রো',
    badge: 'মিনিমাল প্রো',
    inkNote: 'আধুনিক',
  },
  {
    id: 'art-split-banner',
    name: 'আর্ট স্প্লিট ব্যানার',
    category: 'modern',
    categoryLabel: 'মডার্ন প্রো',
    badge: 'জনপ্রিয়',
    inkNote: 'প্রিমিয়াম',
  },
  {
    id: 'soft-ribbon-watermark',
    name: 'সফট রিবন ওয়াটারমার্ক',
    category: 'modern',
    categoryLabel: 'মডার্ন প্রো',
    badge: 'প্রিমিয়াম',
    inkNote: 'নরম ব্যাকগ্রাউন্ড',
  },
  {
    id: 'royal-executive',
    name: 'রয়্যাল এক্সিকিউটিভ ব্যান্ড',
    category: 'modern',
    categoryLabel: 'মডার্ন প্রো',
    badge: 'আনলিমিটেড',
    inkNote: 'হাই কনট্রাস্ট',
  },
];

export function getColorTheme(themeId: ColorThemeId): ColorThemeMeta {
  return COLOR_THEMES.find((t) => t.id === themeId) || COLOR_THEMES[0];
}

export function getSlipDesign(designId: SlipDesignId): SlipDesignMeta {
  return SLIP_DESIGNS.find((d) => d.id === designId) || SLIP_DESIGNS[0];
}

/**
 * Preview-only sample voter used EXCLUSIVELY inside the Design Gallery / Poster Editor
 * when the user has not yet uploaded a real voter list PDF. Never stored in IndexedDB
 * and never returned in search results or reports.
 */
export const PREVIEW_ONLY_SAMPLE_VOTER: VoterRecord = {
  id: '__preview_sample__',
  centerId: '__preview__',
  serialNo: '০০১',
  name: 'দত্তা ঘাগ্রা (নমুনা)',
  voterNo: '৬১৩১৯৬০০০০২৫',
  fatherOrHusband: 'শশীভূষণ দিও',
  mother: 'নয়মী ঘাগ্রা',
  occupation: 'গৃহিণী',
  dob: '২৪/০৮/১৯৫৮',
  address: 'রাংশাপাড়া, কচুন্দরা, হালুয়াঘাট, ময়মনসিংহ',
  houseOrHolding: '',
  village: 'রাংশাপাড়া',
  wardNo: '৩',
  unionOrMunicipality: 'কচুন্দরা',
  upazila: 'হালুয়াঘাট',
  district: 'ময়মনসিংহ',
  gender: 'মহিলা',
  confidence: 1,
  uncertainFields: [],
  rawNote: '',
  isBookmarked: false,
  isSupporter: false,
  hasVoted: false,
  householdKey: '',
  createdAt: 0,
};

export const PREVIEW_ONLY_SAMPLE_CANDIDATE: CandidateProfile = {
  id: '__preview_candidate__',
  name: 'মোঃ শহিদুল ইসলাম (নমুনা)',
  designation: 'চেয়ারম্যান পদপ্রার্থী',
  electionTitle: 'আসন্ন ইউনিয়ন পরিষদ নির্বাচন ২০২৬',
  areaLabel: 'কচুন্দরা ইউনিয়ন, হালুয়াঘাট',
  symbolId: 'rooster',
  symbolName: 'মোরগ মার্কা',
  slogan: 'মোরগ মার্কায় আপনার মূল্যবান ভোট দিয়ে জয়যুক্ত করুন',
  phone: '',
  defaultDesignId: 'emerald-wave',
  defaultThemeId: 'emerald',
  createdAt: 0,
};
