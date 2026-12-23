import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  History,
  Home,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ThumbsUp,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  GenderType,
  PollingCenter,
  SearchHistoryItem,
  VoterRecord,
} from '../types';
import {
  buildHouseholdKey,
  calculateAgeFromDob,
  computeVoterMatchScore,
  formatBnNumber,
  formatRelativeDateBn,
  formatTimeBn,
  generateId,
  normalizeUnicodeBn,
} from '../lib/bengali';
import { ElectionSymbolBadge } from '../lib/symbols';

interface SearchViewProps {
  voters: VoterRecord[];
  centers: PollingCenter[];
  candidate: CandidateProfile | null;
  searchHistory: SearchHistoryItem[];
  onToggleBookmark: (voterId: string) => void;
  onToggleSupporter: (voterId: string) => void;
  onMarkHouseholdSupporter: (householdKey: string, isSupporter: boolean) => void;
  onToggleVoted: (voterId: string) => void;
  onAddManualVoter: (voter: VoterRecord) => void;
  onDeleteVoter: (voterId: string) => void;
  onLogSearch: (query: string, filtersSummary: string, resultCount: number) => void;
  onPreviewSlip: (voter: VoterRecord) => void;
  onGoToOcr: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

type SearchTab = 'search' | 'household' | 'bookmarks' | 'history' | 'voting';

export const SearchView: React.FC<SearchViewProps> = ({
  voters,
  centers,
  candidate,
  searchHistory,
  onToggleBookmark,
  onToggleSupporter,
  onMarkHouseholdSupporter,
  onToggleVoted,
  onAddManualVoter,
  onDeleteVoter,
  onLogSearch,
  onPreviewSlip,
  onGoToOcr,
  onNotify,
}) => {
  const [tab, setTab] = useState<SearchTab>('search');
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Filter states matching Screenshots 3 & 5
  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [unionVal, setUnionVal] = useState('');
  const [ward, setWard] = useState('');
  const [village, setVillage] = useState('');
  const [gender, setGender] = useState('');
  const [nameQ, setNameQ] = useState('');
  const [fatherQ, setFatherQ] = useState('');
  const [motherQ, setMotherQ] = useState('');
  const [voterNoQ, setVoterNoQ] = useState('');
  const [serialQ, setSerialQ] = useState('');
  const [dobQ, setDobQ] = useState('');
  const [globalQ, setGlobalQ] = useState('');
  const [votingFilter, setVotingFilter] = useState<'all' | 'supporter-pending' | 'supporter-voted' | 'voted'>('all');

  // Manual voter form state
  const [mSerial, setMSerial] = useState('');
  const [mName, setMName] = useState('');
  const [mVoterNo, setMVoterNo] = useState('');
  const [mFather, setMFather] = useState('');
  const [mMother, setMMother] = useState('');
  const [mDob, setMDob] = useState('');
  const [mOccupation, setMOccupation] = useState('');
  const [mAddress, setMAddress] = useState('');
  const [mVillage, setMVillage] = useState('');
  const [mWard, setMWard] = useState('');
  const [mGender, setMGender] = useState<GenderType>('পুরুষ');
  const [mCenterId, setMCenterId] = useState(centers[0]?.id || '');

  const centerMap = useMemo(() => {
    const map = new Map<string, PollingCenter>();
    centers.forEach((c) => map.set(c.id, c));
    return map;
  }, [centers]);

  // Unique cascading dropdown options from REAL user data
  const districts = useMemo(
    () => Array.from(new Set(voters.map((v) => v.district).filter(Boolean))).sort(),
    [voters]
  );
  const upazilas = useMemo(
    () =>
      Array.from(
        new Set(
          voters
            .filter((v) => !district || v.district === district)
            .map((v) => v.upazila)
            .filter(Boolean)
        )
      ).sort(),
    [voters, district]
  );
  const unions = useMemo(
    () =>
      Array.from(
        new Set(
          voters
            .filter(
              (v) =>
                (!district || v.district === district) &&
                (!upazila || v.upazila === upazila)
            )
            .map((v) => v.unionOrMunicipality)
            .filter(Boolean)
        )
      ).sort(),
    [voters, district, upazila]
  );
  const wards = useMemo(
    () =>
      Array.from(
        new Set(
          voters
            .filter(
              (v) =>
                (!district || v.district === district) &&
                (!upazila || v.upazila === upazila) &&
                (!unionVal || v.unionOrMunicipality === unionVal)
            )
            .map((v) => v.wardNo)
            .filter(Boolean)
        )
      ).sort(),
    [voters, district, upazila, unionVal]
  );
  const villages = useMemo(
    () =>
      Array.from(
        new Set(
          voters
            .filter((v) => !ward || v.wardNo === ward)
            .map((v) => v.village)
            .filter(Boolean)
        )
      ).sort(),
    [voters, ward]
  );

  const hasTextQuery = Boolean(
    globalQ.trim() ||
      nameQ.trim() ||
      fatherQ.trim() ||
      motherQ.trim() ||
      voterNoQ.trim() ||
      serialQ.trim() ||
      dobQ.trim()
  );

  const matchedResults = useMemo(() => {
    const filtered = voters.filter((v) => {
      if (district && v.district !== district) return false;
      if (upazila && v.upazila !== upazila) return false;
      if (unionVal && v.unionOrMunicipality !== unionVal) return false;
      if (ward && v.wardNo !== ward) return false;
      if (village && v.village !== village) return false;
      if (gender && v.gender !== gender) return false;
      if (tab === 'bookmarks' && !v.isBookmarked) return false;
      if (tab === 'voting') {
        if (votingFilter === 'supporter-pending' && (!v.isSupporter || v.hasVoted)) return false;
        if (votingFilter === 'supporter-voted' && (!v.isSupporter || !v.hasVoted)) return false;
        if (votingFilter === 'voted' && !v.hasVoted) return false;
      }
      return true;
    });

    const scored = filtered
      .map((voter) => ({
        voter,
        score: computeVoterMatchScore(voter, {
          globalQuery: globalQ,
          name: nameQ,
          father: fatherQ,
          mother: motherQ,
          voterNo: voterNoQ,
          serialNo: serialQ,
          dob: dobQ,
        }),
      }))
      .filter((x) => (hasTextQuery ? x.score >= 50 : true));

    if (hasTextQuery) {
      scored.sort((a, b) => b.score - a.score);
    }
    return scored;
  }, [
    voters,
    district,
    upazila,
    unionVal,
    ward,
    village,
    gender,
    tab,
    votingFilter,
    globalQ,
    nameQ,
    fatherQ,
    motherQ,
    voterNoQ,
    serialQ,
    dobQ,
    hasTextQuery,
  ]);

  // Household / family groups
  const householdGroups = useMemo(() => {
    const map = new Map<string, VoterRecord[]>();
    for (const { voter } of matchedResults) {
      const key = voter.householdKey || voter.address || voter.village || 'অন্যান্য';
      const arr = map.get(key) || [];
      arr.push(voter);
      map.set(key, arr);
    }
    return Array.from(map.entries())
      .map(([key, members]) => ({
        key,
        label:
          members[0]?.houseOrHolding ||
          members[0]?.address ||
          members[0]?.village ||
          'একই বাড়ি / পরিবার',
        members,
        allSupporters: members.every((m) => m.isSupporter),
        votedCount: members.filter((m) => m.hasVoted).length,
      }))
      .sort((a, b) => b.members.length - a.members.length);
  }, [matchedResults]);

  const supporterCount = useMemo(() => voters.filter((v) => v.isSupporter).length, [voters]);
  const votedCount = useMemo(() => voters.filter((v) => v.hasVoted).length, [voters]);
  const supporterVotedCount = useMemo(
    () => voters.filter((v) => v.isSupporter && v.hasVoted).length,
    [voters]
  );

  const handleClearFilters = () => {
    setDistrict('');
    setUpazila('');
    setUnionVal('');
    setWard('');
    setVillage('');
    setGender('');
    setNameQ('');
    setFatherQ('');
    setMotherQ('');
    setVoterNoQ('');
    setSerialQ('');
    setDobQ('');
    setGlobalQ('');
  };

  const handleRunSearch = () => {
    const summaryParts = [
      nameQ && `নাম: ${nameQ}`,
      fatherQ && `পিতা: ${fatherQ}`,
      motherQ && `মাতা: ${motherQ}`,
      voterNoQ && `ভোটার নং: ${voterNoQ}`,
      ward && `ওয়ার্ড: ${ward}`,
      unionVal && `ইউনিয়ন: ${unionVal}`,
    ].filter(Boolean);
    const label = globalQ.trim() || summaryParts.join(', ') || 'সব ভোটার';
    onLogSearch(label, summaryParts.join(' • '), matchedResults.length);
  };

  const handleCopyVoterNo = async (voter: VoterRecord) => {
    try {
      await navigator.clipboard.writeText(voter.voterNo || voter.serialNo);
      setCopiedId(voter.id);
      onNotify(`ভোটার নং কপি হয়েছে: ${voter.voterNo || voter.serialNo}`, 'success');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('কপি করা যায়নি।', 'error');
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mName.trim()) return;
    const center = centers.find((c) => c.id === mCenterId);
    const record: VoterRecord = {
      id: generateId('vtr'),
      centerId: center?.id || centers[0]?.id || 'manual',
      serialNo: normalizeUnicodeBn(mSerial),
      name: normalizeUnicodeBn(mName),
      voterNo: normalizeUnicodeBn(mVoterNo),
      fatherOrHusband: normalizeUnicodeBn(mFather),
      mother: normalizeUnicodeBn(mMother),
      occupation: normalizeUnicodeBn(mOccupation),
      dob: normalizeUnicodeBn(mDob),
      address: normalizeUnicodeBn(mAddress),
      houseOrHolding: '',
      village: normalizeUnicodeBn(mVillage) || center?.village || '',
      wardNo: normalizeUnicodeBn(mWard) || center?.wardNo || '',
      unionOrMunicipality: center?.unionOrMunicipality || '',
      upazila: center?.upazila || '',
      district: center?.district || '',
      gender: mGender,
      confidence: 1,
      uncertainFields: [],
      rawNote: '',
      isBookmarked: false,
      isSupporter: false,
      hasVoted: false,
      householdKey: buildHouseholdKey(
        '',
        mAddress,
        mVillage || center?.village || '',
        mWard || center?.wardNo || '',
        mFather
      ),
      createdAt: Date.now(),
    };
    onAddManualVoter(record);
    setShowAddModal(false);
    setMSerial('');
    setMName('');
    setMVoterNo('');
    setMFather('');
    setMMother('');
    setMDob('');
    setMOccupation('');
    setMAddress('');
    onNotify(`"${record.name}" ভোটার তালিকায় যুক্ত হয়েছে।`, 'success');
  };

  return (
    <div className="space-y-4">
      {/* Emerald campaign banner (matching Screenshots 3 & 5 + Video 1) */}
      <div className="rounded-2xl overflow-hidden bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-xs text-emerald-200 font-medium">
            {candidate?.electionTitle || 'চূড়ান্ত ভোটার তালিকা ও স্মার্ট সার্চ'}
          </div>
          <h2 className="text-xl font-extrabold mt-0.5 truncate">
            {candidate ? `${candidate.name} — ${candidate.designation}` : 'নাম বা যেকোনো তথ্য দিয়ে খুঁজুন'}
          </h2>
          <p className="text-xs text-emerald-100/90 mt-1">
            বাংলা বানানের ছোট অমিল (যেমন: স/শ/ষ, ই/ঈ, মোঃ/মোহাম্মদ) থাকলেও স্বয়ংক্রিয়ভাবে সঠিক ভোটার খুঁজে দেবে।
          </p>
        </div>
        {candidate && (
          <div className="flex items-center gap-3 shrink-0 bg-white/10 rounded-xl px-3.5 py-2 border border-white/15">
            <div className="w-10 h-10 rounded-full bg-white p-1.5 flex items-center justify-center">
              <ElectionSymbolBadge
                symbolId={candidate.symbolId}
                customSymbolDataUrl={candidate.customSymbolDataUrl}
                color="#065f46"
                className="w-full h-full"
              />
            </div>
            <div className="text-xs">
              <div className="font-bold">{candidate.symbolName}</div>
              <div className="text-emerald-200 truncate max-w-[160px]">{candidate.areaLabel || 'সক্রিয় প্রার্থী'}</div>
            </div>
          </div>
        )}
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'search', label: 'অনুসন্ধান', icon: Search },
            { id: 'household', label: 'পরিবার / বাড়ি', icon: Home },
            { id: 'bookmarks', label: 'বুকমার্ক', icon: Bookmark },
            { id: 'voting', label: 'ভোটের দিন ট্র্যাকার', icon: CheckCircle2 },
            { id: 'history', label: 'ইতিহাস', icon: History },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as SearchTab)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          ম্যানুয়ালি ভোটার যোগ
        </button>
      </div>

