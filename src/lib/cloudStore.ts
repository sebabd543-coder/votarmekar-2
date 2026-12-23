import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  CHIEF_ADMIN_EMAIL,
  db,
  emailToDocId,
  handleFirestoreError,
  OperationType,
} from './firebase';
import type {
  CandidateProfile,
  CenterStatus,
  CustomPosterTemplate,
  PollingCenter,
  PrintLogItem,
  SearchHistoryItem,
  VoterRecord,
} from '../types';

export type UserRole = 'chief-admin' | 'admin' | 'editor' | 'viewer' | 'none';

export interface AppSettingsData {
  isPublicAccessEnabled: boolean;
  isPublicSearchEnabled: boolean;
  publicSearchTitle: string;
  publicSearchNote: string;
  updatedBy: string;
}

export interface AllowedEmailEntry {
  id: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  note: string;
  addedBy: string;
  createdAtMs: number;
}

export interface PublicVoterEntry {
  id: string;
  centerId: string;
  centerName: string;
  serialNo: string;
  name: string;
  voterNo: string;
  fatherOrHusband: string;
  mother: string;
  dob: string;
  occupation: string;
  address: string;
  village: string;
  wardNo: string;
  unionOrMunicipality: string;
  upazila: string;
  district: string;
  gender: VoterRecord['gender'];
}

export const DEFAULT_APP_SETTINGS: AppSettingsData = {
  isPublicAccessEnabled: false, // Default strictly OFF ("পাবলিক অফ করে দিও")
  isPublicSearchEnabled: false,
  publicSearchTitle: 'চূড়ান্ত ভোটার তালিকা — পাবলিক সার্চ',
  publicSearchNote: 'নাম, পিতা-মাতার নাম বা ভোটার নম্বর দিয়ে আপনার ভোটকেন্দ্র ও ক্রমিক নম্বর খুঁজে নিন।',
  updatedBy: CHIEF_ADMIN_EMAIL,
};

function clip(val: unknown, max: number): string {
  return String(val ?? '').slice(0, max);
}

