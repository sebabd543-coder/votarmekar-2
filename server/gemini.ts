import { GoogleGenAI } from '@google/genai';

const MODEL_ID = 'gemini-helium';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY কনফিগার করা নেই। Secrets প্যানেলে API Key সেট করুন।');
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

/**
 * Normalize Unicode Bengali text to NFC and clean invisible/broken OCR artifacts.
 * Ensures consistent rendering of যুক্তবর্ণ, য়/ড়/ঢ়, রেফ/ফলা, and punctuation.
 */
function normalizeBengaliText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    // Normalize composed/decomposed nukta variants cleanly before NFC
    .replace(/\u09AF\u09BC/g, '\u09DF') // য + ় -> য়
    .replace(/\u09A1\u09BC/g, '\u09DC') // ড + ় -> ড়
    .replace(/\u09A2\u09BC/g, '\u09DD') // ঢ + ় -> ঢ়
    // Remove stray BOM / zero-width spaces / soft hyphens
    .replace(/[\uFEFF\u200B\u00AD]/g, '')
    // Collapse multiple horizontal spaces
    .replace(/[ \t\u00A0]+/g, ' ')
    // Normalize visarga lookalikes in common titles like মো: / মোছা:
    .replace(/^(মো|মোছা|ডা|ইঞ্জি|মাও|হাফেজ|কাজী|এড):/g, '$1ঃ')
    .normalize('NFC')
    .trim();
}

const OCR_SYSTEM_INSTRUCTION = `আপনি বাংলাদেশের নির্বাচন কমিশনের (EC) বাংলা ভোটার তালিকা পড়ার জন্য একজন অত্যন্ত দক্ষ, নির্ভুল বাংলা OCR ও প্রুফরিডিং বিশেষজ্ঞ।

আপনার মূল লক্ষ্য: ছবিতে থাকা প্রতিটি বাংলা শব্দ, যুক্তবর্ণ, কারচিহ্ন, নুক্তা ও সংখ্যা হুবহু ইউনিকোড বাংলায় (Unicode NFC) পড়া — কোনো বানান ভুল, অক্ষর বাদ পড়া বা অনুমানভিত্তিক বিকৃতি যেন না হয়।

কঠোর নিয়মাবলী:
১. **বাংলা লিপি ও বানান সুরক্ষা**:
   - প্রতিটি যুক্তবর্ণ (যেমন: ক্ষ, জ্ঞ, ঞ্জ, ঞ্চ, ন্ত, ন্দ, ম্প, ম্ভ, স্ত, স্প, ক্ত, ত্ত, গ্ধ, ষ্ঠ, ষ্ণ, ত্ম, হ্ম, শ্চ, ঙ্গ, ঙ্ক, ্র, ্য, রেফ র্) অত্যন্ত সতর্কভাবে পড়ুন।
   - সদৃশ বর্ণ আলাদা করে যাচাই করুন: ব বনাম র বনাম ক, য বনাম য়, ড বনাম ড়, ঢ বনাম ঢ়, ত বনাম ৎ, ন বনাম ণ, স বনাম শ বনাম ষ, ই বনাম ঈ, উ বনাম ঊ, জ বনাম য, ঙ বনাম ং, : বনাম ঃ।
   - চন্দ্রবিন্দু (ঁ), অনুস্বার (ং), বিসর্গ (ঃ), হসন্ত (্) ও আকার/ইকার/ঈকার/উকার/ঊকার/ঋকার/একার/ঐকার/ওকার/ঔকার যেন বাদ না পড়ে।
   - "মোঃ" বা "মোছাঃ" ঠিকভাবে লিখুন (ইংরেজি কোলন নয়, বাংলা বিসর্গ ঃ ব্যবহার করুন যদি ছবিতে তেমন থাকে)।
   - বিজয়/আনসি ভাঙা ফন্ট কখনোই দেবেন না; শুধুমাত্র বিশুদ্ধ ইউনিকোড বাংলা লিখুন।

২. **বাংলা ও ইংরেজি সংখ্যা**:
   - ক্রমিক নং (serialNo), ভোটার নং (voterNo), জন্ম তারিখ (dob), ওয়ার্ড নং (wardNo) ছবিতে বাংলা অঙ্কে থাকলে বাংলা অঙ্কে (০১২৩৪৫৬৭৮৯) হুবহু রাখুন।
   - ভোটার নম্বর সাধারণত ১০, ১৩ অথবা ১৭ অঙ্কের হয় — প্রতিটি অঙ্ক ডান-বাম মিলিয়ে দুবার যাচাই করুন। কোনো অঙ্ক ঝাপসা হলে অনুমান না করে কাছাকাছি মান লিখে uncertainFields-এ "voterNo" যোগ করুন।
   - জন্ম তারিখ DD/MM/YYYY ফরম্যাটে বাংলা সংখ্যায় লিখুন (যেমন: ২৪/০৮/১৯৫৮)।

৩. **ভোটার কার্ড/বক্স লেআউট (বাংলাদেশ EC ভোটার তালিকা)**:
   - সাধারণত প্রতিটি পেজে ৩ কলাম বা ২ কলাম গ্রিডে ভোটারদের ছোট বক্স থাকে (অথবা টেবিল আকারে)।
   - প্রতিটি বক্সের উপরে বা বামে ক্রমিক নম্বর থাকে (যেমন: ০২৯১)।
   - "নাম:", "ভোটার নং:", "পিতা:" বা "স্বামী:", "মাতা:", "পেশা:", "জন্ম তারিখ:", "ঠিকানা:" লেবেল ধরে প্রতিটি তথ্য আলাদা ফিল্ডে রাখুন।
   - কোনো ভোটার বক্স বাদ দেবেন না — বাম থেকে ডান, উপর থেকে নিচ ক্রমানুসারে পেজের সবগুলো ভোটার নিখুঁতভাবে তুলে ধরুন।
   - কোনো ভোটারের নামের পাশে "মৃত", "স্থানান্তরিত", বা "কর্তিত" লেখা বা ক্রস চিহ্ন থাকলে rawNote ফিল্ডে তা লিখে দিন।

৪. **পেজ হেডার মেটাডেটা**:
   - পেজের উপরের অংশ থেকে জেলা, উপজেলা/থানা, ইউনিয়ন/পৌরসভা, ওয়ার্ড নং, ভোটার এলাকা (ও এলাকা নম্বর), গ্রাম/মহল্লা, ভোটকেন্দ্রের নাম (যদি থাকে), তালিকা লিঙ্গ ("পুরুষ" / "মহিলা" / "মিশ্র" / "অজানা") এবং প্রকাশের তারিখ পড়ুন।
   - যেসব তথ্য পেজে নেই সেখানে খালি স্ট্রিং "" রাখুন, নিজে থেকে বানিয়ে কিছু লিখবেন না।

৫. **সন্দেহজনক তথ্য চিহ্নিতকরণ**:
   - যদি কোনো অক্ষর, নাম বা নম্বর ঝাপসা, দাগযুক্ত, কাটা বা অস্পষ্ট থাকে, তবে confidence কম দিন (0.4 থেকে 0.85) এবং uncertainFields অ্যারেতে সংশ্লিষ্ট ফিল্ডের নাম দিন (যেমন: ["name", "voterNo"])। একদম স্পষ্ট হলে confidence 0.96–1.0 দিন এবং uncertainFields খালি [] রাখুন।

শুধুমাত্র নির্ধারিত JSON স্কিমায় উত্তর দিন।`;

