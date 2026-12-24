import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Replace,
  Save,
  ScanText,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  OcrDraftVoter,
  OcrPageItem,
  OcrPageMetadata,
  PollingCenter,
  VoterRecord,
} from '../types';
import {
  DEFAULT_ENHANCE,
  enhanceImageDataUrl,
  getPdfPageCount,
  readImageFileAsDataUrl,
  renderPdfPages,
  type ImageEnhanceOptions,
} from '../lib/pdfRenderer';
import {
  buildHouseholdKey,
  formatBnNumber,
  generateId,
  normalizeUnicodeBn,
} from '../lib/bengali';
import {
  applySpellDictToDraft,
  extractDirectTextFromPdfRange,
  loadSpellDict,
  recognizeImageColumnsWithTesseract,
  removeSpellDictEntry,
  saveSpellDictEntry,
  type SpellDictEntry,
} from '../lib/ecPdfParser';

type ReaderMode = 'auto' | 'direct-text' | 'tesseract' | 'gemini';

interface OcrStudioViewProps {
  centers: PollingCenter[];
  onSaveVotersToCenter: (
    center: PollingCenter,
    voters: VoterRecord[],
    isNewCenter: boolean
  ) => Promise<void>;
  onNotify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const OcrStudioView: React.FC<OcrStudioViewProps> = ({
  centers,
  onSaveVotersToCenter,
  onNotify,
}) => {
  const [sourceFiles, setSourceFiles] = useState<File[]>([]);
  const [pdfPageCount, setPdfPageCount] = useState(0);
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(1);
  const [renderScale, setRenderScale] = useState(2.4);
  const [enhanceOpts, setEnhanceOpts] = useState<ImageEnhanceOptions>(DEFAULT_ENHANCE);
  const [showEnhanceControls, setShowEnhanceControls] = useState(false);

  const [pages, setPages] = useState<OcrPageItem[]>([]);
  const [activePageIndex, setActivePageIndex] = useState(0);
  const [zoom, setZoom] = useState(1.1);
  const [isPreparing, setIsPreparing] = useState(false);
  const [isRunningOcr, setIsRunningOcr] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [ocrProgress, setOcrProgress] = useState({ done: 0, total: 0 });
  const stopFlagRef = useRef(false);

  const [draftVoters, setDraftVoters] = useState<OcrDraftVoter[]>([]);
  const [meta, setMeta] = useState<OcrPageMetadata>({
    district: '',
    upazila: '',
    unionOrMunicipality: '',
    wardNo: '',
    voterArea: '',
    village: '',
    pollingCenter: '',
    listGender: 'অজানা',
    publishDate: '',
    pageTitle: '',
    detectedPageNumber: '',
  });

  const [hintGender, setHintGender] = useState<'অজানা' | 'পুরুষ' | 'মহিলা'>('অজানা');
  const [targetCenterId, setTargetCenterId] = useState<string>('__new__');
  const [newCenterName, setNewCenterName] = useState('');
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [showFindReplace, setShowFindReplace] = useState(false);
  const [filterUncertainOnly, setFilterUncertainOnly] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Reading engine & persistent spell dictionary
  const [readerMode, setReaderMode] = useState<ReaderMode>('auto');
  const [columnCount, setColumnCount] = useState<1 | 2 | 3>(3);
  const [ocrStatusNote, setOcrStatusNote] = useState('');
  const [directReadCount, setDirectReadCount] = useState(0);
  const [spellDict, setSpellDict] = useState<SpellDictEntry[]>(() => loadSpellDict());

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    setSourceFiles(files);
    const pdfFile = files.find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );

