export type ViewId =
  | 'dashboard'
  | 'search'
  | 'ocr'
  | 'designs'
  | 'poster'
  | 'print'
  | 'management'
  | 'counter'
  | 'reports'
  | 'backup'
  | 'admin';

export type GenderType = 'পুরুষ' | 'মহিলা' | 'অন্যান্য' | 'অজানা';

export type CenterStatus = 'pending' | 'complete' | 'usable';

export type SlipCategoryId = 'all' | 'wave' | 'photocopy' | 'classic' | 'modern';

export type ColorThemeId = 'emerald' | 'crimson' | 'blue' | 'indigo' | 'teal' | 'bw';

export type SlipDesignId =
  // 1. কালার ওয়েভ (4)
  | 'emerald-wave'
  | 'royal-wave'
  | 'ribbon-banner'
  | 'dual-arc'
  // 2. ফটোকপি প্রেস (4)
  | 'left-press-master'
  | 'press-header-ultra'
  | 'light-minimal-card'
  | 'super-compact-eco'
  // 3. প্রিমিয়াম ক্লাসিক (4)
  | 'classic-frame'
  | 'official-seal'
  | 'heritage-border'
  | 'prestige-double'
  // 4. মডার্ন প্রো (4)
  | 'modern-nightline'
  | 'art-split-banner'
  | 'soft-ribbon-watermark'
  | 'royal-executive';

export interface SlipDesignMeta {
  id: SlipDesignId;
  name: string;
  category: Exclude<SlipCategoryId, 'all'>;
  categoryLabel: string;
  badge: string;
  inkNote: string;
}

export interface ColorThemeMeta {
  id: ColorThemeId;
  name: string;
  primary: string;
  primaryDark: string;
  accent: string;
  lightBg: string;
  border: string;
  isBw?: boolean;
}

export interface PollingCenter {
  id: string;
  district: string;
  upazila: string;
  unionOrMunicipality: string;
  wardNo: string;
  voterArea: string;
  village: string;
  name: string;
  publishDate: string;
  listGender: 'পুরুষ' | 'মহিলা' | 'মিশ্র' | 'অজানা';
  status: CenterStatus;
  notes: string;
  createdAt: number;
  updatedAt: number;
}

export interface VoterRecord {
  id: string;
  centerId: string;
  serialNo: string;
  name: string;
  voterNo: string;
  fatherOrHusband: string;
  mother: string;
  occupation: string;
  dob: string;
  address: string;
  houseOrHolding: string;
  village: string;
  wardNo: string;
  unionOrMunicipality: string;
  upazila: string;
  district: string;
  gender: GenderType;
  confidence: number;
  uncertainFields: string[];
  rawNote: string;
  isBookmarked: boolean;
  isSupporter: boolean;
  hasVoted: boolean;
  householdKey: string;
  sourcePage?: number;
  createdAt: number;
}

export interface CandidateProfile {
  id: string;
  name: string;
  designation: string;
  electionTitle: string;
  areaLabel: string;
  symbolId: string;
  symbolName: string;
  customSymbolDataUrl?: string;
  photoDataUrl?: string;
  slogan: string;
  phone: string;
  defaultDesignId: SlipDesignId;
  defaultThemeId: ColorThemeId;
  createdAt: number;
}

export interface CustomPosterTemplate {
  id: string;
  name: string;
  orientation: 'portrait' | 'landscape';
  bgDataUrl: string;
  boxX: number; // percentage 0..100
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  fontSize: number; // px relative to base card
  textColor: string;
  bgColor: string;
  bgOpacity: number; // 0..1
  borderRadius: number;
  showCenterLine: boolean;
  createdAt: number;
}

export interface SearchHistoryItem {
  id: string;
  query: string;
  filtersSummary: string;
  resultCount: number;
  timestamp: number;
}

export interface PrintLogItem {
  id: string;
  centerId: string;
  centerName: string;
  candidateName: string;
  designName: string;
  genderFilter: string;
  slipsPerPage: number;
  voterCount: number;
  mode: 'a4-print' | 'png' | 'pos-58mm' | 'csv';
  timestamp: number;
}

export interface OcrPageMetadata {
  district: string;
  upazila: string;
  unionOrMunicipality: string;
  wardNo: string;
  voterArea: string;
  village: string;
  pollingCenter: string;
  listGender: 'পুরুষ' | 'মহিলা' | 'মিশ্র' | 'অজানা';
  publishDate: string;
  pageTitle: string;
  detectedPageNumber: string;
}

export interface OcrDraftVoter {
  id: string;
  serialNo: string;
  name: string;
  voterNo: string;
  fatherOrHusband: string;
  mother: string;
  occupation: string;
  dob: string;
  address: string;
  houseOrHolding: string;
  gender: GenderType;
  confidence: number;
  uncertainFields: string[];
  rawNote: string;
  pageNumber: number;
  spellingNotes?: string[];
}

export interface OcrPageItem {
  pageNumber: number;
  sourceName: string;
  rawCanvasUrl: string;
  processedDataUrl: string;
  status: 'idle' | 'processing' | 'done' | 'error';
  errorMessage?: string;
  voterCount: number;
  warnings: string[];
  metadata?: OcrPageMetadata;
}

export interface AppBackupData {
  version: number;
  exportedAt: string;
  centers: PollingCenter[];
  voters: VoterRecord[];
  candidates: CandidateProfile[];
  posters: CustomPosterTemplate[];
  printLogs: PrintLogItem[];
  searchHistory: SearchHistoryItem[];
}