      {/* Empty state if database has no voters */}
      {voters.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-16 px-6 text-center">
          <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-900">এখনো কোনো ভোটার তালিকা যুক্ত করা হয়নি</h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
            আপনার আসল ভোটার তালিকা PDF বা ছবি OCR করে অথবা ম্যানুয়ালি যোগ করলে এখানে সাথে সাথে স্মার্ট সার্চ, পরিবার গ্রুপিং ও স্লিপ প্রিন্ট করতে পারবেন।
          </p>
          <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={onGoToOcr}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Upload className="w-4 h-4" /> PDF / ছবি OCR করুন
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> হাতে লিখে যোগ করুন
            </button>
          </div>
        </div>
      ) : tab === 'history' ? (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {searchHistory.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              এখনো কোনো অনুসন্ধানের ইতিহাস নেই।
            </div>
          ) : (
            searchHistory.map((h) => (
              <div key={h.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{h.query}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {formatRelativeDateBn(h.timestamp)} • {formatTimeBn(h.timestamp)}
                    {h.filtersSummary ? ` • ${h.filtersSummary}` : ''}
                  </div>
                </div>
                <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                  {formatBnNumber(h.resultCount)} জন মিলেছে
                </span>
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Filter panel inspired by Screenshots 3 & 5 */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">জেলা</label>
                <select
                  value={district}
                  onChange={(e) => {
                    setDistrict(e.target.value);
                    setUpazila('');
                    setUnionVal('');
                    setWard('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">সব জেলা</option>
                  {districts.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">উপজেলা</label>
                <select
                  value={upazila}
                  onChange={(e) => {
                    setUpazila(e.target.value);
                    setUnionVal('');
                    setWard('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">সব উপজেলা</option>
                  {upazilas.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ইউনিয়ন / পৌরসভা</label>
                <select
                  value={unionVal}
                  onChange={(e) => {
                    setUnionVal(e.target.value);
                    setWard('');
                  }}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">সব ইউনিয়ন</option>
                  {unions.map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">ওয়ার্ড</label>
                <select
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="">সব ওয়ার্ড</option>
                  {wards.map((w) => (
                    <option key={w} value={w}>ওয়ার্ড {w}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">নাম</label>
                <input
                  type="text"
                  value={nameQ}
                  onChange={(e) => setNameQ(e.target.value)}
                  placeholder="যেমন: খাদিজা বেগম"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">পিতার / স্বামীর নাম</label>
                <input
                  type="text"
                  value={fatherQ}
                  onChange={(e) => setFatherQ(e.target.value)}
                  placeholder="যেমন: মোঃ জাহাঙ্গীর আলম"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">মাতার নাম</label>
                <input
                  type="text"
                  value={motherQ}
                  onChange={(e) => setMotherQ(e.target.value)}
                  placeholder="যেমন: নুর জাহান বেগম"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMoreFilters((s) => !s)}
              className="w-full rounded-xl bg-emerald-50 hover:bg-emerald-100/70 border border-emerald-200 text-emerald-900 py-2 px-4 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition"
            >
              আরও ফিল্টার (এলাকা, জন্ম তারিখ, লিঙ্গ, ভোটার নম্বর, সিরিয়াল)
              {showMoreFilters ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showMoreFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
                <input
                  type="text"
                  value={globalQ}
                  onChange={(e) => setGlobalQ(e.target.value)}
                  placeholder="যেকোনো তথ্য লিখুন..."
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={voterNoQ}
                  onChange={(e) => setVoterNoQ(e.target.value)}
                  placeholder="ভোটার নম্বর"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <input
                  type="text"
                  value={serialQ}
                  onChange={(e) => setSerialQ(e.target.value)}
                  placeholder="ক্রমিক নং"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <input
                  type="text"
                  value={dobQ}
                  onChange={(e) => setDobQ(e.target.value)}
                  placeholder="জন্ম তারিখ (DD/MM/YYYY)"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white"
                  >
                    <option value="">সব লিঙ্গ</option>
                    <option value="পুরুষ">পুরুষ</option>
                    <option value="মহিলা">মহিলা</option>
                  </select>
                  <select
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white"
                  >
                    <option value="">সব গ্রাম</option>
                    {villages.map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={handleRunSearch}
                className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-sm font-bold cursor-pointer transition"
              >
                <Search className="w-4 h-4" /> খুঁজুন
              </button>
              <button
                type="button"
                onClick={handleClearFilters}
                className="flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 py-2.5 text-sm font-semibold cursor-pointer transition"
              >
                <RotateCcw className="w-4 h-4" /> মুছে ফেলুন
              </button>
            </div>
          </div>

          {/* Election-day Voting Tracker summary strip */}
          {tab === 'voting' && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="text-xs text-slate-500">মোট ভোটার</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {formatBnNumber(voters.length)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                  <div className="text-xs text-emerald-700">চিহ্নিত সমর্থক</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-emerald-900">
                    {formatBnNumber(supporterCount)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-100">
                  <div className="text-xs text-indigo-700">ভোট দিয়েছেন (সমর্থক)</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-indigo-900">
                    {formatBnNumber(supporterVotedCount)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                  <div className="text-xs text-amber-800">বাকি সমর্থক</div>
                  <div className="text-xl font-bold font-mono tabular-nums text-amber-900">
                    {formatBnNumber(Math.max(0, supporterCount - supporterVotedCount))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: `সবাই (${formatBnNumber(voters.length)})` },
                  {
                    id: 'supporter-pending',
                    label: `ভোট বাকি সমর্থক (${formatBnNumber(Math.max(0, supporterCount - supporterVotedCount))})`,
                  },
                  {
                    id: 'supporter-voted',
                    label: `ভোট দেওয়া সমর্থক (${formatBnNumber(supporterVotedCount)})`,
                  },
                  { id: 'voted', label: `মোট ভোট সম্পন্ন (${formatBnNumber(votedCount)})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setVotingFilter(f.id as typeof votingFilter)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                      votingFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Result count line */}
          <div className="text-xs text-slate-600 px-1 tabular-nums">
            মোট <strong className="text-slate-900 font-mono">{formatBnNumber(matchedResults.length)}</strong> জন ভোটার পাওয়া গেছে
            {tab === 'household'
              ? ` (${formatBnNumber(householdGroups.length)}টি পরিবার / বাড়ি)`
              : ''}
            {matchedResults.length > 100 && ' — দ্রুত দেখার জন্য প্রথম ১০০ জন প্রদর্শিত হচ্ছে।'}
          </div>

          {/* HOUSEHOLD GROUPED VIEW (Video 2: "এক চাপে পরিবারের সব ভোটার") */}
          {tab === 'household' ? (
            <div className="space-y-3">
              {householdGroups.slice(0, 60).map((group) => (
                <div
                  key={group.key}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Home className="w-4 h-4 text-emerald-700 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {group.label}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          সদস্য: {formatBnNumber(group.members.length)} জন • ভোট দিয়েছেন: {formatBnNumber(group.votedCount)} জন
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onMarkHouseholdSupporter(group.key, !group.allSupporters)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer whitespace-nowrap ${
                        group.allSupporters
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-emerald-800 border-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {group.allSupporters ? 'পুরো পরিবার সমর্থক' : 'এক চাপে পুরো পরিবার সমর্থক'}
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {group.members.map((v) => (
                      <div
                        key={v.id}
                        className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-slate-500 mr-2 tabular-nums">
                            #{v.serialNo || '—'}
                          </span>
                          <strong className="text-slate-900 text-sm">{v.name}</strong>
                          <span className="text-slate-500 ml-2">
                            পিতা/স্বামী: {v.fatherOrHusband || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleVoted(v.id)}
                            className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer ${
                              v.hasVoted
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {v.hasVoted ? 'ভোট দিয়েছেন' : 'ভোট বাকি'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreviewSlip(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white font-semibold cursor-pointer hover:bg-emerald-800"
                          >
                            <Printer className="w-3 h-3" /> স্লিপ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* INDIVIDUAL VOTER CARDS (matching Screenshot 3) */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {matchedResults.slice(0, 100).map(({ voter: v, score }) => {
                const age = calculateAgeFromDob(v.dob);
                const ctrName = centerMap.get(v.centerId)?.name;
                return (
                  <div
                    key={v.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-emerald-300 transition"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 truncate">
                            {v.name}
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5">
                            পিতা/স্বামী: <span className="text-slate-800 font-medium">{v.fatherOrHusband || '—'}</span>
                            {' • '}
                            মাতা: <span className="text-slate-800 font-medium">{v.mother || '—'}</span>
                          </p>
                        </div>
                        {hasTextQuery && (
                          <span className="shrink-0 text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full tabular-nums">
                            মিল: {formatBnNumber(score)}%
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 space-y-1 text-xs text-slate-600">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                          <span>
                            ক্রমিক: <strong className="font-mono text-slate-900">{v.serialNo || '—'}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            ভোটার নং: <strong className="font-mono text-slate-900">{v.voterNo || '—'}</strong>
                            <button
                              type="button"
                              onClick={() => handleCopyVoterNo(v)}
                              className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                              title="ভোটার নম্বর কপি করুন"
                            >
                              {copiedId === v.id ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </span>
                        </div>
                        <div className="tabular-nums">
                          জন্ম: <span className="text-slate-800">{v.dob || '—'}</span>
                          {age !== null ? ` (বয়স ${formatBnNumber(age)})` : ''}
                          {v.gender ? ` • ${v.gender}` : ''}
                          {v.occupation ? ` • ${v.occupation}` : ''}
                        </div>
                        <div>
                          ঠিকানা: <span className="text-slate-800">{v.address || v.village || '—'}</span>
                        </div>
                        {ctrName && (
                          <div>
                            কেন্দ্র: <span className="text-emerald-800 font-medium">{ctrName}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleBookmark(v.id)}
                          className={`p-1.5 rounded-lg border cursor-pointer transition ${
                            v.isBookmarked
                              ? 'bg-amber-50 border-amber-400 text-amber-700'
                              : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                          }`}
                          title="বুকমার্ক"
                        >
                          <Bookmark className="w-3.5 h-3.5" fill={v.isBookmarked ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleSupporter(v.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                            v.isSupporter
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          {v.isSupporter ? 'সমর্থক' : 'সমর্থক?'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleVoted(v.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition ${
                            v.hasVoted
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {v.hasVoted ? 'ভোট সম্পন্ন' : 'ভোট বাকি'}
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onDeleteVoter(v.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onPreviewSlip(v)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          <Printer className="w-3.5 h-3.5" /> স্লিপ দেখুন
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Manual add voter modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 no-print"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleManualSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">নতুন ভোটার যোগ করুন</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ক্রমিক নং</label>
                <input
                  value={mSerial}
                  onChange={(e) => setMSerial(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ভোটার নম্বর</label>
                <input
                  value={mVoterNo}
                  onChange={(e) => setMVoterNo(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">ভোটারের নাম *</label>
                <input
                  required
                  value={mName}
                  onChange={(e) => setMName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">পিতা / স্বামী</label>
                <input
                  value={mFather}
                  onChange={(e) => setMFather(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">মাতা</label>
                <input
                  value={mMother}
                  onChange={(e) => setMMother(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">জন্ম তারিখ</label>
                <input
                  value={mDob}
                  onChange={(e) => setMDob(e.target.value)}
                  placeholder="DD/MM/YYYY"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">লিঙ্গ ও পেশা</label>
                <div className="flex gap-2">
                  <select
                    value={mGender}
                    onChange={(e) => setMGender(e.target.value as GenderType)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm bg-white"
                  >
                    <option value="পুরুষ">পুরুষ</option>
                    <option value="মহিলা">মহিলা</option>
                  </select>
                  <input
                    value={mOccupation}
                    onChange={(e) => setMOccupation(e.target.value)}
                    placeholder="পেশা"
                    className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">ঠিকানা</label>
                <input
                  value={mAddress}
                  onChange={(e) => setMAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">গ্রাম / মহল্লা</label>
                <input
                  value={mVillage}
                  onChange={(e) => setMVillage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ওয়ার্ড নং</label>
                <input
                  value={mWard}
                  onChange={(e) => setMWard(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {centers.length > 0 && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ভোটকেন্দ্র</label>
                  <select
                    value={mCenterId}
                    onChange={(e) => setMCenterId(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer"
              >
                যুক্ত করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
