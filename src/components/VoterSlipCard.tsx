import React from 'react';
import { User } from 'lucide-react';
import type {
  CandidateProfile,
  ColorThemeId,
  SlipDesignId,
  VoterRecord,
} from '../types';
import { getColorTheme } from '../lib/slipDesigns';
import { ElectionSymbolBadge } from '../lib/symbols';

interface VoterSlipCardProps {
  voter: VoterRecord;
  candidate: CandidateProfile;
  designId: SlipDesignId;
  themeId: ColorThemeId;
  centerName?: string;
  compact?: boolean;
  forceBw?: boolean;
  className?: string;
}

function CandidatePhoto({
  photoDataUrl,
  size = 'w-12 h-14',
  rounded = 'rounded',
  borderColor,
}: {
  photoDataUrl?: string;
  size?: string;
  rounded?: string;
  borderColor?: string;
}) {
  return (
    <div
      className={`${size} ${rounded} shrink-0 overflow-hidden bg-slate-100 flex items-center justify-center border`}
      style={{ borderColor: borderColor || '#cbd5e1' }}
    >
      {photoDataUrl ? (
        <img src={photoDataUrl} alt="প্রার্থীর ছবি" className="w-full h-full object-cover" />
      ) : (
        <User className="w-2/3 h-2/3 text-slate-400" strokeWidth={1.6} />
      )}
    </div>
  );
}

function SymbolCircle({
  candidate,
  color,
  size = 'w-12 h-12',
  borderColor,
}: {
  candidate: CandidateProfile;
  color: string;
  size?: string;
  borderColor?: string;
}) {
  return (
    <div
      className={`${size} rounded-full bg-white shrink-0 flex items-center justify-center p-1.5 border-2`}
      style={{ borderColor: borderColor || color }}
    >
      <ElectionSymbolBadge
        symbolId={candidate.symbolId}
        customSymbolDataUrl={candidate.customSymbolDataUrl}
        color={color}
        className="w-full h-full"
      />
    </div>
  );
}

