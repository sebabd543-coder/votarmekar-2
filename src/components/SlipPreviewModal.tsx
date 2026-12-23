import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import type {
  CandidateProfile,
  ColorThemeId,
  SlipDesignId,
  VoterRecord,
} from '../types';
import { ThermalPosSlip, VoterSlipCard } from './VoterSlipCard';
import { buildWhatsAppSlipText, exportElementAsHighResPng } from '../lib/export';
import { getSlipDesign } from '../lib/slipDesigns';

interface SlipPreviewModalProps {
  voter: VoterRecord | null;
  candidate: CandidateProfile;
  designId: SlipDesignId;
  themeId: ColorThemeId;
  centerName?: string;
  onClose: () => void;
  onLogPrint?: (mode: 'png' | 'pos-58mm' | 'a4-print') => void;
}

export const SlipPreviewModal: React.FC<SlipPreviewModalProps> = ({
  voter,
  candidate,
  designId,
  themeId,
  centerName,
  onClose,
  onLogPrint,
}) => {
  const [posMode, setPosMode] = useState(false);
  const [bwMode, setBwMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const slipRef = useRef<HTMLDivElement>(null);

  if (!voter) return null;

  const handleSavePng = async () => {
    if (!slipRef.current) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const safeSerial = (voter.serialNo || 'slip').replace(/\s+/g, '_');
      await exportElementAsHighResPng(
        slipRef.current,
        `voter-slip-${safeSerial}-${posMode ? 'pos58' : '300dpi'}.png`,
        posMode ? 3 : 3.2
      );
      onLogPrint?.('png');
    } catch {
      setErrorMsg('PNG সেভ করতে সমস্যা হয়েছে। অনুগ্রহ করে প্রিন্ট অপশন ব্যবহার করুন।');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppSlipText(voter, candidate, centerName);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setErrorMsg('ক্লিপবোর্ডে কপি করা যায়নি।');
    }
  };

  const handlePrint = () => {
    onLogPrint?.(posMode ? 'pos-58mm' : 'a4-print');
    window.print();
  };

  const designMeta = getSlipDesign(designId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px] p-4 no-print"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl overflow-hidden bg-white border border-slate-200 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dark header bar matching reference screenshot */}
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">
              ভোটার স্লিপ — {voter.name} (ক্রমিক: {voter.serialNo || '—'})
            </h3>
            <p className="text-[11px] text-slate-400 truncate">
              ডিজাইন: {designMeta.name}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPosMode((p) => !p)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                posMode
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              ৫৮মিমি POS
            </button>
            <button
              type="button"
              onClick={() => setBwMode((b) => !b)}
              className={`px-3 py-1 rounded-full text-xs font-semibold border transition cursor-pointer whitespace-nowrap ${
                bwMode
                  ? 'bg-white text-slate-950 border-white'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              সাদা-কালো
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Slip preview canvas */}
        <div className="p-6 bg-slate-100 flex items-center justify-center overflow-auto max-h-[65vh]">
          <div ref={slipRef} className={posMode ? 'bg-white p-2' : 'w-full max-w-[540px]'}>
            {posMode ? (
              <ThermalPosSlip voter={voter} candidate={candidate} centerName={centerName} />
            ) : (
              <VoterSlipCard
                voter={voter}
                candidate={candidate}
                designId={designId}
                themeId={themeId}
                centerName={centerName}
                forceBw={bwMode}
              />
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="px-5 py-2 bg-red-50 text-red-700 text-xs font-medium border-t border-red-100">
            {errorMsg}
          </div>
        )}

        {/* Action buttons */}
        <div className="p-4 bg-white border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleSavePng}
            disabled={saving}
            className="flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold py-2.5 px-4 transition cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            {saving ? 'সেভ হচ্ছে...' : '৩০০ DPI PNG সেভ'}
          </button>
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold py-2.5 px-4 transition cursor-pointer whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
            {copied ? 'WhatsApp মেসেজ কপি হয়েছে' : 'কপি / WhatsApp'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold py-2.5 px-4 transition cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট করুন
          </button>
        </div>

        {/* Hidden printable copy for direct browser print */}
        <div className="px-5 pb-3 text-[11px] text-slate-500 flex items-center justify-between">
          <span>বাংলা যুক্তবর্ণ নিখুঁত রাখতে ভেক্টর প্রিন্ট ও উচ্চ-রেজোলিউশন PNG ব্যবহার করুন।</span>
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium cursor-pointer"
          >
            <Copy className="w-3 h-3" /> টেক্সট কপি
          </button>
        </div>
      </div>

      {/* Dedicated print-only element */}
      <div className="print-only fixed inset-0 bg-white p-6">
        <div className={posMode ? 'print-pos-mode' : 'max-w-[140mm] mx-auto'}>
          {posMode ? (
            <ThermalPosSlip voter={voter} candidate={candidate} centerName={centerName} />
          ) : (
            <VoterSlipCard
              voter={voter}
              candidate={candidate}
              designId={designId}
              themeId={themeId}
              centerName={centerName}
              forceBw={bwMode}
            />
          )}
        </div>
      </div>
    </div>
  );
};
