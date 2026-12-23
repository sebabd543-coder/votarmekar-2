import React from 'react';

export interface ElectionSymbol {
  id: string;
  name: string;
  category: 'জনপ্রিয়' | 'ফল ও প্রকৃতি' | 'গৃহস্থালি' | 'যানবাহন ও প্রযুক্তি';
  render: (color: string) => React.ReactNode;
}

export const ELECTION_SYMBOLS: ElectionSymbol[] = [
  {
    id: 'rooster',
    name: 'মোরগ',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path
          d="M39 11c-2-3-6-2-6 2-3-2-6 0-5 3l3 2c-1 2-1 4 0 6-6 0-12 4-15 10-4-6-9-9-13-6 2 1 3 3 2 5-3-1-5 1-4 4 3 0 5 2 6 5 2 6 8 10 15 10h2v7h-4v2h10v-2h-4v-7h5v7h-4v2h10v-2h-4v-7c7-2 11-8 11-16 0-4-1-8-4-11l5-2-5-2c-1-3-3-6-6-7 1-2 0-4-2-4Z"
          fill={c}
        />
        <circle cx="42" cy="19" r="1.8" fill="#fff" />
        <path d="M23 35c5-4 11-3 15 1-4 4-11 4-15-1Z" fill="#fff" fillOpacity="0.28" />
      </svg>
    ),
  },
  {
    id: 'boat',
    name: 'নৌকা',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M31 11v24h16L31 11Z" fill={c} />
        <path d="M28 16v19H15l13-19Z" fill={c} fillOpacity="0.72" />
        <path d="M6 38h52l-6 11H12L6 38Z" fill={c} />
        <path d="M10 53c4-3 8 3 12 0s8 3 12 0 8 3 12 0 6 2 8 0" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'paddy',
    name: 'ধানের শীষ',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 54V14" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M32 54c-7-10-12-18-13-29" stroke={c} strokeWidth="2" strokeLinecap="round" />
        <path d="M32 54c7-10 12-18 13-29" stroke={c} strokeWidth="2" strokeLinecap="round" />
        {[14, 21, 28, 35, 42].map((y) => (
          <React.Fragment key={y}>
            <ellipse cx="26" cy={y} rx="5" ry="2.6" transform={`rotate(-30 26 ${y})`} fill={c} />
            <ellipse cx="38" cy={y} rx="5" ry="2.6" transform={`rotate(30 38 ${y})`} fill={c} />
          </React.Fragment>
        ))}
        <ellipse cx="32" cy="9" rx="2.6" ry="5" fill={c} />
        <path d="M24 46h16" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'plough',
    name: 'লাঙ্গল',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M12 45l36-21 4 4-24 14h24l-5 8H20l-8-5Z" fill={c} />
        <path d="M24 41l-8-22" stroke={c} strokeWidth="4" strokeLinecap="round" />
        <path d="M12 19h10" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'handfan',
    name: 'হাতপাখা',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M12 36a20 20 0 0 1 40 0L32 42 12 36Z" fill={c} />
        <path d="M32 42V57" stroke={c} strokeWidth="4" strokeLinecap="round" />
        <path d="M21 20l11 22M32 16v26M43 20L32 42" stroke="#fff" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    id: 'fish',
    name: 'মাছ',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M14 32c6-12 22-16 36-4 2 2 2 6 0 8-14 12-30 8-36-4Z" fill={c} />
        <path d="M14 32l-9-9v18l9-9Z" fill={c} />
        <path d="M28 21l7-7 5 9M28 43l7 7 5-9" fill={c} fillOpacity="0.8" />
        <circle cx="43" cy="29" r="2.2" fill="#fff" />
        <path d="M35 24c-3 5-3 11 0 16" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'clock',
    name: 'ঘড়ি',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <rect x="24" y="5" width="16" height="8" rx="2" fill={c} />
        <rect x="24" y="51" width="16" height="8" rx="2" fill={c} />
        <circle cx="32" cy="32" r="20" stroke={c} strokeWidth="5" fill="#fff" />
        <path d="M32 18v14l9 6" stroke={c} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="32" cy="32" r="2.5" fill={c} />
      </svg>
    ),
  },
  {
    id: 'chair',
    name: 'চেয়ার',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <rect x="18" y="10" width="28" height="22" rx="3" fill={c} />
        <rect x="14" y="34" width="36" height="6" rx="2" fill={c} />
        <path d="M18 40v15M46 40v15M22 40v12M42 40v12" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'tubewell',
    name: 'টিউবওয়েল',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <rect x="26" y="16" width="12" height="36" rx="2" fill={c} />
        <rect x="22" y="12" width="20" height="6" rx="2" fill={c} />
        <rect x="18" y="50" width="28" height="6" rx="2" fill={c} />
        <path d="M26 28h-12l-4 7" stroke={c} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M38 22l14-6" stroke={c} strokeWidth="4" strokeLinecap="round" />
        <path d="M10 41c0 3 2 5 2 5s2-2 2-5-2-3-2-3-2 0-2 3Z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'football',
    name: 'ফুটবল',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <circle cx="32" cy="32" r="22" stroke={c} strokeWidth="4" fill="#fff" />
        <polygon points="32,20 42,27 38,39 26,39 22,27" fill={c} />
        <path d="M32 20V10M42 27l10-4M38 39l6 9M26 39l-6 9M22 27l-10-4" stroke={c} strokeWidth="2.5" />
      </svg>
    ),
  },
  {
    id: 'apple',
    name: 'আপেল',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 18c-8-6-20 0-20 14 0 13 9 23 16 23 2 0 3-1 4-1s2 1 4 1c7 0 16-10 16-23 0-14-12-20-20-14Z" fill={c} />
        <path d="M32 18c0-6 2-9 5-11" stroke={c} strokeWidth="3" strokeLinecap="round" />
        <path d="M33 13c5-4 11-2 12 3-5 3-10 1-12-3Z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'pineapple',
    name: 'আনারস',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 22l-10-12 8 6 2-10 2 10 8-6-10 12Z" fill={c} />
        <ellipse cx="32" cy="40" rx="14" ry="17" fill={c} />
        <path d="M22 30l20 18M42 30L22 48M20 40h24" stroke="#fff" strokeWidth="1.8" strokeOpacity="0.65" />
      </svg>
    ),
  },
  {
    id: 'mango',
    name: 'আম',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M36 16c10 0 15 10 13 21-2 11-12 19-23 17-10-2-11-11-6-19 5-8 8-19 16-19Z" fill={c} />
        <path d="M34 16c0-5-2-8-5-9" stroke={c} strokeWidth="3" strokeLinecap="round" />
        <path d="M35 12c6-4 13-1 14 4-6 3-12 0-14-4Z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'palmtree',
    name: 'তালগাছ',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 56c-1-13-1-25 1-34" stroke={c} strokeWidth="5" strokeLinecap="round" />
        <path d="M33 22c-8-10-18-10-22-4 7 0 14 2 22 4Z" fill={c} />
        <path d="M33 22c8-10 18-10 22-4-7 0-14 2-22 4Z" fill={c} />
        <path d="M33 22c-10-1-19 5-20 12 7-3 14-6 20-12Z" fill={c} />
        <path d="M33 22c10-1 19 5 20 12-7-3-14-6-20-12Z" fill={c} />
        <path d="M22 56h20" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'bicycle',
    name: 'বাইসাইকেল',
    category: 'যানবাহন ও প্রযুক্তি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <circle cx="16" cy="42" r="10" stroke={c} strokeWidth="3.5" />
        <circle cx="48" cy="42" r="10" stroke={c} strokeWidth="3.5" />
        <path d="M16 42l12-16h14l6 16M28 26l4 16H16M32 42l10-16M24 22h7M40 20h7l-2 6" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'candle',
    name: 'মোমবাতি',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 8c-5 7-6 11-6 14a6 6 0 0 0 12 0c0-3-1-7-6-14Z" fill={c} />
        <rect x="25" y="28" width="14" height="24" rx="2" fill={c} />
        <path d="M18 52h28v4H18z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'book',
    name: 'কিতাব',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M10 18c8-3 16-2 22 3 6-5 14-6 22-3v28c-8-3-16-2-22 3-6-5-14-6-22-3V18Z" fill={c} />
        <path d="M32 21v28" stroke="#fff" strokeWidth="2.5" />
        <path d="M16 26h10M16 32h10M38 26h10M38 32h10" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'glasses',
    name: 'চশমা',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <circle cx="19" cy="36" r="11" stroke={c} strokeWidth="4" />
        <circle cx="45" cy="36" r="11" stroke={c} strokeWidth="4" />
        <path d="M30 34c2-3 4-3 4 0M8 33l6-14M56 33l-6-14" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'umbrella',
    name: 'ছাতা',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M10 34a22 22 0 0 1 44 0H10Z" fill={c} />
        <path d="M32 34v16a5 5 0 0 1-10 0" stroke={c} strokeWidth="4" strokeLinecap="round" />
        <path d="M32 12V8" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'pitcher',
    name: 'কলস',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M24 12h16l-2 7c8 4 12 11 12 18 0 10-8 17-18 17s-18-7-18-17c0-7 4-14 12-18l-2-7Z" fill={c} />
        <rect x="21" y="9" width="22" height="4" rx="2" fill={c} />
      </svg>
    ),
  },
  {
    id: 'fan',
    name: 'টেবিল ফ্যান',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <circle cx="32" cy="26" r="16" stroke={c} strokeWidth="3" />
        <path d="M32 26c-4-10 4-14 6-6 2 8-4 8-6 6ZM32 26c10-4 14 4 6 6-8 2-8-4-6-6ZM32 26c4 10-4 14-6 6-2-8 4-8 6-6ZM32 26c-10 4-14-4-6-6 8-2 8 4 6 6Z" fill={c} />
        <path d="M32 42v12M22 54h20" stroke={c} strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'rose',
    name: 'গোলাপ ফুল',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 12c-8 0-12 7-12 14 0 8 6 12 12 12s12-4 12-12c0-7-4-14-12-14Z" fill={c} />
        <path d="M26 24c3-5 9-5 12 0-2 5-10 5-12 0Z" fill="#fff" fillOpacity="0.45" />
        <path d="M32 38v18" stroke={c} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M32 47c-6-5-11-3-12 2 5 2 9 1 12-2ZM32 47c6-5 11-3 12 2-5 2-9 1-12-2Z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'lotus',
    name: 'শাপলা',
    category: 'ফল ও প্রকৃতি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 12c-6 9-6 20 0 28 6-8 6-19 0-28Z" fill={c} />
        <path d="M18 20c-1 11 4 19 14 20-1-9-6-16-14-20Z" fill={c} fillOpacity="0.82" />
        <path d="M46 20c1 11-4 19-14 20 1-9 6-16 14-20Z" fill={c} fillOpacity="0.82" />
        <path d="M8 33c6 7 15 9 24 7-8-6-15-9-24-7Z" fill={c} fillOpacity="0.65" />
        <path d="M56 33c-6 7-15 9-24 7 8-6 15-9 24-7Z" fill={c} fillOpacity="0.65" />
        <path d="M14 46h36c-3 5-10 7-18 7s-15-2-18-7Z" fill={c} />
      </svg>
    ),
  },
  {
    id: 'eagle',
    name: 'ঈগল',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M32 28c-6-10-16-14-26-14 4 8 8 15 16 18l-8 10h12l6 10 6-10h12l-8-10c8-3 12-10 16-18-10 0-20 4-26 14Z" fill={c} />
        <circle cx="32" cy="24" r="3" fill="#fff" />
      </svg>
    ),
  },
  {
    id: 'computer',
    name: 'কম্পিউটার',
    category: 'যানবাহন ও প্রযুক্তি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <rect x="10" y="14" width="44" height="28" rx="3" stroke={c} strokeWidth="4" />
        <rect x="16" y="20" width="32" height="16" rx="1" fill={c} fillOpacity="0.22" />
        <path d="M26 42l-2 10h16l-2-10M18 52h28" stroke={c} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    id: 'tv',
    name: 'টেলিভিশন',
    category: 'যানবাহন ও প্রযুক্তি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M22 10l10 10 10-10" stroke={c} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="10" y="20" width="44" height="30" rx="4" fill={c} />
        <rect x="15" y="25" width="26" height="20" rx="2" fill="#fff" />
        <circle cx="47" cy="30" r="2.2" fill="#fff" />
        <circle cx="47" cy="38" r="2.2" fill="#fff" />
      </svg>
    ),
  },
  {
    id: 'cup',
    name: 'কাপ-পিরিচ',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M16 22h26v14a13 13 0 0 1-26 0V22Z" fill={c} />
        <path d="M42 25h5a5 5 0 0 1 0 10h-5" stroke={c} strokeWidth="3.5" />
        <path d="M10 47h40l-4 5H14l-4-5Z" fill={c} />
        <path d="M24 14v4M32 12v6" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'lock',
    name: 'তালা',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M21 28v-7a11 11 0 0 1 22 0v7" stroke={c} strokeWidth="5" strokeLinecap="round" />
        <rect x="15" y="27" width="34" height="26" rx="4" fill={c} />
        <circle cx="32" cy="38" r="4" fill="#fff" />
        <path d="M32 42v5" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'ladder',
    name: 'মই',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M22 10L18 54M42 10l4 44" stroke={c} strokeWidth="4.5" strokeLinecap="round" />
        <path d="M21 20h22M20 32h24M19 44h26" stroke={c} strokeWidth="4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'kite',
    name: 'ঘুড়ি',
    category: 'জনপ্রিয়',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <polygon points="32,8 50,28 32,48 14,28" fill={c} />
        <path d="M32 8v40M14 28h36" stroke="#fff" strokeWidth="2" />
        <path d="M32 48c-5 4 5 6 0 10" stroke={c} strokeWidth="3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'hurricane',
    name: 'হারিকেন',
    category: 'গৃহস্থালি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <path d="M24 14h16l3 6H21l3-6Z" fill={c} />
        <ellipse cx="32" cy="32" rx="11" ry="12" stroke={c} strokeWidth="3.5" />
        <path d="M32 25c-3 4-3 7 0 9 3-2 3-5 0-9Z" fill={c} />
        <path d="M20 44h24l2 10H18l2-10Z" fill={c} />
        <path d="M22 18c-8 6-8 22 0 28M42 18c8 6 8 22 0 28" stroke={c} strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'truck',
    name: 'ট্রাক',
    category: 'যানবাহন ও প্রযুক্তি',
    render: (c) => (
      <svg viewBox="0 0 64 64" className="w-full h-full" fill="none">
        <rect x="8" y="18" width="30" height="24" rx="2" fill={c} />
        <path d="M38 24h10l8 9v9H38V24Z" fill={c} />
        <path d="M41 27h6l5 6H41v-6Z" fill="#fff" />
        <circle cx="20" cy="46" r="6" fill={c} stroke="#fff" strokeWidth="2.5" />
        <circle cx="46" cy="46" r="6" fill={c} stroke="#fff" strokeWidth="2.5" />
      </svg>
    ),
  },
];

export function ElectionSymbolBadge({
  symbolId,
  customSymbolDataUrl,
  color = '#065f46',
  className = 'w-12 h-12',
}: {
  symbolId?: string;
  customSymbolDataUrl?: string;
  color?: string;
  className?: string;
}) {
  if (customSymbolDataUrl) {
    return (
      <img
        src={customSymbolDataUrl}
        alt="নির্বাচনী প্রতীক"
        className={`${className} object-contain`}
      />
    );
  }
  const found = ELECTION_SYMBOLS.find((s) => s.id === symbolId) || ELECTION_SYMBOLS[0];
  return <div className={className}>{found.render(color)}</div>;
}