function tsToMs(val: unknown): number {
  if (val && typeof val === 'object' && 'toMillis' in val) {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number') return val;
  return Date.now();
}

// ============ ACCESS & SETTINGS ============
export async function fetchAppSettings(): Promise<AppSettingsData> {
  try {
    const snap = await Promise.race([
      getDoc(doc(db, 'settings', 'app')),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    if (!snap || !snap.exists()) return DEFAULT_APP_SETTINGS;
    const d = snap.data();
    return {
      isPublicAccessEnabled: Boolean(d.isPublicAccessEnabled),
      isPublicSearchEnabled: Boolean(d.isPublicSearchEnabled),
      publicSearchTitle: clip(d.publicSearchTitle || DEFAULT_APP_SETTINGS.publicSearchTitle, 160),
      publicSearchNote: clip(d.publicSearchNote ?? DEFAULT_APP_SETTINGS.publicSearchNote, 400),
      updatedBy: clip(d.updatedBy || CHIEF_ADMIN_EMAIL, 160),
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export async function saveAppSettings(
  settings: Omit<AppSettingsData, 'updatedBy'>,
  actorEmail: string
): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'app'), {
      isPublicAccessEnabled: Boolean(settings.isPublicAccessEnabled),
      isPublicSearchEnabled: Boolean(settings.isPublicSearchEnabled),
      publicSearchTitle: clip(settings.publicSearchTitle, 160),
      publicSearchNote: clip(settings.publicSearchNote, 400),
      updatedBy: clip(actorEmail, 160),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/app');
  }
}

export async function resolveUserRole(user: User | null): Promise<UserRole> {
  if (!user || !user.email) return 'none';
  if (!user.emailVerified) return 'none';
  const normalized = user.email.trim().toLowerCase();
  if (normalized === CHIEF_ADMIN_EMAIL) return 'chief-admin';
  try {
    const snap = await getDoc(doc(db, 'allowedEmails', emailToDocId(normalized)));
    if (!snap.exists()) return 'none';
    const role = snap.data().role;
    if (role === 'admin' || role === 'editor' || role === 'viewer') return role;
    return 'none';
  } catch {
    return 'none';
  }
}

export async function ensureChiefAdminSeeded(user: User): Promise<void> {
  if (!user.email || !user.emailVerified) return;
  if (user.email.trim().toLowerCase() !== CHIEF_ADMIN_EMAIL) return;

  try {
    const settingsRef = doc(db, 'settings', 'app');
    const settingsSnap = await getDoc(settingsRef);
    if (!settingsSnap.exists()) {
      await setDoc(settingsRef, {
        ...DEFAULT_APP_SETTINGS,
        updatedAt: serverTimestamp(),
        updatedBy: CHIEF_ADMIN_EMAIL,
      });
    }
    const adminRef = doc(db, 'allowedEmails', emailToDocId(CHIEF_ADMIN_EMAIL));
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        email: CHIEF_ADMIN_EMAIL,
        role: 'admin',
        note: 'প্রধান এডমিন (স্বয়ংক্রিয়)',
        addedBy: CHIEF_ADMIN_EMAIL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/app');
  }
}

export async function fetchAllowedEmails(): Promise<AllowedEmailEntry[]> {
  try {
    const q = query(collection(db, 'allowedEmails'), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          email: String(data.email || ''),
          role: (data.role as AllowedEmailEntry['role']) || 'viewer',
          note: String(data.note || ''),
          addedBy: String(data.addedBy || ''),
          createdAtMs: tsToMs(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'allowedEmails');
  }
}

export async function addAllowedEmail(
  email: string,
  role: 'admin' | 'editor' | 'viewer',
  note: string,
  addedBy: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const id = emailToDocId(cleanEmail);
  try {
    const ref = doc(db, 'allowedEmails', id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        role,
        note: clip(note, 200),
        addedBy: clip(addedBy, 160),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email: clip(cleanEmail, 160),
        role,
        note: clip(note, 200),
        addedBy: clip(addedBy, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `allowedEmails/${id}`);
  }
}

export async function deleteAllowedEmail(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'allowedEmails', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `allowedEmails/${id}`);
  }
}

// ============ DATA LOADERS ============
export async function loadCloudWorkspace(userId: string) {
  try {
    const [centersSnap, votersSnap, candsSnap, postersSnap, logsSnap, histSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'centers'), limit(200))),
        getDocs(query(collection(db, 'voters'), limit(2500))),
        getDocs(query(collection(db, 'candidates'), limit(100))),
        getDocs(query(collection(db, 'posters'), limit(50))),
        getDocs(query(collection(db, 'printLogs'), limit(100))),
        getDocs(
          query(
            collection(db, 'searchHistory'),
            where('ownerId', '==', userId),
            limit(50)
          )
        ),
      ]);

    const centers: PollingCenter[] = centersSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: String(x.name || ''),
          district: String(x.district || ''),
          upazila: String(x.upazila || ''),
          unionOrMunicipality: String(x.unionOrMunicipality || ''),
          wardNo: String(x.wardNo || ''),
          voterArea: String(x.voterArea || ''),
          village: String(x.village || ''),
          publishDate: String(x.publishDate || ''),
          listGender: (x.listGender as PollingCenter['listGender']) || 'অজানা',
          status: (x.status as CenterStatus) || 'usable',
          notes: String(x.notes || ''),
          createdAt: tsToMs(x.createdAt),
          updatedAt: tsToMs(x.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);

    const voters: VoterRecord[] = votersSnap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        centerId: String(x.centerId || ''),
        serialNo: String(x.serialNo || ''),
        name: String(x.name || ''),
        voterNo: String(x.voterNo || ''),
        fatherOrHusband: String(x.fatherOrHusband || ''),
        mother: String(x.mother || ''),
        occupation: String(x.occupation || ''),
        dob: String(x.dob || ''),
        address: String(x.address || ''),
        houseOrHolding: String(x.houseOrHolding || ''),
        village: String(x.village || ''),
        wardNo: String(x.wardNo || ''),
        unionOrMunicipality: String(x.unionOrMunicipality || ''),
        upazila: String(x.upazila || ''),
        district: String(x.district || ''),
        gender: (x.gender as VoterRecord['gender']) || 'অজানা',
        confidence: typeof x.confidence === 'number' ? x.confidence : 1,
        uncertainFields: Array.isArray(x.uncertainFields) ? x.uncertainFields.map(String) : [],
        rawNote: String(x.rawNote || ''),
        isBookmarked: Boolean(x.isBookmarked),
        isSupporter: Boolean(x.isSupporter),
        hasVoted: Boolean(x.hasVoted),
        householdKey: String(x.householdKey || ''),
        sourcePage: typeof x.sourcePage === 'number' ? x.sourcePage : undefined,
        createdAt: tsToMs(x.createdAt),
      };
    });

    const candidates: CandidateProfile[] = candsSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: String(x.name || ''),
          designation: String(x.designation || ''),
          electionTitle: String(x.electionTitle || ''),
          areaLabel: String(x.areaLabel || ''),
          symbolId: String(x.symbolId || 'rooster'),
          symbolName: String(x.symbolName || ''),
          customSymbolDataUrl: x.customSymbolDataUrl ? String(x.customSymbolDataUrl) : undefined,
          photoDataUrl: x.photoDataUrl ? String(x.photoDataUrl) : undefined,
          slogan: String(x.slogan || ''),
          phone: String(x.phone || ''),
          defaultDesignId: (x.defaultDesignId as CandidateProfile['defaultDesignId']) || 'emerald-wave',
          defaultThemeId: (x.defaultThemeId as CandidateProfile['defaultThemeId']) || 'emerald',
          createdAt: tsToMs(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    const posters: CustomPosterTemplate[] = postersSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: String(x.name || ''),
          orientation: (x.orientation as CustomPosterTemplate['orientation']) || 'landscape',
          bgDataUrl: String(x.bgDataUrl || ''),
          boxX: typeof x.boxX === 'number' ? x.boxX : 6,
          boxY: typeof x.boxY === 'number' ? x.boxY : 32,
          boxWidth: typeof x.boxWidth === 'number' ? x.boxWidth : 62,
          boxHeight: typeof x.boxHeight === 'number' ? x.boxHeight : 54,
          fontSize: typeof x.fontSize === 'number' ? x.fontSize : 12,
          textColor: String(x.textColor || '#0f172a'),
          bgColor: String(x.bgColor || '#ffffff'),
          bgOpacity: typeof x.bgOpacity === 'number' ? x.bgOpacity : 0.92,
          borderRadius: typeof x.borderRadius === 'number' ? x.borderRadius : 8,
          showCenterLine: x.showCenterLine !== false,
          createdAt: tsToMs(x.createdAt),
        };
      })
      .sort((a, b) => b.createdAt - a.createdAt);

    const printLogs: PrintLogItem[] = logsSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          centerId: String(x.centerId || ''),
          centerName: String(x.centerName || ''),
          candidateName: String(x.candidateName || ''),
          designName: String(x.designName || ''),
          genderFilter: String(x.genderFilter || ''),
          slipsPerPage: typeof x.slipsPerPage === 'number' ? x.slipsPerPage : 1,
          voterCount: typeof x.voterCount === 'number' ? x.voterCount : 0,
          mode: (x.mode as PrintLogItem['mode']) || 'a4-print',
          timestamp: tsToMs(x.timestamp),
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);

    const searchHistory: SearchHistoryItem[] = histSnap.docs
      .map((d) => {
        const x = d.data();
        return {
          id: d.id,
          query: String(x.query || ''),
          filtersSummary: String(x.filtersSummary || ''),
          resultCount: typeof x.resultCount === 'number' ? x.resultCount : 0,
          timestamp: tsToMs(x.timestamp),
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);

    return { centers, voters, candidates, posters, printLogs, searchHistory };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'workspace');
  }
}

