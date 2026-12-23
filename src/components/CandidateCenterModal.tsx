import React, { useState } from 'react';
import { Building2, ImagePlus, Trash2, Upload, UserCheck, X } from 'lucide-react';
import type { CandidateProfile, ColorThemeId, PollingCenter, SlipDesignId } from '../types';
import { ELECTION_SYMBOLS, ElectionSymbolBadge } from '../lib/symbols';
import { COLOR_THEMES, SLIP_DESIGNS } from '../lib/slipDesigns';
import { generateId } from '../lib/bengali';
import { readImageFileAsDataUrl } from '../lib/pdfRenderer';

interface CandidateModalProps {
  isOpen: boolean;
  editing: CandidateProfile | null;
  onSave: (candidate: CandidateProfile) => void;
  onDelete?: (id: string) => void;
  onClose: () => void;
}

export const CandidateModal: React.FC<CandidateModalProps> = ({
  isOpen,
  editing,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(editing?.name || '');
  const [designation, setDesignation] = useState(editing?.designation || 'চেয়ারম্যান পদপ্রার্থী');
  const [electionTitle, setElectionTitle] = useState(
    editing?.electionTitle || 'আসন্ন ইউনিয়ন পরিষদ নির্বাচন ২০২৬'
  );
  const [areaLabel, setAreaLabel] = useState(editing?.areaLabel || '');
  const [symbolId, setSymbolId] = useState(editing?.symbolId || 'rooster');
  const [symbolName, setSymbolName] = useState(editing?.symbolName || 'মোরগ মার্কা');
  const [customSymbolDataUrl, setCustomSymbolDataUrl] = useState(
    editing?.customSymbolDataUrl || ''
  );
  const [photoDataUrl, setPhotoDataUrl] = useState(editing?.photoDataUrl || '');
  const [slogan, setSlogan] = useState(
    editing?.slogan || 'মোরগ মার্কায় আপনার মূল্যবান ভোট দিয়ে জয়যুক্ত করুন'
  );
  const [phone, setPhone] = useState(editing?.phone || '');
  const [defaultDesignId, setDefaultDesignId] = useState<SlipDesignId>(
    editing?.defaultDesignId || 'emerald-wave'
  );
  const [defaultThemeId, setDefaultThemeId] = useState<ColorThemeId>(
    editing?.defaultThemeId || 'emerald'
  );
  const [symbolFilter, setSymbolFilter] = useState('');

  if (!isOpen) return null;

  const filteredSymbols = ELECTION_SYMBOLS.filter(
    (s) => !symbolFilter.trim() || s.name.includes(symbolFilter.trim())
  );

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readImageFileAsDataUrl(file);
    setPhotoDataUrl(url);
  };

  const handleSymbolUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await readImageFileAsDataUrl(file);
    setCustomSymbolDataUrl(url);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editing?.id || generateId('cand'),
      name: name.trim(),
      designation: designation.trim(),
      electionTitle: electionTitle.trim(),
      areaLabel: areaLabel.trim(),
      symbolId,
      symbolName: symbolName.trim(),
      customSymbolDataUrl: customSymbolDataUrl || undefined,
      photoDataUrl: photoDataUrl || undefined,
      slogan: slogan.trim(),
      phone: phone.trim(),
      defaultDesignId,
      defaultThemeId,
      createdAt: editing?.createdAt || Date.now(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 no-print"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white border border-slate-200 shadow-2xl"
      >
        <div className="sticky top-0 z-10 bg-white px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
              <UserCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'প্রার্থীর তথ্য সম্পাদনা' : 'নতুন প্রার্থী যোগ করুন'}
              </h3>
              <p className="text-xs text-slate-500">স্লিপ ও ব্যানারে এই তথ্য স্বয়ংক্রিয়ভাবে যুক্ত হবে</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">প্রার্থীর নাম *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: মোঃ শহিদুল ইসলাম"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">পদবি</label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="চেয়ারম্যান / মেম্বার / মেয়র পদপ্রার্থী"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">নির্বাচনের শিরোনাম</label>
              <input
                type="text"
                value={electionTitle}
                onChange={(e) => setElectionTitle(e.target.value)}
                placeholder="আসন্ন ইউনিয়ন পরিষদ নির্বাচন ২০২৬"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">এলাকা / ইউনিয়ন / ওয়ার্ড</label>
              <input
                type="text"
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                placeholder="যেমন: ৩নং ওয়ার্ড, কচুন্দরা ইউনিয়ন"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">প্রতীকের নাম</label>
              <input
                type="text"
                value={symbolName}
                onChange={(e) => setSymbolName(e.target.value)}
                placeholder="যেমন: মোরগ মার্কা"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">মোবাইল নম্বর (ঐচ্ছিক)</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="০১৭০০-০০০০০০"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">স্লোগান / ভোটের আহ্বান</label>
            <input
              type="text"
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              placeholder="আপনার মূল্যবান ভোট দিয়ে জয়যুক্ত করুন"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
            />
          </div>

          {/* Photo & custom symbol uploads */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 hover:border-emerald-500 cursor-pointer transition">
              <div className="w-12 h-14 rounded-lg bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
                {photoDataUrl ? (
                  <img src={photoDataUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  <ImagePlus className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <div className="text-xs">
                <div className="font-semibold text-slate-800">প্রার্থীর ছবি আপলোড</div>
                <div className="text-slate-500">JPG / PNG (ঐচ্ছিক)</div>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
            </label>

            <label className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3 hover:border-emerald-500 cursor-pointer transition">
              <div className="w-12 h-12 rounded-full bg-slate-100 overflow-hidden flex items-center justify-center shrink-0 border border-slate-200 p-1.5">
                <ElectionSymbolBadge
                  symbolId={symbolId}
                  customSymbolDataUrl={customSymbolDataUrl}
                  color="#047857"
                  className="w-full h-full"
                />
              </div>
              <div className="text-xs">
                <div className="font-semibold text-slate-800 inline-flex items-center gap-1">
                  <Upload className="w-3 h-3" /> নিজস্ব প্রতীক ছবি
                </div>
                <div className="text-slate-500">নিজস্ব মার্কার PNG/SVG দিন</div>
              </div>
              <input type="file" accept="image/*" className="hidden" onChange={handleSymbolUpload} />
            </label>
          </div>

          {/* Default design & theme */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ডিফল্ট স্লিপ ডিজাইন</label>
              <select
                value={defaultDesignId}
                onChange={(e) => setDefaultDesignId(e.target.value as SlipDesignId)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {SLIP_DESIGNS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.categoryLabel})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ডিফল্ট কালার থিম</label>
              <select
                value={defaultThemeId}
                onChange={(e) => setDefaultThemeId(e.target.value as ColorThemeId)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                {COLOR_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Election symbol grid picker */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                ভেক্টর নির্বাচনী প্রতীক বাছাই করুন ({ELECTION_SYMBOLS.length}টি)
              </label>
              <input
                type="text"
                value={symbolFilter}
                onChange={(e) => setSymbolFilter(e.target.value)}
                placeholder="প্রতীক খুঁজুন..."
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs w-36"
              />
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto p-1 border border-slate-200 rounded-xl bg-slate-50">
              {filteredSymbols.map((sym) => {
                const selected = !customSymbolDataUrl && symbolId === sym.id;
                return (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => {
                      setCustomSymbolDataUrl('');
                      setSymbolId(sym.id);
                      setSymbolName(`${sym.name} মার্কা`);
                      setSlogan(`${sym.name} মার্কায় আপনার মূল্যবান ভোট দিয়ে জয়যুক্ত করুন`);
                    }}
                    className={`flex flex-col items-center justify-center p-2 rounded-lg border text-center transition cursor-pointer ${
                      selected
                        ? 'border-emerald-600 bg-emerald-50 ring-1 ring-emerald-500'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="w-8 h-8">{sym.render(selected ? '#047857' : '#1e293b')}</div>
                    <span className="text-[10.5px] font-medium text-slate-800 mt-1 truncate w-full">
                      {sym.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex items-center justify-between gap-2">
          <div>
            {editing && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editing.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 px-3 py-2 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" /> মুছে ফেলুন
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-white cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer"
            >
              সংরক্ষণ করুন
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

interface CenterModalProps {
  isOpen: boolean;
  editing: PollingCenter | null;
  onSave: (center: PollingCenter) => void;
  onClose: () => void;
}

export const CenterModal: React.FC<CenterModalProps> = ({
  isOpen,
  editing,
  onSave,
  onClose,
}) => {
  const [name, setName] = useState(editing?.name || '');
  const [district, setDistrict] = useState(editing?.district || '');
  const [upazila, setUpazila] = useState(editing?.upazila || '');
  const [unionOrMunicipality, setUnionOrMunicipality] = useState(
    editing?.unionOrMunicipality || ''
  );
  const [wardNo, setWardNo] = useState(editing?.wardNo || '');
  const [voterArea, setVoterArea] = useState(editing?.voterArea || '');
  const [village, setVillage] = useState(editing?.village || '');
  const [publishDate, setPublishDate] = useState(editing?.publishDate || '');
  const [status, setStatus] = useState<PollingCenter['status']>(editing?.status || 'usable');
  const [notes, setNotes] = useState(editing?.notes || '');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: editing?.id || generateId('ctr'),
      name: name.trim(),
      district: district.trim(),
      upazila: upazila.trim(),
      unionOrMunicipality: unionOrMunicipality.trim(),
      wardNo: wardNo.trim(),
      voterArea: voterArea.trim(),
      village: village.trim(),
      publishDate: publishDate.trim(),
      listGender: editing?.listGender || 'মিশ্র',
      status,
      notes: notes.trim(),
      createdAt: editing?.createdAt || Date.now(),
      updatedAt: Date.now(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 no-print"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-bold text-slate-900">
              {editing ? 'ভোটকেন্দ্র সম্পাদনা' : 'নতুন ভোটকেন্দ্র যোগ করুন'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">ভোটকেন্দ্রের নাম *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="যেমন: কচুন্দরা সরকারি প্রাথমিক বিদ্যালয়"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">জেলা</label>
            <input
              type="text"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">উপজেলা / থানা</label>
            <input
              type="text"
              value={upazila}
              onChange={(e) => setUpazila(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ইউনিয়ন / পৌরসভা</label>
            <input
              type="text"
              value={unionOrMunicipality}
              onChange={(e) => setUnionOrMunicipality(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ওয়ার্ড নং</label>
            <input
              type="text"
              value={wardNo}
              onChange={(e) => setWardNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">ভোটার এলাকা / গ্রাম</label>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">অবস্থা (Status)</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as PollingCenter['status'])}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="usable">পুনঃব্যবহারযোগ্য (Usable)</option>
              <option value="complete">সম্পন্ন (Complete)</option>
              <option value="pending">অপেক্ষমাণ (Pending)</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">নোট (ঐচ্ছিক)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="কোনো অতিরিক্ত তথ্য..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-white cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            className="px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer"
          >
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  );
};
