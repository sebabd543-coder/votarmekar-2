import type { VoterRecord } from '../types';

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
const EN_TO_BN_MAP: Record<string, string> = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};
const BN_TO_EN_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toBengaliDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[0-9]/g, (d) => EN_TO_BN_MAP[d] ?? d);
}

export function toEnglishDigits(input: string | number | null | undefined): string {
  if (input === null || input === undefined) return '';
  return String(input).replace(/[০-৯]/g, (d) => BN_TO_EN_MAP[d] ?? d);
}

export function formatBnNumber(n: number): string {
  const safe = Number.isFinite(n) ? Math.round(n) : 0;
  return toBengaliDigits(safe.toLocaleString('en-US'));
}

export function normalizeUnicodeBn(text: string): string {
  if (!text) return '';
  return text
    .replace(/\u09AF\u09BC/g, '\u09DF') // য়
    .replace(/\u09A1\u09BC/g, '\u09DC') // ড়
    .replace(/\u09A2\u09BC/g, '\u09DD') // ঢ়
    .replace(/[\uFEFF\u200B\u00AD]/g, '')
    .replace(/[ \t\u00A0]+/g, ' ')
    .normalize('NFC')
    .trim();
}

/**
 * Phonetic skeleton for tolerant Bengali search matching:
 * handles common spelling variations like স/শ/ষ, ই/ঈ, উ/ঊ, ণ/ন, জ/য, মোঃ/মোহাম্মদ, etc.
 */