export async function fetchPublicVotersList(): Promise<PublicVoterEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'publicVoters'), limit(1000)));
    return snap.docs.map((d) => {
      const x = d.data();
      return {
        id: d.id,
        centerId: String(x.centerId || ''),
        centerName: String(x.centerName || ''),
        serialNo: String(x.serialNo || ''),
        name: String(x.name || ''),
        voterNo: String(x.voterNo || ''),
        fatherOrHusband: String(x.fatherOrHusband || ''),
        mother: String(x.mother || ''),
        dob: String(x.dob || ''),
        occupation: String(x.occupation || ''),
        address: String(x.address || ''),
        village: String(x.village || ''),
        wardNo: String(x.wardNo || ''),
        unionOrMunicipality: String(x.unionOrMunicipality || ''),
        upazila: String(x.upazila || ''),
        district: String(x.district || ''),
        gender: (x.gender as VoterRecord['gender']) || 'অজানা',
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'publicVoters');
  }
}

// ============ CLOUD WRITERS ============
export async function saveCenterCloud(center: PollingCenter, ownerId: string, isNew: boolean) {
  const ref = doc(db, 'centers', center.id);
  try {
    if (isNew) {
      await setDoc(ref, {
        name: clip(center.name, 240),
        district: clip(center.district, 100),
        upazila: clip(center.upazila, 100),
        unionOrMunicipality: clip(center.unionOrMunicipality, 120),
        wardNo: clip(center.wardNo, 40),
        voterArea: clip(center.voterArea, 160),
        village: clip(center.village, 160),
        publishDate: clip(center.publishDate, 60),
        listGender: center.listGender,
        status: center.status,
        notes: clip(center.notes, 400),
        ownerId: clip(ownerId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: clip(center.name, 240),
        district: clip(center.district, 100),
        upazila: clip(center.upazila, 100),
        unionOrMunicipality: clip(center.unionOrMunicipality, 120),
        wardNo: clip(center.wardNo, 40),
        voterArea: clip(center.voterArea, 160),
        village: clip(center.village, 160),
        publishDate: clip(center.publishDate, 60),
        listGender: center.listGender,
        status: center.status,
        notes: clip(center.notes, 400),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `centers/${center.id}`);
  }
}

export async function saveCenterAndVotersCloud(
  center: PollingCenter,
  voters: VoterRecord[],
  ownerId: string,
  isNewCenter: boolean
) {
  const CHUNK = 180; // 2 docs per voter (voters + publicVoters) stays well below 500 batch limit
  try {
    for (let i = 0; i < Math.max(1, voters.length); i += CHUNK) {
      const batch = writeBatch(db);
      if (i === 0) {
        const cRef = doc(db, 'centers', center.id);
        if (isNewCenter) {
          batch.set(cRef, {
            name: clip(center.name, 240),
            district: clip(center.district, 100),
            upazila: clip(center.upazila, 100),
            unionOrMunicipality: clip(center.unionOrMunicipality, 120),
            wardNo: clip(center.wardNo, 40),
            voterArea: clip(center.voterArea, 160),
            village: clip(center.village, 160),
            publishDate: clip(center.publishDate, 60),
            listGender: center.listGender,
            status: center.status,
            notes: clip(center.notes, 400),
            ownerId: clip(ownerId, 128),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(cRef, { updatedAt: serverTimestamp() });
        }
      }

      const slice = voters.slice(i, i + CHUNK);
      for (const v of slice) {
        batch.set(doc(db, 'voters', v.id), {
          centerId: center.id,
          serialNo: clip(v.serialNo, 40),
          name: clip(v.name || 'অজ্ঞাত', 200),
          voterNo: clip(v.voterNo, 60),
          fatherOrHusband: clip(v.fatherOrHusband, 200),
          mother: clip(v.mother, 200),
          occupation: clip(v.occupation, 100),
          dob: clip(v.dob, 40),
          address: clip(v.address, 400),
          houseOrHolding: clip(v.houseOrHolding, 120),
          village: clip(v.village, 160),
          wardNo: clip(v.wardNo, 40),
          unionOrMunicipality: clip(v.unionOrMunicipality, 120),
          upazila: clip(v.upazila, 100),
          district: clip(v.district, 100),
          gender: v.gender,
          confidence: v.confidence,
          uncertainFields: (v.uncertainFields || []).slice(0, 12),
          rawNote: clip(v.rawNote, 300),
          isBookmarked: Boolean(v.isBookmarked),
          isSupporter: Boolean(v.isSupporter),
          hasVoted: Boolean(v.hasVoted),
          householdKey: clip(v.householdKey, 260),
          sourcePage: v.sourcePage ?? 1,
          ownerId: clip(ownerId, 128),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'publicVoters', v.id), {
          centerId: center.id,
          centerName: clip(center.name, 240),
          serialNo: clip(v.serialNo, 40),
          name: clip(v.name || 'অজ্ঞাত', 200),
          voterNo: clip(v.voterNo, 60),
          fatherOrHusband: clip(v.fatherOrHusband, 200),
          mother: clip(v.mother, 200),
          dob: clip(v.dob, 40),
          occupation: clip(v.occupation, 100),
          address: clip(v.address, 400),
          village: clip(v.village, 160),
          wardNo: clip(v.wardNo, 40),
          unionOrMunicipality: clip(v.unionOrMunicipality, 120),
          upazila: clip(v.upazila, 100),
          district: clip(v.district, 100),
          gender: v.gender,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'voters');
  }
}

export async function updateVoterFlagsCloud(
  voterId: string,
  patch: Partial<Pick<VoterRecord, 'isBookmarked' | 'isSupporter' | 'hasVoted'>>
) {
  try {
    await updateDoc(doc(db, 'voters', voterId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `voters/${voterId}`);
  }
}

export async function markHouseholdCloud(voterIds: string[], isSupporter: boolean) {
  try {
    for (let i = 0; i < voterIds.length; i += 400) {
      const batch = writeBatch(db);
      for (const id of voterIds.slice(i, i + 400)) {
        batch.update(doc(db, 'voters', id), { isSupporter, updatedAt: serverTimestamp() });
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'voters');
  }
}

export async function deleteVoterCloud(voterId: string) {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'voters', voterId));
    batch.delete(doc(db, 'publicVoters', voterId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `voters/${voterId}`);
  }
}

export async function deleteCenterAndVotersCloud(centerId: string) {
  try {
    const snap = await getDocs(
      query(collection(db, 'voters'), where('centerId', '==', centerId), limit(2500))
    );
    const ids = snap.docs.map((d) => d.id);
    for (let i = 0; i < ids.length; i += 200) {
      const batch = writeBatch(db);
      for (const id of ids.slice(i, i + 200)) {
        batch.delete(doc(db, 'voters', id));
        batch.delete(doc(db, 'publicVoters', id));
      }
      await batch.commit();
    }
    await deleteDoc(doc(db, 'centers', centerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `centers/${centerId}`);
  }
}

/**
 * Deletes ALL voter lists (`voters`, `publicVoters`, and `centers`) in Firestore.
 * Strictly protected by firestore.rules (only Chief Admin / Admin).
 */
export async function deleteAllVoterListsCloud(
  onProgress?: (deletedCount: number) => void
): Promise<number> {
  let totalDeleted = 0;
  const wipeCollection = async (colName: 'voters' | 'publicVoters' | 'centers') => {
    // Delete in batches of 400 until empty
    while (true) {
      const snap = await getDocs(query(collection(db, colName), limit(400)));
      if (snap.empty) break;
      const batch = writeBatch(db);
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      totalDeleted += snap.size;
      onProgress?.(totalDeleted);
    }
  };
  try {
    await wipeCollection('voters');
    await wipeCollection('publicVoters');
    await wipeCollection('centers');
    return totalDeleted;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'voters');
  }
}

export async function saveCandidateCloud(
  candidate: CandidateProfile,
  ownerId: string,
  isNew: boolean
) {
  const ref = doc(db, 'candidates', candidate.id);
  const safePhoto =
    candidate.photoDataUrl && candidate.photoDataUrl.length <= 255000
      ? candidate.photoDataUrl
      : '';
  const safeSym =
    candidate.customSymbolDataUrl && candidate.customSymbolDataUrl.length <= 255000
      ? candidate.customSymbolDataUrl
      : '';
  try {
    const payload = {
      name: clip(candidate.name, 180),
      designation: clip(candidate.designation, 160),
      electionTitle: clip(candidate.electionTitle, 200),
      areaLabel: clip(candidate.areaLabel, 200),
      symbolId: clip(candidate.symbolId, 60),
      symbolName: clip(candidate.symbolName, 100),
      ...(safeSym ? { customSymbolDataUrl: safeSym } : {}),
      ...(safePhoto ? { photoDataUrl: safePhoto } : {}),
      slogan: clip(candidate.slogan, 300),
      phone: clip(candidate.phone, 40),
      defaultDesignId: clip(candidate.defaultDesignId, 60),
      defaultThemeId: clip(candidate.defaultThemeId, 40),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        ownerId: clip(ownerId, 128),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `candidates/${candidate.id}`);
  }
}

export async function deleteCandidateCloud(id: string) {
  try {
    await deleteDoc(doc(db, 'candidates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `candidates/${id}`);
  }
}

export async function savePosterCloud(poster: CustomPosterTemplate, ownerId: string) {
  if (poster.bgDataUrl.length > 445000) {
    throw new Error('পোস্টারের ছবির সাইজ বড়। অনুগ্রহ করে ছোট/কমপ্রেসড ছবি ব্যবহার করুন।');
  }
  try {
    await setDoc(doc(db, 'posters', poster.id), {
      name: clip(poster.name, 160),
      orientation: poster.orientation,
      bgDataUrl: poster.bgDataUrl,
      boxX: poster.boxX,
      boxY: poster.boxY,
      boxWidth: poster.boxWidth,
      boxHeight: poster.boxHeight,
      fontSize: poster.fontSize,
      textColor: clip(poster.textColor, 30),
      bgColor: clip(poster.bgColor, 30),
      bgOpacity: poster.bgOpacity,
      borderRadius: poster.borderRadius,
      showCenterLine: Boolean(poster.showCenterLine),
      ownerId: clip(ownerId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `posters/${poster.id}`);
  }
}

export async function deletePosterCloud(id: string) {
  try {
    await deleteDoc(doc(db, 'posters', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posters/${id}`);
  }
}

export async function savePrintLogCloud(entry: PrintLogItem, ownerId: string) {
  try {
    await setDoc(doc(db, 'printLogs', entry.id), {
      centerId: clip(entry.centerId, 128),
      centerName: clip(entry.centerName, 240),
      candidateName: clip(entry.candidateName, 180),
      designName: clip(entry.designName, 120),
      genderFilter: clip(entry.genderFilter, 40),
      slipsPerPage: entry.slipsPerPage,
      voterCount: entry.voterCount,
      mode: entry.mode,
      ownerId: clip(ownerId, 128),
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `printLogs/${entry.id}`);
  }
}

export async function saveSearchHistoryCloud(entry: SearchHistoryItem, ownerId: string) {
  try {
    await setDoc(doc(db, 'searchHistory', entry.id), {
      query: clip(entry.query, 240),
      filtersSummary: clip(entry.filtersSummary, 400),
      resultCount: entry.resultCount,
      ownerId: clip(ownerId, 128),
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `searchHistory/${entry.id}`);
  }
}
