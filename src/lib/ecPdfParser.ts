import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { GenderType, OcrDraftVoter, OcrPageMetadata, VoterRecord } from '../types';
import { generateId, normalizeUnicodeBn, toEnglishDigits } from './bengali';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

/**
 * Character replacement map for corrupted legacy glyphs commonly found
 * inside digital Bangladesh Election Commission (EC) voter list PDFs.
 */
const EC_CHAR_MAP: Record<string, string> = {
  '\u008c': 'ন্জ',
  Ǝ: 'স্তু',
  ý: 'ঞ্জ',
  õ: 'জ্জ',
  Ï: 'ে',
  Ð: 'ৈ',
  Ģ: 'ন্ত',
  Ɓ: 'রু',
  Ĵ: 'প্র',
  û: 'ঞ্চ',
  Ř: 'শ্র',
  ê: 'ঙ্গ',
  Ə: 'ন্দু',
  ń: 'ম্ব',
  Ş: 'স্ট',
  ĺ: 'ব্দ',
  ƀ: 'সু',
  Ĥ: 'ন্দ',
  ė: 'দ্দ',
  ē: 'ত্ত',
  Ō: 'ল্ল',
  Ë: '্য',
  '×': 'ক্ত',
  Ĩ: 'ন্ন',
  ƃ: 'দু',
  Ƅ: 'শু',
  ƣ: 'কু',
  Ɔ: 'হু',
  ũ: 'স্ত',
  ſ: 'নু',
  Ň: 'ম্ম',
  Ĕ: 'ত্র',
  ă: 'ড্র',
  Ľ: 'ব্র',
  Ù: 'ক্ষ',
  ĥ: 'ন্ম',
  ļ: 'ব্ব',
  Ñ: 'ব্ব',
  ű: 'স্ত্র',
  Ů: 'স্ব',
};

const CL = '[ক-হ\\u09dc-\\u09df]\\u09bc?(?:্[ক-হ\\u09dc-\\u09df]\\u09bc?)*';
const REPH_FIX_RE = new RegExp(`(${CL})Î`, 'g');
const PRE_VOWEL_FIX_RE = new RegExp(`([িেৈ])(${CL})`, 'g');
const SUSPICIOUS_CHAR_RE = /[^\u0980-\u09FF\u200c\u200d -~।]/;

/**
 * Converts garbled EC PDF font text into clean Unicode NFC Bengali.
 */
export function fixEcBengaliText(raw: string): string {
  if (!raw) return '';
  const mapped = raw
    .replace(/◌ী/g, 'ৗ')
    .replace(/./gu, (ch) => EC_CHAR_MAP[ch] ?? ch)
    .replace(REPH_FIX_RE, 'র্$1')
    .replace(PRE_VOWEL_FIX_RE, '$2$1')
    .replace(/ঁ([া-ৌ])/g, '$1ঁ')
    .normalize('NFC');
  return mapped;
}

export function hasSuspiciousGlyphs(text: string): boolean {
  return Boolean(text && SUSPICIOUS_CHAR_RE.test(text));
}

function normalizeDob(rawText: string): string {
  const en = toEnglishDigits(rawText);
  const m = en.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (!m) return '';
  const dd = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  const yyyy = m[3];
  return `${dd}/${mm}/${yyyy}`;
}