    setIsPreparing(true);
    try {
      if (pdfFile) {
        const count = await getPdfPageCount(pdfFile);
        setPdfPageCount(count);
        setRangeStart(1);
        setRangeEnd(Math.min(count, 10));
        onNotify(`PDF লোড হয়েছে (মোট ${formatBnNumber(count)} পৃষ্ঠা)। পৃষ্ঠা প্রস্তুত করতে "পৃষ্ঠা লোড করুন" চাপুন।`, 'info');
      } else {
        setPdfPageCount(0);
        const prepared: OcrPageItem[] = [];
        for (let i = 0; i < files.length; i++) {
          const rawUrl = await readImageFileAsDataUrl(files[i]);
          const processed = await enhanceImageDataUrl(rawUrl, enhanceOpts);
          prepared.push({
            pageNumber: i + 1,
            sourceName: files[i].name,
            rawCanvasUrl: rawUrl,
            processedDataUrl: processed,
            status: 'idle',
            voterCount: 0,
            warnings: [],
          });
        }
        setPages(prepared);
        setActivePageIndex(0);
        onNotify(`${formatBnNumber(prepared.length)}টি ছবি OCR-এর জন্য প্রস্তুত হয়েছে।`, 'success');
      }
    } catch {
      onNotify('ফাইল পড়তে সমস্যা হয়েছে। সঠিক PDF বা ছবি নির্বাচন করুন।', 'error');
    } finally {
      setIsPreparing(false);
    }
  };

  const handlePreparePdfPages = async () => {
    const pdfFile = sourceFiles.find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (!pdfFile) return;
    const start = Math.max(1, Math.min(rangeStart, pdfPageCount));
    const end = Math.max(start, Math.min(rangeEnd, pdfPageCount));
    const nums: number[] = [];
    for (let i = start; i <= end; i++) nums.push(i);

    setIsPreparing(true);
    setOcrStatusNote('');
    try {
      const rendered = await renderPdfPages(pdfFile, nums, renderScale);
      const prepared: OcrPageItem[] = [];
      for (const r of rendered) {
        const processed = await enhanceImageDataUrl(r.dataUrl, enhanceOpts);
        prepared.push({
          pageNumber: r.pageNumber,
          sourceName: pdfFile.name,
          rawCanvasUrl: r.dataUrl,
          processedDataUrl: processed,
          status: 'idle',
          voterCount: 0,
          warnings: [],
        });
      }
      setPages(prepared);
      setActivePageIndex(0);
      onNotify(`${formatBnNumber(prepared.length)}টি PDF পৃষ্ঠা উচ্চ রেজোলিউশনে রেন্ডার হয়েছে।`, 'success');
    } catch {
      onNotify('PDF পৃষ্ঠা রেন্ডার করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsPreparing(false);
    }
  };

  /**
   * Direct instant reading of digital EC PDFs (0 API calls, no OCR needed).
   * In "auto" mode, scanned pages without embedded text automatically fall back
   * to free browser-side Tesseract OCR.
   */
  const handleDirectReadPdf = async () => {
    const pdfFile = sourceFiles.find(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (!pdfFile) {
      onNotify('আগে একটি PDF ফাইল নির্বাচন করুন।', 'info');
      return;
    }

    const start = Math.max(1, Math.min(rangeStart, pdfPageCount || 1));
    const end = Math.max(start, Math.min(rangeEnd, pdfPageCount || start));
    const nums: number[] = [];
    for (let i = start; i <= end; i++) nums.push(i);

    stopFlagRef.current = false;
    setIsRunningOcr(true);
    setDirectReadCount(0);
    setOcrProgress({ done: 0, total: nums.length });
    setOcrStatusNote('PDF এর ভেতরের বাংলা টেক্সট সরাসরি পড়া হচ্ছে (OCR ছাড়া, ০ API)...');

    try {
      const results = await extractDirectTextFromPdfRange(
        pdfFile,
        nums,
        hintGender,
        (cur, total, found) => {
          setOcrProgress({ done: cur, total });
          setOcrStatusNote(
            `পৃষ্ঠা ${formatBnNumber(cur)}/${formatBnNumber(total)} সরাসরি পড়া হয়েছে — পাওয়া গেছে ${formatBnNumber(found)} জন`
          );
        }
      );

      const currentDict = loadSpellDict();
      let directPages = 0;
      const scannedNums: number[] = [];
      const extractedAll: OcrDraftVoter[] = [];

      // Auto-fill metadata from first matching page
      for (const r of results) {
        if (r.metadata.pollingCenter || r.metadata.district || r.metadata.village) {
          setMeta((prev) => ({
            district: prev.district || r.metadata.district || '',
            upazila: prev.upazila || r.metadata.upazila || '',
            unionOrMunicipality: prev.unionOrMunicipality || r.metadata.unionOrMunicipality || '',
            wardNo: prev.wardNo || r.metadata.wardNo || '',
            voterArea: prev.voterArea || r.metadata.voterArea || '',
            village: prev.village || r.metadata.village || '',
            pollingCenter: prev.pollingCenter || r.metadata.pollingCenter || '',
            listGender:
              prev.listGender !== 'অজানা' ? prev.listGender : r.metadata.listGender || 'অজানা',
            publishDate: prev.publishDate || r.metadata.publishDate || '',
            pageTitle: prev.pageTitle || r.metadata.pageTitle || '',
            detectedPageNumber: prev.detectedPageNumber || r.metadata.detectedPageNumber || '',
          }));
          if (!newCenterName && (r.metadata.pollingCenter || r.metadata.voterArea || r.metadata.village)) {
            setNewCenterName(r.metadata.pollingCenter || r.metadata.voterArea || r.metadata.village);
          }
        }

        if (r.voters.length > 0) {
          directPages++;
          extractedAll.push(...r.voters.map((v) => applySpellDictToDraft(v, currentDict)));
        } else {
          scannedNums.push(r.pageNumber);
        }
      }

      setDirectReadCount(directPages);

      // Build/ensure pages list exists (render thumbnail only if needed for fallback or preview)
      const neededThumbs =
        readerMode === 'auto' && scannedNums.length > 0
          ? scannedNums
          : nums.slice(0, Math.min(nums.length, 3));
      const renderedMap = new Map<number, string>();
      if (neededThumbs.length > 0) {
        setOcrStatusNote('প্রিভিউ/স্ক্যান পৃষ্ঠা প্রস্তুত করা হচ্ছে...');
        const thumbScale = readerMode === 'auto' && scannedNums.length > 0 ? 3.0 : 1.5;
        const rendered = await renderPdfPages(pdfFile, neededThumbs, thumbScale);
        rendered.forEach((item) => renderedMap.set(item.pageNumber, item.dataUrl));
      }

      const nextPages: OcrPageItem[] = results.map((r) => {
        const url = renderedMap.get(r.pageNumber) || '';
        return {
          pageNumber: r.pageNumber,
          sourceName: pdfFile.name,
          rawCanvasUrl: url,
          processedDataUrl: url,
          status: r.voters.length > 0 ? 'done' : 'idle',
          voterCount: r.voters.length,
          warnings:
            r.voters.length === 0
              ? ['এই পৃষ্ঠায় সরাসরি টেক্সট পাওয়া যায়নি (স্ক্যান করা ছবি হতে পারে)।']
              : [],
          metadata: r.metadata,
        };
      });

      setPages(nextPages);
      setActivePageIndex(0);
      setDraftVoters(extractedAll);

      // Auto fallback to offline Tesseract OCR only for scanned pages
      if (readerMode === 'auto' && scannedNums.length > 0 && !stopFlagRef.current) {
        const fallbackAdded: OcrDraftVoter[] = [];
        for (const pNum of scannedNums) {
          if (stopFlagRef.current) break;
          const imgUrl = renderedMap.get(pNum);
          if (!imgUrl) continue;
          const parsed = await recognizeImageColumnsWithTesseract(
            imgUrl,
            columnCount,
            pNum,
            hintGender,
            (msg) => setOcrStatusNote(msg)
          );
          const cleaned = parsed.map((v) => applySpellDictToDraft(v, currentDict));
          fallbackAdded.push(...cleaned);
          setPages((prev) =>
            prev.map((p) =>
              p.pageNumber === pNum
                ? { ...p, status: 'done', voterCount: cleaned.length, warnings: [] }
                : p
            )
          );
        }
        if (fallbackAdded.length > 0) {
          setDraftVoters((prev) =>
            [...prev, ...fallbackAdded].sort((a, b) => a.pageNumber - b.pageNumber)
          );
        }
        onNotify(
          `${formatBnNumber(directPages)}টি পৃষ্ঠা OCR ছাড়া সরাসরি এবং ${formatBnNumber(scannedNums.length)}টি স্ক্যান পৃষ্ঠা অফলাইন OCR-এ পড়া হয়েছে (০ API কল)।`,
          'success'
        );
      } else if (extractedAll.length > 0) {
        onNotify(
          `OCR ছাড়াই ${formatBnNumber(directPages)}টি পৃষ্ঠা থেকে ${formatBnNumber(extractedAll.length)} জন ভোটার পাওয়া গেছে (০ API কল)!`,
          'success'
        );
      } else {
        onNotify(
          'এই PDF-এ সরাসরি বাংলা টেক্সট নেই (স্ক্যান করা ছবি)। এখন “ফ্রি অফলাইন OCR” বা “AI Vision OCR” বেছে নিন।',
          'info'
        );
      }
    } catch {
      onNotify('সরাসরি PDF টেক্সট পড়তে সমস্যা হয়েছে। OCR মোড চেষ্টা করুন।', 'error');
    } finally {
      setIsRunningOcr(false);
      setOcrStatusNote('');
    }
  };

  // Re-apply preprocessing to active/all pages when user clicks Apply
  const handleReprocessImages = async () => {
    if (pages.length === 0) return;
    setIsPreparing(true);
    try {
      const updated = await Promise.all(
        pages.map(async (p) => ({
          ...p,
          processedDataUrl: await enhanceImageDataUrl(p.rawCanvasUrl, enhanceOpts),
        }))
      );
      setPages(updated);
      onNotify('সব পৃষ্ঠায় ইমেজ এনহ্যান্সমেন্ট প্রয়োগ করা হয়েছে।', 'success');
    } finally {
      setIsPreparing(false);
    }
  };

  const runOcrForSinglePage = useCallback(
    async (pageIdx: number, totalCount: number): Promise<boolean> => {
      const page = pages[pageIdx];
      if (!page) return false;

      setPages((prev) =>
        prev.map((p, i) =>
          i === pageIdx ? { ...p, status: 'processing', errorMessage: undefined } : p
        )
      );

      try {
        // Offline free Tesseract OCR (0 API calls)
        if (readerMode === 'tesseract') {
          const parsed = await recognizeImageColumnsWithTesseract(
            page.rawCanvasUrl || page.processedDataUrl,
            columnCount,
            page.pageNumber,
            hintGender,
            (msg) => setOcrStatusNote(msg)
          );
          const currentDict = loadSpellDict();
          const cleaned = parsed.map((v) => applySpellDictToDraft(v, currentDict));
          setDraftVoters((prev) => {
            const others = prev.filter((d) => d.pageNumber !== page.pageNumber);
            return [...others, ...cleaned].sort((a, b) => a.pageNumber - b.pageNumber);
          });
          setPages((prev) =>
            prev.map((p, i) =>
              i === pageIdx
                ? { ...p, status: 'done', voterCount: cleaned.length, warnings: [] }
                : p
            )
          );
          return true;
        }

        const hintArea = [meta.upazila, meta.unionOrMunicipality, meta.pollingCenter]
          .filter(Boolean)
          .join(', ');

        const res = await fetch('/api/ocr/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: page.processedDataUrl,
            mimeType: 'image/jpeg',
            pageNumber: page.pageNumber,
            totalPages: totalCount,
            hintGender,
            hintArea,
          }),
        });

        const payload = await res.json();
        if (!res.ok) {
          throw new Error(payload?.error || 'সার্ভার OCR ত্রুটি');
        }

        const pageMeta = payload.metadata as OcrPageMetadata;
        const currentDict = loadSpellDict();
        const extracted: OcrDraftVoter[] = (payload.voters || []).map(
          (v: Record<string, unknown>) =>
            applySpellDictToDraft(
              {
                id: generateId('dv'),
                serialNo: String(v.serialNo || ''),
                name: String(v.name || ''),
                voterNo: String(v.voterNo || ''),
                fatherOrHusband: String(v.fatherOrHusband || ''),
                mother: String(v.mother || ''),
                occupation: String(v.occupation || ''),
                dob: String(v.dob || ''),
                address: String(v.address || ''),
                houseOrHolding: String(v.houseOrHolding || ''),
                gender: (v.gender as OcrDraftVoter['gender']) ||
                  (hintGender !== 'অজানা' ? hintGender : 'অজানা'),
                confidence: typeof v.confidence === 'number' ? v.confidence : 0.9,
                uncertainFields: Array.isArray(v.uncertainFields)
                  ? v.uncertainFields.map(String)
                  : [],
                rawNote: String(v.rawNote || ''),
                pageNumber: page.pageNumber,
              },
              currentDict
            )
        );

        // Auto-fill empty metadata fields from page header
        setMeta((prev) => ({
          district: prev.district || pageMeta.district || '',
          upazila: prev.upazila || pageMeta.upazila || '',
          unionOrMunicipality: prev.unionOrMunicipality || pageMeta.unionOrMunicipality || '',
          wardNo: prev.wardNo || pageMeta.wardNo || '',
          voterArea: prev.voterArea || pageMeta.voterArea || '',
          village: prev.village || pageMeta.village || '',
          pollingCenter: prev.pollingCenter || pageMeta.pollingCenter || '',
          listGender:
            prev.listGender !== 'অজানা' ? prev.listGender : pageMeta.listGender || 'অজানা',
          publishDate: prev.publishDate || pageMeta.publishDate || '',
          pageTitle: prev.pageTitle || pageMeta.pageTitle || '',
          detectedPageNumber: prev.detectedPageNumber || pageMeta.detectedPageNumber || '',
        }));

        if (!newCenterName && (pageMeta.pollingCenter || pageMeta.village || pageMeta.voterArea)) {
          setNewCenterName(pageMeta.pollingCenter || pageMeta.voterArea || pageMeta.village);
        }

        // Replace existing draft rows from this same pageNumber if re-scanning
        setDraftVoters((prev) => {
          const others = prev.filter((d) => d.pageNumber !== page.pageNumber);
          return [...others, ...extracted].sort((a, b) => a.pageNumber - b.pageNumber);
        });

        setPages((prev) =>
          prev.map((p, i) =>
            i === pageIdx
              ? {
                  ...p,
                  status: 'done',
                  voterCount: extracted.length,
                  warnings: payload.pageWarnings || [],
                  metadata: pageMeta,
                }
              : p
          )
        );
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'OCR ব্যর্থ হয়েছে।';
        setPages((prev) =>
          prev.map((p, i) =>
            i === pageIdx ? { ...p, status: 'error', errorMessage: msg } : p
          )
        );
        onNotify(`পৃষ্ঠা ${formatBnNumber(page.pageNumber)}: ${msg}`, 'error');
        return false;
      }
    },
    [pages, meta, hintGender, newCenterName, readerMode, columnCount, onNotify]
  );

  const handleStartBatchOcr = async () => {
    if (pages.length === 0) return;
    stopFlagRef.current = false;
    setIsRunningOcr(true);
    const pendingIndexes = pages
      .map((p, idx) => (p.status === 'idle' || p.status === 'error' ? idx : -1))
      .filter((idx) => idx >= 0);

    if (pendingIndexes.length === 0) {
      setIsRunningOcr(false);
      onNotify('সব পৃষ্ঠার OCR ইতিমধ্যে সম্পন্ন হয়েছে।', 'info');
      return;
    }

    setOcrProgress({ done: 0, total: pendingIndexes.length });
    let completed = 0;

    for (const idx of pendingIndexes) {
      if (stopFlagRef.current) break;
      setActivePageIndex(idx);
      await runOcrForSinglePage(idx, pages.length);
      completed++;
      setOcrProgress({ done: completed, total: pendingIndexes.length });
    }

    setIsRunningOcr(false);
    if (!stopFlagRef.current) {
      onNotify('নির্বাচিত পৃষ্ঠাগুলোর বাংলা OCR সম্পন্ন হয়েছে! ডানপাশে বানান যাচাই করুন।', 'success');
    } else {
      onNotify('OCR প্রক্রিয়া বিরতি দেওয়া হয়েছে।', 'info');
    }
  };

  const handleAiVerifySpelling = async () => {
    const activePage = pages[activePageIndex];
    const targetRows = activePage
      ? draftVoters.filter((d) => d.pageNumber === activePage.pageNumber)
      : draftVoters;

    if (targetRows.length === 0) {
      onNotify('যাচাই করার জন্য কোনো ভোটার রেকর্ড নেই।', 'info');
      return;
    }

    setIsVerifying(true);
    try {
      const batch = targetRows.slice(0, 60).map((d) => ({
        id: d.id,
        name: d.name,
        fatherOrHusband: d.fatherOrHusband,
        mother: d.mother,
        occupation: d.occupation,
        address: d.address,
      }));

      const res = await fetch('/api/ocr/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ voters: batch }),
      });
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.error || 'বানান যাচাই ব্যর্থ হয়েছে');

      const map = new Map<string, Record<string, unknown>>();
      for (const r of payload.results || []) {
        map.set(String(r.id), r);
      }

      let changedCount = 0;
      setDraftVoters((prev) =>
        prev.map((row) => {
          const checked = map.get(row.id);
          if (!checked) return row;
          const changes = Array.isArray(checked.changes) ? checked.changes.map(String) : [];
          if (changes.length > 0) changedCount++;
          return {
            ...row,
            name: String(checked.name || row.name),
            fatherOrHusband: String(checked.fatherOrHusband || row.fatherOrHusband),
            mother: String(checked.mother || row.mother),
            occupation: String(checked.occupation || row.occupation),
            address: String(checked.address || row.address),
            spellingNotes: changes,
          };
        })
      );

      onNotify(
        changedCount > 0
          ? `AI প্রুফরিডিং সম্পন্ন: ${formatBnNumber(changedCount)}টি রেকর্ডে সূক্ষ্ম বাংলা বানান সংশোধন হয়েছে।`
          : 'AI প্রুফরিডিং সম্পন্ন: কোনো স্পষ্ট বানান ত্রুটি পাওয়া যায়নি।',
        'success'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'বানান যাচাইয়ে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsVerifying(false);
    }
  };

  const handleBulkReplace = () => {
    if (!findText.trim()) return;
    let count = 0;
    const f = findText.trim().normalize('NFC');
    const r = replaceText.trim().normalize('NFC');
    const rep = (s: string) => {
      if (s.includes(f)) {
        count++;
        return s.split(f).join(r);
      }
      return s;
    };
    setDraftVoters((prev) =>
      prev.map((v) => ({
        ...v,
        name: rep(v.name),
        fatherOrHusband: rep(v.fatherOrHusband),
        mother: rep(v.mother),
        occupation: rep(v.occupation),
        address: rep(v.address),
      }))
    );
    const updatedDict = saveSpellDictEntry(f, r);
    setSpellDict(updatedDict);
    onNotify(
      `${formatBnNumber(count)}টি স্থানে "${f}" → "${r}" বদলানো হয়েছে এবং ভবিষ্যতের জন্য সংরক্ষিত হয়েছে।`,
      'success'
    );
  };

  const updateDraftField = (
    id: string,
    field: keyof OcrDraftVoter,
    value: string
  ) => {
    setDraftVoters((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              [field]: field === 'gender' ? value : normalizeUnicodeBn(value),
              uncertainFields: d.uncertainFields.filter((f) => f !== field),
            }
          : d
      )
    );
  };

  const handleAddBlankRow = () => {
    const activePage = pages[activePageIndex];
    setDraftVoters((prev) => [
      ...prev,
      {
        id: generateId('dv'),
        serialNo: '',
        name: '',
        voterNo: '',
        fatherOrHusband: '',
        mother: '',
        occupation: '',
        dob: '',
        address: '',
        houseOrHolding: '',
        gender: hintGender !== 'অজানা' ? hintGender : 'অজানা',
        confidence: 1,
        uncertainFields: [],
        rawNote: '',
        pageNumber: activePage?.pageNumber || 1,
      },
    ]);
  };

  const handleSaveToDatabase = async () => {
    const validRows = draftVoters.filter((d) => d.name.trim() || d.voterNo.trim());
    if (validRows.length === 0) {
      onNotify('সংরক্ষণের জন্য কোনো ভোটার তথ্য নেই।', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const existingCenter = centers.find((c) => c.id === targetCenterId);
      const isNew = !existingCenter;
      const center: PollingCenter = existingCenter
        ? { ...existingCenter, updatedAt: Date.now() }
        : {
            id: generateId('ctr'),
            name:
              newCenterName.trim() ||
              meta.pollingCenter ||
              meta.voterArea ||
              `নতুন ভোটকেন্দ্র (${new Date().toLocaleDateString('bn-BD')})`,
            district: meta.district,
            upazila: meta.upazila,
            unionOrMunicipality: meta.unionOrMunicipality,
            wardNo: meta.wardNo,
            voterArea: meta.voterArea,
            village: meta.village,
            publishDate: meta.publishDate,
            listGender: meta.listGender,
            status: 'usable',
            notes: `OCR থেকে সংগৃহীত (${formatBnNumber(validRows.length)} জন)`,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          };

      const records: VoterRecord[] = validRows.map((d) => {
        const village = meta.village || center.village || '';
        const ward = meta.wardNo || center.wardNo || '';
        return {
          id: generateId('vtr'),
          centerId: center.id,
          serialNo: normalizeUnicodeBn(d.serialNo),
          name: normalizeUnicodeBn(d.name),
          voterNo: normalizeUnicodeBn(d.voterNo),
          fatherOrHusband: normalizeUnicodeBn(d.fatherOrHusband),
          mother: normalizeUnicodeBn(d.mother),
          occupation: normalizeUnicodeBn(d.occupation),
          dob: normalizeUnicodeBn(d.dob),
          address: normalizeUnicodeBn(d.address),
          houseOrHolding: normalizeUnicodeBn(d.houseOrHolding),
          village,
          wardNo: ward,
          unionOrMunicipality: meta.unionOrMunicipality || center.unionOrMunicipality || '',
          upazila: meta.upazila || center.upazila || '',
          district: meta.district || center.district || '',
          gender: d.gender,
          confidence: d.confidence,
          uncertainFields: d.uncertainFields,
          rawNote: d.rawNote,
          isBookmarked: false,
          isSupporter: false,
          hasVoted: false,
          householdKey: buildHouseholdKey(
            d.houseOrHolding,
            d.address,
            village,
            ward,
            d.fatherOrHusband
          ),
          sourcePage: d.pageNumber,
          createdAt: Date.now(),
        };
      });

      await onSaveVotersToCenter(center, records, isNew);
      onNotify(
        `${formatBnNumber(records.length)} জন ভোটার "${center.name}" কেন্দ্রে সফলভাবে সংরক্ষিত হয়েছে!`,
        'success'
      );
    } catch {
      onNotify('ডেটাবেসে সংরক্ষণ করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    return () => {
      stopFlagRef.current = true;
    };
  }, []);

  const activePage = pages[activePageIndex];
  const visibleRows = draftVoters.filter((d) => {
    if (filterUncertainOnly && d.uncertainFields.length === 0 && d.confidence >= 0.9) {
      return false;
    }
    return true;
  });
  const uncertainCount = draftVoters.filter(
    (d) => d.uncertainFields.length > 0 || d.confidence < 0.9
  ).length;

  return (
    <div className="space-y-5">
      {/* Upload & PDF controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <ScanText className="w-5 h-5 text-emerald-700" />
              উন্নত ইউনিকোড বাংলা OCR ও প্রুফরিডিং স্টুডিও
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              নির্বাচন কমিশনের ভোটার তালিকা PDF বা স্ক্যান করা ছবি আপলোড করুন — যুক্তবর্ণ, রেফ/ফলা, নুক্তা (ড়/ঢ়/য়) ও সংখ্যা নির্ভুলভাবে পড়া হবে।
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowEnhanceControls((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              ইমেজ পরিষ্কার করুন
            </button>
            <label className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap">
              <Upload className="w-4 h-4" />
              PDF / ছবি নির্বাচন করুন
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg,image/webp"
                multiple
                className="hidden"
                onChange={(e) => handleFilesSelected(e.target.files)}
              />
            </label>
          </div>
        </div>

        {/* Optional PDF page range selector */}
        {pdfPageCount > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-200 flex flex-wrap items-end gap-3">
            <div className="flex items-center gap-2 text-sm text-slate-700 font-medium">
              <FileText className="w-4 h-4 text-emerald-700" />
              মোট পৃষ্ঠা: <strong className="tabular-nums font-mono">{formatBnNumber(pdfPageCount)}</strong>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">পৃষ্ঠা থেকে</label>
              <input
                type="number"
                min={1}
                max={pdfPageCount}
                value={rangeStart}
                onChange={(e) => setRangeStart(Number(e.target.value) || 1)}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">পর্যন্ত</label>
              <input
                type="number"
                min={rangeStart}
                max={pdfPageCount}
                value={rangeEnd}
                onChange={(e) => setRangeEnd(Number(e.target.value) || rangeStart)}
                className="w-20 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">রেজোলিউশন (DPI স্কেল)</label>
              <select
                value={renderScale}
                onChange={(e) => setRenderScale(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
              >
                <option value={2.0}>২.০x (দ্রুত)</option>
                <option value={2.4}>২.৪x (প্রস্তাবিত)</option>
                <option value={2.8}>২.৮x (অতি-স্পষ্ট)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">তালিকার লিঙ্গ</label>
              <select
                value={hintGender}
                onChange={(e) => setHintGender(e.target.value as 'অজানা' | 'পুরুষ' | 'মহিলা')}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
              >
                <option value="অজানা">স্বয়ংক্রিয় শনাক্ত</option>
                <option value="পুরুষ">পুরুষ তালিকা</option>
                <option value="মহিলা">মহিলা তালিকা</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">পড়ার পদ্ধতি (API সাশ্রয়)</label>
              <select
                value={readerMode}
                onChange={(e) => setReaderMode(e.target.value as ReaderMode)}
                className="rounded-lg border border-emerald-300 px-2.5 py-1.5 text-sm bg-emerald-50 font-semibold text-emerald-950"
              >
                <option value="auto">স্মার্ট অটো (আগে সরাসরি PDF টেক্সট, ০ API)</option>
                <option value="direct-text">সরাসরি PDF টেক্সট (OCR ছাড়া, ০ API)</option>
                <option value="tesseract">ফ্রি অফলাইন OCR (Tesseract, ০ API)</option>
                <option value="gemini">AI Vision OCR (Gemini প্রো)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">কলাম সংখ্যা</label>
              <select
                value={columnCount}
                onChange={(e) => setColumnCount(Number(e.target.value) as 1 | 2 | 3)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
              >
                <option value={3}>৩ কলাম (EC তালিকা)</option>
                <option value={2}>২ কলাম</option>
                <option value={1}>১ কলাম</option>
              </select>
            </div>
            {(readerMode === 'auto' || readerMode === 'direct-text') && (
              <button
                type="button"
                disabled={isRunningOcr || isPreparing}
                onClick={handleDirectReadPdf}
                className="rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-1.5 text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isRunningOcr ? 'পড়া হচ্ছে...' : 'OCR ছাড়াই দ্রুত পড়ুন'}
              </button>
            )}
            <button
              type="button"
              disabled={isPreparing || isRunningOcr}
              onClick={handlePreparePdfPages}
              className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-4 py-1.5 text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isPreparing ? 'লোড হচ্ছে...' : 'ছবি হিসেবে লোড করুন'}
            </button>
          </div>
        )}

        {ocrStatusNote && (
          <div className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-900 flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            <span>{ocrStatusNote}</span>
          </div>
        )}

        {/* Preprocessing controls */}
        {showEnhanceControls && (
          <div className="mt-4 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={enhanceOpts.grayscale}
                onChange={(e) => setEnhanceOpts((o) => ({ ...o, grayscale: e.target.checked }))}
                className="accent-emerald-700"
              />
              গ্রেস্কেল (কালি স্পষ্ট করে)
            </label>
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                <span>কনট্রাস্ট</span>
                <span className="tabular-nums font-mono">{enhanceOpts.contrast.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.8}
                max={2.0}
                step={0.05}
                value={enhanceOpts.contrast}
                onChange={(e) =>
                  setEnhanceOpts((o) => ({ ...o, contrast: Number(e.target.value) }))
                }
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                <span>উজ্জ্বলতা</span>
                <span className="tabular-nums font-mono">{enhanceOpts.brightness}</span>
              </div>
              <input
                type="range"
                min={-40}
                max={40}
                step={2}
                value={enhanceOpts.brightness}
                onChange={(e) =>
                  setEnhanceOpts((o) => ({ ...o, brightness: Number(e.target.value) }))
                }
                className="w-full accent-emerald-700"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-slate-600 mb-1">
                <span>থ্রেশহোল্ড (বাইনারি)</span>
                <span className="tabular-nums font-mono">
                  {enhanceOpts.threshold === 0 ? 'বন্ধ' : enhanceOpts.threshold}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={210}
                step={10}
                value={enhanceOpts.threshold}
                onChange={(e) =>
                  setEnhanceOpts((o) => ({ ...o, threshold: Number(e.target.value) }))
                }
                className="w-full accent-emerald-700"
              />
            </div>
            <button
              type="button"
              onClick={handleReprocessImages}
              disabled={pages.length === 0 || isPreparing}
              className="rounded-lg border border-emerald-600 text-emerald-800 hover:bg-emerald-50 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              সব পৃষ্ঠায় প্রয়োগ করুন
            </button>
          </div>
        )}
      </div>

      {/* Empty upload dropzone when no pages */}
      {pages.length === 0 && (
        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 bg-white rounded-2xl py-16 px-6 text-center cursor-pointer hover:border-emerald-500 hover:bg-emerald-50/30 transition">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
            {isPreparing ? (
              <Loader2 className="w-7 h-7 animate-spin" />
            ) : (
              <Upload className="w-7 h-7" />
            )}
          </div>
          <h3 className="text-base font-bold text-slate-900">
            ভোটার তালিকা PDF অথবা ছবি এখানে ড্রপ করুন / ক্লিক করুন
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-md">
            একাধিক পৃষ্ঠার PDF বা ঝাপসা স্ক্যান করা ছবি আপলোড করলে আমাদের AI Vision বাংলা OCR প্রতিটি যুক্তবর্ণ ও সংখ্যা নিখুঁতভাবে পড়ে আলাদা করে দেবে।
          </p>
          <input
            type="file"
            accept=".pdf,image/png,image/jpeg,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handleFilesSelected(e.target.files)}
          />
        </label>
      )}

      {/* Batch action strip when pages are ready */}
      {pages.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              {!isRunningOcr ? (
                <button
                  type="button"
                  onClick={handleStartBatchOcr}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  {readerMode === 'tesseract'
                    ? 'অফলাইন OCR শুরু করুন (০ API)'
                    : readerMode === 'gemini'
                      ? 'AI Vision OCR শুরু করুন'
                      : 'সব পৃষ্ঠার পড়া / OCR শুরু করুন'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    stopFlagRef.current = true;
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  <Pause className="w-4 h-4" />
                  বিরতি দিন ({formatBnNumber(ocrProgress.done)}/{formatBnNumber(ocrProgress.total)})
                </button>
              )}

              {directReadCount > 0 && (
                <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  সরাসরি পড়া: {formatBnNumber(directReadCount)} পৃষ্ঠা (০ API)
                </span>
              )}

              <button
                type="button"
                disabled={isRunningOcr || isVerifying || draftVoters.length === 0}
                onClick={handleAiVerifySpelling}
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {isVerifying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                AI বানান যাচাই করুন
              </button>

              <button
                type="button"
                onClick={() => setShowFindReplace((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                <Replace className="w-3.5 h-3.5" />
                খুঁজে বদলান
              </button>
            </div>

            <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
              <span>মোট ভোটার: <strong className="text-slate-900 font-mono">{formatBnNumber(draftVoters.length)}</strong></span>
              {uncertainCount > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterUncertainOnly((f) => !f)}
                  className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                    filterUncertainOnly ? 'text-amber-800 underline' : 'text-amber-700'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  সন্দেহজনক: {formatBnNumber(uncertainCount)}টি
                </button>
              )}
            </div>
          </div>

          {isRunningOcr && ocrProgress.total > 0 && (
            <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${(ocrProgress.done / ocrProgress.total) * 100}%` }}
              />
            </div>
          )}

          {showFindReplace && (
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={findText}
                  onChange={(e) => setFindText(e.target.value)}
                  placeholder="ভুল বানান লিখুন..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={replaceText}
                  onChange={(e) => setReplaceText(e.target.value)}
                  placeholder="সঠিক বানান লিখুন..."
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleBulkReplace}
                  className="rounded-lg bg-slate-900 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  সবগুলো বদলান ও সেভ রাখুন
                </button>
              </div>
              {spellDict.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-500 font-semibold">সংরক্ষিত বানান নিয়ম:</span>
                  {spellDict.map(([bad, good]) => (
                    <span
                      key={bad}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5 text-slate-700"
                    >
                      <span>{bad} → {good}</span>
                      <button
                        type="button"
                        onClick={() => setSpellDict(removeSpellDictEntry(bad))}
                        className="text-slate-400 hover:text-red-600 cursor-pointer font-bold"
                        title="মুছে ফেলুন"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Page thumbnails strip */}
          <div className="flex gap-2 overflow-x-auto pb-1">
            {pages.map((p, idx) => (
              <button
                key={p.pageNumber}
                type="button"
                onClick={() => setActivePageIndex(idx)}
                className={`shrink-0 px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition ${
                  idx === activePageIndex
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {p.status === 'processing' && <Loader2 className="w-3 h-3 animate-spin text-emerald-700" />}
                {p.status === 'done' && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                {p.status === 'error' && <AlertTriangle className="w-3 h-3 text-red-600" />}
                <span>পৃষ্ঠা {formatBnNumber(p.pageNumber)}</span>
                {p.status === 'done' && (
                  <span className="text-[10.5px] font-mono text-slate-500">
                    ({formatBnNumber(p.voterCount)})
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Side-by-side Proofreading Studio */}
      {pages.length > 0 && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left: Zoomable Original Scanned Image */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div className="text-xs font-bold text-slate-800 truncate">
                মূল পৃষ্ঠা {activePage ? formatBnNumber(activePage.pageNumber) : ''}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.7, z - 0.2))}
                  className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                  title="ছোট করুন"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[11px] font-mono tabular-nums text-slate-600 w-10 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.6, z + 0.2))}
                  className="p-1 rounded hover:bg-slate-200 cursor-pointer"
                  title="বড় করুন"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                {activePage && (
                  <button
                    type="button"
                    disabled={isRunningOcr}
                    onClick={() => runOcrForSinglePage(activePageIndex, pages.length)}
                    className="ml-1 inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className="w-3 h-3" /> স্ক্যান
                  </button>
                )}
              </div>
            </div>
            <div className="overflow-auto max-h-[620px] bg-slate-100 p-2">
              {activePage?.processedDataUrl ? (
                <img
                  src={activePage.processedDataUrl}
                  alt={`পৃষ্ঠা ${activePage.pageNumber}`}
                  style={{ width: `${zoom * 100}%`, maxWidth: 'none' }}
                  className="rounded border border-slate-300 bg-white"
                />
              ) : (
                <div className="py-20 px-4 text-center text-xs text-slate-500">
                  এই পৃষ্ঠাটি দ্রুত সরাসরি টেক্সট মোডে পড়া হয়েছে। মূল ছবির প্রিভিউ দেখতে উপরের <strong>“ছবি হিসেবে লোড করুন”</strong> বাটন চাপুন।
                </div>
              )}
            </div>
            {activePage?.errorMessage && (
              <div className="p-3 bg-red-50 border-t border-red-200 text-xs text-red-700 font-medium">
                {activePage.errorMessage}
              </div>
            )}
          </div>

          {/* Right: Editable Bengali Proofreading Table */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  সংগৃহীত ভোটার টেবিল (হলুদ ঘরগুলো বানান মিলিয়ে দেখুন)
                </h3>
                <p className="text-[11px] text-slate-500">
                  যেকোনো ঘরে ক্লিক করে সরাসরি বাংলা বানান সংশোধন করতে পারবেন
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddBlankRow}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> সারি যোগ
              </button>
            </div>

            <div className="overflow-auto max-h-[480px]">
              {visibleRows.length === 0 ? (
                <div className="py-16 px-4 text-center text-sm text-slate-500">
                  {pages[activePageIndex]?.status === 'processing'
                    ? 'বাংলা OCR চলছে... প্রতিটি যুক্তবর্ণ ও সংখ্যা পড়া হচ্ছে।'
                    : 'এই পৃষ্ঠার তথ্য পেতে "সব পৃষ্ঠার বাংলা OCR শুরু করুন" অথবা বামপাশের "স্ক্যান" বোতামে চাপ দিন।'}
                </div>
              ) : (
                <table className="w-full text-xs border-collapse min-w-[780px]">
                  <thead className="sticky top-0 z-10 bg-slate-100 text-slate-700 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2 text-left font-semibold w-16">ক্রমিক</th>
                      <th className="py-2 px-2 text-left font-semibold w-36">ভোটার নাম</th>
                      <th className="py-2 px-2 text-left font-semibold w-32">ভোটার নং</th>
                      <th className="py-2 px-2 text-left font-semibold w-32">পিতা / স্বামী</th>
                      <th className="py-2 px-2 text-left font-semibold w-32">মাতা</th>
                      <th className="py-2 px-2 text-left font-semibold w-24">জন্ম তারিখ</th>
                      <th className="py-2 px-2 text-left font-semibold w-20">পেশা</th>
                      <th className="py-2 px-2 text-left font-semibold w-44">ঠিকানা</th>
                      <th className="py-2 px-2 text-left font-semibold w-20">লিঙ্গ</th>
                      <th className="py-2 px-1 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {visibleRows.map((row) => {
                      const isLow = row.confidence < 0.9;
                      const cellClass = (field: string) =>
                        `w-full rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600 ${
                          row.uncertainFields.includes(field)
                            ? 'bg-amber-100 border border-amber-400 text-amber-950 font-medium'
                            : 'bg-transparent hover:bg-slate-50 border border-transparent focus:border-emerald-500'
                        }`;
                      return (
                        <tr
                          key={row.id}
                          className={isLow ? 'bg-amber-50/40' : 'hover:bg-slate-50/70'}
                        >
                          <td className="p-1">
                            <input
                              value={row.serialNo}
                              onChange={(e) => updateDraftField(row.id, 'serialNo', e.target.value)}
                              className={`${cellClass('serialNo')} font-mono tabular-nums`}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.name}
                              onChange={(e) => updateDraftField(row.id, 'name', e.target.value)}
                              className={`${cellClass('name')} font-semibold`}
                            />
                            {row.spellingNotes && row.spellingNotes.length > 0 && (
                              <div className="px-1.5 text-[10px] text-indigo-700 leading-tight mt-0.5">
                                {row.spellingNotes[0]}
                              </div>
                            )}
                          </td>
                          <td className="p-1">
                            <input
                              value={row.voterNo}
                              onChange={(e) => updateDraftField(row.id, 'voterNo', e.target.value)}
                              className={`${cellClass('voterNo')} font-mono tabular-nums`}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.fatherOrHusband}
                              onChange={(e) =>
                                updateDraftField(row.id, 'fatherOrHusband', e.target.value)
                              }
                              className={cellClass('fatherOrHusband')}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.mother}
                              onChange={(e) => updateDraftField(row.id, 'mother', e.target.value)}
                              className={cellClass('mother')}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.dob}
                              onChange={(e) => updateDraftField(row.id, 'dob', e.target.value)}
                              className={`${cellClass('dob')} font-mono tabular-nums`}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.occupation}
                              onChange={(e) =>
                                updateDraftField(row.id, 'occupation', e.target.value)
                              }
                              className={cellClass('occupation')}
                            />
                          </td>
                          <td className="p-1">
                            <input
                              value={row.address}
                              onChange={(e) => updateDraftField(row.id, 'address', e.target.value)}
                              className={cellClass('address')}
                            />
                          </td>
                          <td className="p-1">
                            <select
                              value={row.gender}
                              onChange={(e) => updateDraftField(row.id, 'gender', e.target.value)}
                              className="w-full rounded border border-slate-200 px-1 py-1 text-[11px] bg-white"
                            >
                              <option value="পুরুষ">পুরুষ</option>
                              <option value="মহিলা">মহিলা</option>
                              <option value="অন্যান্য">অন্যান্য</option>
                              <option value="অজানা">অজানা</option>
                            </select>
                          </td>
                          <td className="p-1 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                setDraftVoters((prev) => prev.filter((d) => d.id !== row.id))
                              }
                              className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Metadata + Save to Center footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                <input
                  value={meta.district}
                  onChange={(e) => setMeta((m) => ({ ...m, district: e.target.value }))}
                  placeholder="জেলা"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={meta.upazila}
                  onChange={(e) => setMeta((m) => ({ ...m, upazila: e.target.value }))}
                  placeholder="উপজেলা/থানা"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={meta.unionOrMunicipality}
                  onChange={(e) =>
                    setMeta((m) => ({ ...m, unionOrMunicipality: e.target.value }))
                  }
                  placeholder="ইউনিয়ন/পৌরসভা"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={meta.wardNo}
                  onChange={(e) => setMeta((m) => ({ ...m, wardNo: e.target.value }))}
                  placeholder="ওয়ার্ড নং"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={meta.village}
                  onChange={(e) => setMeta((m) => ({ ...m, village: e.target.value }))}
                  placeholder="গ্রাম/মহল্লা"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  value={meta.pollingCenter}
                  onChange={(e) => setMeta((m) => ({ ...m, pollingCenter: e.target.value }))}
                  placeholder="ভোটকেন্দ্রের নাম"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={targetCenterId}
                    onChange={(e) => setTargetCenterId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium"
                  >
                    <option value="__new__">+ নতুন ভোটকেন্দ্র তৈরি করুন</option>
                    {centers.map((c) => (
                      <option key={c.id} value={c.id}>
                        বিদ্যমান: {c.name}
                      </option>
                    ))}
                  </select>
                  {targetCenterId === '__new__' && (
                    <input
                      value={newCenterName}
                      onChange={(e) => setNewCenterName(e.target.value)}
                      placeholder="নতুন ভোটকেন্দ্রের নাম..."
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs w-56"
                    />
                  )}
                </div>

                <button
                  type="button"
                  disabled={isSaving || draftVoters.length === 0}
                  onClick={handleSaveToDatabase}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white px-5 py-2 text-sm font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Save className="w-4 h-4" />
                  {isSaving
                    ? 'সংরক্ষণ হচ্ছে...'
                    : `সংরক্ষণ করুন (${formatBnNumber(draftVoters.length)})`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
