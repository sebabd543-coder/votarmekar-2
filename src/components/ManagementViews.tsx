import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  LayoutGrid,
  Plus,
  Printer,
  RefreshCw,
  ScanText,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type {
  AppBackupData,
  CandidateProfile,
  CenterStatus,
  PollingCenter,
  PrintLogItem,
  ViewId,
  VoterRecord,
} from '../types';
import {
  buildHouseholdKey,
  formatBnNumber,
  formatRelativeDateBn,
  formatTimeBn,
  generateId,
  normalizeUnicodeBn,
} from '../lib/bengali';
import { exportBackupJson, exportVotersToCsv, parseCsvLine } from '../lib/export';
import { exportFullBackup, importFullBackup, resetAllData } from '../lib/db';

// =================== DASHBOARD ===================
export const DashboardView: React.FC<{
  voters: VoterRecord[];
  centers: PollingCenter[];
  candidates: CandidateProfile[];
  printLogs: PrintLogItem[];
  onNavigate: (view: ViewId) => void;
}> = ({ voters, centers, candidates, printLogs, onNavigate }) => {
  const maleCount = useMemo(() => voters.filter((v) => v.gender === 'পুরুষ').length, [voters]);
  const femaleCount = useMemo(() => voters.filter((v) => v.gender === 'মহিলা').length, [voters]);
  const supporterCount = useMemo(() => voters.filter((v) => v.isSupporter).length, [voters]);
  const votedCount = useMemo(() => voters.filter((v) => v.hasVoted).length, [voters]);
  const villagesCount = useMemo(
    () => new Set(voters.map((v) => v.village).filter(Boolean)).size,
    [voters]
  );

  const unionStats = useMemo(() => {
    const map = new Map<string, { total: number; male: number; female: number }>();
    for (const v of voters) {
      const key = v.unionOrMunicipality || v.village || 'অনির্ধারিত এলাকা';
      const cur = map.get(key) || { total: 0, male: 0, female: 0 };
      cur.total++;
      if (v.gender === 'পুরুষ') cur.male++;
      if (v.gender === 'মহিলা') cur.female++;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .map(([name, s]) => ({ name, ...s }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 6);
  }, [voters]);

  const maxTotal = unionStats[0]?.total || 1;

  return (
    <div className="space-y-5">
      {/* KPI cards — flat single-elevation bordered */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">মোট ভোটার</div>
          <div className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
            {formatBnNumber(voters.length)}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1 tabular-nums">
            ভোটকেন্দ্র: {formatBnNumber(centers.length)} • গ্রাম: {formatBnNumber(villagesCount)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">পুরুষ ভোটার</div>
          <div className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
            {formatBnNumber(maleCount)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {voters.length > 0
              ? `মোটের ${formatBnNumber(Math.round((maleCount / voters.length) * 100))}%`
              : 'তথ্য নেই'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">মহিলা ভোটার</div>
          <div className="text-3xl font-extrabold text-slate-900 font-mono tabular-nums mt-1">
            {formatBnNumber(femaleCount)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {voters.length > 0
              ? `মোটের ${formatBnNumber(Math.round((femaleCount / voters.length) * 100))}%`
              : 'তথ্য নেই'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">সমর্থক ও ভোট সম্পন্ন</div>
          <div className="text-3xl font-extrabold text-emerald-800 font-mono tabular-nums mt-1">
            {formatBnNumber(supporterCount)}
          </div>
          <div className="text-[11px] text-indigo-700 font-medium mt-1 tabular-nums">
            ভোট দিয়েছেন: {formatBnNumber(votedCount)} • প্রার্থী: {formatBnNumber(candidates.length)}
          </div>
        </div>
      </div>

      {/* Quick actions */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <h3 className="text-sm font-bold text-slate-900 mb-3">দ্রুত কার্যক্রম</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            {
              label: 'PDF / ছবি বাংলা OCR',
              sub: 'নির্ভুল ইউনিকোড স্ক্যান',
              view: 'ocr' as ViewId,
              icon: ScanText,
              color: 'bg-emerald-700 text-white hover:bg-emerald-800',
            },
            {
              label: 'ভোটার ও স্মার্ট সার্চ',
              sub: 'পরিবার ও ভোট ট্র্যাকার',
              view: 'search' as ViewId,
              icon: Search,
              color: 'bg-slate-900 text-white hover:bg-slate-800',
            },
            {
              label: '১৬টি লাইভ ডিজাইন',
              sub: 'কালার ও ফটোকপি স্লিপ',
              view: 'designs' as ViewId,
              icon: LayoutGrid,
              color: 'bg-indigo-600 text-white hover:bg-indigo-700',
            },
            {
              label: 'A4 স্লিপ প্রিন্ট ও PDF',
              sub: 'পুরুষ/মহিলা আলাদা প্রিন্ট',
              view: 'print' as ViewId,
              icon: Printer,
              color: 'bg-teal-700 text-white hover:bg-teal-800',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className={`rounded-xl p-4 text-left transition cursor-pointer ${item.color}`}
              >
                <Icon className="w-5 h-5 mb-2 opacity-90" />
                <div className="text-sm font-bold">{item.label}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{item.sub}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Union breakdown + recent activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-900 mb-3">এলাকা / ইউনিয়নভিত্তিক ভোটার</h3>
          {unionStats.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              ভোটার তালিকা আপলোড করলে এখানে এলাকাভিত্তিক পরিসংখ্যান দেখা যাবে।
            </div>
          ) : (
            <div className="space-y-3">
              {unionStats.map((u) => (
                <div key={u.name}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800 truncate">{u.name}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {formatBnNumber(u.total)} জন (পুরুষ {formatBnNumber(u.male)}, মহিলা {formatBnNumber(u.female)})
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${(u.total / maxTotal) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <h3 className="text-sm font-bold text-slate-900 mb-3">সাম্প্রতিক প্রিন্ট ও এক্সপোর্ট</h3>
          {printLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              এখনো কোনো স্লিপ প্রিন্ট বা এক্সপোর্ট লগ নেই।
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {printLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900 truncate">
                      {log.centerName} — {log.designName}
                    </div>
                    <div className="text-slate-500">
                      {log.candidateName} • {formatRelativeDateBn(log.timestamp)} {formatTimeBn(log.timestamp)}
                    </div>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-800 shrink-0">
                    {formatBnNumber(log.voterCount)} জন
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =================== SLIP & CENTER MANAGEMENT ===================
export const SlipManagementView: React.FC<{
  centers: PollingCenter[];
  voters: VoterRecord[];
  printLogs: PrintLogItem[];
  onAddCenter: () => void;
  onEditCenter: (c: PollingCenter) => void;
  onChangeCenterStatus: (id: string, status: CenterStatus) => void;
  onDeleteCenter: (id: string) => void;
  onReuseCenterForPrint: (centerId: string) => void;
}> = ({
  centers,
  voters,
  printLogs,
  onAddCenter,
  onEditCenter,
  onChangeCenterStatus,
  onDeleteCenter,
  onReuseCenterForPrint,
}) => {
  const countsByCenter = useMemo(() => {
    const map = new Map<string, { total: number; male: number; female: number }>();
    for (const v of voters) {
      const cur = map.get(v.centerId) || { total: 0, male: 0, female: 0 };
      cur.total++;
      if (v.gender === 'পুরুষ') cur.male++;
      if (v.gender === 'মহিলা') cur.female++;
      map.set(v.centerId, cur);
    }
    return map;
  }, [voters]);

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">ভোটকেন্দ্র ও স্লিপ পুনঃব্যবহার ব্যবস্থাপনা</h2>
          <p className="text-xs text-slate-500">
            একবার OCR করা ভোটকেন্দ্রের তালিকা যেকোনো নতুন প্রার্থী ও ডিজাইনের জন্য পুনরায় OCR ছাড়াই সাথে সাথে প্রিন্ট করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={onAddCenter}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" /> নতুন ভোটকেন্দ্র
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[700px]">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="py-2.5 px-4 text-left font-semibold">ভোটকেন্দ্র</th>
                <th className="py-2.5 px-3 text-left font-semibold">এলাকা</th>
                <th className="py-2.5 px-3 text-right font-semibold">মোট</th>
                <th className="py-2.5 px-3 text-right font-semibold">পুরুষ</th>
                <th className="py-2.5 px-3 text-right font-semibold">মহিলা</th>
                <th className="py-2.5 px-3 text-left font-semibold">অবস্থা</th>
                <th className="py-2.5 px-4 text-right font-semibold">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {centers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-slate-500">
                    এখনো কোনো ভোটকেন্দ্র যুক্ত হয়নি।
                  </td>
                </tr>
              ) : (
                centers.map((c) => {
                  const counts = countsByCenter.get(c.id) || { total: 0, male: 0, female: 0 };
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>{c.name}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        {[c.wardNo && `ওয়ার্ড ${c.wardNo}`, c.unionOrMunicipality, c.upazila]
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                        {formatBnNumber(counts.total)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatBnNumber(counts.male)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatBnNumber(counts.female)}
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={c.status}
                          onChange={(e) =>
                            onChangeCenterStatus(c.id, e.target.value as CenterStatus)
                          }
                          className={`rounded-md border px-2 py-1 text-xs font-semibold ${
                            c.status === 'complete'
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                              : c.status === 'usable'
                                ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                                : 'border-amber-300 bg-amber-50 text-amber-800'
                          }`}
                        >
                          <option value="usable">পুনঃব্যবহারযোগ্য</option>
                          <option value="complete">সম্পন্ন</option>
                          <option value="pending">অপেক্ষমাণ</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReuseCenterForPrint(c.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" /> প্রিন্ট
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCenter(c)}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                            title="সম্পাদনা"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCenter(c.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                            title="মুছে ফেলুন"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print logs table */}
      {printLogs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
            প্রিন্ট ও ডাউনলোড ইতিহাস
          </div>
          <div className="divide-y divide-slate-100">
            {printLogs.slice(0, 20).map((log) => (
              <div key={log.id} className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <strong className="text-slate-900">{log.centerName}</strong> • {log.designName} •{' '}
                  <span className="text-slate-600">{log.candidateName} ({log.genderFilter})</span>
                </div>
                <div className="text-slate-500 font-mono tabular-nums">
                  {formatBnNumber(log.voterCount)} জন • {formatRelativeDateBn(log.timestamp)} {formatTimeBn(log.timestamp)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// =================== VOTER COUNTER & CONVERTER ===================
export const VoterCounterView: React.FC<{
  voters: VoterRecord[];
  centers: PollingCenter[];
}> = ({ voters, centers }) => {
  const stats = useMemo(() => {
    const male = voters.filter((v) => v.gender === 'পুরুষ').length;
    const female = voters.filter((v) => v.gender === 'মহিলা').length;
    const unknown = voters.length - male - female;
    const supporters = voters.filter((v) => v.isSupporter).length;
    const voted = voters.filter((v) => v.hasVoted).length;
    const households = new Set(voters.map((v) => v.householdKey).filter(Boolean)).size;
    return { male, female, unknown, supporters, voted, households };
  }, [voters]);

  const byCenter = useMemo(() => {
    return centers.map((c) => {
      const list = voters.filter((v) => v.centerId === c.id);
      const male = list.filter((v) => v.gender === 'পুরুষ').length;
      const female = list.filter((v) => v.gender === 'মহিলা').length;
      return { center: c, total: list.length, male, female, unknown: list.length - male - female };
    });
  }, [centers, voters]);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-5 h-5 text-emerald-700" />
          <h2 className="text-lg font-bold text-slate-900">ভোটার কাউন্টার ও হিসাব</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'মোট ভোটার', val: voters.length },
            { label: 'পুরুষ', val: stats.male },
            { label: 'মহিলা', val: stats.female },
            { label: 'অনির্ধারিত', val: stats.unknown },
            { label: 'পরিবার / বাড়ি', val: stats.households },
            { label: 'চিহ্নিত সমর্থক', val: stats.supporters },
          ].map((x) => (
            <div key={x.label} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
              <div className="text-xs text-slate-500">{x.label}</div>
              <div className="text-2xl font-extrabold font-mono tabular-nums text-slate-900 mt-1">
                {formatBnNumber(x.val)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
          কেন্দ্রভিত্তিক গণনা
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[540px]">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 text-left font-semibold">কেন্দ্রের নাম</th>
                <th className="py-2.5 px-3 text-right font-semibold">মোট</th>
                <th className="py-2.5 px-3 text-right font-semibold">পুরুষ</th>
                <th className="py-2.5 px-3 text-right font-semibold">মহিলা</th>
                <th className="py-2.5 px-4 text-right font-semibold">অজানা</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byCenter.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-slate-500">
                    কোনো ভোটকেন্দ্র নেই।
                  </td>
                </tr>
              ) : (
                byCenter.map((r) => (
                  <tr key={r.center.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{r.center.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{formatBnNumber(r.total)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatBnNumber(r.male)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatBnNumber(r.female)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{formatBnNumber(r.unknown)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// =================== REPORTS & CONVERTER ===================
export const ReportsConverterView: React.FC<{
  voters: VoterRecord[];
  centers: PollingCenter[];
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ voters, centers, onNotify }) => {
  const [groupBy, setGroupBy] = useState<'union' | 'ward' | 'village'>('ward');
  const [centerFilter, setCenterFilter] = useState('all');

  const filtered = useMemo(
    () =>
      centerFilter === 'all' ? voters : voters.filter((v) => v.centerId === centerFilter),
    [voters, centerFilter]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, { total: number; male: number; female: number; supporters: number; voted: number }>();
    for (const v of filtered) {
      const key =
        groupBy === 'union'
          ? v.unionOrMunicipality || 'অনির্ধারিত'
          : groupBy === 'ward'
            ? v.wardNo ? `ওয়ার্ড ${v.wardNo}` : 'অনির্ধারিত'
            : v.village || 'অনির্ধারিত';
      const cur = map.get(key) || { total: 0, male: 0, female: 0, supporters: 0, voted: 0 };
      cur.total++;
      if (v.gender === 'পুরুষ') cur.male++;
      if (v.gender === 'মহিলা') cur.female++;
      if (v.isSupporter) cur.supporters++;
      if (v.hasVoted) cur.voted++;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .map(([name, s]) => ({ name, ...s }))
      .sort((a, b) => b.total - a.total);
  }, [filtered, groupBy]);

  const handleExportCsv = () => {
    if (filtered.length === 0) {
      onNotify('এক্সপোর্ট করার জন্য কোনো ভোটার নেই।', 'error');
      return;
    }
    exportVotersToCsv(filtered, `voter-list-${new Date().toISOString().slice(0, 10)}.csv`);
    onNotify('বাংলা Excel/CSV ফাইল সফলভাবে ডাউনলোড হয়েছে (UTF-8 BOM)।', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">রিপোর্ট ও Excel / CSV কনভার্টার</h2>
          <p className="text-xs text-slate-500">
            UTF-8 BOM ফরম্যাটে ডাউনলোড হওয়ায় Microsoft Excel-এ বাংলা যুক্তবর্ণ ভাঙবে না।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={centerFilter}
            onChange={(e) => setCenterFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
          >
            <option value="all">সব কেন্দ্র ({formatBnNumber(voters.length)})</option>
            {centers.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-4 h-4" /> Excel / CSV ডাউনলোড
          </button>
        </div>
      </div>

      <div className="flex gap-2">
        {[
          { id: 'ward', label: 'ওয়ার্ডভিত্তিক' },
          { id: 'union', label: 'ইউনিয়নভিত্তিক' },
          { id: 'village', label: 'গ্রামভিত্তিক' },
        ].map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGroupBy(g.id as typeof groupBy)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
              groupBy === g.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse min-w-[600px]">
            <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 text-left font-semibold">এলাকা</th>
                <th className="py-2.5 px-3 text-right font-semibold">মোট</th>
                <th className="py-2.5 px-3 text-right font-semibold">পুরুষ</th>
                <th className="py-2.5 px-3 text-right font-semibold">মহিলা</th>
                <th className="py-2.5 px-3 text-right font-semibold">সমর্থক</th>
                <th className="py-2.5 px-4 text-right font-semibold">ভোট দিয়েছেন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {grouped.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-xs text-slate-500">
                    কোনো তথ্য পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                grouped.map((row) => (
                  <tr key={row.name} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{row.name}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold">{formatBnNumber(row.total)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatBnNumber(row.male)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">{formatBnNumber(row.female)}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">{formatBnNumber(row.supporters)}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-indigo-700">{formatBnNumber(row.voted)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// =================== BACKUP / IMPORT / RESET ===================
export const BackupImportView: React.FC<{
  onDataChanged: () => Promise<void>;
  onSaveVotersToCenter: (
    center: PollingCenter,
    voters: VoterRecord[],
    isNewCenter: boolean
  ) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({ onDataChanged, onSaveVotersToCenter, onNotify }) => {
  const [confirmReset, setConfirmReset] = useState(false);

  const handleExportJson = async () => {
    const data = await exportFullBackup();
    exportBackupJson(data);
    onNotify('সম্পূর্ণ ডেটাবেস ব্যাকআপ (JSON) ডাউনলোড হয়েছে।', 'success');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppBackupData;
      if (!parsed || !Array.isArray(parsed.voters)) {
        throw new Error('অবৈধ ব্যাকআপ ফাইল।');
      }
      await importFullBackup(parsed, 'merge');
      await onDataChanged();
      onNotify(`${formatBnNumber(parsed.voters.length)} জন ভোটারসহ ব্যাকআপ সফলভাবে রিস্টোর হয়েছে।`, 'success');
    } catch {
      onNotify('ব্যাকআপ JSON ফাইলটি পড়তে সমস্যা হয়েছে।', 'error');
    }
    e.target.value = '';
  };

  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = (await file.text()).replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV খালি।');
      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const idx = (patterns: string[]) =>
        headers.findIndex((h) => patterns.some((p) => h.includes(p)));

      const serialIdx = idx(['ক্রমিক', 'serial']);
      const nameIdx = idx(['নাম', 'name']);
      const voterNoIdx = idx(['ভোটার নং', 'ভোটার নম্বর', 'voter']);
      const fatherIdx = idx(['পিতা', 'স্বামী', 'father', 'husband']);
      const motherIdx = idx(['মাতা', 'mother']);
      const dobIdx = idx(['জন্ম', 'dob']);
      const jobIdx = idx(['পেশা', 'occupation']);
      const addrIdx = idx(['ঠিকানা', 'address']);
      const villageIdx = idx(['গ্রাম', 'village']);
      const wardIdx = idx(['ওয়ার্ড', 'ward']);
      const unionIdx = idx(['ইউনিয়ন', 'union']);
      const genderIdx = idx(['লিঙ্গ', 'gender']);

      const center: PollingCenter = {
        id: generateId('ctr'),
        name: file.name.replace(/\.csv$/i, '') || 'ইমপোর্ট করা কেন্দ্র',
        district: '',
        upazila: '',
        unionOrMunicipality: '',
        wardNo: '',
        voterArea: '',
        village: '',
        publishDate: '',
        listGender: 'মিশ্র',
        status: 'usable',
        notes: 'CSV ফাইল থেকে ইমপোর্ট করা হয়েছে',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      const rows: VoterRecord[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = parseCsvLine(lines[i]);
        const name = nameIdx >= 0 ? normalizeUnicodeBn(cols[nameIdx] || '') : '';
        const voterNo = voterNoIdx >= 0 ? normalizeUnicodeBn(cols[voterNoIdx] || '') : '';
        if (!name && !voterNo) continue;
        const addr = addrIdx >= 0 ? normalizeUnicodeBn(cols[addrIdx] || '') : '';
        const village = villageIdx >= 0 ? normalizeUnicodeBn(cols[villageIdx] || '') : '';
        const ward = wardIdx >= 0 ? normalizeUnicodeBn(cols[wardIdx] || '') : '';
        const father = fatherIdx >= 0 ? normalizeUnicodeBn(cols[fatherIdx] || '') : '';
        const rawGender = genderIdx >= 0 ? normalizeUnicodeBn(cols[genderIdx] || '') : '';
        const g: VoterRecord['gender'] = rawGender.includes('মহিলা')
          ? 'মহিলা'
          : rawGender.includes('পুরুষ')
            ? 'পুরুষ'
            : 'অজানা';
        rows.push({
          id: generateId('vtr'),
          centerId: center.id,
          serialNo: serialIdx >= 0 ? normalizeUnicodeBn(cols[serialIdx] || '') : '',
          name,
          voterNo,
          fatherOrHusband: father,
          mother: motherIdx >= 0 ? normalizeUnicodeBn(cols[motherIdx] || '') : '',
          occupation: jobIdx >= 0 ? normalizeUnicodeBn(cols[jobIdx] || '') : '',
          dob: dobIdx >= 0 ? normalizeUnicodeBn(cols[dobIdx] || '') : '',
          address: addr,
          houseOrHolding: '',
          village,
          wardNo: ward,
          unionOrMunicipality: unionIdx >= 0 ? normalizeUnicodeBn(cols[unionIdx] || '') : '',
          upazila: '',
          district: '',
          gender: g,
          confidence: 1,
          uncertainFields: [],
          rawNote: '',
          isBookmarked: false,
          isSupporter: false,
          hasVoted: false,
          householdKey: buildHouseholdKey('', addr, village, ward, father),
          createdAt: Date.now(),
        });
      }

      if (rows.length === 0) throw new Error('সঠিক ভোটার সারি পাওয়া যায়নি।');
      await onSaveVotersToCenter(center, rows, true);
      onNotify(`CSV থেকে ${formatBnNumber(rows.length)} জন ভোটার ইমপোর্ট হয়েছে!`, 'success');
    } catch {
      onNotify('CSV ফাইল ইমপোর্ট করা যায়নি। কলামের শিরোনাম (নাম, ভোটার নম্বর ইত্যাদি) যাচাই করুন।', 'error');
    }
    e.target.value = '';
  };

  const handleReset = async () => {
    await resetAllData();
    await onDataChanged();
    setConfirmReset(false);
    onNotify('সকল স্থানীয় ডেটা মুছে ফেলা হয়েছে।', 'info');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">সম্পূর্ণ অফলাইন ব্যাকআপ (JSON)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            আপনার ব্রাউজারে (IndexedDB) সংরক্ষিত সকল ভোটার, ভোটকেন্দ্র, প্রার্থী, কাস্টম পোস্টার এবং প্রিন্ট ইতিহাস একটি JSON ফাইলে সেভ করে অন্য কম্পিউটার বা মোবাইলে ব্যবহার করুন।
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" /> ব্যাকআপ ডাউনলোড
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2 text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4" /> ব্যাকআপ রিস্টোর
              <input type="file" accept=".json" className="hidden" onChange={handleImportJson} />
            </label>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-800 flex items-center justify-center">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Excel / CSV থেকে ভোটার ইমপোর্ট</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            আপনার কাছে ইতিমধ্যে CSV ফরম্যাটে বাংলা ভোটার তালিকা থাকলে সরাসরি এখানে আপলোড করে স্মার্ট সার্চ ও স্লিপ প্রিন্টে ব্যবহার করতে পারবেন।
          </p>
          <div className="pt-1">
            <label className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4" /> CSV ফাইল ইমপোর্ট করুন
              <input type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
            </label>
          </div>
        </div>
      </div>

      {/* Danger zone reset */}
      <div className="bg-white border border-red-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-bold text-red-900">সকল ডেটা রিসেট করুন</h3>
            <p className="text-xs text-red-700/80">
              রিসেট করার আগে অবশ্যই একটি JSON ব্যাকআপ ডাউনলোড করে রাখুন।
            </p>
          </div>
        </div>
        {confirmReset ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              হ্যাঁ, সব মুছে ফেলুন
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 text-red-700 hover:bg-red-50 px-3.5 py-2 text-xs font-semibold cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> ডেটাবেস রিসেট
          </button>
        )}
      </div>
    </div>
  );
};

export { CheckCircle2, Users };
