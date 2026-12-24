import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  Building2,
  Calculator,
  Database,
  FileBarChart2,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  Plus,
  Printer,
  ScanText,
  Search,
  ShieldCheck,
  UserPlus,
  Vote,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  CenterStatus,
  ColorThemeId,
  CustomPosterTemplate,
  PollingCenter,
  PrintLogItem,
  SearchHistoryItem,
  SlipDesignId,
  ViewId,
  VoterRecord,
} from './types';
import {
  clearStore,
  deleteRecord,
  deleteVotersByCenter,
  loadAllAppData,
  putManyRecords,
  putRecord,
} from './lib/db';
import { auth, testConnection } from './lib/firebase';
import {
  DEFAULT_APP_SETTINGS,
  deleteCandidateCloud,
  deleteCenterAndVotersCloud,
  deletePosterCloud,
  deleteVoterCloud,
  ensureChiefAdminSeeded,
  fetchAppSettings,
  loadCloudWorkspace,
  markHouseholdCloud,
  resolveUserRole,
  saveCandidateCloud,
  saveCenterAndVotersCloud,
  saveCenterCloud,
  savePosterCloud,
  savePrintLogCloud,
  saveSearchHistoryCloud,
  updateVoterFlagsCloud,
  type AppSettingsData,
  type UserRole,
} from './lib/cloudStore';
import { formatBnNumber, generateId } from './lib/bengali';
import { getSlipDesign, PREVIEW_ONLY_SAMPLE_CANDIDATE } from './lib/slipDesigns';
import { ElectionSymbolBadge } from './lib/symbols';
import { OcrStudioView } from './components/OcrStudioView';
import { SearchView } from './components/SearchView';
import {
  BatchPrintView,
  CustomPosterEditorView,
  DesignGalleryView,
} from './components/SlipDesignerView';
import {
  BackupImportView,
  DashboardView,
  ReportsConverterView,
  SlipManagementView,
  VoterCounterView,
} from './components/ManagementViews';
import { SlipPreviewModal } from './components/SlipPreviewModal';
import { CandidateModal, CenterModal } from './components/CandidateCenterModal';
import { AuthGateView } from './components/AuthGateView';
import { PublicSearchView } from './components/PublicSearchView';
import { AdminSettingsView } from './components/AdminSettingsView';

const NAV_ITEMS: Array<{
  id: ViewId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড', icon: LayoutDashboard },
  { id: 'search', label: 'ভোটার ও স্মার্ট সার্চ', icon: Search },
  { id: 'ocr', label: 'PDF / OCR স্টুডিও', icon: ScanText },
  { id: 'designs', label: '১৬টি লাইভ ডিজাইন', icon: LayoutGrid },
  { id: 'poster', label: 'কাস্টম পোস্টার এডিটর', icon: ImageIcon },
  { id: 'print', label: 'A4 প্রিন্ট ও PDF', icon: Printer },
  { id: 'management', label: 'স্লিপ ম্যানেজমেন্ট', icon: Building2 },
  { id: 'counter', label: 'ভোটার কাউন্টার', icon: Calculator },
  { id: 'reports', label: 'রিপোর্ট ও কনভার্টার', icon: FileBarChart2 },
  { id: 'backup', label: 'ইমপোর্ট / এক্সপোর্ট', icon: Database },
  { id: 'admin', label: 'এডমিন ও নিরাপত্তা', icon: ShieldCheck },
];

