import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Loader2,
  LogIn,
  RotateCcw,
  Search,
  Vote,
} from 'lucide-react';
import { fetchPublicVotersList, type AppSettingsData, type PublicVoterEntry } from '../lib/cloudStore';
import {
  calculateAgeFromDob,
  computeVoterMatchScore,
  formatBnNumber,
} from '../lib/bengali';
import type { VoterRecord } from '../types';

interface PublicSearchViewProps {
  settings: AppSettingsData;
  isLoggedIn: boolean;
  onBackToLogin: () => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const PublicSearchView: React.FC<PublicSearchViewProps> = ({
  settings,
  isLoggedIn,
  onBackToLogin,
  onNotify,
}) => {
  const [records, setRecords] = useState<PublicVoterEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);

  const [district, setDistrict] = useState('');
  const [upazila, setUpazila] = useState('');
  const [unionVal, setUnionVal] = useState('');
  const [ward, setWard] = useState('');
  const [nameQ, setNameQ] = useState('');
  const [fatherQ, setFatherQ] = useState('');
  const [motherQ, setMotherQ] = useState('');
  const [voterNoQ, setVoterNoQ] = useState('');
  const [dobQ, setDobQ] = useState('');
  const [gender, setGender] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const list = await fetchPublicVotersList();
        if (active) setRecords(list);
      } catch {
        if (active) {
          setErrorMsg('পাবলিক ভোটার তালিকা বর্তমানে লোড করা যাচ্ছে না বা এডমিন এটি বন্ধ রেখেছেন।');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const districts = useMemo(
    () => Array.from(new Set(records.map((r) => r.district).filter(Boolean))).sort(),
    [records]
  );
  const upazilas = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter((r) => !district || r.district === district)
            .map((r) => r.upazila)
            .filter(Boolean)
        )
      ).sort(),
    [records, district]
  );
  const unions = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter(
              (r) =>
                (!district || r.district === district) &&
                (!upazila || r.upazila === upazila)
            )
            .map((r) => r.unionOrMunicipality)
            .filter(Boolean)
        )
      ).sort(),
    [records, district, upazila]
  );
  const wards = useMemo(
    () =>
      Array.from(
        new Set(
          records
            .filter((r) => !unionVal || r.unionOrMunicipality === unionVal)
            .map((r) => r.wardNo)
            .filter(Boolean)
        )
      ).sort(),
    [records, unionVal]
  );

  const hasQuery = Boolean(
    nameQ.trim() || fatherQ.trim() || motherQ.trim() || voterNoQ.trim() || dobQ.trim()
  );

  const results = useMemo(() => {
    const filtered = records.filter((r) => {
      if (district && r.district !== district) return false;
      if (upazila && r.upazila !== upazila) return false;
      if (unionVal && r.unionOrMunicipality !== unionVal) return false;
      if (ward && r.wardNo !== ward) return false;
      if (gender && r.gender !== gender) return false;
      return true;
    });

    const scored = filtered
      .map((r) => ({
        row: r,
        score: computeVoterMatchScore(r as unknown as VoterRecord, {
          name: nameQ,
          father: fatherQ,
          mother: motherQ,
          voterNo: voterNoQ,
          dob: dobQ,
        }),
      }))
      .filter((x) => (hasQuery ? x.score >= 50 : true));

    if (hasQuery) scored.sort((a, b) => b.score - a.score);
    return scored;
  }, [records, district, upazila, unionVal, ward, gender, nameQ, fatherQ, motherQ, voterNoQ, dobQ, hasQuery]);

  const clearAll = () => {
    setDistrict('');
    setUpazila('');
    setUnionVal('');
    setWard('');
    setNameQ('');
    setFatherQ('');
    setMotherQ('');
    setVoterNoQ('');
    setDobQ('');
    setGender('');
  };

  const handleCopy = async (id: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(id);
      onNotify('ভোটার নম্বর কপি হয়েছে', 'success');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onNotify('কপি করা যায়নি', 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top public banner matching Screenshots 3 & 5 */}
      <header className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-800 text-white">
        <div className="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0">
              <Vote className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold truncate">{settings.publicSearchTitle}</h1>
              <p className="text-xs text-emerald-100/90 truncate">{settings.publicSearchNote}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 px-3.5 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            {isLoggedIn ? 'এডমিন প্যানেল' : 'এডমিন লগইন'}
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-4">
        {/* Search card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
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
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="">সব জেলা</option>
                {districts.map((d) => <option key={d} value={d}>{d}</option>)}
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
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="">সব উপজেলা</option>
                {upazilas.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">ইউনিয়ন</label>
              <select
                value={unionVal}
                onChange={(e) => {
                  setUnionVal(e.target.value);
                  setWard('');
                }}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="">সব ইউনিয়ন</option>
                {unions.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">ওয়ার্ড</label>
              <select
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                <option value="">সব ওয়ার্ড</option>
                {wards.map((w) => <option key={w} value={w}>ওয়ার্ড {w}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">নাম</label>
              <input
                value={nameQ}
                onChange={(e) => setNameQ(e.target.value)}
                placeholder="ভোটারের নাম"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">পিতার / স্বামীর নাম</label>
              <input
                value={fatherQ}
                onChange={(e) => setFatherQ(e.target.value)}
                placeholder="পিতার নাম"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">মাতার নাম</label>
              <input
                value={motherQ}
                onChange={(e) => setMotherQ(e.target.value)}
                placeholder="মাতার নাম"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowMore((s) => !s)}
            className="w-full rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 py-2 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            আরও ফিল্টার (জন্ম তারিখ, লিঙ্গ, ভোটার নম্বর)
            {showMore ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {showMore && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                value={voterNoQ}
                onChange={(e) => setVoterNoQ(e.target.value)}
                placeholder="ভোটার নম্বর"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <input
                value={dobQ}
                onChange={(e) => setDobQ(e.target.value)}
                placeholder="জন্ম তারিখ (DD/MM/YYYY)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
              />
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">সব লিঙ্গ</option>
                <option value="পুরুষ">পুরুষ</option>
                <option value="মহিলা">মহিলা</option>
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-sm font-bold cursor-pointer"
            >
              <Search className="w-4 h-4" /> খুঁজুন
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> মুছে ফেলুন
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-700" />
            ভোটার তালিকা লোড হচ্ছে...
          </div>
        ) : errorMsg ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 text-center text-sm text-red-700">
            {errorMsg}
          </div>
        ) : (
          <>
            <div className="text-xs text-slate-600 px-1 tabular-nums">
              প্রায় <strong className="text-slate-900 font-mono">{formatBnNumber(results.length)}</strong> জন মিলেছে
              {results.length > 50 ? ' — সবচেয়ে বেশি মিলেছে এমন ৫০ জন দেখানো হচ্ছে।' : ''}
            </div>

            {results.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl py-12 text-center text-sm text-slate-500">
                কোনো মিল পাওয়া যায়নি। বানান বা ফিল্টার পরিবর্তন করে চেষ্টা করুন।
              </div>
            ) : (
              <div className="space-y-3">
                {results.slice(0, 50).map(({ row, score }) => {
                  const age = calculateAgeFromDob(row.dob);
                  return (
                    <div
                      key={row.id}
                      className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base font-extrabold text-slate-900">{row.name}</h3>
                        {hasQuery && (
                          <span className="shrink-0 text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full tabular-nums">
                            মিল: {formatBnNumber(score)}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        পিতা/স্বামী: <strong className="text-slate-800">{row.fatherOrHusband || '—'}</strong>
                        {' • '}
                        মাতা: <strong className="text-slate-800">{row.mother || '—'}</strong>
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums pt-1">
                        <span>ক্রমিক নং: <strong className="font-mono text-slate-900">{row.serialNo || '—'}</strong></span>
                        <span className="inline-flex items-center gap-1">
                          ভোটার নং: <strong className="font-mono text-slate-900">{row.voterNo || '—'}</strong>
                          {row.voterNo && (
                            <button
                              type="button"
                              onClick={() => handleCopy(row.id, row.voterNo)}
                              className="text-emerald-700 cursor-pointer"
                            >
                              {copiedId === row.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </span>
                        {row.dob && (
                          <span>
                            জন্ম: {row.dob}{age !== null ? ` (${formatBnNumber(age)} বছর)` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-700">
                        ঠিকানা: {row.address || row.village || '—'}
                      </p>
                      {row.centerName && (
                        <div className="text-xs font-semibold text-emerald-800 pt-1 border-t border-slate-100">
                          ভোটকেন্দ্র: {row.centerName}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
