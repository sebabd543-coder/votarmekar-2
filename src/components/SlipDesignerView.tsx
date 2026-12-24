import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ImagePlus,
  Move,
  Printer,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  CandidateProfile,
  ColorThemeId,
  CustomPosterTemplate,
  PollingCenter,
  SlipCategoryId,
  SlipDesignId,
  VoterRecord,
} from '../types';
import {
  COLOR_THEMES,
  getSlipDesign,
  PREVIEW_ONLY_SAMPLE_CANDIDATE,
  PREVIEW_ONLY_SAMPLE_VOTER,
  SLIP_CATEGORIES,
  SLIP_DESIGNS,
} from '../lib/slipDesigns';
import { VoterSlipCard } from './VoterSlipCard';
import { formatBnNumber, generateId } from '../lib/bengali';
import { readImageFileAsDataUrl } from '../lib/pdfRenderer';
import { groupVotersByHousehold } from '../lib/ecPdfParser';

interface DesignGalleryProps {
  selectedDesignId: SlipDesignId;
  selectedThemeId: ColorThemeId;
  onSelectDesign: (id: SlipDesignId) => void;
  onSelectTheme: (id: ColorThemeId) => void;
  candidate: CandidateProfile | null;
  sampleVoter: VoterRecord | null;
  onGoToPrint: () => void;
}