function detectPageMetadata(rawPageText: string): OcrPageMetadata {
  const fixed = fixEcBengaliText(rawPageText);
  const pick = (re: RegExp) => normalizeUnicodeBn(fixed.match(re)?.[1] || '');
  const genderText = fixed;
  let listGender: OcrPageMetadata['listGender'] = 'অজানা';
  if (/মহিলা\s*ভোটার|ভোটার\s*তালিকা\s*\(?\s*মহিলা/i.test(genderText)) {
    listGender = 'মহিলা';
  } else if (/পুরুষ\s*ভোটার|ভোটার\s*তালিকা\s*\(?\s*পুরুষ/i.test(genderText)) {
    listGender = 'পুরুষ';
  }

  return {
    district: pick(/জেলা\s*[:ঃ]?\s*([^\n,;।]+)/),
    upazila: pick(/(?:উপজেলা|থানা)\s*[:ঃ\/]?\s*([^\n,;।]+)/),
    unionOrMunicipality: pick(/(?:ইউনিয়ন|পৌরসভা|সিটি\s*কর্পোরেশন)\s*[:ঃ\/]?\s*([^\n,;।]+)/),
    wardNo: pick(/ওয়ার্ড\s*(?:নং|নম্বর)?\s*[:ঃ]?\s*([০-৯\d]+)/),
    voterArea: pick(/ভোটার\s*এলাকা\s*(?:র\s*নাম)?\s*[:ঃ]?\s*([^\n,;।]+)/),
    village: pick(/(?:গ্রাম|মহল্লা|এলাকা)\s*[:ঃ\/]?\s*([^\n,;।]+)/),
    pollingCenter: pick(/(?:ভোট\s*কেন্দ্র|ভোটকেন্দ্র)\s*[:ঃ]?\s*([^\n]+)/),
    listGender,
    publishDate: pick(/(?:প্রকাশের\s*তারিখ|চূড়ান্ত\s*প্রকাশ)\s*[:ঃ]?\s*([০-৯\d\/\-.]+)/),
    pageTitle: pick(/(ভোটার\s*তালিকা[^\n]*)/),
    detectedPageNumber: pick(/পৃষ্ঠা\s*[:ঃ]?\s*([০-৯\d]+)/),
  };
}

/**
 * Parses voter blocks from normalized Bengali text (works for both direct PDF text
 * extraction and Tesseract offline OCR output).
 */
export function parseVoterBlocks(
  text: string,
  pageNumber: number,
  defaultGender: GenderType = 'অজানা'
): OcrDraftVoter[] {
  if (!text) return [];
  const normalized = normalizeUnicodeBn(text.replace(/\r/g, '\n'));
  const blocks = normalized
    .split(/(?=[০-৯\d]{1,4}\s*[.।,]\s*নাম)/)
    .filter((b) => /নাম/.test(b) && /ভোটার/.test(b));

  const results: OcrDraftVoter[] = [];
  for (const b of blocks) {
    const grab = (re: RegExp) => normalizeUnicodeBn(b.match(re)?.[1] || '');
    const serialNo = grab(/^([০-৯\d]+)/);
    const name = grab(/নাম\s*[:ঃ]?\s*([^\n]+)/);
    const rawVoterNo = grab(/ভোটার\s*(?:নং|নম্বর)\s*[:ঃ]?\s*([০-৯\d\s]+)/);
    const voterNo = toEnglishDigits(rawVoterNo).replace(/\D/g, '');
    const fatherOrHusband = grab(/(?:পিতা|স্বামী)\s*[:ঃ]?\s*([^\n]+)/);
    const mother = grab(/মাতা\s*[:ঃ]?\s*([^\n]+)/);
    const occupation = grab(/পেশা\s*[:ঃ]?\s*([^\n,]+)/);
    const dobMatch = grab(/জন্ম\s*তারিখ\s*[:ঃ]?\s*([০-৯\d\/\-.]+)/);
    const dob = normalizeDob(dobMatch || b);
    const addressRaw = grab(/ঠিকানা\s*[:ঃ]?\s*([\s\S]+)/).replace(/\s+/g, ' ');
    const address = normalizeUnicodeBn(addressRaw);
    const houseMatch = address.match(/([০-৯\d]+(?:\/[০-৯\d]+)?\s*(?:নং\s*)?বাড়ি|[০-৯\d\u0980-\u09FF\s]+বাড়ি)/);
    const houseOrHolding = houseMatch ? normalizeUnicodeBn(houseMatch[1]) : '';

    if (!name && !voterNo) continue;

    let gender: GenderType = defaultGender;
    if (gender === 'অজানা') {
      if (/স্বামী\s*[:ঃ]/.test(b) || /^মোছাঃ|^মোসাঃ|^মোছাম্মৎ|^মোসাম্মৎ/.test(name)) {
        gender = 'মহিলা';
      } else if (/^মোঃ|^মোহাম্মদ|^মুহাম্মদ/.test(name)) {
        gender = 'পুরুষ';
      }
    }

    const uncertainFields: string[] = [];
    const checkList: Array<[string, string]> = [
      ['name', name],
      ['fatherOrHusband', fatherOrHusband],
      ['mother', mother],
      ['address', address],
    ];
    for (const [field, val] of checkList) {
      if (hasSuspiciousGlyphs(val)) {
        uncertainFields.push(field);
      }
    }
    if (!voterNo) uncertainFields.push('voterNo');
    if (!dob) uncertainFields.push('dob');

    results.push({
      id: generateId('dv'),
      serialNo,
      name,
      voterNo,
      fatherOrHusband,
      mother,
      occupation,
      dob,
      address,
      houseOrHolding,
      gender,
      confidence: uncertainFields.length === 0 ? 0.96 : 0.72,
      uncertainFields,
      rawNote: uncertainFields.length > 0 ? 'সরাসরি PDF ফন্ট/তথ্য যাচাই করুন' : '',
      pageNumber,
    });
  }

  return results;
}

export interface DirectPdfPageResult {
  pageNumber: number;
  voters: OcrDraftVoter[];
  metadata: OcrPageMetadata;
  hasTextLayer: boolean;
}

/**
 * Extracts voter records directly from embedded PDF text streams (0 API calls!).
 * Uses X-coordinate bucketing for multi-column EC voter lists, plus a full-page fallback.
 */
async function extractDirectTextFromPage(
  page: pdfjsLib.PDFPageProxy,
  pageNumber: number,
  defaultGender: GenderType
): Promise<DirectPdfPageResult> {
  const content = await page.getTextContent();
  const buckets = new Map<number, string[]>();
  const allParts: string[] = [];
  let activeX: number | null = null;

  for (const rawItem of content.items) {
    if (!('str' in rawItem)) continue;
    const t = rawItem.str.trim();
    if (!t) continue;
    allParts.push(t);
    const x = Math.round(rawItem.transform[4] / 12) * 12; // tolerant column bucketing
    if (/^[০-৯\d]{1,4}\s*[.।]\s*নাম/.test(t)) {
      activeX = x;
      const list = buckets.get(x) || [];
      list.push('\n' + t);
      buckets.set(x, list);
    } else if (buckets.has(x)) {
      buckets.get(x)!.push(t);
    } else if (activeX !== null && buckets.has(activeX)) {
      buckets.get(activeX)!.push(t);
    }
  }

  const fullText = allParts.join(' ');
  const metadata = detectPageMetadata(fullText);
  const resolvedGender: GenderType =
    defaultGender !== 'অজানা'
      ? defaultGender
      : metadata.listGender === 'মহিলা' || metadata.listGender === 'পুরুষ'
        ? metadata.listGender
        : 'অজানা';

  let voters: OcrDraftVoter[] = [];
  for (const lines of buckets.values()) {
    const fixed = fixEcBengaliText(lines.join('\n'));
    voters.push(...parseVoterBlocks(fixed, pageNumber, resolvedGender));
  }

  // Fallback: if column-bucket regex missed headers, try parsing the full fixed stream
  if (voters.length === 0 && fullText.length > 40) {
    const fixedFull = fixEcBengaliText(fullText);
    voters = parseVoterBlocks(fixedFull, pageNumber, resolvedGender);
  }

  return {
    pageNumber,
    voters,
    metadata,
    hasTextLayer: fullText.length > 30,
  };
}

export async function extractDirectTextFromPdfRange(
  file: File,
  pageNumbers: number[],
  defaultGender: GenderType,
  onProgress?: (current: number, total: number, foundSoFar: number) => void
): Promise<DirectPdfPageResult[]> {
  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: buffer });
  const results: DirectPdfPageResult[] = [];
  let foundTotal = 0;

  try {
    const doc = await loadingTask.promise;
    for (let i = 0; i < pageNumbers.length; i++) {
      const pNum = pageNumbers[i];
      if (pNum < 1 || pNum > doc.numPages) continue;
      const page = await doc.getPage(pNum);
      const res = await extractDirectTextFromPage(page, pNum, defaultGender);
      foundTotal += res.voters.length;
      results.push(res);
      page.cleanup();
      onProgress?.(i + 1, pageNumbers.length, foundTotal);
    }
  } finally {
    await loadingTask.destroy();
  }

  return results;
}