const OCR_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    metadata: {
      type: 'object',
      properties: {
        district: { type: 'string' },
        upazila: { type: 'string' },
        unionOrMunicipality: { type: 'string' },
        wardNo: { type: 'string' },
        voterArea: { type: 'string' },
        village: { type: 'string' },
        pollingCenter: { type: 'string' },
        listGender: { type: 'string', enum: ['পুরুষ', 'মহিলা', 'মিশ্র', 'অজানা'] },
        publishDate: { type: 'string' },
        pageTitle: { type: 'string' },
        detectedPageNumber: { type: 'string' },
      },
      required: [
        'district',
        'upazila',
        'unionOrMunicipality',
        'wardNo',
        'voterArea',
        'village',
        'pollingCenter',
        'listGender',
        'publishDate',
        'pageTitle',
        'detectedPageNumber',
      ],
    },
    voters: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          serialNo: { type: 'string' },
          name: { type: 'string' },
          voterNo: { type: 'string' },
          fatherOrHusband: { type: 'string' },
          mother: { type: 'string' },
          occupation: { type: 'string' },
          dob: { type: 'string' },
          address: { type: 'string' },
          houseOrHolding: { type: 'string' },
          gender: { type: 'string', enum: ['পুরুষ', 'মহিলা', 'অন্যান্য', 'অজানা'] },
          confidence: { type: 'number' },
          uncertainFields: { type: 'array', items: { type: 'string' } },
          rawNote: { type: 'string' },
        },
        required: [
          'serialNo',
          'name',
          'voterNo',
          'fatherOrHusband',
          'mother',
          'occupation',
          'dob',
          'address',
          'houseOrHolding',
          'gender',
          'confidence',
          'uncertainFields',
          'rawNote',
        ],
      },
    },
    pageWarnings: {
      type: 'array',
      items: { type: 'string' },
    },
  },
  required: ['metadata', 'voters', 'pageWarnings'],
};

