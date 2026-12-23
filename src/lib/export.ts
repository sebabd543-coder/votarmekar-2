import { toPng } from 'html-to-image';
import type { AppBackupData, CandidateProfile, VoterRecord } from '../types';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports voters as UTF-8 BOM CSV so Microsoft Excel displays Bengali conjuncts cleanly.
 */
export function exportVotersToCsv(
  voters: VoterRecord[],
  filename: string,
  selectedColumns?: string[]
) {
  const allColumns: Array<{ key: keyof VoterRecord | 'pollingCenter'; label: string }> = [
    { key: 'serialNo', label: 'ক্রমিক নং' },
    { key: 'name', label: 'নাম' },
    { key: 'voterNo', label: 'ভোটার নম্বর' },
    { key: 'fatherOrHusband', label: 'পিতা / স্বামী' },
    { key: 'mother', label: 'মাতা' },
    { key: 'gender', label: 'লিঙ্গ' },
    { key: 'dob', label: 'জন্ম তারিখ' },
    { key: 'occupation', label: 'পেশা' },
    { key: 'houseOrHolding', label: 'হোল্ডিং/বাড়ি' },
    { key: 'address', label: 'ঠিকানা' },
    { key: 'village', label: 'গ্রাম/মহল্লা' },
    { key: 'wardNo', label: 'ওয়ার্ড নং' },
    { key: 'unionOrMunicipality', label: 'ইউনিয়ন/পৌরসভা' },
    { key: 'upazila', label: 'উপজেলা/থানা' },
    { key: 'district', label: 'জেলা' },
    { key: 'isSupporter', label: 'সমর্থক' },
    { key: 'hasVoted', label: 'ভোট দিয়েছেন' },
    { key: 'rawNote', label: 'মন্তব্য' },
  ];

  const cols =
    selectedColumns && selectedColumns.length > 0
      ? allColumns.filter((c) => selectedColumns.includes(String(c.key)))
      : allColumns;

  const escapeCsv = (val: unknown) => {
    const s = String(val ?? '').replace(/\r?\n/g, ' ');
    return `"${s.replace(/"/g, '""')}"`;
  };

  const header = cols.map((c) => escapeCsv(c.label)).join(',');
  const rows = voters.map((v) =>
    cols
      .map((c) => {
        if (c.key === 'isSupporter') return escapeCsv(v.isSupporter ? 'হ্যাঁ' : 'না');
        if (c.key === 'hasVoted') return escapeCsv(v.hasVoted ? 'হ্যাঁ' : 'না');
        if (c.key === 'pollingCenter') return escapeCsv('');
        return escapeCsv(v[c.key as keyof VoterRecord]);
      })
      .join(',')
  );

  // Prepend UTF-8 BOM (\uFEFF) so Excel opens Bengali text without mojibake
  const csvContent = '\uFEFF' + [header, ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, filename.endsWith('.csv') ? filename : `${filename}.csv`);
}

export function exportBackupJson(backup: AppBackupData, filename?: string) {
  const name =
    filename || `voter-eslip-backup-${new Date().toISOString().slice(0, 10)}.json`;
  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  downloadBlob(blob, name);
}

/**
 * Exports a DOM node as a crisp 300-DPI-equivalent PNG image preserving Bengali shaping.
 */
export async function exportElementAsHighResPng(
  element: HTMLElement,
  filename: string,
  pixelRatio = 3
) {
  const dataUrl = await toPng(element, {
    pixelRatio,
    cacheBust: true,
    backgroundColor: '#ffffff',
  });
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function buildWhatsAppSlipText(
  voter: VoterRecord,
  candidate?: CandidateProfile,
  centerName?: string
): string {
  const lines = [
    candidate?.electionTitle ? `🗳️ ${candidate.electionTitle}` : '🗳️ ভোটার স্লিপ তথ্য',
    candidate?.name ? `প্রার্থী: ${candidate.name} (${candidate.designation})` : '',
    candidate?.symbolName ? `প্রতীক: ${candidate.symbolName}` : '',
    '────────────────────',
    `ক্রমিক নং: ${voter.serialNo || '—'}`,
    `ভোটার নং: ${voter.voterNo || '—'}`,
    `নাম: ${voter.name || '—'}`,
    `পিতা/স্বামী: ${voter.fatherOrHusband || '—'}`,
    `মাতা: ${voter.mother || '—'}`,
    `জন্ম তারিখ: ${voter.dob || '—'}${voter.occupation ? ` • পেশা: ${voter.occupation}` : ''}`,
    `ঠিকানা: ${voter.address || voter.village || '—'}`,
    centerName ? `ভোটকেন্দ্র: ${centerName}` : '',
    candidate?.slogan ? `\n${candidate.slogan}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}