export const DesignGalleryView: React.FC<DesignGalleryProps> = ({
  selectedDesignId,
  selectedThemeId,
  onSelectDesign,
  onSelectTheme,
  candidate,
  sampleVoter,
  onGoToPrint,
}) => {
  const [category, setCategory] = useState<SlipCategoryId>('all');
  const activeCandidate = candidate || PREVIEW_ONLY_SAMPLE_CANDIDATE;
  const activeVoter = sampleVoter || PREVIEW_ONLY_SAMPLE_VOTER;
  const isUsingSample = !sampleVoter;

  const filteredDesigns = useMemo(
    () =>
      category === 'all'
        ? SLIP_DESIGNS
        : SLIP_DESIGNS.filter((d) => d.category === category),
    [category]
  );

  const selectedMeta = getSlipDesign(selectedDesignId);

  return (
    <div className="space-y-4">
      {/* Category & Color Swatches Bar (matches Screenshots 1 & 4) */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {SLIP_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            {COLOR_THEMES.map((t) => {
              const selected = selectedThemeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  title={t.name}
                  className={`w-7 h-7 rounded-full border-2 transition flex items-center justify-center cursor-pointer ${
                    selected ? 'scale-110 ring-2 ring-offset-1 ring-slate-400' : 'border-white'
                  }`}
                  style={{ backgroundColor: t.primary }}
                >
                  {selected && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-semibold text-slate-700">
            থিম: {COLOR_THEMES.find((t) => t.id === selectedThemeId)?.name}
          </span>
          {isUsingSample && (
            <span className="ml-auto text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full font-medium">
              নমুনা প্রিভিউ — PDF আপলোড করলে আসল ভোটার তথ্য দেখা যাবে
            </span>
          )}
        </div>
      </div>

      {/* Main Split: 2-column gallery grid + Large sticky live preview (matches Screenshots 1 & 4) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredDesigns.map((d) => {
            const isSelected = d.id === selectedDesignId;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDesign(d.id)}
                className={`text-left rounded-2xl p-3 bg-white border-2 transition cursor-pointer ${
                  isSelected
                    ? 'border-indigo-600 ring-2 ring-indigo-100'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="pointer-events-none">
                  <VoterSlipCard
                    voter={activeVoter}
                    candidate={activeCandidate}
                    designId={d.id}
                    themeId={selectedThemeId}
                    compact
                  />
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 truncate">{d.name}</span>
                  <span className="text-[11px] font-semibold text-emerald-700 shrink-0">
                    {isSelected ? '✓ নির্বাচিত' : d.badge}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sticky large live preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-20 bg-white border border-slate-200 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">{selectedMeta.name}</h3>
              <p className="text-xs text-slate-500">
                {selectedMeta.categoryLabel} • {selectedMeta.inkNote} • ৩০০ DPI ভেক্টর প্রিন্ট
              </p>
            </div>
            <button
              type="button"
              onClick={onGoToPrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              A4 প্রিন্ট প্ল্যান <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
            <VoterSlipCard
              voter={activeVoter}
              candidate={activeCandidate}
              designId={selectedDesignId}
              themeId={selectedThemeId}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

interface PosterEditorProps {
  posters: CustomPosterTemplate[];
  sampleVoter: VoterRecord | null;
  onSavePoster: (poster: CustomPosterTemplate) => void;
  onDeletePoster: (id: string) => void;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const CustomPosterEditorView: React.FC<PosterEditorProps> = ({
  posters,
  sampleVoter,
  onSavePoster,
  onDeletePoster,
  onNotify,
}) => {
  const [name, setName] = useState('কাস্টম পোস্টার টেমপ্লেট');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  const [bgDataUrl, setBgDataUrl] = useState('');
  const [boxX, setBoxX] = useState(6);
  const [boxY, setBoxY] = useState(32);
  const [boxWidth, setBoxWidth] = useState(62);
  const [boxHeight, setBoxHeight] = useState(54);
  const [fontSize, setFontSize] = useState(12);
  const [textColor, setTextColor] = useState('#0f172a');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [bgOpacity, setBgOpacity] = useState(0.92);
  const [borderRadius, setBorderRadius] = useState(8);
  const [showCenterLine, setShowCenterLine] = useState(true);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const previewVoter = sampleVoter || PREVIEW_ONLY_SAMPLE_VOTER;

  const handleUploadPoster = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readImageFileAsDataUrl(file);
    setBgDataUrl(url);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!stageRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: boxX,
      origY: boxY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    setBoxX(Math.max(0, Math.min(100 - boxWidth, dragRef.current.origX + dxPct)));
    setBoxY(Math.max(0, Math.min(100 - boxHeight, dragRef.current.origY + dyPct)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleSave = () => {
    if (!bgDataUrl) {
      onNotify('প্রথমে প্রার্থীর পোস্টার বা ব্যানারের ছবি আপলোড করুন।', 'error');
      return;
    }
    onSavePoster({
      id: generateId('pst'),
      name: name.trim() || 'কাস্টম পোস্টার',
      orientation,
      bgDataUrl,
      boxX,
      boxY,
      boxWidth,
      boxHeight,
      fontSize,
      textColor,
      bgColor,
      bgOpacity,
      borderRadius,
      showCenterLine,
      createdAt: Date.now(),
    });
    onNotify('কাস্টম পোস্টার টেমপ্লেট সংরক্ষণ করা হয়েছে!', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-2xl p-4 space-y-3.5">
          <div>
            <h3 className="text-base font-bold text-slate-900">কাস্টম পোস্টার ক্যানভাস এডিটর</h3>
            <p className="text-xs text-slate-500">
              যেকোনো রেডিমেড পোস্টার/ব্যানার আপলোড করে তার ওপর ভোটার তথ্যের বক্স মাউস দিয়ে টেনে বসান।
            </p>
          </div>

          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="টেমপ্লেটের নাম"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setOrientation('landscape')}
              className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                orientation === 'landscape'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              ল্যান্ডস্কেপ (আড়াআড়ি)
            </button>
            <button
              type="button"
              onClick={() => setOrientation('portrait')}
              className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                orientation === 'portrait'
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              পোর্ট্রেট (লম্বা)
            </button>
          </div>

          <label className="flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 py-3 text-xs font-bold cursor-pointer">
            <ImagePlus className="w-4 h-4" /> পোস্টার ছবি আপলোড করুন
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadPoster} />
          </label>

          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-medium text-slate-700">বক্সের প্রস্থ</span>
                <span className="font-mono tabular-nums">{Math.round(boxWidth)}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={96}
                value={boxWidth}
                onChange={(e) => setBoxWidth(Number(e.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-medium text-slate-700">বক্সের উচ্চতা</span>
                <span className="font-mono tabular-nums">{Math.round(boxHeight)}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={90}
                value={boxHeight}
                onChange={(e) => setBoxHeight(Number(e.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-medium text-slate-700">ফন্ট সাইজ</span>
                <span className="font-mono tabular-nums">{fontSize}px</span>
              </div>
              <input
                type="range"
                min={9}
                max={20}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <div className="flex justify-between mb-1">
                <span className="font-medium text-slate-700">বক্সের অস্বচ্ছতা</span>
                <span className="font-mono tabular-nums">{Math.round(bgOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgOpacity}
                onChange={(e) => setBgOpacity(Number(e.target.value))}
                className="w-full accent-emerald-700"
              />
            </div>
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="flex items-center justify-between border border-slate-200 rounded-lg px-2.5 py-1.5">
                <span>টেক্সট রঙ</span>
                <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} />
              </label>
              <label className="flex items-center justify-between border border-slate-200 rounded-lg px-2.5 py-1.5">
                <span>বক্স রঙ</span>
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
              </label>
            </div>
            <label className="flex items-center gap-2 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={showCenterLine}
                onChange={(e) => setShowCenterLine(e.target.checked)}
                className="accent-emerald-700"
              />
              ভোটকেন্দ্রের লাইন দেখান
            </label>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 text-sm font-bold cursor-pointer"
          >
            <Save className="w-4 h-4" /> টেমপ্লেট সংরক্ষণ করুন
          </button>
        </div>

        {/* Live draggable stage */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center min-h-[420px]">
          <div className="text-xs text-slate-500 mb-3 flex items-center gap-1.5">
            <Move className="w-3.5 h-3.5" /> ভোটার তথ্যের বক্সটি মাউস বা আঙুল দিয়ে টেনে পোস্টারের সুবিধাজনক জায়গায় বসান
          </div>
          <div
            ref={stageRef}
            className={`relative overflow-hidden border border-slate-300 rounded-xl bg-slate-100 select-none ${
              orientation === 'landscape'
                ? 'w-full max-w-[680px] aspect-[16/10]'
                : 'w-full max-w-[380px] aspect-[3/4]'
            }`}
          >
            {bgDataUrl ? (
              <img src={bgDataUrl} alt="পোস্টার" className="w-full h-full object-cover pointer-events-none" />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-sm">
                <ImagePlus className="w-10 h-10 mb-2" />
                পোস্টার ছবি আপলোড করলে এখানে দেখা যাবে
              </div>
            )}

            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                left: `${boxX}%`,
                top: `${boxY}%`,
                width: `${boxWidth}%`,
                height: `${boxHeight}%`,
                fontSize: `${fontSize}px`,
                color: textColor,
                backgroundColor: `color-mix(in srgb, ${bgColor} ${Math.round(bgOpacity * 100)}%, transparent)`,
                borderRadius: `${borderRadius}px`,
              }}
              className="slip-font absolute border-2 border-dashed border-emerald-600 p-3 cursor-move leading-snug overflow-hidden"
            >
              <div><strong>ক্রমিক নং:</strong> {previewVoter.serialNo} • <strong>ভোটার নং:</strong> {previewVoter.voterNo}</div>
              <div><strong>নাম:</strong> {previewVoter.name}</div>
              <div><strong>পিতা/স্বামী:</strong> {previewVoter.fatherOrHusband}</div>
              <div><strong>মাতা:</strong> {previewVoter.mother}</div>
              <div><strong>জন্ম ও পেশা:</strong> {previewVoter.dob} • {previewVoter.occupation}</div>
              <div><strong>ঠিকানা:</strong> {previewVoter.address}</div>
              {showCenterLine && (
                <div className="mt-1 pt-1 border-t border-current/25">
                  <strong>ভোটকেন্দ্র:</strong> নির্ধারিত ভোটকেন্দ্র
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-3 text-xs text-slate-500">
            <span>কোণার গোলাকার ভাব:</span>
            <input
              type="range"
              min={0}
              max={24}
              value={borderRadius}
              onChange={(e) => setBorderRadius(Number(e.target.value))}
              className="w-28 accent-emerald-700"
            />
          </div>
        </div>
      </div>

      {/* Saved custom posters */}
      {posters.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h4 className="text-sm font-bold text-slate-900 mb-3">সংরক্ষিত কাস্টম পোস্টার ({formatBnNumber(posters.length)}টি)</h4>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {posters.map((p) => (
              <div key={p.id} className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                <img src={p.bgDataUrl} alt={p.name} className="w-full h-28 object-cover" />
                <div className="p-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold truncate">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => onDeletePoster(p.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

interface BatchPrintViewProps {
  voters: VoterRecord[];
  centers: PollingCenter[];
  candidate: CandidateProfile | null;
  designId: SlipDesignId;
  themeId: ColorThemeId;
  posters: CustomPosterTemplate[];
  onChangeDesign: (id: SlipDesignId) => void;
  onChangeTheme: (id: ColorThemeId) => void;
  onLogPrint: (entry: {
    centerId: string;
    centerName: string;
    voterCount: number;
    slipsPerPage: number;
    genderFilter: string;
  }) => void;
}

export const BatchPrintView: React.FC<BatchPrintViewProps> = ({
  voters,
  centers,
  candidate,
  designId,
  themeId,
  posters,
  onChangeDesign,
  onChangeTheme,
  onLogPrint,
}) => {
  const [centerFilter, setCenterFilter] = useState<string>('all');
  const [genderFilter, setGenderFilter] = useState<'all' | 'পুরুষ' | 'মহিলা'>('all');
  const [sortOrder, setSortOrder] = useState<'serial' | 'house'>('serial');
  const [slipsPerPage, setSlipsPerPage] = useState<2 | 4 | 6 | 8 | 9>(6);
  const [bwMode, setBwMode] = useState(false);
  const [useCustomPosterId, setUseCustomPosterId] = useState<string>('');
  const [maxPreviewPages, setMaxPreviewPages] = useState(5);

  const activeCandidate = candidate || PREVIEW_ONLY_SAMPLE_CANDIDATE;
  const activePoster = posters.find((p) => p.id === useCustomPosterId);

  const filteredVoters = useMemo(() => {
    return voters.filter((v) => {
      if (centerFilter !== 'all' && v.centerId !== centerFilter) return false;
      if (genderFilter !== 'all' && v.gender !== genderFilter) return false;
      return true;
    });
  }, [voters, centerFilter, genderFilter]);

  const householdGroups = useMemo(() => {
    if (sortOrder !== 'house') return [];
    return groupVotersByHousehold(filteredVoters);
  }, [filteredVoters, sortOrder]);

  const orderedEntries = useMemo(() => {
    if (sortOrder === 'house') {
      return householdGroups.flatMap((g) =>
        g.members.map((voter) => ({ voter, houseNo: g.houseNumber }))
      );
    }
    return filteredVoters.map((voter) => ({ voter, houseNo: 0 }));
  }, [filteredVoters, householdGroups, sortOrder]);

  const centerMap = useMemo(() => {
    const m = new Map<string, string>();
    centers.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [centers]);

  const pages = useMemo(() => {
    const chunks: Array<Array<{ voter: VoterRecord; houseNo: number }>> = [];
    for (let i = 0; i < orderedEntries.length; i += slipsPerPage) {
      chunks.push(orderedEntries.slice(i, i + slipsPerPage));
    }
    return chunks;
  }, [orderedEntries, slipsPerPage]);

  const gridClass =
    slipsPerPage === 2
      ? 'grid-cols-1 gap-4'
      : slipsPerPage === 9
        ? 'grid-cols-3 gap-1.5'
        : slipsPerPage === 4
          ? 'grid-cols-2 gap-3'
          : slipsPerPage === 6
            ? 'grid-cols-2 gap-2.5'
            : 'grid-cols-2 gap-2';

  const handlePrint = () => {
    const centerName =
      centerFilter === 'all' ? 'সব কেন্দ্র' : centerMap.get(centerFilter) || 'নির্বাচিত কেন্দ্র';
    onLogPrint({
      centerId: centerFilter,
      centerName,
      voterCount: filteredVoters.length,
      slipsPerPage,
      genderFilter: genderFilter === 'all' ? 'সকল' : genderFilter,
    });
    window.print();
  };

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 no-print">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">A4 ভেক্টর স্লিপ প্রিন্ট ও PDF জেনারেটর</h2>
            <p className="text-xs text-slate-500">
              পুরুষ ও মহিলা আলাদা তালিকা, কাটিং গাইডসহ প্রতি A4 পেজে ২/৪/৬/৮টি স্লিপ — প্রিন্ট ডায়ালগ থেকে সরাসরি “Save as PDF” করুন (কোনো বাংলা যুক্তবর্ণ ভাঙবে না)।
            </p>
          </div>
          <button
            type="button"
            disabled={filteredVoters.length === 0}
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2.5 text-sm font-bold cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            A4 প্রিন্ট / PDF সেভ ({formatBnNumber(pages.length)} পৃষ্ঠা)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">ভোটকেন্দ্র</label>
            <select
              value={centerFilter}
              onChange={(e) => setCenterFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">সব ভোটকেন্দ্র ({formatBnNumber(voters.length)})</option>
              {centers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">সাজানোর ক্রম</label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'serial' | 'house')}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="serial">ক্রমিক অনুযায়ী</option>
              <option value="house">বাড়ি অনুযায়ী (তালিকাসহ)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">পুরুষ / মহিলা আলাদা</label>
            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as typeof genderFilter)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">সকল ভোটার</option>
              <option value="পুরুষ">শুধু পুরুষ</option>
              <option value="মহিলা">শুধু মহিলা</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">প্রতি A4 পেজে স্লিপ</label>
            <select
              value={slipsPerPage}
              onChange={(e) => setSlipsPerPage(Number(e.target.value) as 2 | 4 | 6 | 8 | 9)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value={2}>২টি স্লিপ (বড়)</option>
              <option value={4}>৪টি স্লিপ (প্রিমিয়াম)</option>
              <option value={6}>৬টি স্লিপ (জনপ্রিয়)</option>
              <option value={8}>৮টি স্লিপ (সাশ্রয়ী)</option>
              <option value={9}>৯টি স্লিপ (৩×৩ গ্রিড)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">ডিজাইন / কাস্টম পোস্টার</label>
            <select
              value={useCustomPosterId || designId}
              onChange={(e) => {
                const val = e.target.value;
                if (posters.some((p) => p.id === val)) {
                  setUseCustomPosterId(val);
                } else {
                  setUseCustomPosterId('');
                  onChangeDesign(val as SlipDesignId);
                }
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <optgroup label="১৬টি বিল্ট-ইন ডিজাইন">
                {SLIP_DESIGNS.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </optgroup>
              {posters.length > 0 && (
                <optgroup label="সংরক্ষিত কাস্টম পোস্টার">
                  {posters.map((p) => (
                    <option key={p.id} value={p.id}>পোস্টার: {p.name}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">রঙ ও ফটোকপি</label>
            <div className="flex items-center gap-2">
              <select
                value={themeId}
                onChange={(e) => onChangeTheme(e.target.value as ColorThemeId)}
                className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
              >
                {COLOR_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <label className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 shrink-0 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bwMode}
                  onChange={(e) => setBwMode(e.target.checked)}
                  className="accent-slate-900"
                />
                সাদা-কালো
              </label>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums pt-1 border-t border-slate-100">
          <span>
            নির্বাচিত ভোটার: <strong className="font-mono text-slate-900">{formatBnNumber(filteredVoters.length)}</strong> জন • মোট A4 পৃষ্ঠা: <strong className="font-mono text-slate-900">{formatBnNumber(pages.length)}</strong>
          </span>
          {pages.length > maxPreviewPages && (
            <button
              type="button"
              onClick={() => setMaxPreviewPages((m) => m + 5)}
              className="text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              আরও প্রিভিউ পৃষ্ঠা দেখান
            </button>
          )}
        </div>
      </div>

      {filteredVoters.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl py-16 text-center text-sm text-slate-500 no-print">
          প্রিন্ট করার জন্য কোনো ভোটার পাওয়া যায়নি। প্রথমে PDF / ছবি OCR করুন অথবা ফিল্টার পরিবর্তন করুন।
        </div>
      ) : (
        <div className="space-y-6">
          {/* Printable Household Checklist Summary when sorted by house */}
          {sortOrder === 'house' && householdGroups.length > 0 && (
            <div className="print-page bg-white border border-slate-300 shadow-sm mx-auto p-4 max-w-[210mm]">
              <div className="mb-3 pb-2 border-b border-slate-300 flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  বাড়িভিত্তিক ভোটার স্লিপ বিতরণ তালিকা ({formatBnNumber(householdGroups.length)}টি বাড়ি)
                </h3>
                <span className="text-xs text-slate-600">
                  মোট ভোটার: {formatBnNumber(filteredVoters.length)} জন
                </span>
              </div>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-2 py-1.5 text-left w-14">বাড়ি</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">ঠিকানা / বাড়ি</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left">ভোটার (ক্রমিক - নাম)</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-center w-12">জন</th>
                    <th className="border border-slate-300 px-2 py-1.5 text-left w-28">দেওয়া হয়েছে</th>
                  </tr>
                </thead>
                <tbody>
                  {householdGroups.map((g) => (
                    <tr key={g.houseNumber} className="break-inside-avoid">
                      <td className="border border-slate-300 px-2 py-1.5 font-bold tabular-nums">
                        {formatBnNumber(g.houseNumber)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5">{g.label}</td>
                      <td className="border border-slate-300 px-2 py-1.5 leading-relaxed">
                        {g.members.map((m) => `${m.serialNo || '-'} - ${m.name}`).join(', ')}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-center tabular-nums font-semibold">
                        {formatBnNumber(g.members.length)}
                      </td>
                      <td className="border border-slate-300 px-2 py-1.5 text-sm tracking-widest">
                        {'☐ '.repeat(Math.min(g.members.length, 6))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {pages.map((chunk, pageIdx) => {
            const showOnScreen = pageIdx < maxPreviewPages;
            return (
              <div
                key={pageIdx}
                className={`print-page bg-white border border-slate-300 shadow-sm mx-auto p-3 max-w-[210mm] ${
                  showOnScreen ? 'block' : 'hidden print:block'
                }`}
              >
                <div className={`grid ${gridClass}`}>
                  {chunk.map(({ voter, houseNo }) => {
                    const ctrName = centerMap.get(voter.centerId);
                    return (
                      <div
                        key={voter.id}
                        className="border border-dashed border-slate-400 p-1 rounded-sm relative"
                      >
                        {houseNo > 0 && (
                          <div className="text-[10px] font-bold text-emerald-900 bg-emerald-50 border-b border-emerald-200 px-1.5 py-0.5 mb-0.5">
                            বাড়ি {formatBnNumber(houseNo)}
                          </div>
                        )}
                        {activePoster ? (
                          <div
                            className={`relative overflow-hidden w-full ${
                              activePoster.orientation === 'landscape'
                                ? 'aspect-[16/10]'
                                : 'aspect-[3/4]'
                            } ${bwMode ? 'bw-filter' : ''}`}
                          >
                            <img
                              src={activePoster.bgDataUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                            <div
                              style={{
                                left: `${activePoster.boxX}%`,
                                top: `${activePoster.boxY}%`,
                                width: `${activePoster.boxWidth}%`,
                                height: `${activePoster.boxHeight}%`,
                                fontSize: `${Math.max(7, activePoster.fontSize * (slipsPerPage >= 6 ? 0.68 : 0.85))}px`,
                                color: activePoster.textColor,
                                backgroundColor: `color-mix(in srgb, ${activePoster.bgColor} ${Math.round(activePoster.bgOpacity * 100)}%, transparent)`,
                                borderRadius: `${activePoster.borderRadius}px`,
                              }}
                              className="slip-font absolute p-1.5 leading-tight overflow-hidden"
                            >
                              <div><strong>ক্রমিক:</strong> {voter.serialNo} • <strong>নং:</strong> {voter.voterNo}</div>
                              <div><strong>নাম:</strong> {voter.name}</div>
                              <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband}</div>
                              <div><strong>মাতা:</strong> {voter.mother}</div>
                              <div><strong>জন্ম:</strong> {voter.dob}</div>
                              <div><strong>ঠিকানা:</strong> {voter.address || voter.village}</div>
                              {activePoster.showCenterLine && (
                                <div><strong>কেন্দ্র:</strong> {ctrName || 'নির্ধারিত কেন্দ্র'}</div>
                              )}
                            </div>
                          </div>
                        ) : (
                          <VoterSlipCard
                            voter={voter}
                            candidate={activeCandidate}
                            designId={designId}
                            themeId={themeId}
                            centerName={ctrName}
                            compact={slipsPerPage >= 6}
                            forceBw={bwMode}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