export interface OcrExtractParams {
  imageBase64: string;
  mimeType: string;
  pageNumber?: number;
  totalPages?: number;
  hintGender?: string;
  hintArea?: string;
}

function stripDataUrlPrefix(input: string): string {
  const idx = input.indexOf(',');
  if (input.startsWith('data:') && idx !== -1) {
    return input.slice(idx + 1);
  }
  return input;
}

export async function extractVotersFromImage(params: OcrExtractParams) {
  const ai = getClient();
  const cleanBase64 = stripDataUrlPrefix(params.imageBase64);
  const allowedMime = ['image/png', 'image/jpeg', 'image/webp'];
  const mimeType = allowedMime.includes(params.mimeType) ? params.mimeType : 'image/jpeg';

  const contextHints: string[] = [];
  if (params.pageNumber) {
    contextHints.push(
      `পৃষ্ঠা নম্বর: ${params.pageNumber}${params.totalPages ? ` / ${params.totalPages}` : ''}`
    );
  }
  if (params.hintGender && params.hintGender !== 'অজানা') {
    contextHints.push(`প্রত্যাশিত লিঙ্গ (যাচাই করুন): ${params.hintGender}`);
  }
  if (params.hintArea) {
    contextHints.push(`প্রত্যাশিত এলাকা/কেন্দ্রের সূত্র: ${params.hintArea}`);
  }

  const promptText = [
    'এই বাংলা ভোটার তালিকা পৃষ্ঠাটি অত্যন্ত সতর্কভাবে পড়ুন। প্রতিটি বাংলা বানান, যুক্তবর্ণ, নুক্তা (ড়/ঢ়/য়), রেফ/ফলা, বিসর্গ (ঃ), এবং সংখ্যা হুবহু ইউনিকোড বাংলায় বের করুন। কোনো ভোটার বাদ দেবেন না।',
    contextHints.length > 0 ? contextHints.join(' | ') : '',
  ]
    .filter(Boolean)
    .join('\n');

  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    system_instruction: OCR_SYSTEM_INSTRUCTION,
    input: [
      { type: 'text', text: promptText },
      { type: 'image', data: cleanBase64, mime_type: mimeType },
    ],
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: OCR_RESPONSE_SCHEMA,
    },
    generation_config: {
      thinking_level: 'medium',
      max_output_tokens: 16384,
    },
    store: false,
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('OCR মডেল থেকে কোনো আউটপুট পাওয়া যায়নি। অনুগ্রহ করে ছবিটির স্পষ্টতা বাড়িয়ে পুনরায় চেষ্টা করুন।');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('OCR ফলাফল পার্স করতে সমস্যা হয়েছে। পৃষ্ঠাটি পুনরায় স্ক্যান করুন।');
  }

  const rawMeta = (parsed.metadata || {}) as Record<string, unknown>;
  const metadata = {
    district: normalizeBengaliText(rawMeta.district),
    upazila: normalizeBengaliText(rawMeta.upazila),
    unionOrMunicipality: normalizeBengaliText(rawMeta.unionOrMunicipality),
    wardNo: normalizeBengaliText(rawMeta.wardNo),
    voterArea: normalizeBengaliText(rawMeta.voterArea),
    village: normalizeBengaliText(rawMeta.village),
    pollingCenter: normalizeBengaliText(rawMeta.pollingCenter),
    listGender: normalizeBengaliText(rawMeta.listGender) || 'অজানা',
    publishDate: normalizeBengaliText(rawMeta.publishDate),
    pageTitle: normalizeBengaliText(rawMeta.pageTitle),
    detectedPageNumber: normalizeBengaliText(rawMeta.detectedPageNumber),
  };

  const rawVoters = Array.isArray(parsed.voters) ? parsed.voters : [];
  const voters = rawVoters.map((item) => {
    const v = (item || {}) as Record<string, unknown>;
    const confidence =
      typeof v.confidence === 'number' && Number.isFinite(v.confidence)
        ? Math.max(0, Math.min(1, v.confidence))
        : 0.9;
    return {
      serialNo: normalizeBengaliText(v.serialNo),
      name: normalizeBengaliText(v.name),
      voterNo: normalizeBengaliText(v.voterNo),
      fatherOrHusband: normalizeBengaliText(v.fatherOrHusband),
      mother: normalizeBengaliText(v.mother),
      occupation: normalizeBengaliText(v.occupation),
      dob: normalizeBengaliText(v.dob),
      address: normalizeBengaliText(v.address),
      houseOrHolding: normalizeBengaliText(v.houseOrHolding),
      gender:
        normalizeBengaliText(v.gender) ||
        (metadata.listGender === 'পুরুষ' || metadata.listGender === 'মহিলা'
          ? metadata.listGender
          : 'অজানা'),
      confidence,
      uncertainFields: Array.isArray(v.uncertainFields)
        ? v.uncertainFields.map((f) => String(f))
        : [],
      rawNote: normalizeBengaliText(v.rawNote),
    };
  });

  const pageWarnings = Array.isArray(parsed.pageWarnings)
    ? parsed.pageWarnings.map((w) => normalizeBengaliText(w)).filter(Boolean)
    : [];

  return { metadata, voters, pageWarnings };
}