export const VoterSlipCard: React.FC<VoterSlipCardProps> = ({
  voter,
  candidate,
  designId,
  themeId,
  centerName,
  compact = false,
  forceBw = false,
  className = '',
}) => {
  const baseTheme = getColorTheme(themeId);
  const theme = forceBw
    ? {
        id: 'bw' as const,
        name: 'সাদা-কালো',
        primary: '#111827',
        primaryDark: '#000000',
        accent: '#374151',
        lightBg: '#f9fafb',
        border: '#111827',
        isBw: true,
      }
    : baseTheme;

  const displayCenter =
    centerName ||
    [voter.unionOrMunicipality, voter.upazila].filter(Boolean).join(', ') ||
    'নির্ধারিত ভোটকেন্দ্র';
  const displayAddress =
    voter.address ||
    [voter.village, voter.unionOrMunicipality, voter.upazila, voter.district]
      .filter(Boolean)
      .join(', ') ||
    '—';
  const dobAndJob = [voter.dob, voter.occupation].filter(Boolean).join(' • ') || '—';

  const padClass = compact ? 'text-[9px] leading-[1.32]' : 'text-[11px] leading-[1.45]';

  // --- Shared info two-column block (matches Screenshots 1, 2, 6) ---
  const infoGrid = (accentDotColor: string, borderCol = '#cbd5e1') => (
    <div
      className="grid grid-cols-2 rounded overflow-hidden border bg-white"
      style={{ borderColor: borderCol }}
    >
      <div
        className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'} border-r`}
        style={{ borderColor: borderCol }}
      >
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: accentDotColor }} />
          <span className="font-semibold text-slate-900 tabular-nums">
            ক্রমিক নং: <span className="font-mono">{voter.serialNo || '—'}</span>
          </span>
        </div>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: accentDotColor }} />
          <span className="font-semibold text-slate-900 tabular-nums break-all">
            ভোটার নং: <span className="font-mono">{voter.voterNo || '—'}</span>
          </span>
        </div>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: accentDotColor }} />
          <span className="text-slate-900">
            <strong className="font-semibold">নাম:</strong> {voter.name || '—'}
          </span>
        </div>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: accentDotColor }} />
          <span className="text-slate-800">
            <strong className="font-semibold">পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'}
          </span>
        </div>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: accentDotColor }} />
          <span className="text-slate-800">
            <strong className="font-semibold">মাতা:</strong> {voter.mother || '—'}
          </span>
        </div>
      </div>
      <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'}`}>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: theme.accent }} />
          <span className="text-slate-800 tabular-nums">
            <strong className="font-semibold">জন্ম ও পেশা:</strong> {dobAndJob}
          </span>
        </div>
        <div className="flex items-start gap-1">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: theme.accent }} />
          <span className="text-slate-800">
            <strong className="font-semibold">ঠিকানা:</strong> {displayAddress}
          </span>
        </div>
        <div className="flex items-start gap-1 pt-0.5">
          <span className="mt-[4px] w-1 h-1 rounded-full shrink-0" style={{ background: theme.accent }} />
          <span className="text-slate-900">
            <strong className="font-semibold">ভোটকেন্দ্র:</strong> {displayCenter}
          </span>
        </div>
      </div>
    </div>
  );

  // ================= 1. COLOR WAVE DESIGNS (4) =================
  if (
    designId === 'emerald-wave' ||
    designId === 'royal-wave' ||
    designId === 'ribbon-banner' ||
    designId === 'dual-arc'
  ) {
    return (
      <div
        className={`slip-font relative overflow-hidden rounded-lg bg-white border border-slate-300 w-full ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
      >
        {/* Top wave header */}
        <div className="relative text-white text-center" style={{ backgroundColor: theme.primary }}>
          <div className={compact ? 'px-2 pt-1.5 pb-2.5' : 'px-4 pt-2.5 pb-3.5'}>
            <div className={compact ? 'text-[8px] opacity-90' : 'text-[11px] opacity-95 font-medium'}>
              {candidate.electionTitle || 'আসন্ন নির্বাচন'}
            </div>
            <div className={compact ? 'text-[12px] font-bold tracking-tight' : 'text-[18px] font-extrabold tracking-tight'}>
              ভোটার স্লিপ
            </div>
          </div>
          {designId === 'emerald-wave' && (
            <svg viewBox="0 0 400 18" className="w-full h-3 block -mb-px" preserveAspectRatio="none">
              <path d="M0,4 Q200,18 400,2 L400,18 L0,18 Z" fill={theme.accent} />
              <path d="M0,10 Q200,20 400,8 L400,18 L0,18 Z" fill="#ffffff" />
            </svg>
          )}
          {designId === 'royal-wave' && (
            <svg viewBox="0 0 400 18" className="w-full h-3 block -mb-px" preserveAspectRatio="none">
              <path d="M0,12 C100,0 300,20 400,4 L400,18 L0,18 Z" fill={theme.accent} />
              <path d="M0,15 C110,6 290,22 400,10 L400,18 L0,18 Z" fill="#ffffff" />
            </svg>
          )}
          {designId === 'ribbon-banner' && (
            <div className="h-1.5 w-full" style={{ backgroundColor: theme.accent }} />
          )}
          {designId === 'dual-arc' && (
            <svg viewBox="0 0 400 16" className="w-full h-2.5 block -mb-px" preserveAspectRatio="none">
              <polygon points="0,16 400,0 400,16" fill="#ffffff" />
              <line x1="0" y1="15" x2="400" y2="1" stroke={theme.accent} strokeWidth="3" />
            </svg>
          )}
        </div>

        {/* Candidate strip */}
        <div className={compact ? 'px-2 pt-1 pb-1.5' : 'px-3.5 pt-2 pb-2.5'}>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <CandidatePhoto
              photoDataUrl={candidate.photoDataUrl}
              size={compact ? 'w-9 h-10' : 'w-14 h-16'}
              borderColor={theme.primary}
            />
            <div className="flex-1 text-center min-w-0">
              <div
                className={`${compact ? 'text-[11px]' : 'text-[16px]'} font-extrabold truncate`}
                style={{ color: theme.primaryDark }}
              >
                {candidate.name}
              </div>
              <div className={`${compact ? 'text-[8px]' : 'text-[11px]'} text-slate-700 font-medium truncate`}>
                {candidate.designation}
                {candidate.areaLabel ? ` • ${candidate.areaLabel}` : ''}
              </div>
              {candidate.symbolName && (
                <div
                  className={`inline-block mt-1 rounded-full text-white font-bold ${compact ? 'px-2 py-0.5 text-[7.5px]' : 'px-4 py-0.5 text-[11px]'}`}
                  style={{ backgroundColor: theme.accent }}
                >
                  {candidate.symbolName}
                </div>
              )}
            </div>
            <SymbolCircle
              candidate={candidate}
              color={theme.primary}
              size={compact ? 'w-9 h-9' : 'w-14 h-14'}
              borderColor={theme.primaryDark}
            />
          </div>

          {infoGrid(theme.primary, theme.border)}
        </div>

        {/* Bottom wave footer */}
        <div className="relative">
          <div className="h-1" style={{ backgroundColor: theme.accent }} />
          <div
            className={`text-white text-center font-semibold truncate ${compact ? 'px-2 py-1 text-[7.5px]' : 'px-3 py-1.5 text-[10.5px]'}`}
            style={{ backgroundColor: theme.primaryDark }}
          >
            {candidate.slogan || `${candidate.symbolName} মার্কায় আপনার মূল্যবান ভোট দিন`}
          </div>
        </div>
      </div>
    );
  }

  // ================= 2. PHOTOCOPY PRESS DESIGNS (4) =================
  if (designId === 'left-press-master') {
    return (
      <div className={`slip-font flex rounded bg-white border-[1.5px] border-black overflow-hidden w-full ${padClass} ${className}`}>
        {/* Left sidebar column: photo + symbol */}
        <div className={`${compact ? 'w-14 p-1.5' : 'w-20 p-2'} border-r border-black flex flex-col items-center justify-between gap-1.5 shrink-0`}>
          <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-10 h-11' : 'w-14 h-16'} borderColor="#000" />
          <SymbolCircle candidate={candidate} color="#000" size={compact ? 'w-10 h-10' : 'w-14 h-14'} borderColor="#000" />
          <div className="text-[7.5px] font-bold text-center leading-tight text-black">
            {candidate.symbolName}
          </div>
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className={`${compact ? 'px-2 py-1' : 'px-2.5 py-1.5'} border-b border-black flex items-center justify-between gap-2`}>
            <div className="min-w-0">
              <div className="text-[7.5px] text-neutral-700 truncate">{candidate.electionTitle}</div>
              <div className={`${compact ? 'text-[10px]' : 'text-[13px]'} font-extrabold text-black truncate`}>
                {candidate.name}
              </div>
            </div>
            <div className="bg-black text-white font-bold px-1.5 py-0.5 rounded-[2px] text-[8px] shrink-0">
              ভোটার স্লিপ
            </div>
          </div>
          <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'} text-black flex-1`}>
            <div className="flex justify-between font-bold border-b border-dashed border-neutral-400 pb-0.5 tabular-nums">
              <span>ক্রমিক নং: <span className="font-mono">{voter.serialNo || '—'}</span></span>
              <span>ভোটার নং: <span className="font-mono">{voter.voterNo || '—'}</span></span>
            </div>
            <div><strong>নাম:</strong> {voter.name || '—'}</div>
            <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'} • <strong>মাতা:</strong> {voter.mother || '—'}</div>
            <div className="tabular-nums"><strong>জন্ম ও পেশা:</strong> {dobAndJob}</div>
            <div><strong>ঠিকানা:</strong> {displayAddress}</div>
            <div className="pt-0.5 border-t border-neutral-300"><strong>ভোটকেন্দ্র:</strong> {displayCenter}</div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'press-header-ultra') {
    return (
      <div className={`slip-font rounded bg-white border-[1.5px] border-black w-full overflow-hidden ${padClass} ${className}`}>
        <div className={`${compact ? 'px-2 py-1' : 'px-3 py-1.5'} flex items-center justify-between gap-2 border-b-[1.5px] border-black`}>
          <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-8 h-8' : 'w-11 h-11'} rounded="rounded-full" borderColor="#000" />
          <div className="flex-1 text-center min-w-0">
            <div className="text-[7.5px] text-neutral-700 truncate">{candidate.electionTitle}</div>
            <div className={`${compact ? 'text-[10.5px]' : 'text-[14px]'} font-extrabold text-black truncate`}>
              {candidate.name}
            </div>
            <div className="text-[7.5px] font-semibold text-neutral-800 truncate">{candidate.designation}</div>
          </div>
          <SymbolCircle candidate={candidate} color="#000" size={compact ? 'w-8 h-8' : 'w-11 h-11'} borderColor="#000" />
        </div>
        <div className="bg-black text-white flex justify-between px-2.5 py-0.5 font-bold tabular-nums">
          <span>ক্রমিক: <span className="font-mono">{voter.serialNo || '—'}</span></span>
          <span>ভোটার নং: <span className="font-mono">{voter.voterNo || '—'}</span></span>
        </div>
        <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'} text-black`}>
          <div><strong>নাম:</strong> {voter.name || '—'}</div>
          <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'}</div>
          <div><strong>মাতা:</strong> {voter.mother || '—'}</div>
          <div className="tabular-nums"><strong>জন্ম ও পেশা:</strong> {dobAndJob}</div>
          <div><strong>ঠিকানা:</strong> {displayAddress}</div>
          <div><strong>ভোটকেন্দ্র:</strong> {displayCenter}</div>
        </div>
        <div className="border-t border-black px-2 py-0.5 text-center font-semibold text-[8px] text-black truncate">
          {candidate.slogan || `${candidate.symbolName} মার্কায় ভোট দিন`}
        </div>
      </div>
    );
  }

  if (designId === 'light-minimal-card') {
    return (
      <div
        className={`slip-font rounded-md bg-white border-[1.5px] w-full overflow-hidden ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
        style={{ borderColor: theme.primary }}
      >
        <div className="flex items-stretch">
          <div
            className={`${compact ? 'w-14 p-1.5' : 'w-20 p-2'} flex flex-col items-center justify-center gap-1 border-r border-dashed`}
            style={{ borderColor: theme.border, backgroundColor: '#ffffff' }}
          >
            <div
              className="w-full text-center text-white font-bold rounded-[2px] text-[7.5px] py-0.5"
              style={{ backgroundColor: theme.primary }}
            >
              ক্রমিক: {voter.serialNo || '—'}
            </div>
            <SymbolCircle candidate={candidate} color={theme.primary} size={compact ? 'w-9 h-9' : 'w-12 h-12'} borderColor={theme.primary} />
            <div className="text-[7px] font-bold text-center" style={{ color: theme.primaryDark }}>
              {candidate.symbolName}
            </div>
          </div>
          <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'} flex-1 min-w-0`}>
            <div className="flex items-center justify-between gap-1 border-b pb-0.5" style={{ borderColor: '#e2e8f0' }}>
              <span className="font-bold truncate" style={{ color: theme.primaryDark }}>
                {candidate.name}
              </span>
              <span className="font-mono text-[8px] text-slate-600 tabular-nums shrink-0">
                {voter.voterNo || '—'}
              </span>
            </div>
            <div><strong>নাম:</strong> {voter.name || '—'}</div>
            <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'}</div>
            <div><strong>মাতা:</strong> {voter.mother || '—'}</div>
            <div className="tabular-nums"><strong>জন্ম ও পেশা:</strong> {dobAndJob}</div>
            <div><strong>ঠিকানা:</strong> {displayAddress}</div>
            <div><strong>কেন্দ্র:</strong> {displayCenter}</div>
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'super-compact-eco') {
    return (
      <div
        className={`slip-font rounded bg-white border w-full overflow-hidden ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
        style={{ borderColor: theme.primary }}
      >
        <div
          className="px-2 py-0.5 flex items-center justify-between border-b"
          style={{ borderColor: theme.primary, backgroundColor: theme.lightBg }}
        >
          <span className="font-bold truncate" style={{ color: theme.primaryDark }}>
            {candidate.name} • {candidate.designation}
          </span>
          <span className="font-bold tabular-nums shrink-0" style={{ color: theme.primary }}>
            ক্রমিক: {voter.serialNo || '—'}
          </span>
        </div>
        <div className="flex items-center gap-2 p-2">
          <SymbolCircle candidate={candidate} color={theme.primary} size={compact ? 'w-8 h-8' : 'w-11 h-11'} borderColor={theme.primary} />
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex justify-between gap-2">
              <span className="font-bold text-slate-900 truncate">{voter.name || '—'}</span>
              <span className="font-mono text-[8.5px] text-slate-700 tabular-nums shrink-0">{voter.voterNo || '—'}</span>
            </div>
            <div className="truncate"><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'} • <strong>মাতা:</strong> {voter.mother || '—'}</div>
            <div className="truncate tabular-nums"><strong>জন্ম:</strong> {dobAndJob}</div>
            <div className="truncate"><strong>ঠিকানা:</strong> {displayAddress}</div>
            <div className="truncate"><strong>কেন্দ্র:</strong> {displayCenter}</div>
          </div>
        </div>
      </div>
    );
  }

  // ================= 3. PREMIUM CLASSIC DESIGNS (4) =================
  if (
    designId === 'classic-frame' ||
    designId === 'official-seal' ||
    designId === 'heritage-border' ||
    designId === 'prestige-double'
  ) {
    return (
      <div
        className={`slip-font rounded-md bg-white w-full overflow-hidden p-1 ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
        style={{ border: `2px solid ${theme.primary}` }}
      >
        <div
          className="rounded-sm overflow-hidden"
          style={{
            border:
              designId === 'heritage-border' || designId === 'prestige-double'
                ? `1px solid ${theme.accent}`
                : `1px dashed ${theme.border}`,
          }}
        >
          <div
            className="px-2.5 py-1.5 text-center border-b"
            style={{
              backgroundColor: designId === 'official-seal' ? theme.primary : theme.lightBg,
              color: designId === 'official-seal' ? '#ffffff' : theme.primaryDark,
              borderColor: theme.border,
            }}
          >
            <div className="text-[7.5px] opacity-90">{candidate.electionTitle}</div>
            <div className={`${compact ? 'text-[10.5px]' : 'text-[14px]'} font-extrabold`}>
              {candidate.name}
            </div>
            <div className="text-[7.5px] font-medium">
              {candidate.designation} • প্রতীক: {candidate.symbolName}
            </div>
          </div>
          <div className={compact ? 'p-1.5' : 'p-2.5'}>
            <div className="flex items-center gap-2 mb-1.5">
              <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-8 h-9' : 'w-12 h-14'} borderColor={theme.primary} />
              <div className="flex-1 text-center">
                <div
                  className="inline-block px-2 py-0.5 rounded font-bold text-white text-[8px]"
                  style={{ backgroundColor: theme.accent }}
                >
                  ভোটার স্লিপ
                </div>
                <div className="mt-1 font-mono font-bold tabular-nums" style={{ color: theme.primaryDark }}>
                  ক্রমিক: {voter.serialNo || '—'} | নং: {voter.voterNo || '—'}
                </div>
              </div>
              <SymbolCircle candidate={candidate} color={theme.primary} size={compact ? 'w-9 h-9' : 'w-12 h-12'} borderColor={theme.primary} />
            </div>
            {infoGrid(theme.primary, theme.border)}
          </div>
          <div
            className="text-center py-1 px-2 text-[8px] font-semibold border-t truncate"
            style={{ backgroundColor: theme.lightBg, color: theme.primaryDark, borderColor: theme.border }}
          >
            {candidate.slogan || `${candidate.symbolName} মার্কায় ভোট দিন`}
          </div>
        </div>
      </div>
    );
  }

  // ================= 4. MODERN PRO DESIGNS (4) =================
  if (designId === 'art-split-banner') {
    return (
      <div
        className={`slip-font flex rounded-lg bg-white overflow-hidden border w-full ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
        style={{ borderColor: theme.primary }}
      >
        {/* Left dark colored panel (matches Screenshot 4 Art Split Banner!) */}
        <div
          className={`${compact ? 'w-20 p-1.5' : 'w-28 p-2.5'} text-white flex flex-col items-center justify-between shrink-0 text-center`}
          style={{ backgroundColor: theme.primaryDark }}
        >
          <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-10 h-10' : 'w-14 h-14'} rounded="rounded-full" borderColor="#fff" />
          <div className="my-1 min-w-0 w-full">
            <div className={`${compact ? 'text-[8.5px]' : 'text-[11px]'} font-bold leading-tight`}>
              {candidate.name}
            </div>
            <div className="text-[7px] opacity-85 truncate">{candidate.designation}</div>
          </div>
          <SymbolCircle candidate={candidate} color={theme.primaryDark} size={compact ? 'w-9 h-9' : 'w-12 h-12'} borderColor="#fff" />
          <div className="text-[7px] font-bold opacity-95">{candidate.symbolName}</div>
        </div>
        {/* Right crisp light info panel */}
        <div className="flex-1 min-w-0 flex flex-col">
          <div
            className={`${compact ? 'px-2 py-1' : 'px-3 py-2'} border-b flex items-center justify-between`}
            style={{ backgroundColor: theme.lightBg, borderColor: theme.border }}
          >
            <div>
              <div className="text-[7.5px] text-slate-600">{candidate.electionTitle}</div>
              <div className={`${compact ? 'text-[10.5px]' : 'text-[15px]'} font-extrabold`} style={{ color: theme.primaryDark }}>
                ভোটার স্লিপ
              </div>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="font-bold" style={{ color: theme.primary }}>ক্রমিক: {voter.serialNo || '—'}</div>
              <div className="text-[7.5px] text-slate-600">{voter.voterNo || '—'}</div>
            </div>
          </div>
          <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-3 space-y-1'} flex-1 text-slate-900`}>
            <div><strong>ভোটারের নাম:</strong> {voter.name || '—'}</div>
            <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'}</div>
            <div><strong>মাতা:</strong> {voter.mother || '—'}</div>
            <div className="tabular-nums"><strong>জন্ম ও পেশা:</strong> {dobAndJob}</div>
            <div><strong>ঠিকানা:</strong> {displayAddress}</div>
            <div className="pt-0.5 border-t border-slate-200"><strong>ভোটকেন্দ্র:</strong> {displayCenter}</div>
          </div>
          <div className="px-2 py-0.5 text-[7.5px] border-t border-slate-200 text-slate-600 truncate text-center">
            {candidate.slogan || `${candidate.symbolName} মার্কায় ভোট দিন`}
          </div>
        </div>
      </div>
    );
  }

  if (designId === 'soft-ribbon-watermark') {
    return (
      <div
        className={`slip-font relative rounded-lg overflow-hidden border w-full ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
        style={{ backgroundColor: theme.lightBg, borderColor: theme.border }}
      >
        {/* Subtle centered symbol watermark */}
        <div className="absolute inset-0 flex items-center justify-center opacity-[0.06] pointer-events-none">
          <ElectionSymbolBadge
            symbolId={candidate.symbolId}
            customSymbolDataUrl={candidate.customSymbolDataUrl}
            color={theme.primary}
            className="w-32 h-32"
          />
        </div>
        <div className="relative z-10">
          <div
            className="flex items-center justify-between px-2.5 py-1.5 border-b"
            style={{ borderColor: theme.border }}
          >
            <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-8 h-8' : 'w-11 h-11'} rounded="rounded-full" borderColor={theme.primary} />
            <div className="flex-1 text-center px-1 min-w-0">
              <div className={`${compact ? 'text-[10px]' : 'text-[14px]'} font-extrabold truncate`} style={{ color: theme.primaryDark }}>
                {candidate.name}
              </div>
              <div className="text-[7.5px] text-slate-600 truncate">{candidate.electionTitle}</div>
            </div>
            <SymbolCircle candidate={candidate} color={theme.primary} size={compact ? 'w-8 h-8' : 'w-11 h-11'} borderColor={theme.primary} />
          </div>
          <div className={compact ? 'p-1.5' : 'p-2.5'}>{infoGrid(theme.primary, theme.border)}</div>
          <div className="px-2.5 pb-1.5 text-center font-semibold text-[8px] truncate" style={{ color: theme.primaryDark }}>
            {candidate.slogan || `${candidate.symbolName} মার্কায় ভোট দিন`}
          </div>
        </div>
      </div>
    );
  }

  // modern-nightline & royal-executive
  return (
    <div
      className={`slip-font rounded-lg bg-white overflow-hidden border w-full ${padClass} ${forceBw ? 'bw-filter' : ''} ${className}`}
      style={{ borderColor: theme.primary }}
    >
      <div
        className={`flex items-center justify-between gap-2 text-white ${compact ? 'px-2 py-1.5' : 'px-3 py-2'}`}
        style={{
          background:
            designId === 'royal-executive'
              ? `linear-gradient(90deg, ${theme.primaryDark} 0%, ${theme.primary} 70%, ${theme.accent} 100%)`
              : theme.primary,
        }}
      >
        <CandidatePhoto photoDataUrl={candidate.photoDataUrl} size={compact ? 'w-8 h-8' : 'w-11 h-11'} rounded="rounded-full" borderColor="#fff" />
        <div className="flex-1 min-w-0">
          <div className={`${compact ? 'text-[10px]' : 'text-[14px]'} font-extrabold truncate`}>
            {candidate.name}
          </div>
          <div className="text-[7.5px] opacity-90 truncate">
            {candidate.designation} • {candidate.symbolName}
          </div>
        </div>
        <SymbolCircle candidate={candidate} color={theme.primaryDark} size={compact ? 'w-8 h-8' : 'w-11 h-11'} borderColor="#fff" />
      </div>
      <div
        className="flex justify-between items-center px-2.5 py-0.5 font-bold tabular-nums text-[8.5px]"
        style={{ backgroundColor: theme.lightBg, color: theme.primaryDark }}
      >
        <span>ক্রমিক নং: <span className="font-mono">{voter.serialNo || '—'}</span></span>
        <span>ভোটার নং: <span className="font-mono">{voter.voterNo || '—'}</span></span>
      </div>
      <div className={`${compact ? 'p-1.5 space-y-0.5' : 'p-2.5 space-y-1'} text-slate-900`}>
        <div><strong>নাম:</strong> {voter.name || '—'}</div>
        <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'} • <strong>মাতা:</strong> {voter.mother || '—'}</div>
        <div className="tabular-nums"><strong>জন্ম ও পেশা:</strong> {dobAndJob}</div>
        <div><strong>ঠিকানা:</strong> {displayAddress}</div>
        <div><strong>ভোটকেন্দ্র:</strong> {displayCenter}</div>
      </div>
      <div
        className="text-white text-center px-2 py-1 text-[8px] font-semibold truncate"
        style={{ backgroundColor: designId === 'royal-executive' ? theme.primaryDark : theme.primary }}
      >
        {candidate.slogan || `${candidate.symbolName} মার্কায় আপনার মূল্যবান ভোট দিন`}
      </div>
    </div>
  );
};

/**
 * 58mm POS thermal printer friendly monochrome voter slip (matches Screenshot 2 "৫৮মিমি POS").
 */
export const ThermalPosSlip: React.FC<{
  voter: VoterRecord;
  candidate: CandidateProfile;
  centerName?: string;
}> = ({ voter, candidate, centerName }) => {
  const displayCenter =
    centerName ||
    [voter.unionOrMunicipality, voter.upazila].filter(Boolean).join(', ') ||
    'নির্ধারিত ভোটকেন্দ্র';
  return (
    <div className="slip-font w-[240px] mx-auto bg-white text-black border border-dashed border-black p-3 text-[11px] leading-snug">
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <div className="text-[10px]">{candidate.electionTitle}</div>
        <div className="text-[14px] font-extrabold mt-0.5">{candidate.name}</div>
        <div className="text-[10px]">{candidate.designation}</div>
        <div className="w-10 h-10 mx-auto my-1.5 border border-black rounded-full p-1 flex items-center justify-center">
          <ElectionSymbolBadge
            symbolId={candidate.symbolId}
            customSymbolDataUrl={candidate.customSymbolDataUrl}
            color="#000000"
            className="w-full h-full"
          />
        </div>
        <div className="text-[10px] font-bold">প্রতীক: {candidate.symbolName}</div>
      </div>
      <div className="space-y-1">
        <div className="font-bold tabular-nums">ক্রমিক নং: <span className="font-mono">{voter.serialNo || '—'}</span></div>
        <div className="font-bold tabular-nums break-all">ভোটার নং: <span className="font-mono">{voter.voterNo || '—'}</span></div>
        <div><strong>নাম:</strong> {voter.name || '—'}</div>
        <div><strong>পিতা/স্বামী:</strong> {voter.fatherOrHusband || '—'}</div>
        <div><strong>মাতা:</strong> {voter.mother || '—'}</div>
        <div className="tabular-nums"><strong>জন্ম তারিখ:</strong> {voter.dob || '—'}</div>
        <div><strong>পেশা:</strong> {voter.occupation || '—'}</div>
        <div><strong>ঠিকানা:</strong> {voter.address || voter.village || '—'}</div>
        <div className="border-t border-dashed border-black pt-1 mt-1">
          <strong>ভোটকেন্দ্র:</strong> {displayCenter}
        </div>
      </div>
      <div className="text-center text-[9.5px] font-semibold border-t border-dashed border-black mt-2 pt-1.5">
        {candidate.slogan || `${candidate.symbolName} মার্কায় ভোট দিন`}
      </div>
    </div>
  );
};