/**
 * Offline column-aware OCR via Tesseract.js (runs 100% in the browser, 0 API calls).
 */
export async function recognizeImageColumnsWithTesseract(
  dataUrl: string,
  columnCount: number,
  pageNumber: number,
  defaultGender: GenderType,
  onStatus?: (msg: string) => void
): Promise<OcrDraftVoter[]> {
  const { createWorker } = await import('tesseract.js');
  onStatus?.(`পৃষ্ঠা ${pageNumber}: অফলাইন OCR ইঞ্জিন (Tesseract) চালু হচ্ছে...`);
  const worker = await createWorker(['ben', 'eng']);
  try {
    await worker.setParameters({ tessedit_pageseg_mode: '6' as never });
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ছবি লোড করা যায়নি।'));
      el.src = dataUrl;
    });

    const cols = Math.max(1, Math.min(3, columnCount));
    const sliceW = Math.ceil(img.width / cols);
    const extracted: OcrDraftVoter[] = [];

    for (let c = 0; c < cols; c++) {
      onStatus?.(`পৃষ্ঠা ${pageNumber}, কলাম ${c + 1}/${cols} অফলাইন OCR চলছে...`);
      const canvas = document.createElement('canvas');
      canvas.width = sliceW;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sliceW, img.height);
      ctx.filter = 'grayscale(1) contrast(1.6)';
      ctx.drawImage(img, c * sliceW, 0, sliceW, img.height, 0, 0, sliceW, img.height);

      const { data } = await worker.recognize(canvas);
      const parsed = parseVoterBlocks(data.text || '', pageNumber, defaultGender);
      extracted.push(...parsed);
    }

    return extracted;
  } finally {
    await worker.terminate();
  }
}