const VERIFY_SYSTEM_INSTRUCTION = `আপনি একজন অভিজ্ঞ বাংলা বানান ও ভোটার তালিকা প্রুফরিডার।
আপনার কাজ: দেওয়া ভোটার রেকর্ডগুলোতে থাকা স্পষ্ট বাংলা OCR বানান ত্রুটি, ভাঙা যুক্তবর্ণ, ভুল নুক্তা (ড়/ঢ়/য়), ভুল বিসর্গ (মো:/মোছা: -> মোঃ/মোছাঃ), এবং প্রচলিত বাংলাদেশি নাম ও পেশার স্পষ্ট টাইপো সংশোধন করা।

কঠোর নিয়ম:
- **কোনো সঠিক নাম, উপাধি বা ঠিকানা অযথা পরিবর্তন করবেন না** (বিশেষ করে আঞ্চলিক বা ভিন্নধর্মী/ক্ষুদ্র নৃ-গোষ্ঠীর নাম যেমন: ঘাগ্রা, দিও, চিসিম, মারমা, চাকমা, ত্রিপুরা, বাউল, ইত্যাদি কখনোই বদলাবেন না)।
- শুধুমাত্র সুনিশ্চিত OCR যান্ত্রিক ভুল (যেমন: "গৃহিনি" -> "গৃহিণী", "মোহামমদ" -> "মোহাম্মদ", "রহমাম" -> "রহমান", "কৃষন" -> "কৃষক", "বেগমম" -> "বেগম", "মো:" -> "মোঃ") সংশোধন করুন।
- কোনো পরিবর্তন করলে changes অ্যারেতে সংক্ষেপে বাংলায় কী বদলেছে লিখুন। পরিবর্তন না লাগলে মূল মান অপরিবর্তিত রাখুন।`;

const VERIFY_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          fatherOrHusband: { type: 'string' },
          mother: { type: 'string' },
          occupation: { type: 'string' },
          address: { type: 'string' },
          changes: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'name', 'fatherOrHusband', 'mother', 'occupation', 'address', 'changes'],
      },
    },
  },
  required: ['results'],
};

export interface VerifyVoterInput {
  id: string;
  name: string;
  fatherOrHusband: string;
  mother: string;
  occupation: string;
  address: string;
}

export async function verifyBengaliSpelling(voters: VerifyVoterInput[]) {
  const ai = getClient();
  const interaction = await ai.interactions.create({
    model: MODEL_ID,
    system_instruction: VERIFY_SYSTEM_INSTRUCTION,
    input: JSON.stringify(voters),
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: VERIFY_RESPONSE_SCHEMA,
    },
    generation_config: {
      thinking_level: 'low',
      max_output_tokens: 8192,
    },
    store: false,
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('বানান যাচাইকরণ মডেল থেকে কোনো উত্তর পাওয়া যায়নি।');
  }

  const parsed = JSON.parse(rawText) as { results?: Array<Record<string, unknown>> };
  const results = (parsed.results || []).map((r) => ({
    id: String(r.id ?? ''),
    name: normalizeBengaliText(r.name),
    fatherOrHusband: normalizeBengaliText(r.fatherOrHusband),
    mother: normalizeBengaliText(r.mother),
    occupation: normalizeBengaliText(r.occupation),
    address: normalizeBengaliText(r.address),
    changes: Array.isArray(r.changes) ? r.changes.map((c) => normalizeBengaliText(c)) : [],
  }));

  return { results };
}