export default function App() {
  // Firebase Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole>('none');
  const [settings, setSettings] = useState<AppSettingsData>(DEFAULT_APP_SETTINGS);
  const [publicSearchMode, setPublicSearchMode] = useState(false);
  const [localMode, setLocalMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vsm_local_mode') === '1';
    } catch {
      return false;
    }
  });
  const [dataLoading, setDataLoading] = useState(false);

  const [activeView, setActiveView] = useState<ViewId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [centers, setCenters] = useState<PollingCenter[]>([]);
  const [voters, setVoters] = useState<VoterRecord[]>([]);
  const [candidates, setCandidates] = useState<CandidateProfile[]>([]);
  const [posters, setPosters] = useState<CustomPosterTemplate[]>([]);
  const [printLogs, setPrintLogs] = useState<PrintLogItem[]>([]);
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>([]);

  const [activeCandidateId, setActiveCandidateId] = useState<string>('');
  const [selectedDesignId, setSelectedDesignId] = useState<SlipDesignId>('emerald-wave');
  const [selectedThemeId, setSelectedThemeId] = useState<ColorThemeId>('emerald');

  const [previewVoter, setPreviewVoter] = useState<VoterRecord | null>(null);
  const [candidateModalOpen, setCandidateModalOpen] = useState(false);
  const [editingCandidate, setEditingCandidate] = useState<CandidateProfile | null>(null);
  const [centerModalOpen, setCenterModalOpen] = useState(false);
  const [editingCenter, setEditingCenter] = useState<PollingCenter | null>(null);

  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(
    null
  );

  const notify = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ msg, type });
    setTimeout(() => {
      setToast((cur) => (cur?.msg === msg ? null : cur));
    }, 4500);
  }, []);

  const canAccessWorkspace = role !== 'none' || localMode;
  const canEditCloud = !localMode && (role === 'chief-admin' || role === 'admin' || role === 'editor');
  const isAdmin = role === 'chief-admin' || role === 'admin';

  // Boot connection check & auth listener
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      try {
        const fetchedSettings = await fetchAppSettings();
        setSettings(fetchedSettings);

        if (nextUser) {
          const resolved = await resolveUserRole(nextUser);
          setRole(resolved);
          if (resolved === 'chief-admin') {
            await ensureChiefAdminSeeded(nextUser);
          }
          // If user is authorized, close public search screen and open workspace
          if (resolved !== 'none') {
            setPublicSearchMode(false);
          }
        } else {
          setRole('none');
          setCenters([]);
          setVoters([]);
          setCandidates([]);
          setPosters([]);
          setPrintLogs([]);
          setSearchHistory([]);
        }
      } catch (err) {
        console.error('Auth init error:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const reloadData = useCallback(async () => {
    setDataLoading(true);
    try {
      if (!localMode && user && canAccessWorkspace) {
        const cloud = await loadCloudWorkspace(user.uid);
        setCenters(cloud.centers);
        setVoters(cloud.voters);
        setCandidates(cloud.candidates);
        setPosters(cloud.posters);
        setPrintLogs(cloud.printLogs);
        setSearchHistory(cloud.searchHistory);
        if (cloud.candidates.length > 0 && !activeCandidateId) {
          setActiveCandidateId(cloud.candidates[0].id);
          setSelectedDesignId(cloud.candidates[0].defaultDesignId || 'emerald-wave');
          setSelectedThemeId(cloud.candidates[0].defaultThemeId || 'emerald');
        }
      } else {
        const local = await loadAllAppData();
        setCenters(local.centers);
        setVoters(local.voters);
        setCandidates(local.candidates);
        setPosters(local.posters);
        setPrintLogs(local.printLogs);
        setSearchHistory(local.searchHistory);
      }
    } catch (err) {
      console.error('Workspace load error:', err);
      notify('ফায়ারবেস থেকে ডেটা লোড করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setDataLoading(false);
    }
  }, [localMode, user, canAccessWorkspace, activeCandidateId, notify]);

  useEffect(() => {
    if (!authReady) return;
    if (localMode || (user && canAccessWorkspace)) {
      reloadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, localMode, user?.uid, canAccessWorkspace]);

  const activeCandidate = useMemo(
    () => candidates.find((c) => c.id === activeCandidateId) || candidates[0] || null,
    [candidates, activeCandidateId]
  );

  const centerMap = useMemo(() => {
    const m = new Map<string, PollingCenter>();
    centers.forEach((c) => m.set(c.id, c));
    return m;
  }, [centers]);

  // ========== MUTATION HANDLERS (Firestore + IndexedDB Mirror) ==========
  const handleSaveCandidate = async (candidate: CandidateProfile) => {
    const isNew = !candidates.some((c) => c.id === candidate.id);
    if (user && canEditCloud) {
      await saveCandidateCloud(candidate, user.uid, isNew);
    }
    await putRecord('candidates', candidate);
    setCandidates((prev) =>
      isNew ? [candidate, ...prev] : prev.map((c) => (c.id === candidate.id ? candidate : c))
    );
    setActiveCandidateId(candidate.id);
    setSelectedDesignId(candidate.defaultDesignId);
    setSelectedThemeId(candidate.defaultThemeId);
    notify(`প্রার্থী "${candidate.name}" সংরক্ষিত হয়েছে।`, 'success');
  };

  const handleDeleteCandidate = async (id: string) => {
    if (user && isAdmin) {
      await deleteCandidateCloud(id);
    }
    await deleteRecord('candidates', id);
    setCandidates((prev) => prev.filter((c) => c.id !== id));
    if (activeCandidateId === id) setActiveCandidateId('');
    notify('প্রার্থী মুছে ফেলা হয়েছে।', 'info');
  };

  const handleSaveCenter = async (center: PollingCenter) => {
    const isNew = !centers.some((c) => c.id === center.id);
    if (user && canEditCloud) {
      await saveCenterCloud(center, user.uid, isNew);
    }
    await putRecord('centers', center);
    setCenters((prev) =>
      isNew ? [center, ...prev] : prev.map((c) => (c.id === center.id ? center : c))
    );
    notify(`ভোটকেন্দ্র "${center.name}" সংরক্ষিত হয়েছে।`, 'success');
  };

  const handleChangeCenterStatus = async (id: string, status: CenterStatus) => {
    const target = centers.find((c) => c.id === id);
    if (!target) return;
    const updated = { ...target, status, updatedAt: Date.now() };
    if (user && canEditCloud) {
      await saveCenterCloud(updated, user.uid, false);
    }
    await putRecord('centers', updated);
    setCenters((prev) => prev.map((c) => (c.id === id ? updated : c)));
  };

  const handleDeleteCenter = async (id: string) => {
    if (!isAdmin && user) {
      notify('শুধুমাত্র এডমিন ভোটকেন্দ্র মুছে ফেলতে পারবেন।', 'error');
      return;
    }
    if (user && isAdmin) {
      await deleteCenterAndVotersCloud(id);
    }
    await deleteVotersByCenter(id);
    await deleteRecord('centers', id);
    setCenters((prev) => prev.filter((c) => c.id !== id));
    setVoters((prev) => prev.filter((v) => v.centerId !== id));
    notify('ভোটকেন্দ্র ও এর ভোটার তালিকা মুছে ফেলা হয়েছে।', 'info');
  };

  const handleSaveVotersToCenter = async (
    center: PollingCenter,
    newVoters: VoterRecord[],
    isNewCenter: boolean
  ) => {
    if (user && canEditCloud) {
      await saveCenterAndVotersCloud(center, newVoters, user.uid, isNewCenter);
    }
    await putRecord('centers', center);
    await putManyRecords('voters', newVoters);
    setCenters((prev) =>
      isNewCenter ? [center, ...prev] : prev.map((c) => (c.id === center.id ? center : c))
    );
    setVoters((prev) => [...prev, ...newVoters]);
  };

  const handleToggleBookmark = async (voterId: string) => {
    const target = voters.find((v) => v.id === voterId);
    if (!target) return;
    const updated = { ...target, isBookmarked: !target.isBookmarked };
    if (user && canEditCloud) {
      await updateVoterFlagsCloud(voterId, { isBookmarked: updated.isBookmarked });
    }
    await putRecord('voters', updated);
    setVoters((prev) => prev.map((v) => (v.id === voterId ? updated : v)));
  };

  const handleToggleSupporter = async (voterId: string) => {
    const target = voters.find((v) => v.id === voterId);
    if (!target) return;
    const updated = { ...target, isSupporter: !target.isSupporter };
    if (user && canEditCloud) {
      await updateVoterFlagsCloud(voterId, { isSupporter: updated.isSupporter });
    }
    await putRecord('voters', updated);
    setVoters((prev) => prev.map((v) => (v.id === voterId ? updated : v)));
  };

  const handleMarkHouseholdSupporter = async (householdKey: string, isSupporter: boolean) => {
    const affected = voters
      .filter((v) => (v.householdKey || v.address || v.village || 'অন্যান্য') === householdKey)
      .map((v) => ({ ...v, isSupporter }));
    if (user && canEditCloud) {
      await markHouseholdCloud(
        affected.map((a) => a.id),
        isSupporter
      );
    }
    await putManyRecords('voters', affected);
    const affectedMap = new Map(affected.map((a) => [a.id, a]));
    setVoters((prev) => prev.map((v) => affectedMap.get(v.id) || v));
    notify(
      isSupporter
        ? `পুরো পরিবারের ${formatBnNumber(affected.length)} জনকে সমর্থক চিহ্নিত করা হয়েছে।`
        : 'পরিবারের সমর্থক চিহ্ন সরানো হয়েছে।',
      'success'
    );
  };

  const handleToggleVoted = async (voterId: string) => {
    const target = voters.find((v) => v.id === voterId);
    if (!target) return;
    const updated = { ...target, hasVoted: !target.hasVoted };
    if (user && canEditCloud) {
      await updateVoterFlagsCloud(voterId, { hasVoted: updated.hasVoted });
    }
    await putRecord('voters', updated);
    setVoters((prev) => prev.map((v) => (v.id === voterId ? updated : v)));
  };

  const handleAddManualVoter = async (voter: VoterRecord) => {
    const existingCenter = centers.find((c) => c.id === voter.centerId);
    const targetCenter: PollingCenter = existingCenter || {
      id: voter.centerId && voter.centerId !== 'manual' ? voter.centerId : generateId('ctr'),
      name: 'সাধারণ ভোটকেন্দ্র',
      district: voter.district,
      upazila: voter.upazila,
      unionOrMunicipality: voter.unionOrMunicipality,
      wardNo: voter.wardNo,
      voterArea: voter.village,
      village: voter.village,
      publishDate: '',
      listGender: 'মিশ্র',
      status: 'usable',
      notes: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const finalVoter = { ...voter, centerId: targetCenter.id };
    if (user && canEditCloud) {
      await saveCenterAndVotersCloud(targetCenter, [finalVoter], user.uid, !existingCenter);
    }
    if (!existingCenter) {
      await putRecord('centers', targetCenter);
      setCenters((prev) => [targetCenter, ...prev]);
    }
    await putRecord('voters', finalVoter);
    setVoters((prev) => [finalVoter, ...prev]);
  };

  const handleDeleteVoter = async (voterId: string) => {
    if (!isAdmin && user) {
      notify('শুধুমাত্র এডমিন ভোটার মুছে ফেলতে পারবেন।', 'error');
      return;
    }
    if (user && isAdmin) {
      await deleteVoterCloud(voterId);
    }
    await deleteRecord('voters', voterId);
    setVoters((prev) => prev.filter((v) => v.id !== voterId));
  };

  const handleLogSearch = async (query: string, filtersSummary: string, resultCount: number) => {
    const entry: SearchHistoryItem = {
      id: generateId('srch'),
      query,
      filtersSummary,
      resultCount,
      timestamp: Date.now(),
    };
    if (user) {
      await saveSearchHistoryCloud(entry, user.uid);
    }
    await putRecord('searchHistory', entry);
    setSearchHistory((prev) => [entry, ...prev].slice(0, 50));
  };

  const handleLogPrint = async (info: {
    centerId: string;
    centerName: string;
    voterCount: number;
    slipsPerPage: number;
    genderFilter: string;
    mode?: PrintLogItem['mode'];
  }) => {
    const entry: PrintLogItem = {
      id: generateId('prt'),
      centerId: info.centerId,
      centerName: info.centerName,
      candidateName: activeCandidate?.name || 'সাধারণ প্রিন্ট',
      designName: getSlipDesign(selectedDesignId).name,
      genderFilter: info.genderFilter,
      slipsPerPage: info.slipsPerPage,
      voterCount: info.voterCount,
      mode: info.mode || 'a4-print',
      timestamp: Date.now(),
    };
    if (user && canEditCloud) {
      await savePrintLogCloud(entry, user.uid);
    }
    await putRecord('printLogs', entry);
    setPrintLogs((prev) => [entry, ...prev].slice(0, 100));
  };

  const handleSavePoster = async (poster: CustomPosterTemplate) => {
    if (user && canEditCloud) {
      await savePosterCloud(poster, user.uid);
    }
    await putRecord('posters', poster);
    setPosters((prev) => [poster, ...prev]);
  };

  const handleDeletePoster = async (id: string) => {
    if (user && isAdmin) {
      await deletePosterCloud(id);
    }
    await deleteRecord('posters', id);
    setPosters((prev) => prev.filter((p) => p.id !== id));
  };

  const handleAllVotersDeleted = async () => {
    await Promise.all([clearStore('voters'), clearStore('centers')]);
    setVoters([]);
    setCenters([]);
  };

  const handleEnterLocalMode = () => {
    try {
      localStorage.setItem('vsm_local_mode', '1');
    } catch {
      // ignore storage errors
    }
    setLocalMode(true);
    setPublicSearchMode(false);
    setActiveView('dashboard');
    notify('অফলাইন / লোকাল মোড চালু হয়েছে (সব তথ্য ব্রাউজারের IndexedDB-তে সেভ হবে)।', 'success');
  };

  const handleExitLocalMode = () => {
    try {
      localStorage.removeItem('vsm_local_mode');
    } catch {
      // ignore storage errors
    }
    setLocalMode(false);
    setActiveView('dashboard');
  };

  const handleSignOut = async () => {
    if (localMode) {
      handleExitLocalMode();
      return;
    }
    await signOut(auth);
    setPublicSearchMode(false);
    setActiveView('dashboard');
  };

  // Loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#06241c] text-white flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <p className="text-sm text-emerald-100">ফায়ারবেস ও নিরাপত্তা যাচাই হচ্ছে...</p>
      </div>
    );
  }

  // Dedicated Public Search View (when toggled on by Admin)
  if (publicSearchMode && settings.isPublicSearchEnabled) {
    return (
      <>
        <PublicSearchView
          settings={settings}
          isLoggedIn={Boolean(user && canAccessWorkspace)}
          onBackToLogin={() => setPublicSearchMode(false)}
          onNotify={notify}
        />
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-lg bg-emerald-900 text-white">
            {toast.msg}
          </div>
        )}
      </>
    );
  }

  // Private Auth Gate (DEFAULT: isPublicAccessEnabled === false)
  if (!settings.isPublicAccessEnabled && !canAccessWorkspace) {
    return (
      <>
        <AuthGateView
          user={user}
          isPublicSearchEnabled={settings.isPublicSearchEnabled}
          publicSearchTitle={settings.publicSearchTitle}
          onOpenPublicSearch={() => setPublicSearchMode(true)}
          onEnterLocalMode={handleEnterLocalMode}
          onNotify={notify}
        />
        {toast && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-lg border ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                  ? 'bg-red-700 text-white border-red-600'
                  : 'bg-slate-900 text-white border-slate-700'
            }`}
          >
            {toast.msg}
          </div>
        )}
      </>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.id === activeView) || NAV_ITEMS[0];

  const handleSelectNav = (id: ViewId) => {
    setActiveView(id);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Dark Emerald Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[256px] bg-[#06241c] text-slate-100 flex flex-col border-r border-emerald-950 transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-4 py-4 border-b border-emerald-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center shrink-0">
              <Vote className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold leading-tight truncate">
                ভোটার ই-স্লিপ প্রো
              </div>
              <div className="text-[10.5px] text-emerald-300/90 truncate">
                {localMode ? 'অফলাইন লোকাল মোড (IndexedDB)' : 'ফায়ারবেস ক্লাউড সংযুক্ত'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 rounded hover:bg-emerald-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active candidate switcher */}
        <div className="p-3 border-b border-emerald-900/60 space-y-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 overflow-hidden">
              {activeCandidate?.photoDataUrl ? (
                <img
                  src={activeCandidate.photoDataUrl}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                activeCandidate?.name?.[0] || 'প'
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate">
                {activeCandidate?.name || 'প্রার্থী নির্ধারিত নয়'}
              </div>
              <div className="text-[10.5px] text-emerald-300/80 truncate">
                {activeCandidate?.symbolName || 'নতুন প্রার্থী যোগ করুন'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={activeCandidateId}
              onChange={(e) => {
                const id = e.target.value;
                setActiveCandidateId(id);
                const found = candidates.find((c) => c.id === id);
                if (found) {
                  setSelectedDesignId(found.defaultDesignId);
                  setSelectedThemeId(found.defaultThemeId);
                }
              }}
              className="flex-1 min-w-0 rounded-lg bg-[#0b3529] border border-emerald-800 px-2 py-1.5 text-[11px] text-white"
            >
              {candidates.length === 0 ? (
                <option value="">প্রার্থী নির্বাচন...</option>
              ) : (
                candidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
            <button
              type="button"
              onClick={() => {
                setEditingCandidate(null);
                setCandidateModalOpen(true);
              }}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-2.5 py-1.5 text-[11px] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" /> নতুন
            </button>
          </div>
        </div>

        {/* Navigation links */}
        <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-emerald-100/85 hover:bg-emerald-900/60 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer account + stats */}
        <div className="p-3 border-t border-emerald-900/60 space-y-2 text-[11px] text-emerald-200/80">
          <div className="flex items-center justify-between tabular-nums">
            <span>মোট ভোটার: {formatBnNumber(voters.length)}</span>
            <span>কেন্দ্র: {formatBnNumber(centers.length)}</span>
          </div>
          {(user || localMode) && (
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full flex items-center justify-center gap-1.5 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-800 py-1.5 text-emerald-200 font-semibold cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              {localMode ? 'ফায়ারবেস লগইনে ফিরুন' : 'লগআউট'}
            </button>
          )}
        </div>
      </aside>

      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden no-print"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 cursor-pointer"
              aria-label="মেনু"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-slate-900 truncate">
                {currentNav.label}
              </h1>
              <p className="text-[11px] text-slate-500 truncate">
                {localMode
                  ? 'লোকাল মোড (ফায়ারবেস বন্ধ)'
                  : `${user?.email ? `${user.email} • ` : ''}${settings.isPublicSearchEnabled ? 'পাবলিক সার্চ চালু' : 'পাবলিক বন্ধ'}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {settings.isPublicSearchEnabled && (
              <button
                type="button"
                onClick={() => setPublicSearchMode(true)}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Search className="w-3.5 h-3.5" /> পাবলিক সার্চ
              </button>
            )}
            {activeCandidate && (
              <button
                type="button"
                onClick={() => {
                  setEditingCandidate(activeCandidate);
                  setCandidateModalOpen(true);
                }}
                className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
              >
                <div className="w-5 h-5">
                  <ElectionSymbolBadge
                    symbolId={activeCandidate.symbolId}
                    customSymbolDataUrl={activeCandidate.customSymbolDataUrl}
                    color="#047857"
                    className="w-full h-full"
                  />
                </div>
                {activeCandidate.symbolName}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingCandidate(null);
                setCandidateModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">প্রার্থী</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ocr')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <ScanText className="w-3.5 h-3.5" />
              PDF OCR
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {dataLoading && (
            <div className="mb-4 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-medium text-emerald-900 flex items-center gap-2 no-print">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
              ফায়ারবেস থেকে সর্বশেষ তথ্য লোড হচ্ছে...
            </div>
          )}

          {activeView === 'dashboard' && (
            <DashboardView
              voters={voters}
              centers={centers}
              candidates={candidates}
              printLogs={printLogs}
              onNavigate={setActiveView}
            />
          )}

          {activeView === 'search' && (
            <SearchView
              voters={voters}
              centers={centers}
              candidate={activeCandidate}
              searchHistory={searchHistory}
              onToggleBookmark={handleToggleBookmark}
              onToggleSupporter={handleToggleSupporter}
              onMarkHouseholdSupporter={handleMarkHouseholdSupporter}
              onToggleVoted={handleToggleVoted}
              onAddManualVoter={handleAddManualVoter}
              onDeleteVoter={handleDeleteVoter}
              onLogSearch={handleLogSearch}
              onPreviewSlip={(v) => setPreviewVoter(v)}
              onGoToOcr={() => setActiveView('ocr')}
              onNotify={notify}
            />
          )}

          {activeView === 'ocr' && (
            <OcrStudioView
              centers={centers}
              onSaveVotersToCenter={handleSaveVotersToCenter}
              onNotify={notify}
            />
          )}

          {activeView === 'designs' && (
            <DesignGalleryView
              selectedDesignId={selectedDesignId}
              selectedThemeId={selectedThemeId}
              onSelectDesign={setSelectedDesignId}
              onSelectTheme={setSelectedThemeId}
              candidate={activeCandidate}
              sampleVoter={voters[0] || null}
              onGoToPrint={() => setActiveView('print')}
            />
          )}

          {activeView === 'poster' && (
            <CustomPosterEditorView
              posters={posters}
              sampleVoter={voters[0] || null}
              onSavePoster={handleSavePoster}
              onDeletePoster={handleDeletePoster}
              onNotify={notify}
            />
          )}

          {activeView === 'print' && (
            <BatchPrintView
              voters={voters}
              centers={centers}
              candidate={activeCandidate}
              designId={selectedDesignId}
              themeId={selectedThemeId}
              posters={posters}
              onChangeDesign={setSelectedDesignId}
              onChangeTheme={setSelectedThemeId}
              onLogPrint={(info) => handleLogPrint({ ...info, mode: 'a4-print' })}
            />
          )}

          {activeView === 'management' && (
            <SlipManagementView
              centers={centers}
              voters={voters}
              printLogs={printLogs}
              onAddCenter={() => {
                setEditingCenter(null);
                setCenterModalOpen(true);
              }}
              onEditCenter={(c) => {
                setEditingCenter(c);
                setCenterModalOpen(true);
              }}
              onChangeCenterStatus={handleChangeCenterStatus}
              onDeleteCenter={handleDeleteCenter}
              onReuseCenterForPrint={() => setActiveView('print')}
            />
          )}

          {activeView === 'counter' && (
            <VoterCounterView voters={voters} centers={centers} />
          )}

          {activeView === 'reports' && (
            <ReportsConverterView
              voters={voters}
              centers={centers}
              onNotify={notify}
            />
          )}

          {activeView === 'backup' && (
            <BackupImportView
              onDataChanged={reloadData}
              onSaveVotersToCenter={handleSaveVotersToCenter}
              onNotify={notify}
            />
          )}

          {activeView === 'admin' && !user && (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 max-w-xl mx-auto mt-6">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="text-lg font-extrabold text-slate-900">
                আপনি বর্তমানে অফলাইন / লোকাল মোডে আছেন
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                সব ভোটার তালিকা, প্রার্থী ও ডিজাইন এখন আপনার ব্রাউজারের <strong>IndexedDB</strong>-তে সংরক্ষিত হচ্ছে (ফায়ারবেস ছাড়াই)। ক্লাউড ব্যাকআপ, জিমেইল পারমিশন বা পাবলিক সার্চ নিয়ন্ত্রণ করতে চাইলে নিচের বোতামে ক্লিক করে ফায়ারবেসে লগইন করুন।
              </p>
              <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
                <button
                  type="button"
                  onClick={handleExitLocalMode}
                  className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
                >
                  ফায়ারবেস লগইনে যান
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAllVotersDeleted();
                    notify('লোকাল ব্রাউজারের সব ভোটার তালিকা মুছে ফেলা হয়েছে।', 'success');
                  }}
                  className="rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 px-5 py-2.5 text-sm font-bold cursor-pointer"
                >
                  লোকাল সব ভোটার মুছুন
                </button>
              </div>
            </div>
          )}

          {activeView === 'admin' && user && (
            <AdminSettingsView
              user={user}
              role={role}
              settings={settings}
              voterCount={voters.length}
              centerCount={centers.length}
              onSettingsUpdated={setSettings}
              onOpenPublicSearchPreview={() => setPublicSearchMode(true)}
              onAllVotersDeleted={handleAllVotersDeleted}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Single Slip Preview Modal */}
      <SlipPreviewModal
        voter={previewVoter}
        candidate={activeCandidate || PREVIEW_ONLY_SAMPLE_CANDIDATE}
        designId={selectedDesignId}
        themeId={selectedThemeId}
        centerName={previewVoter ? centerMap.get(previewVoter.centerId)?.name : undefined}
        onClose={() => setPreviewVoter(null)}
        onLogPrint={(mode) => {
          if (!previewVoter) return;
          handleLogPrint({
            centerId: previewVoter.centerId,
            centerName: centerMap.get(previewVoter.centerId)?.name || 'নির্ধারিত কেন্দ্র',
            voterCount: 1,
            slipsPerPage: 1,
            genderFilter: previewVoter.gender,
            mode,
          });
        }}
      />

      {candidateModalOpen && (
        <CandidateModal
          isOpen={candidateModalOpen}
          editing={editingCandidate}
          onSave={handleSaveCandidate}
          onDelete={handleDeleteCandidate}
          onClose={() => setCandidateModalOpen(false)}
        />
      )}

      {centerModalOpen && (
        <CenterModal
          isOpen={centerModalOpen}
          editing={editingCenter}
          onSave={handleSaveCenter}
          onClose={() => setCenterModalOpen(false)}
        />
      )}

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl px-4 py-3 text-sm font-semibold shadow-lg border no-print ${
            toast.type === 'success'
              ? 'bg-emerald-900 text-white border-emerald-700'
              : toast.type === 'error'
                ? 'bg-red-700 text-white border-red-600'
                : 'bg-slate-900 text-white border-slate-700'
          }`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