export function bengaliPhoneticKey(raw: string): string {
  if (!raw) return '';
  let s = normalizeUnicodeBn(toEnglishDigits(raw)).toLowerCase();
  // Remove common honorific variations so "মোঃ হাসান" matches "মোহাম্মদ হাসান" / "হাসান"
  s = s
    .replace(/মোছাঃ|মোছাম্মৎ|মোসাম্মৎ|মোসাঃ|মোসা:/g, 'মোসা')
    .replace(/মোঃ|মো:|মোহাম্মদ|মুহাম্মদ|মোহাম্মাদ|মুহম্মদ|মহম্মদ/g, 'মো')
    .replace(/আহম্মেদ|আহমেদ|আহমদ|আহম্মদ/g, 'আহমেদ')
    .replace(/হোসাইন|হোসেন|হুসাইন|হুসেন/g, 'হোসেন')
    .replace(/বেগম|খাতুন/g, (m) => m)
    .replace(/[\s.,;:'"`~_\-/\\()[\]{}।ঃংঁ]/g, '')
    // Normalize vowel lengths
    .replace(/[ঈী]/g, 'ই')
    .replace(/[ঊূ]/g, 'উ')
    // Normalize similar consonants
    .replace(/[শষ]/g, 'স')
    .replace(/ণ/g, 'ন')
    .replace(/[ড়ঢ়]/g, 'র')
    .replace(/[য়য]/g, 'জ')
    .replace(/ৎ/g, 'ত');
  return s;
}

/**
 * Lightweight Levenshtein distance for fuzzy Bengali spelling match scoring.
 */
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

export function fieldMatchScore(query: string, target: string): number {
  const qRaw = normalizeUnicodeBn(toEnglishDigits(query)).toLowerCase();
  const tRaw = normalizeUnicodeBn(toEnglishDigits(target)).toLowerCase();
  if (!qRaw) return 100;
  if (!tRaw) return 0;

  if (tRaw === qRaw) return 100;
  if (tRaw.includes(qRaw)) return 98;

  const qKey = bengaliPhoneticKey(qRaw);
  const tKey = bengaliPhoneticKey(tRaw);
  if (!qKey) return 100;
  if (tKey === qKey) return 96;
  if (tKey.includes(qKey)) return 92;

  // Token-level best match
  const qTokens = qRaw.split(/\s+/).filter(Boolean);
  const tTokens = tRaw.split(/\s+/).filter(Boolean);
  if (qTokens.length > 0 && tTokens.length > 0) {
    let totalScore = 0;
    for (const qt of qTokens) {
      const qtk = bengaliPhoneticKey(qt);
      let best = 0;
      for (const tt of tTokens) {
        const ttk = bengaliPhoneticKey(tt);
        if (tt.includes(qt) || ttk.includes(qtk)) {
          best = Math.max(best, 94);
          continue;
        }
        const maxLen = Math.max(qtk.length, ttk.length);
        if (maxLen === 0) continue;
        const dist = levenshtein(qtk, ttk);
        const sim = Math.round(((maxLen - dist) / maxLen) * 100);
        best = Math.max(best, sim);
      }
      totalScore += best;
    }
    const avg = Math.round(totalScore / qTokens.length);
    if (avg >= 55) return avg;
  }

  const maxLen = Math.max(qKey.length, tKey.length);
  const dist = levenshtein(qKey, tKey);
  return Math.max(0, Math.round(((maxLen - dist) / maxLen) * 100));
}

export interface SearchQueryInput {
  globalQuery?: string;
  name?: string;
  father?: string;
  mother?: string;
  voterNo?: string;
  serialNo?: string;
  dob?: string;
  address?: string;
}

export function computeVoterMatchScore(voter: VoterRecord, q: SearchQueryInput): number {
  const checks: Array<{ score: number; weight: number }> = [];

  if (q.globalQuery?.trim()) {
    const g = q.globalQuery.trim();
    const candidates = [
      fieldMatchScore(g, voter.name),
      fieldMatchScore(g, voter.voterNo),
      fieldMatchScore(g, voter.serialNo),
      fieldMatchScore(g, voter.fatherOrHusband),
      fieldMatchScore(g, voter.mother),
      fieldMatchScore(g, voter.address),
      fieldMatchScore(g, voter.dob),
      fieldMatchScore(g, voter.houseOrHolding),
      fieldMatchScore(g, voter.village),
    ];
    checks.push({ score: Math.max(...candidates), weight: 3 });
  }
  if (q.name?.trim()) checks.push({ score: fieldMatchScore(q.name, voter.name), weight: 3 });
  if (q.father?.trim())
    checks.push({ score: fieldMatchScore(q.father, voter.fatherOrHusband), weight: 2 });
  if (q.mother?.trim()) checks.push({ score: fieldMatchScore(q.mother, voter.mother), weight: 2 });
  if (q.voterNo?.trim()) {
    const qDigits = toEnglishDigits(q.voterNo).replace(/\D/g, '');
    const tDigits = toEnglishDigits(voter.voterNo).replace(/\D/g, '');
    const sc =
      qDigits && tDigits.includes(qDigits)
        ? 100
        : fieldMatchScore(q.voterNo, voter.voterNo);
    checks.push({ score: sc, weight: 4 });
  }
  if (q.serialNo?.trim()) {
    const qDigits = toEnglishDigits(q.serialNo).replace(/^0+/, '');
    const tDigits = toEnglishDigits(voter.serialNo).replace(/^0+/, '');
    const sc = qDigits && tDigits === qDigits ? 100 : fieldMatchScore(q.serialNo, voter.serialNo);
    checks.push({ score: sc, weight: 3 });
  }
  if (q.dob?.trim()) checks.push({ score: fieldMatchScore(q.dob, voter.dob), weight: 2 });
  if (q.address?.trim()) checks.push({ score: fieldMatchScore(q.address, `${voter.address} ${voter.village} ${voter.houseOrHolding}`), weight: 2 });

  if (checks.length === 0) return 100;
  // Require every specific field check to pass a reasonable floor if multiple fields given
  if (checks.some((c) => c.score < 50)) return 0;

  const weightSum = checks.reduce((s, c) => s + c.weight, 0);
  const weighted = checks.reduce((s, c) => s + c.score * c.weight, 0);
  return Math.round(weighted / weightSum);
}

export function buildHouseholdKey(
  houseOrHolding: string,
  address: string,
  village: string,
  wardNo: string,
  fatherOrHusband?: string
): string {
  const cleanHouse = bengaliPhoneticKey(houseOrHolding);
  const cleanAddr = bengaliPhoneticKey(address);
  const cleanVillage = bengaliPhoneticKey(village);
  const cleanWard = toEnglishDigits(wardNo).replace(/\D/g, '');
  if (cleanHouse) return `${cleanWard}-${cleanVillage}-h:${cleanHouse}`;
  if (cleanAddr) return `${cleanWard}-${cleanVillage}-a:${cleanAddr}`;
  if (fatherOrHusband) return `${cleanWard}-${cleanVillage}-f:${bengaliPhoneticKey(fatherOrHusband)}`;
  return `${cleanWard}-${cleanVillage || 'general'}`;
}

export function calculateAgeFromDob(dob: string): number | null {
  if (!dob) return null;
  const en = toEnglishDigits(dob);
  const match = en.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (!match) return null;
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const year = parseInt(match[3], 10);
  if (year < 1900 || year > new Date().getFullYear()) return null;
  const birth = new Date(year, month, day);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const mDiff = today.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : null;
}

export function formatRelativeDateBn(timestamp: number): string {
  const d = new Date(timestamp);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return toBengaliDigits(`${dd}/${mm}/${yyyy}`);
}

export function formatTimeBn(timestamp: number): string {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return toBengaliDigits(`${hh}:${mm}`);
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export { BN_DIGITS };