/* ==================== PERSISTENT LOCAL SPELL DICTIONARY ==================== */
const DICT_STORAGE_KEY = 'vsm_spell_dict_v1';

export type SpellDictEntry = [string, string];

export function loadSpellDict(): SpellDictEntry[] {
  try {
    const raw = localStorage.getItem(DICT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SpellDictEntry =>
        Array.isArray(item) && typeof item[0] === 'string' && typeof item[1] === 'string'
    );
  } catch {
    return [];
  }
}

export function saveSpellDictEntry(wrong: string, correct: string): SpellDictEntry[] {
  const a = wrong.trim().normalize('NFC');
  const b = correct.trim().normalize('NFC');
  if (!a) return loadSpellDict();
  const current = loadSpellDict().filter(([k]) => k !== a);
  const next: SpellDictEntry[] = [...current, [a, b]];
  try {
    localStorage.setItem(DICT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function removeSpellDictEntry(wrong: string): SpellDictEntry[] {
  const next = loadSpellDict().filter(([k]) => k !== wrong);
  try {
    localStorage.setItem(DICT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function applySpellDictToDraft(
  voter: OcrDraftVoter,
  dict: SpellDictEntry[]
): OcrDraftVoter {
  if (!dict.length) return voter;
  const apply = (s: string) => {
    let out = s;
    for (const [bad, good] of dict) {
      if (bad && out.includes(bad)) out = out.split(bad).join(good);
    }
    return out;
  };
  return {
    ...voter,
    name: apply(voter.name),
    fatherOrHusband: apply(voter.fatherOrHusband),
    mother: apply(voter.mother),
    occupation: apply(voter.occupation),
    address: apply(voter.address),
  };
}

/* ==================== SMART HOUSEHOLD GROUPER (UNION-FIND) ==================== */
export interface HouseholdGroup {
  houseNumber: number;
  label: string;
  members: VoterRecord[];
}

/**
 * Smart union-find grouping from user's voter-slip workflow:
 * 1) Explicit house/holding name or numbered house segment in address
 * 2) Matching father + mother within same center
 * 3) Child's father matching another voter's name at same center & address
 */
export function groupVotersByHousehold(list: VoterRecord[]): HouseholdGroup[] {
  const n = list.length;
  if (n === 0) return [];

  const cleanName = (s: string) =>
    String(s || '')
      .replace(/মোছাঃ|মোসাঃ|মোঃ|মোহাম্মদ|মুহাম্মদ|\s/g, '')
      .normalize('NFC');

  const getHomeKey = (r: VoterRecord) => {
    if (r.houseOrHolding?.trim()) return r.houseOrHolding.trim();
    const parts = String(r.address || '').split(',');
    return (
      parts
        .map((s) => s.trim())
        .find((s) => /বাড়ি|বাড়ী|বাসা|হোল্ডিং|[১-৯1-9]/.test(s.normalize('NFC'))) || ''
    );
  };

  const parent = list.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra !== rb) parent[ra] = rb;
  };

  const seen = new Map<string, number>();
  const linkKey = (k: string, idx: number) => {
    const existing = seen.get(k);
    if (existing !== undefined) union(idx, existing);
    else seen.set(k, idx);
  };

  for (let i = 0; i < n; i++) {
    const r = list[i];
    const h = getHomeKey(r);
    const p = `${r.centerId}|`;
    if (h) {
      linkKey(`${p}h|${cleanName(h)}`, i);
    } else if (r.fatherOrHusband && r.mother) {
      linkKey(`${p}p|${cleanName(r.fatherOrHusband)}|${cleanName(r.mother)}`, i);
    }
  }

  // Link child whose father matches another voter's name in same center + address
  const nameToIndex = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const r = list[i];
    if (!getHomeKey(r) && r.name) {
      nameToIndex.set(`${r.centerId}|${r.address}|${cleanName(r.name)}`, i);
    }
  }
  for (let i = 0; i < n; i++) {
    const r = list[i];
    if (getHomeKey(r) || !r.fatherOrHusband) continue;
    const matchIdx = nameToIndex.get(`${r.centerId}|${r.address}|${cleanName(r.fatherOrHusband)}`);
    if (matchIdx !== undefined) union(i, matchIdx);
  }

  const buckets = new Map<number, VoterRecord[]>();
  for (let i = 0; i < n; i++) {
    const root = find(i);
    const arr = buckets.get(root) || [];
    arr.push(list[i]);
    buckets.set(root, arr);
  }

  const groups: HouseholdGroup[] = [];
  let idx = 1;
  for (const members of buckets.values()) {
    const first = members[0];
    groups.push({
      houseNumber: idx++,
      label: getHomeKey(first) || first.address || first.village || 'সাধারণ বাড়ি',
      members,
    });
  }
  return groups;
}
