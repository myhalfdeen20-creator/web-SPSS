import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import type { DataRow, HedonikReportFormat, TestMode, VariableDefs } from '../types';
import {
  DEFAULT_VARIABLE_DEFS,
  SCALES,
  getDefaultTargetForSampleCount,
  getSampleCommentCol,
  getSamplePriceCol,
  getStructuredCommentCol,
  parseCellValue,
} from '../data/presets';

export type ImportLayout = 'auto' | 'horizontal' | 'vertical';

export const MAX_SPREADSHEET_BYTES = 15 * 1024 * 1024; // 15 MB safety bound
export const MAX_SPREADSHEET_ROWS = 5_000;

export interface ParsedSheet {
  name: string;
  headers: string[];
  rows: (string | number)[][];
}

export interface ImportedDataset {
  detectedLayout: 'horizontal' | 'vertical';
  numSamples: number;
  sampleNames: string[];
  activeVariables: string[];
  variableDefs: VariableDefs;
  dataRows: DataRow[];
  detectedMode: TestMode;
  recommendedHedonikFormat?: HedonikReportFormat;
  priceRangeLabel?: string;
  hasPriceData?: boolean;
  structuredCommentCount?: number;
  pairedCommentAttributes?: string[];
  reconstructedRankingCols?: number;
  panelDate?: string;
  isMsForms?: boolean;
  extractedPrefCodes?: string[];
  sampleMappingEstimated?: boolean;
  sampleMappingConfidence?: 'tinggi' | 'sedang' | 'rendah';
  warnings: string[];
}

/**
 * Converts Excel serial date (e.g. 46205 -> 2026-07-02) or DD/MM/YYYY, MM/DD/YYYY, YYYY-MM-DD strings to YYYY-MM-DD.
 */
export function normalizePanelDate(raw: string | number | undefined): string {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    if (raw >= 25000 && raw <= 80000) {
      const ms = Date.UTC(1899, 11, 30) + Math.floor(raw) * 86400000;
      return new Date(ms).toISOString().slice(0, 10);
    }
    return String(raw);
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);

  // Handle DD/MM/YYYY, MM/DD/YYYY, DD-MM-YYYY (with optional time suffix)
  const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (dmyMatch) {
    const a = Number(dmyMatch[1]);
    const b = Number(dmyMatch[2]);
    let year = Number(dmyMatch[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    let day = a;
    let month = b;
    if (a <= 12 && b > 12) {
      // Unambiguously MM/DD/YYYY (e.g. 11/18/2026)
      month = a;
      day = b;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }

  const asNum = Number(str);
  if (Number.isFinite(asNum) && asNum >= 25000 && asNum <= 80000) {
    const ms = Date.UTC(1899, 11, 30) + Math.floor(asNum) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  return str;
}

/**
 * RFC-4180 compliant CSV parser (handles quoted commas, quotes, CRLF/LF, and semicolon delimiter fallback).
 */
export function parseCsvText(csvText: string): ParsedSheet {
  const clean = csvText.replace(/^\uFEFF/, '').trim();
  if (!clean) {
    return { name: 'CSV', headers: [], rows: [] };
  }

  // Detect delimiter from first line (ignoring quoted newlines)
  let firstRecord = '';
  let inQ = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (ch === '"') inQ = !inQ;
    else if (!inQ && (ch === '\r' || ch === '\n')) break;
    firstRecord += ch;
  }
  const tabCount = (firstRecord.match(/\t/g) || []).length;
  const semiCount = (firstRecord.match(/;/g) || []).length;
  const commaCount = (firstRecord.match(/,/g) || []).length;
  const delimiter = tabCount >= semiCount && tabCount >= commaCount && tabCount > 0
    ? '\t'
    : semiCount > commaCount
      ? ';'
      : ',';

  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) {
        matrix.push(row);
      }
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) {
    matrix.push(row);
  }

  if (matrix.length === 0) return { name: 'CSV', headers: [], rows: [] };
  const headers = matrix[0].map((h, i) => h || `Kolom_${i + 1}`);
  const rows = matrix.slice(1).map((r) => headers.map((_, ci) => r[ci] ?? ''));
  return { name: 'CSV', headers, rows };
}

function excelCellToPrimitive(val: ExcelJS.CellValue): string | number {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number' || typeof val === 'string') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val instanceof Date) return val.toISOString().slice(0, 10);
  if (typeof val === 'object') {
    if ('result' in val && val.result !== undefined && val.result !== null) {
      return typeof val.result === 'number' || typeof val.result === 'string'
        ? val.result
        : String(val.result);
    }
    if ('richText' in val && Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text).join('');
    }
    if ('text' in val && typeof val.text === 'string') {
      return val.text;
    }
  }
  return String(val);
}

function buildParsedSheetFromRawRows(name: string, rawRows: (string | number)[][], maxCol: number): ParsedSheet | null {
  if (rawRows.length < 2) return null;

  // Skip possible title banner rows (e.g. WebSPSS exported sheet 1 where row 1 is title and row 2 is header)
  let headerIdx = 0;
  if (
    rawRows.length >= 3 &&
    rawRows[0].filter((v) => v !== '').length <= 2 &&
    rawRows[1].filter((v) => v !== '').length >= 4
  ) {
    headerIdx = 1;
  }

  const headerRow = rawRows[headerIdx];
  const width = Math.max(maxCol, headerRow.length);
  const headers: string[] = [];
  for (let c = 0; c < width; c++) {
    const h = String(headerRow[c] ?? '').trim();
    headers.push(h || `Kolom_${c + 1}`);
  }

  const dataRows = rawRows.slice(headerIdx + 1, headerIdx + 1 + MAX_SPREADSHEET_ROWS).map((r) => {
    const padded: (string | number)[] = [];
    for (let c = 0; c < width; c++) {
      padded.push(r[c] ?? '');
    }
    return padded;
  });

  return { name, headers, rows: dataRows };
}

function readSheetsWithSheetJS(buffer: ArrayBuffer): ParsedSheet[] {
  const wb = XLSX.read(new Uint8Array(buffer), {
    type: 'array',
    cellDates: false,
    cellFormula: false,
    cellHTML: false,
    cellStyles: false,
    bookDeps: false,
    bookProps: false,
    bookVBA: false,
    sheetRows: MAX_SPREADSHEET_ROWS + 2,
  });
  const sheets: ParsedSheet[] = [];

  wb.SheetNames.forEach((sheetName) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
    const rawRows: (string | number)[][] = [];
    let maxCol = 0;

    matrix.forEach((r) => {
      if (!Array.isArray(r) || rawRows.length >= MAX_SPREADSHEET_ROWS + 2) return;
      maxCol = Math.max(maxCol, r.length);
      const vals: (string | number)[] = r.map((cell) => {
        if (cell === null || cell === undefined) return '';
        if (typeof cell === 'number') return Number.isFinite(cell) ? cell : '';
        if (typeof cell === 'boolean') return cell ? 1 : 0;
        if (cell instanceof Date) return cell.toISOString().slice(0, 10);
        return String(cell).trim();
      });
      if (vals.some((v) => v !== '')) {
        rawRows.push(vals);
      }
    });

    const parsed = buildParsedSheetFromRawRows(sheetName, rawRows, maxCol);
    if (parsed) sheets.push(parsed);
  });

  return sheets;
}

/**
 * Parses a binary Excel buffer (`.xlsx`, legacy `.xls` 97-2003, `.xlsb`, `.ods`) into ParsedSheet[].
 */
export async function parseSpreadsheetBuffer(buffer: ArrayBuffer, fileName: string): Promise<ParsedSheet[]> {
  if (buffer.byteLength > MAX_SPREADSHEET_BYTES) {
    throw new Error('Ukuran file spreadsheet melebihi batas maksimal 15 MB.');
  }
  const lower = fileName.toLowerCase();
  const useSheetJSFirst =
    lower.endsWith('.xls') || lower.endsWith('.xlsb') || lower.endsWith('.ods');

  if (useSheetJSFirst) {
    return readSheetsWithSheetJS(buffer);
  }

  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    const sheets: ParsedSheet[] = [];
    workbook.eachSheet((ws) => {
      const rawRows: (string | number)[][] = [];
      let maxCol = 0;
      ws.eachRow({ includeEmpty: false }, (row) => {
        if (rawRows.length >= MAX_SPREADSHEET_ROWS + 2) return;
        const vals: (string | number)[] = [];
        const colCount = row.cellCount;
        maxCol = Math.max(maxCol, colCount);
        for (let c = 1; c <= colCount; c++) {
          const v = excelCellToPrimitive(row.getCell(c).value);
          vals.push(typeof v === 'string' ? v.trim() : v);
        }
        if (vals.some((v) => v !== '')) {
          rawRows.push(vals);
        }
      });

      const parsed = buildParsedSheetFromRawRows(ws.name, rawRows, maxCol);
      if (parsed) sheets.push(parsed);
    });

    if (sheets.length > 0) return sheets;
  } catch {
    // Fallback to SheetJS for legacy .xls files saved with .xlsx extension or non-standard OOXML
  }

  return readSheetsWithSheetJS(buffer);
}

/**
 * Reads an `.xlsx`, legacy `.xls` (Excel 97-2003), `.ods`, or `.csv`/`.tsv` file in the browser.
 */
export async function readSpreadsheetFile(file: File): Promise<ParsedSheet[]> {
  if (file.size > MAX_SPREADSHEET_BYTES) {
    throw new Error('Ukuran file melebihi batas maksimal 15 MB.');
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const sheet = parseCsvText(text);
    if (sheet.rows.length > MAX_SPREADSHEET_ROWS) {
      sheet.rows = sheet.rows.slice(0, MAX_SPREADSHEET_ROWS);
    }
    return sheet.headers.length > 0 ? [sheet] : [];
  }

  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}

/**
 * Extracts a canonical sensory attribute key from an ALL-CAPS emphasis token in mixed-case headers
 * (e.g. "Seberapa suka ... PENAMPILAN KODE 211 secara keseluruhan?" -> 'penampilan',
 * whereas "Seberapa suka ... KESELURUHAN KODE 211?" -> 'overall').
 */
function detectCapitalizedCanonicalKey(rawText: string): string | null {
  const cleaned = rawText
    .replace(/\u00A0/g, ' ')
    .replace(/\b(?:menu\s+)?kode\s*[:#-]?\s*[A-Za-z0-9]{2,12}\b/gi, ' ')
    .trim();
  // Only use ALL-CAPS emphasis disambiguation when header actually contains lowercase letters
  if (!/[a-z]/.test(cleaned)) return null;

  if (/\b(RECOMMENDED|REKOMENDASI)\b/.test(cleaned)) return 'recommended';
  if (/\b(PURCHASE\s+INTENT|MINAT\s+BELI)\b/.test(cleaned)) return 'purchase_intent';
  if (/\bAFTER\s*TASTE\b/.test(cleaned)) return 'aftertaste';
  if (/\b(PENAMPILAN|APPEARANCE|TAMPILAN)\b/.test(cleaned)) return 'penampilan';
  if (/\b(WARNA|COLOR|COLOUR)\b/.test(cleaned)) return 'warna';
  if (/\b(AROMA|ODOR|BAU)\b/.test(cleaned)) return 'aroma';
  if (/\b(TEKSTUR|TEXTURE|MOUTHFEEL)\b/.test(cleaned)) return 'tekstur';
  if (/\b(RASA|TASTE|FLAVOU?R)\b/.test(cleaned)) return 'rasa';
  if (/\b(KESELURUHAN|OVERALL(?:\s+LIKING)?)\b/.test(cleaned)) return 'overall';
  return null;
}

function slugifyVarKey(name: string): string {
  const raw = name
    .replace(/\u00A0/g, ' ')
    .replace(/\s*\([^)]{20,}\)\s*$/g, '')
    .replace(/\b(?:menu\s+)?kode\s*[:#-]?\s*[A-Za-z0-9]{2,12}\b/gi, '')
    .replace(/[?!.:]+$/g, '')
    .trim();

  // 1. Strip modifier phrase "secara keseluruhan" BEFORE matching attribute names
  //    so "Penampilan secara keseluruhan" -> "penampilan", NOT "overall"!
  const withoutModifier = raw
    .replace(/\bsecara\s+keseluruhan\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  const cleanNoMod = withoutModifier
    .toLowerCase()
    .replace(/^(hedonik|intensitas|skor|nilai|uji|tingkat\s+kesukaan|kesukaan)\s+/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  // 2. Commercial hedonic targets
  if (cleanNoMod.includes('recommend') || cleanNoMod.includes('rekomendasi')) return 'recommended';
  if (
    cleanNoMod.includes('purchase') ||
    cleanNoMod.includes('beli') ||
    cleanNoMod.includes('minat_beli') ||
    cleanNoMod === 'minat'
  ) {
    return 'purchase_intent';
  }

  // 3. Exact core sensory attributes (checked BEFORE 'overall'/'keseluruhan')
  if (cleanNoMod === 'aftertaste' || cleanNoMod === 'after_taste') return 'aftertaste';
  if (cleanNoMod === 'penampilan' || cleanNoMod === 'appearance' || cleanNoMod === 'tampilan') return 'penampilan';
  if (cleanNoMod === 'warna' || cleanNoMod === 'color' || cleanNoMod === 'colour') return 'warna';
  if (cleanNoMod === 'aroma' || cleanNoMod === 'bau' || cleanNoMod === 'odor') return 'aroma';
  if (cleanNoMod === 'tekstur' || cleanNoMod === 'texture' || cleanNoMod === 'mouthfeel') return 'tekstur';
  if (cleanNoMod === 'rasa' || cleanNoMod === 'taste' || cleanNoMod === 'flavor' || cleanNoMod === 'flavour') return 'rasa';

  // 4. ALL-CAPS emphasis token in mixed-case headers (e.g. "Tingkat suka PENAMPILAN secara keseluruhan")
  const capsKey = detectCapitalizedCanonicalKey(raw);
  if (capsKey) return capsKey;

  // 5. Standalone overall / keseluruhan (only when no specific sensory attribute matched)
  const cleanFull = raw
    .toLowerCase()
    .replace(/^(hedonik|intensitas|skor|nilai|uji)\s+/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (
    cleanFull === 'keseluruhan' ||
    cleanFull === 'overall' ||
    cleanNoMod === 'keseluruhan' ||
    cleanNoMod === 'overall' ||
    cleanFull.includes('overall')
  ) {
    return 'overall';
  }
  if (
    cleanFull.includes('keseluruhan') &&
    !/(?:^|_)(penampilan|appearance|tampilan|warna|color|aroma|bau|tekstur|texture|rasa|taste|flavor|after_?taste)(?:_|$)/.test(
      cleanNoMod
    )
  ) {
    return 'overall';
  }

  return cleanNoMod || cleanFull || 'atribut';
}

function formatVarLabel(rawBase: string, key: string, mode: TestMode): string {
  if (DEFAULT_VARIABLE_DEFS[key]) {
    if (key === 'overall') return mode === 'hedonik' ? 'Overall Liking' : 'Overall Intensity';
    return DEFAULT_VARIABLE_DEFS[key].label;
  }
  const stripped = rawBase.replace(/^(hedonik|intensitas|skor|nilai)\s+/i, '').trim();
  if (!stripped) return key;
  return formatDescriptiveHeaderLabel(stripped);
}

type ColumnRole =
  | 'panelis'
  | 'gender'
  | 'usia'
  | 'dept'
  | 'pref'
  | 'rank_slot'
  | 'alasan'
  | 'sample'
  | 'index'
  | 'date'
  | 'ignore'
  | null;

function parseRankSlotNumber(h: string): number | null {
  const norm = h
    .replace(/\u00A0/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  const m = norm.match(/^(?:rank|ranking|rangking|urutan|peringkat)\s*([1-5])$/);
  return m ? Number(m[1]) : null;
}

function isDemographicHeader(h: string): ColumnRole {
  const cleaned = h.replace(/\u00A0/g, ' ').trim();
  const norm = cleaned.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  if (norm === '#' || norm === 'no' || norm === 'no.' || norm === 'id') return 'index';

  // MS Forms & spreadsheet metadata columns to ignore
  if (
    norm === 'waktu mulai' ||
    norm === 'waktu selesai' ||
    norm === 'waktu terakhir diubah' ||
    norm === 'start time' ||
    norm === 'completion time' ||
    norm === 'last modified time' ||
    norm === 'timestamp' ||
    norm === 'email' ||
    norm === 'email address'
  ) {
    return 'ignore';
  }

  // Ranking slot columns like "Peringkat 1..5", "Rank 1..5", "Ranking 1..5", "Urutan 1..5"
  // Never let these be hijacked as a Vertical sample column!
  if (parseRankSlotNumber(cleaned) !== null) {
    return 'rank_slot';
  }

  if (norm.includes('tanggal') || norm === 'tgl' || norm === 'date' || norm === 'panel date') {
    return 'date';
  }

  // Check ALASAN / KOMENTAR / ULASAN BEFORE PREFERENSI because MS Forms reason prompts often mention "Ranking 1"!
  if (
    norm.includes('alasan') ||
    norm.includes('komentar') ||
    norm.includes('ulasan') ||
    norm.includes('catatan') ||
    norm === 'comment' ||
    norm === 'comments' ||
    norm === 'review' ||
    norm === 'notes' ||
    norm.includes('feedback')
  ) {
    return 'alasan';
  }

  if (
    norm.includes('preferensi') ||
    norm.includes('urutkan') ||
    norm.includes('ranking') ||
    norm.includes('rangking') ||
    norm.includes('urutan') ||
    norm.includes('pilihlah') ||
    norm.includes('paling disukai') ||
    norm.includes('overall acceptance') ||
    norm.includes('penerimaan keseluruhan') ||
    norm === 'pilihan'
  ) {
    return 'pref';
  }

  if (norm.includes('nama') || norm.includes('panelis') || norm.includes('responden') || norm === 'panelist') {
    return 'panelis';
  }
  if (norm.includes('kelamin') || norm === 'jk' || norm === 'gender' || norm === 'sex') return 'gender';
  if (norm === 'usia' || norm === 'umur' || norm === 'age') return 'usia';
  if (norm.includes('departem') || norm === 'dept' || norm === 'divisi' || norm === 'bagian') return 'dept';
  if (
    norm === 'sampel' ||
    norm === 'sample' ||
    norm === 'kode sampel' ||
    norm === 'kode' ||
    norm === 'produk' ||
    norm === 'product' ||
    norm === 'formula'
  ) {
    return 'sample';
  }
  return null;
}

function isColumnEmpty(rows: (string | number)[][], colIdx: number): boolean {
  return rows.every((r) => {
    const v = r[colIdx];
    return v === '' || v === null || v === undefined;
  });
}

/**
 * Extracts an embedded sample code such as "KODE 211", "MENU KODE 515", or "SAMPEL 983" from an MS Forms question header.
 */
export function extractEmbeddedSampleCode(rawHeader: string): {
  code: string;
  displayName: string;
  strippedHeader: string;
} | null {
  const cleaned = rawHeader.replace(/\u00A0/g, ' ').trim();
  const match = cleaned.match(/\b(?:menu\s+)?kode\s*[:#-]?\s*([A-Za-z0-9]{2,12})\b/i);
  if (match) {
    const code = match[1].trim();
    const strippedHeader = cleaned
      .replace(/\b(?:menu\s+)?kode\s*[:#-]?\s*[A-Za-z0-9]{2,12}\b/gi, 'KODE')
      .replace(/\s+/g, ' ')
      .trim();
    return { code, displayName: `Kode ${code}`, strippedHeader };
  }
  return null;
}

/**
 * Checks whether a header represents a Price Perception question (e.g. "Menurut Anda harga jual sebesar Rp15.000 - Rp18.000 sesuai untuk MENU KODE 211?").
 */
export function parsePricePerceptionHeader(rawHeader: string): {
  isPrice: boolean;
  priceRangeLabel: string;
  embeddedCode?: string;
} {
  const cleaned = rawHeader.replace(/\u00A0/g, ' ').trim();
  const lower = cleaned.toLowerCase();
  const isCommentPrompt = /tuliskan|komentar|alasan|perlu diperbaiki|paling.*sukai|kurang.*sukai/.test(lower);
  if (isCommentPrompt) return { isPrice: false, priceRangeLabel: '' };

  const isPrice =
    /\bharga\s*jual\b/.test(lower) ||
    /\bpersepsi\s*harga\b/.test(lower) ||
    (/\bharga\b/.test(lower) && /(sesuai|murah|mahal|rp\s*\d)/.test(lower));

  if (!isPrice) return { isPrice: false, priceRangeLabel: '' };

  const rangeMatch = cleaned.match(/Rp\.?\s*[\d.,]+(?:\s*[-–—]\s*(?:Rp\.?\s*)?[\d.,]+)?/i);
  const priceRangeLabel = rangeMatch ? rangeMatch[0].replace(/\s+/g, ' ').trim() : '';
  const embedded = extractEmbeddedSampleCode(cleaned);
  return { isPrice: true, priceRangeLabel, embeddedCode: embedded?.code };
}

/**
 * Parses price perception cell values such as "1. Sangat Mahal", "4. Murah", "3. Cukup Murah", or numeric 1..5.
 */
export function parsePricePerceptionScore(raw: string | number | undefined): number | '' {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const r = Math.round(raw);
    return r >= 1 && r <= 5 ? r : '';
  }
  const str = String(raw).trim();
  if (!str) return '';
  const lead = str.match(/^([1-5])(?:\s*[.):-]|$)/);
  if (lead) return Number(lead[1]);
  const lower = str.toLowerCase();
  if (lower.includes('sangat mahal')) return 1;
  if (lower.includes('sangat murah')) return 5;
  if (lower.includes('cukup murah') || lower.includes('sesuai') || lower.includes('cukup')) return 3;
  if (lower.includes('mahal')) return 2;
  if (lower.includes('murah')) return 4;
  return '';
}

/**
 * Detects per-sample structured qualitative comment prompts from MS Forms & edited Panel Komersial Excel sheets
 * (e.g. "Tolong tuliskan hal-hal ... PENAMPILAN KODE 211", "Ulasan Penampilan", "Ulasan Penampilan2",
 * "Komentar Rasa (312)", "Penampilan - Ulasan", "Apa yang PALING Anda sukai dari KODE 211?",
 * "Apa alasan Anda memberikan nilai 1-3 pada KODE 211?", "Apa yang perlu diperbaiki ... KODE 211?").
 */
export function classifyStructuredCommentHeader(rawHeader: string): {
  field: string;
  embeddedCode?: string;
  sampleTag?: string;
} | null {
  const cleaned = rawHeader.replace(/\u00A0/g, ' ').trim();
  const lower = cleaned.toLowerCase();
  const embedded = extractEmbeddedSampleCode(cleaned);

  // Extract optional sampleTag (e.g. "Ulasan Penampilan2" -> sampleTag="2", "Komentar Rasa (312)" -> sampleTag="312")
  let sampleTag: string | undefined;
  let workingClean = cleaned;
  if (!embedded) {
    const parsedTag = parseHorizontalAttributeHeader(cleaned);
    if (parsedTag.base !== cleaned) {
      workingClean = parsedTag.base;
      sampleTag = parsedTag.sampleTag;
    }
  }
  const workingLower = workingClean.toLowerCase();

  const resolveAttrField = (textRaw: string, textLower: string): string | null => {
    // Prioritize ALL-CAPS sensory token if mixed case
    const caps = detectCapitalizedCanonicalKey(textRaw);
    if (caps && ['penampilan', 'warna', 'aroma', 'tekstur', 'rasa', 'aftertaste'].includes(caps)) {
      return caps;
    }
    if (/after\s*taste/.test(textLower)) return 'aftertaste';
    if (/penampilan|appearance|tampilan/.test(textLower)) return 'penampilan';
    if (/warna|color|colour/.test(textLower)) return 'warna';
    if (/aroma|bau|odor/.test(textLower)) return 'aroma';
    if (/tekstur|texture|mouthfeel/.test(textLower)) return 'tekstur';
    if (/rasa|taste|flavour|flavor/.test(textLower)) return 'rasa';
    return null;
  };

  // 1. MS Forms open-ended attribute comment prompts
  if (
    /(tuliskan|sebutkan|jelaskan|berikan).*(suka.*tidak\s+suka|tidak\s+suka|hal-hal|komentar|ulasan|tanggapan)/.test(lower)
  ) {
    const attrField = resolveAttrField(workingClean, workingLower);
    if (attrField) return { field: attrField, embeddedCode: embedded?.code, sampleTag };
    if (embedded) return { field: 'umum', embeddedCode: embedded.code };
  }

  // 2. Edited/short per-attribute review headers:
  //    Prefix form: "Ulasan Penampilan", "Komentar Aroma2", "Catatan Tekstur (312)", "Alasan Rasa"
  //    Suffix form: "Penampilan - Ulasan", "Aroma Komentar2", "Tekstur (Ulasan)"
  const prefixCommentRe =
    /^(?:komentar|ulasan|review|catatan|alasan|keterangan|tanggapan|feedback|comment|comments|notes)\s*(?:[-–:|/]\s*|\s+(?:untuk|tentang|terhadap|dari|atribut)\s+|\s+)?(?:penampilan|appearance|tampilan|warna|color|colour|aroma|bau|odor|tekstur|texture|mouthfeel|rasa|taste|flavour|flavor|after\s*taste)\b/i;
  const suffixCommentRe =
    /^(?:penampilan|appearance|tampilan|warna|color|colour|aroma|bau|odor|tekstur|texture|mouthfeel|rasa|taste|flavour|flavor|after\s*taste)(?:\s+secara\s+keseluruhan)?\s*(?:[-–:|/]\s*|\s*\(\s*|\s+)(?:komentar|ulasan|review|catatan|alasan|keterangan|tanggapan|feedback|comment|comments|notes)\b/i;

  if (prefixCommentRe.test(workingLower) || suffixCommentRe.test(workingLower)) {
    const attrField = resolveAttrField(workingClean, workingLower);
    if (attrField) return { field: attrField, embeddedCode: embedded?.code, sampleTag };
  }

  // 3. Per-sample general qualitative prompts (must NOT match global preference/ranking questions)
  if (
    /apa\s+yang\s+paling\s+(?:anda\s+)?sukai/.test(lower) ||
    (embedded && /paling\s+(?:anda\s+)?sukai/.test(lower) && !/urutkan|ranking|peringkat/.test(lower))
  ) {
    return { field: 'paling_disukai', embeddedCode: embedded?.code, sampleTag };
  }
  if (/apa\s+yang\s+kurang\s+(?:anda\s+)?sukai|kurang\s+(?:anda\s+)?sukai\s+atau\s+ingin\s+diperbaiki/.test(lower)) {
    return { field: 'kurang_disukai', embeddedCode: embedded?.code, sampleTag };
  }
  if (/pendapat\s+(?:anda\s+)?secara\s+umum|kesan\s+pertama/.test(lower)) {
    return { field: 'pendapat_umum', embeddedCode: embedded?.code, sampleTag };
  }
  if (/alasan.*(?:nilai|skor)\s*1\s*[-–]\s*3/.test(lower)) {
    return { field: 'alasan_rendah', embeddedCode: embedded?.code, sampleTag };
  }
  if (/perlu\s+diperbaiki|ditingkatkan.*(?:ekspektasi|penilaian)|memperoleh\s+penilaian.*lebih\s+tinggi/.test(lower)) {
    return { field: 'perbaikan', embeddedCode: embedded?.code, sampleTag };
  }

  return null;
}

/**
 * Extracts clean question text, readable attribute label, canonical key, and 1-5 scale labels
 * from Microsoft Forms multi-line headers (e.g. "Seberapa padat...?\nSkala:1 = Sangat tidak padat...5 = Sangat padat3")
 * and Hedonik code-embedded questions ("Seberapa suka atau tidak suka Anda terhadap PENAMPILAN KODE 211 secara keseluruhan?").
 */
export function parseMsFormsAttributeHeader(
  rawHeader: string,
  mode: TestMode
): {
  questionBase: string;
  key: string;
  label: string;
  scaleLabels?: string[];
  embeddedCode?: string;
} {
  const cleaned = rawHeader.replace(/\u00A0/g, ' ').trim();
  const embedded = extractEmbeddedSampleCode(cleaned);
  const working = embedded ? embedded.strippedHeader : cleaned;
  const skalaSplit = working.split(/(?:\r?\n|\s*)skala\s*:/i);
  const rawQuestion = (skalaSplit[0] || working).trim();
  // Strip trailing MS Forms duplicate artifact digits (e.g. "...rasakan?2" or "...padat3")
  // and trailing parenthetical helper notes (e.g. "(Penampilan juga dapat dilihat langsung...)")
  const questionBase = rawQuestion
    .replace(/\s*\([^)]{20,}\)\s*$/, '')
    .replace(/\s*\d+$/, '')
    .trim();

  // Extract 1..5 scale anchor labels if present
  let scaleLabels: string[] | undefined;
  if (skalaSplit.length > 1) {
    const scalePart = skalaSplit.slice(1).join(' ').replace(/\s*\d+$/, '').trim();
    const extracted = new Array<string>(5).fill('');
    const regex = /([1-5])\s*=\s*(.+?)(?=(?:[1-5]\s*=)|$)/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(scalePart)) !== null) {
      const idx = Number(match[1]) - 1;
      if (idx >= 0 && idx < 5) {
        extracted[idx] = match[2].replace(/\s+/g, ' ').trim();
      }
    }
    if (extracted.filter(Boolean).length >= 3) {
      scaleLabels = extracted;
    }
  }

  const qLower = questionBase.toLowerCase();
  const hasIsian = qLower.includes('isian');
  const capsKey = detectCapitalizedCanonicalKey(questionBase);

  let key = '';
  let label = '';

  // 1. Hedonic Commercial Targets (Recommended & Purchase Intent)
  if (/direkomendasikan|rekomendasi|recommend/.test(qLower)) {
    key = 'recommended';
    label = 'Recommended';
  } else if (/membelinya|minat\s*beli|purchase\s*intent|berkeinginan.*membeli|keinginan.*membeli/.test(qLower)) {
    key = 'purchase_intent';
    label = 'Purchase Intent';
  } else if (capsKey && DEFAULT_VARIABLE_DEFS[capsKey]) {
    // 2. Prioritize ALL-CAPS emphasis tokens (PENAMPILAN / AROMA / TEKSTUR / RASA / AFTERTASTE vs KESELURUHAN)
    //    so "Seberapa suka ... PENAMPILAN ... secara keseluruhan?" ALWAYS resolves to Penampilan,
    //    while "Seberapa suka ... KESELURUHAN ...?" ALWAYS resolves to Overall Liking!
    key = capsKey;
    label =
      capsKey === 'overall'
        ? mode === 'hedonik'
          ? 'Overall Liking'
          : 'Overall Intensity'
        : DEFAULT_VARIABLE_DEFS[capsKey].label;
  } else if (
    /seberapa\s+suka.*(?:terhadap|pada)\s+(penampilan|warna|aroma|tekstur|rasa|after\s*taste)\b/.test(qLower) ||
    /^(?:kesukaan|hedonik|tingkat\s+kesukaan)?\s*(penampilan|warna|aroma|tekstur|rasa|after\s*taste)(?:\s+kode)?(?:\s+secara\s+keseluruhan)?\??$/i.test(
      qLower
    )
  ) {
    // Specific hedonic attribute even when followed by "secara keseluruhan?"
    const attrMatch = qLower.match(/(penampilan|warna|aroma|tekstur|rasa|after\s*taste)\b/);
    const token = (attrMatch?.[1] || '').replace(/\s+/g, '');
    if (token === 'penampilan') { key = 'penampilan'; label = 'Penampilan'; }
    else if (token === 'warna') { key = 'warna'; label = 'Warna'; }
    else if (token === 'aroma') { key = 'aroma'; label = 'Aroma'; }
    else if (token === 'tekstur') { key = 'tekstur'; label = 'Tekstur'; }
    else if (token === 'aftertaste') { key = 'aftertaste'; label = 'Aftertaste'; }
    else { key = 'rasa'; label = 'Rasa'; }
  } else if (/seberapa\s+suka.*(?:terhadap|pada)\s+(?:keseluruhan|overall)\b/.test(qLower)) {
    key = 'overall';
    label = 'Overall Liking';
  } else if (/keseluruhan|overall/.test(qLower)) {
    key = 'overall';
    label = qLower.includes('tekstur')
      ? 'Overall Tekstur'
      : mode === 'hedonik'
        ? 'Overall Liking'
        : 'Overall Intensity';
  } else if (/off[\s-]?flavor|rasa\s+asing/.test(qLower)) {
    key = 'off_flavor';
    label = 'Off Flavor (Rasa Asing)';
  } else if (/biteability|mudah.*digigit|kemudahan.*digigit/.test(qLower)) {
    key = 'biteability';
    label = 'Biteability / Kemudahan Digigit';
  } else if (/cohesiveness|menyatu|kerekatan|mudah\s+hancur/.test(qLower)) {
    key = 'cohesiveness';
    label = 'Kerekatan / Cohesiveness';
  } else if (/padat|kepadatan/.test(qLower)) {
    key = 'kepadatan';
    label = hasIsian ? 'Kepadatan Isian' : 'Kepadatan';
  } else if (/kompak|kekompakan/.test(qLower)) {
    key = 'kekompakan';
    label = hasIsian ? 'Kekompakan Isian' : 'Kekompakan';
  } else if (/lembut|kelembutan/.test(qLower)) {
    key = 'kelembutan';
    label = hasIsian ? 'Kelembutan Isian' : 'Kelembutan';
  } else if (/juic(y|iness)|berair|lembap/.test(qLower)) {
    key = 'juiciness';
    label = hasIsian ? 'Juiciness Isian' : 'Juiciness';
  } else if (/kenyal|kekenyalan/.test(qLower)) {
    key = 'kekenyalan';
    label = hasIsian ? 'Kekenyalan Isian' : 'Kekenyalan';
  } else if (/keras|kekerasan/.test(qLower)) {
    key = 'kekerasan';
    label = hasIsian ? 'Kekerasan Isian' : 'Kekerasan';
  } else if (/renyah|kerenyahan|crispy|crunchy/.test(qLower)) {
    key = 'kerenyahan';
    label = 'Kerenyahan';
  } else if (/after\s*taste/.test(qLower)) {
    key = 'aftertaste';
    label = 'Aftertaste';
  } else if (/aroma|bau/.test(qLower)) {
    key = 'aroma';
    label = 'Aroma';
  } else if (/warna|color/.test(qLower)) {
    key = 'warna';
    label = 'Warna';
  } else if (/penampilan|appearance/.test(qLower)) {
    key = 'penampilan';
    label = 'Penampilan';
  } else if (/rasa|taste|flavor|gurih|manis|asin/.test(qLower)) {
    key = 'rasa';
    label = 'Rasa';
  } else {
    // Clean fallback from MS Forms prompt
    const stripped = questionBase
      .replace(/^(seberapa|bagaimana penilaian anda terhadap|apakah terdapat|bagaimana|menurut anda)\s+/i, '')
      .replace(/\?+$/, '')
      .replace(/\b(yang anda rasakan|saat digigit|saat dikunyah|secara keseluruhan|pada produk ini)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const shortLabel = stripped.length > 36 ? stripped.slice(0, 36).trim() : stripped || questionBase.slice(0, 32);
    label = shortLabel
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    key = slugifyVarKey(label);
  }

  return { questionBase, key, label, scaleLabels, embeddedCode: embedded?.code };
}

function isMsFormsAttributeHeader(h: string): boolean {
  return /skala\s*:/i.test(h) || h.includes('\n') || (h.includes('?') && h.length > 24);
}

/**
 * Checks if a candidate tag extracted from parentheses or a delimiter looks like an actual sample code/label
 * rather than a descriptive attribute clarification such as "(Utuh)", "(Browning Glaze)", or "/Umami khas".
 */
function looksLikeSampleTag(candidate: string): boolean {
  const t = candidate.trim();
  if (!t || t.length > 20) return false;
  if (/^\d{1,5}$/.test(t)) return true; // numeric blind codes: 182, 312, 1..5
  if (/^[A-E]$/i.test(t)) return true; // positional letters: A..E
  if (/^(?:sampel|sample|kode|code|formula|perlakuan|produk|product|eksisting|existing|kontrol|control|standar|standard|std|baseline|treat(?:ment)?|batch|uji|p\d+|s\d+|f\d+|k\d+)(?:\s+[A-Za-z0-9]{1,8})?$/i.test(t)) {
    return true;
  }
  return false;
}

/**
 * Formats a short MS Forms descriptive header while preserving meaningful parentheticals & slash terms
 * (e.g. "Penampilan Potongan Daging Tidak Hancur (Utuh)", "Rasa Gurih/Umami Khas").
 */
function formatDescriptiveHeaderLabel(rawBase: string): string {
  const cleaned = rawBase.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Atribut';
  // Preserve existing uppercase acronyms/parentheses while capitalizing first letter of words like "khas"
  return cleaned.replace(/(^|[\s(/])([a-z])/g, (m, sep: string, ch: string) => {
    // Keep common short Indonesian conjunctions lowercase inside phrases
    return sep + ch.toUpperCase();
  }).replace(/\b(Yang|Di|Ke|Dari|Dan|Atau)\b/g, (w) => w.toLowerCase());
}

/**
 * Splits a horizontal sensory header into { attrBase, sampleTag }.
 * Supports WebSPSS format (`HEDONIK RASA`, `HEDONIK RASA2`, `OVERALL LIKING3`),
 * MS Forms repeated short headers (`Penampilan ... (Utuh)`, `Penampilan ... (Utuh)2`, `Rasa Gurih/Umami khas3`),
 * and explicit sample-coded headers (`Rasa_A`, `Rasa - Sampel B`, `Rasa (312)`, `Aroma_1`, `Aroma 2`).
 */
function parseHorizontalAttributeHeader(header: string): {
  base: string;
  sampleTag: string;
  embeddedDisplayName?: string;
} {
  const trimmed = header.replace(/\u00A0/g, ' ').trim();

  // Pattern 0: Embedded "KODE 211" / "MENU KODE 515" even in non-MS-Forms edited Excel headers
  const embedded = extractEmbeddedSampleCode(trimmed);
  if (embedded) {
    const cleanBase = embedded.strippedHeader
      .replace(/\bKODE\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return {
      base: cleanBase || trimmed,
      sampleTag: embedded.code,
      embeddedDisplayName: embedded.displayName,
    };
  }

  // Pattern 1: WebSPSS / MS Forms trailing digit (1..9) attached directly or with space
  // Checked BEFORE parens/delimiters so "Penampilan (Utuh)2", "Penampilan secara keseluruhan?2",
  // "Penampilan1/Penampilan2/Penampilan3" all map cleanly to base="Penampilan..." + sampleTag="1"/"2"/"3"!
  const trailingNum = trimmed.match(/^(.+?)\s*([1-9])$/);
  if (
    trailingNum &&
    !/[-–/:]\s*$/.test(trailingNum[1]) &&
    !/\b(?:skala|skala\s*1|nilai|skor|rank|ranking|rangking|peringkat|urutan|1\s*[-–]\s*)$/i.test(
      trailingNum[1].trim()
    )
  ) {
    return { base: trailingNum[1].trim(), sampleTag: trailingNum[2] };
  }

  // Pattern 2: Parenthesized sample tag ONLY when inner text looks like a sample code/name (e.g. "(312)", "(Sampel B)", "(P1)")
  const parenMatch = trimmed.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch && looksLikeSampleTag(parenMatch[2])) {
    return { base: parenMatch[1].trim(), sampleTag: parenMatch[2].trim() };
  }

  // Pattern 3: Delimiter suffix (`_`, `-`, `|`, `/`) ONLY when suffix looks like a sample tag
  const delimMatch = trimmed.match(/^(.+?)\s*[-_|/]\s*([A-Za-z0-9\s]{1,18})$/);
  if (delimMatch && looksLikeSampleTag(delimMatch[2])) {
    return { base: delimMatch[1].trim(), sampleTag: delimMatch[2].trim() };
  }

  // Pattern 4: Trailing single uppercase letter after space, e.g. "Rasa A", "Warna B"
  const trailingLetter = trimmed.match(/^(.+?)\s+([A-E])$/);
  if (trailingLetter) {
    return { base: trailingLetter[1].trim(), sampleTag: trailingLetter[2] };
  }

  // Default: Sample 1 (un-suffixed base header)
  return { base: trimmed, sampleTag: '1' };
}

function isNumericColumn(rows: (string | number)[][], colIdx: number): boolean {
  let nonEmpty = 0;
  let numeric = 0;
  for (const r of rows) {
    const raw = r[colIdx];
    if (raw === '' || raw === null || raw === undefined) continue;
    nonEmpty++;
    const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
    if (Number.isFinite(num)) numeric++;
  }
  return nonEmpty > 0 && numeric / nonEmpty >= 0.7;
}

const SUMMARY_ROW_LABEL_RE =
  /^(?:rata\s*-?\s*rata|rerata|average|avg|mean|median|modus|sd|std(?:\.?\s*dev)?|stdev|simpangan\s*baku|min(?:imum)?|max(?:imum)?|total|jumlah|sum|count|t2b|b2b|top\s*2\s*box|bottom\s*2\s*box|persen(?:tase)?|%|summary|ringkasan|kesimpulan|somers|anova|p[\s-]*value|sig\.?|keterangan|catatan)\b/i;

/**
 * Strips trailing/embedded Excel summary rows (e.g. `=AVERAGE(...)`, "RATA - RATA", SD, T2B %, Min/Max,
 * blank-score footer rows, and note rows) so 25 panelists stay strictly 25 panelists.
 */
function stripSummaryRows(
  rows: (string | number)[][],
  cols: {
    idCol: number;
    panelisCol: number;
    genderCol: number;
    deptCol: number;
    prefCol: number;
    alasanCol: number;
    sampleCol: number;
    attributeColIndices: number[];
  }
): { cleanedRows: (string | number)[][]; removedCount: number } {
  const hasAnyPanelistName =
    cols.panelisCol !== -1 && rows.some((r) => String(r[cols.panelisCol] ?? '').trim() !== '');

  // Check whether the sheet's sensory scores are predominantly integers (1..5 Likert scale)
  let totalIntScoreRows = 0;
  let totalScoredRows = 0;
  if (cols.attributeColIndices.length > 0) {
    for (const r of rows) {
      let validInt = 0;
      let validAny = 0;
      for (const ci of cols.attributeColIndices) {
        const raw = r[ci];
        if (raw === '' || raw === null || raw === undefined) continue;
        const n = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
        if (Number.isFinite(n) && n >= 1 && n <= 5) {
          validAny++;
          if (Math.abs(n - Math.round(n)) <= 1e-6) validInt++;
        }
      }
      if (validAny > 0) {
        totalScoredRows++;
        if (validInt === validAny) totalIntScoreRows++;
      }
    }
  }
  const sheetUsesIntegerLikert = totalScoredRows >= 3 && totalIntScoreRows / totalScoredRows >= 0.7;

  const cleanedRows: (string | number)[][] = [];
  let removedCount = 0;

  for (const r of rows) {
    // 1. Check summary label keywords across key identifying cells
    const labelCells = [
      cols.panelisCol !== -1 ? r[cols.panelisCol] : undefined,
      cols.idCol !== -1 ? r[cols.idCol] : undefined,
      cols.sampleCol !== -1 ? r[cols.sampleCol] : undefined,
      cols.genderCol !== -1 ? r[cols.genderCol] : undefined,
      cols.deptCol !== -1 ? r[cols.deptCol] : undefined,
      r[0],
      r[1],
    ];
    const hasSummaryKeyword = labelCells.some((cell) => {
      const txt = String(cell ?? '').trim();
      return txt !== '' && SUMMARY_ROW_LABEL_RE.test(txt);
    });
    if (hasSummaryKeyword) {
      removedCount++;
      continue;
    }

    // 2. Inspect sensory attribute scores on this row
    let numericCount = 0;
    let validScoreCount = 0;
    let outOfRangeCount = 0;
    let nonIntegerCount = 0;

    if (cols.attributeColIndices.length > 0) {
      for (const ci of cols.attributeColIndices) {
        const raw = r[ci];
        if (raw === '' || raw === null || raw === undefined) continue;
        const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
        if (!Number.isFinite(num)) continue;
        numericCount++;
        if (num >= 1 && num <= 5) {
          validScoreCount++;
          if (Math.abs(num - Math.round(num)) > 1e-6) {
            nonIntegerCount++;
          }
        } else {
          outOfRangeCount++;
        }
      }

      // Drop rows with zero valid 1..5 sensory scores (e.g. blank rows, note rows, SD < 1, T2B %, SUM/COUNT)
      if (validScoreCount === 0) {
        removedCount++;
        continue;
      }

      // Drop rows where >= 50% of numeric entries are out of 1..5 range (e.g. T2B %, SUM, COUNT, SD)
      if (numericCount > 0 && outOfRangeCount / numericCount >= 0.5) {
        removedCount++;
        continue;
      }
    }

    // 3. Drop blank-panelist summary/average rows (e.g. `=AVERAGE(L2:L26)` producing 3.84, 4.12)
    if (hasAnyPanelistName) {
      const pEmpty = String(r[cols.panelisCol] ?? '').trim() === '';
      const idEmpty = cols.idCol === -1 || String(r[cols.idCol] ?? '').trim() === '';
      const gEmpty = cols.genderCol === -1 || String(r[cols.genderCol] ?? '').trim() === '';
      const dEmpty = cols.deptCol === -1 || String(r[cols.deptCol] ?? '').trim() === '';
      const prEmpty = cols.prefCol === -1 || String(r[cols.prefCol] ?? '').trim() === '';
      const alEmpty = cols.alasanCol === -1 || String(r[cols.alasanCol] ?? '').trim() === '';

      if (pEmpty) {
        if (idEmpty && gEmpty && dEmpty && prEmpty && alEmpty) {
          removedCount++;
          continue;
        }
        if (sheetUsesIntegerLikert && nonIntegerCount > 0) {
          removedCount++;
          continue;
        }
      }
    } else if (sheetUsesIntegerLikert && validScoreCount >= 2 && nonIntegerCount / validScoreCount >= 0.5) {
      // Even without a panelist name column, a row of decimal averages on an integer Likert sheet is a footer row
      removedCount++;
      continue;
    }

    cleanedRows.push(r);
  }

  return { cleanedRows, removedCount };
}

function generatePermutations<T>(items: T[]): T[][] {
  if (items.length <= 1) return [items];
  const result: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const perm of generatePermutations(rest)) {
      result.push([items[i], ...perm]);
    }
  }
  return result;
}

/**
 * Extracts unique sample codes from the PREFERENSI column and estimates which horizontal block (Blok 1..k)
 * corresponds to each code by maximizing agreement between panelist preference rankings and block ratings.
 */
function estimateSampleNamesFromPreferences(
  validRows: (string | number)[][],
  getPrefString: (r: (string | number)[]) => string,
  usedTags: string[],
  currentSampleNames: string[],
  activeVariables: string[],
  gridMap: Map<string, number>
): {
  sampleNames: string[];
  extractedPrefCodes?: string[];
  sampleMappingEstimated: boolean;
  sampleMappingConfidence?: 'tinggi' | 'sedang' | 'rendah';
} {
  const k = usedTags.length;
  if (k < 2 || k > 5) {
    return { sampleNames: currentSampleNames, sampleMappingEstimated: false };
  }

  // Extract unique preference codes preserving order of first appearance
  const extractedPrefCodes: string[] = [];
  const parsedPrefs: string[][] = validRows.map((r) => {
    const raw = getPrefString(r).trim();
    if (!raw) return [];
    const tokens = raw
      .split(/[;,|]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    tokens.forEach((t) => {
      if (!extractedPrefCodes.includes(t)) extractedPrefCodes.push(t);
    });
    return tokens;
  });

  if (extractedPrefCodes.length !== k) {
    return {
      sampleNames: currentSampleNames,
      extractedPrefCodes: extractedPrefCodes.length > 0 ? extractedPrefCodes : undefined,
      sampleMappingEstimated: false,
    };
  }

  // Only estimate when current sample names are generic placeholders (Sampel A/B/C)
  // AND extracted preference codes are real custom/blind codes (not plain A, B, C)
  const areGenericPlaceholders = currentSampleNames.every((name, i) =>
    name === `Sampel ${['A', 'B', 'C', 'D', 'E'][i]}`
  );
  const arePlainLetters = extractedPrefCodes.every((c) => /^[A-E]$/i.test(c) || /^Sampel\s+[A-E]$/i.test(c));
  if (!areGenericPlaceholders || arePlainLetters) {
    return {
      sampleNames: currentSampleNames,
      extractedPrefCodes,
      sampleMappingEstimated: false,
    };
  }

  const validPrefIndices = parsedPrefs
    .map((tokens, ri) => ({ tokens, ri }))
    .filter(({ tokens }) => tokens.length >= 2);
  if (validPrefIndices.length < 3) {
    return {
      sampleNames: currentSampleNames,
      extractedPrefCodes,
      sampleMappingEstimated: false,
    };
  }

  const overallKey = activeVariables.find((v) => v === 'overall') || null;
  const blockSignals: number[][] = validRows.map((r) =>
    usedTags.map((tag) => {
      let sum = 0;
      let count = 0;
      let overallVal: number | null = null;
      activeVariables.forEach((key) => {
        const srcIdx = gridMap.get(`${tag}::${key}`);
        if (srcIdx === undefined) return;
        const raw = r[srcIdx];
        const num = typeof raw === 'number' ? raw : Number(String(raw ?? '').replace(',', '.'));
        if (Number.isFinite(num) && num >= 1 && num <= 5) {
          sum += num;
          count++;
          if (key === overallKey) overallVal = num;
        }
      });
      const meanVal = count > 0 ? sum / count : 0;
      return overallVal !== null ? overallVal + 0.25 * meanVal : meanVal;
    })
  );

  const globalBlockMean = usedTags.map((_, b) => {
    let s = 0;
    let c = 0;
    blockSignals.forEach((rowSig) => {
      if (rowSig[b] > 0) {
        s += rowSig[b];
        c++;
      }
    });
    return c > 0 ? s / c : 0;
  });

  const bordaPoints: Record<string, number> = {};
  extractedPrefCodes.forEach((code) => {
    bordaPoints[code] = 0;
  });
  validPrefIndices.forEach(({ tokens }) => {
    tokens.forEach((code, pos) => {
      if (bordaPoints[code] !== undefined) {
        bordaPoints[code] += Math.max(0, k - pos);
      }
    });
  });

  const permutations = generatePermutations(extractedPrefCodes);
  const scored = permutations
    .map((perm) => {
      let pairScore = 0;
      validPrefIndices.forEach(({ tokens, ri }) => {
        const sigs = blockSignals[ri];
        for (let b1 = 0; b1 < k; b1++) {
          const r1 = tokens.indexOf(perm[b1]);
          if (r1 === -1 || sigs[b1] <= 0) continue;
          for (let b2 = b1 + 1; b2 < k; b2++) {
            const r2 = tokens.indexOf(perm[b2]);
            if (r2 === -1 || sigs[b2] <= 0) continue;
            if (r1 < r2) {
              pairScore += sigs[b1] - sigs[b2];
            } else if (r2 < r1) {
              pairScore += sigs[b2] - sigs[b1];
            }
          }
        }
      });
      let bordaBonus = 0;
      for (let b = 0; b < k; b++) {
        bordaBonus += (bordaPoints[perm[b]] || 0) * globalBlockMean[b];
      }
      return { perm, score: pairScore + 0.02 * bordaBonus, pairScore };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0];
  const second = scored[1];
  const gap = best.score - (second?.score ?? 0);
  const confidence: 'tinggi' | 'sedang' | 'rendah' =
    best.pairScore > 0 && gap >= Math.max(2.5, validPrefIndices.length * 0.2)
      ? 'tinggi'
      : best.pairScore > 0 && gap > 0.4
        ? 'sedang'
        : 'rendah';

  return {
    sampleNames: best.perm,
    extractedPrefCodes,
    sampleMappingEstimated: true,
    sampleMappingConfidence: confidence,
  };
}

export interface BuildDatasetOptions {
  fileName?: string;
  modeOverride?: TestMode;
}

/**
 * Converts a ParsedSheet into a ready-to-load WebSPSS dataset (auto-detecting MS Forms, Horizontal, and Vertical layouts,
 * variables, 1-5 scale labels, samples, panel date, mode, and rows).
 */
export function buildDatasetFromSheet(
  sheet: ParsedSheet,
  requestedLayout: ImportLayout = 'auto',
  fallbackMode: TestMode = 'hedonik',
  options?: BuildDatasetOptions
): ImportedDataset {
  const warnings: string[] = [];
  const { headers, rows } = sheet;

  if (headers.length === 0 || rows.length === 0) {
    throw new Error('Sheet tidak memiliki header atau baris data.');
  }

  // Locate special columns first (prefer non-empty Nama Panelis over empty Nama column!)
  let idCol = -1;
  let dateCol = -1;
  let panelisCol = -1;
  let genderCol = -1;
  let usiaCol = -1;
  let deptCol = -1;
  let prefCol = -1;
  let alasanCol = -1;
  let sampleCol = -1;

  const panelisCandidates: number[] = [];
  const commentColIndices: number[] = [];
  const candidateAttrCols: number[] = [];
  const rankSlotCols: Array<{ colIdx: number; rankPos: number }> = [];
  const priceColEntries: Array<{ colIdx: number; embeddedCode?: string; priceRangeLabel: string }> = [];
  const structuredCommentEntries: Array<{
    colIdx: number;
    field: string;
    embeddedCode?: string;
    sampleTag?: string;
  }> = [];

  headers.forEach((h, idx) => {
    // 1. Check Persepsi Harga columns first (their values are text-prefixed "4. Murah", not pure numbers)
    const priceInfo = parsePricePerceptionHeader(h);
    if (priceInfo.isPrice) {
      priceColEntries.push({
        colIdx: idx,
        embeddedCode: priceInfo.embeddedCode,
        priceRangeLabel: priceInfo.priceRangeLabel,
      });
      return;
    }

    // 2. Check structured per-sample qualitative prompts BEFORE isDemographicHeader so they never hijack PREFERENSI/ALASAN
    const structCmt = classifyStructuredCommentHeader(h);
    if (structCmt) {
      structuredCommentEntries.push({
        colIdx: idx,
        field: structCmt.field,
        embeddedCode: structCmt.embeddedCode,
        sampleTag: structCmt.sampleTag,
      });
      return;
    }

    const role = isDemographicHeader(h);
    if (role === 'ignore') return;
    if (role === 'rank_slot') {
      const rankPos = parseRankSlotNumber(h);
      if (rankPos !== null) {
        rankSlotCols.push({ colIdx: idx, rankPos });
      }
      return;
    }
    if (role === 'index') {
      if (idCol === -1) idCol = idx;
      return;
    }
    if (role === 'date') {
      if (dateCol === -1) dateCol = idx;
      return;
    }
    if (role === 'panelis') {
      panelisCandidates.push(idx);
      return;
    }
    if (role === 'gender' && genderCol === -1) { genderCol = idx; return; }
    if (role === 'usia' && usiaCol === -1) { usiaCol = idx; return; }
    if (role === 'dept' && deptCol === -1) { deptCol = idx; return; }
    if (role === 'pref' && prefCol === -1) { prefCol = idx; return; }
    if (role === 'alasan') { commentColIndices.push(idx); return; }
    if (role === 'sample' && sampleCol === -1) { sampleCol = idx; return; }

    candidateAttrCols.push(idx);
  });

  // Sort rankSlotCols by rank position (Peringkat 1, Peringkat 2, Peringkat 3, ...)
  rankSlotCols.sort((a, b) => a.rankPos - b.rankPos);
  const lastRankSlotCol = rankSlotCols.length > 0 ? Math.max(...rankSlotCols.map((s) => s.colIdx)) : -1;

  // Distinguish overall preference ALASAN vs per-sample KOMENTAR columns
  const sampleCommentColIndices: number[] = [];
  commentColIndices.forEach((idx) => {
    const h = headers[idx].trim();
    const isPrefReasonHeader =
      /alasan|memilih|ranking|rangking|peringkat|preferensi/i.test(h) &&
      !/^(komentar|ulasan|catatan|comment|comments|review|notes)\s*[\d_-]/i.test(h);
    const isAfterPref =
      (prefCol !== -1 && idx > prefCol) || (lastRankSlotCol !== -1 && idx > lastRankSlotCol);

    if (alasanCol === -1 && (isPrefReasonHeader || isAfterPref)) {
      alasanCol = idx;
    } else {
      sampleCommentColIndices.push(idx);
    }
  });

  // If no explicit ALASAN was found and there is only 1 generic comment column after all attributes in non-vertical mode, keep it as ALASAN unless it explicitly says KOMENTAR/CATATAN/ULASAN
  if (alasanCol === -1 && sampleCommentColIndices.length === 1 && sampleCol === -1) {
    const onlyIdx = sampleCommentColIndices[0];
    const h = headers[onlyIdx].trim();
    if (!/^(komentar|ulasan|catatan|comment|comments|review|notes)\b/i.test(h)) {
      alasanCol = onlyIdx;
      sampleCommentColIndices.length = 0;
    }
  }

  // Choose the best non-empty panelist column (handles MS Forms where col E "Nama" is empty and col H "Nama Panelis" is filled!)
  if (panelisCandidates.length > 0) {
    const nonEmptySpecific = panelisCandidates.find(
      (idx) => !isColumnEmpty(rows, idx) && /panelis|responden/i.test(headers[idx])
    );
    const nonEmptyAny = panelisCandidates.find((idx) => !isColumnEmpty(rows, idx));
    panelisCol = nonEmptySpecific ?? nonEmptyAny ?? panelisCandidates[0];
  }

  // Filter numeric attribute columns (keep remaining non-numeric candidates for interleaved comment pairing)
  const attributeColIndices: number[] = [];
  const nonNumericCandidateCols: number[] = [];
  candidateAttrCols.forEach((idx) => {
    if (isNumericColumn(rows, idx)) {
      attributeColIndices.push(idx);
    } else {
      nonNumericCandidateCols.push(idx);
    }
  });

  // Strip trailing summary/average/SD/T2B/blank-score rows so 25 panelists stay strictly 25 panelists
  const { cleanedRows: validRows, removedCount } = stripSummaryRows(rows, {
    idCol,
    panelisCol,
    genderCol,
    deptCol,
    prefCol,
    alasanCol,
    sampleCol,
    attributeColIndices,
  });

  if (removedCount > 0) {
    warnings.push(`Melewati ${removedCount} baris ringkasan/footer otomatis (bukan baris panelis valid).`);
  }

  if (validRows.length === 0) {
    throw new Error('Tidak ditemukan baris data panelis yang valid pada sheet ini.');
  }

  // Reconstruct PREFERENSI from separate "Peringkat 1..N" columns when no single PREFERENSI column exists
  const usableRankSlots =
    prefCol === -1 && rankSlotCols.length >= 2
      ? rankSlotCols.filter((slot) =>
          validRows.some((r) => {
            const v = String(r[slot.colIdx] ?? '').trim();
            return v !== '' && !v.includes(';');
          })
        )
      : [];
  const useReconstructedRankSlots = usableRankSlots.length >= 2;
  const getRowPrefString = (r: (string | number)[]): string => {
    if (prefCol !== -1) {
      return String(r[prefCol] ?? '').trim();
    }
    if (useReconstructedRankSlots) {
      const vals = usableRankSlots
        .map((slot) => String(r[slot.colIdx] ?? '').trim())
        .filter(Boolean);
      return vals.length > 0 ? vals.join(';') : '';
    }
    return '';
  };

  // Extract panel date if present
  let panelDate: string | undefined;
  if (dateCol !== -1) {
    for (const r of validRows) {
      const normalized = normalizePanelDate(r[dateCol]);
      if (normalized) {
        panelDate = normalized;
        break;
      }
    }
  }

  // Detect MS Forms (both long multi-line "Skala:" headers AND short descriptive MS Forms exports with Waktu mulai/selesai)
  const hasMultiLineMsForms =
    attributeColIndices.length > 0 &&
    attributeColIndices.some((idx) => isMsFormsAttributeHeader(headers[idx]));
  const normHeaderList = headers.map((h) =>
    h.replace(/\u00A0/g, ' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  );
  const hasMsFormsMetadata =
    (normHeaderList.includes('waktu mulai') && normHeaderList.includes('waktu selesai')) ||
    (normHeaderList.includes('start time') && normHeaderList.includes('completion time'));
  const isMsForms = hasMultiLineMsForms || hasMsFormsMetadata;

  // Detect mode from explicit override, filename hint, or column headers
  const attrJoined = attributeColIndices.map((idx) => headers[idx]).join(' ').toLowerCase();
  const allJoined = headers.join(' ').toLowerCase();
  const fileHint = (options?.fileName || '').toLowerCase();
  const hasHedonicPrompts =
    /seberapa\s+suka|direkomendasikan|berkeinginan\s+untuk\s+membeli|minat\s*beli|purchase\s*intent|overall\s+liking|hedonik|kesukaan/.test(
      attrJoined
    );
  const detectedMode: TestMode =
    options?.modeOverride
      ? options.modeOverride
      : /deskriptif|descriptive|intensitas/.test(fileHint)
        ? 'deskriptif'
        : /hedonik|hedonic|kesukaan/.test(fileHint)
          ? 'hedonik'
          : hasHedonicPrompts
            ? 'hedonik'
            : allJoined.includes('intensitas') ||
                allJoined.includes('deskriptif') ||
                (hasMultiLineMsForms && /seberapa|skala\s*:/i.test(attrJoined) && !/hedonik|overall liking|kesukaan/.test(attrJoined))
              ? 'deskriptif'
              : allJoined.includes('hedonik') || allJoined.includes('overall liking') || allJoined.includes('purchase')
                ? 'hedonik'
                : fallbackMode;

  const scale = SCALES[detectedMode];

  // Detect whether attribute columns clearly form repeated horizontal sample blocks
  // (e.g. Penampilan, Penampilan2, Penampilan3 or embedded KODE 211 / 515 / 983 / 612)
  const attrKeyCounts = new Map<string, number>();
  const embeddedCodesInAttrs = new Set<string>();
  const explicitSampleTagsInAttrs = new Set<string>();
  attributeColIndices.forEach((colIdx) => {
    const h = headers[colIdx];
    const emb = extractEmbeddedSampleCode(h);
    if (emb) embeddedCodesInAttrs.add(emb.code.toLowerCase());
    if (hasMultiLineMsForms && isMsFormsAttributeHeader(h)) {
      const parsed = parseMsFormsAttributeHeader(h, detectedMode);
      attrKeyCounts.set(parsed.key, (attrKeyCounts.get(parsed.key) || 0) + 1);
    } else {
      const parsed = parseHorizontalAttributeHeader(h);
      const k = slugifyVarKey(parsed.base);
      attrKeyCounts.set(k, (attrKeyCounts.get(k) || 0) + 1);
      if (parsed.sampleTag !== '1') explicitSampleTagsInAttrs.add(parsed.sampleTag);
    }
  });
  const repeatedKeyCount = Array.from(attrKeyCounts.values()).filter((c) => c >= 2).length;
  const isClearlyWideHorizontal =
    repeatedKeyCount >= 2 ||
    embeddedCodesInAttrs.size >= 2 ||
    (repeatedKeyCount >= 1 && explicitSampleTagsInAttrs.size >= 1);

  // Determine layout
  let layout: 'horizontal' | 'vertical';
  if (requestedLayout === 'horizontal' || requestedLayout === 'vertical') {
    layout = requestedLayout;
  } else {
    layout = !isMsForms && !isClearlyWideHorizontal && sampleCol !== -1 ? 'vertical' : 'horizontal';
  }

  // Guard against forcing Vertical on a wide Horizontal sheet (prevents variable duplication & scrambled panelists!)
  if (layout === 'vertical' && isClearlyWideHorizontal) {
    let hasRepeatedPanelistRows = false;
    if (panelisCol !== -1) {
      const seenNames = new Set<string>();
      for (const r of validRows) {
        const n = String(r[panelisCol] ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (!n) continue;
        if (seenNames.has(n)) {
          hasRepeatedPanelistRows = true;
          break;
        }
        seenNames.add(n);
      }
    }
    if (sampleCol === -1 || !hasRepeatedPanelistRows) {
      layout = 'horizontal';
      warnings.push(
        'File terdeteksi berstruktur Horizontal (kolom atribut berulang untuk beberapa sampel, 1 baris = 1 panelis). Sistem otomatis memakai format Horizontal agar variabel tidak terduplikasi dan data panelis tetap akurat.'
      );
    }
  }

  const excludedForSampleGuess = new Set<number>([
    idCol,
    dateCol,
    panelisCol,
    genderCol,
    usiaCol,
    deptCol,
    prefCol,
    alasanCol,
    ...attributeColIndices,
    ...priceColEntries.map((e) => e.colIdx),
    ...structuredCommentEntries.map((e) => e.colIdx),
    ...rankSlotCols.map((e) => e.colIdx),
    ...sampleCommentColIndices,
  ]);

  if (layout === 'vertical' && sampleCol === -1) {
    for (let idx = 0; idx < headers.length; idx++) {
      if (excludedForSampleGuess.has(idx)) continue;
      const role = isDemographicHeader(headers[idx]);
      if (role === 'ignore' || role === 'rank_slot' || role === 'alasan') continue;
      const h = headers[idx].trim();
      if (
        h.length > 32 ||
        h.includes('?') ||
        /tuliskan|komentar|ulasan|alasan|harga|peringkat|rank/i.test(h)
      ) {
        continue;
      }
      const uniq = new Set(validRows.map((r) => String(r[idx] ?? '').trim()).filter(Boolean));
      if (uniq.size >= 1 && uniq.size <= 5) {
        sampleCol = idx;
        break;
      }
    }
    if (sampleCol === -1) {
      layout = 'horizontal';
      warnings.push('Kolom kode sampel tidak ditemukan untuk format vertikal; beralih otomatis ke format horizontal.');
    }
  }

  // ==================== VERTICAL (LONG) FORMAT PIVOT ====================
  if (layout === 'vertical' && sampleCol !== -1) {
    const uniqueSamples: string[] = [];
    validRows.forEach((r) => {
      const s = String(r[sampleCol] ?? '').trim();
      if (s && !uniqueSamples.includes(s)) uniqueSamples.push(s);
    });

    if (uniqueSamples.length === 0) {
      throw new Error('Kolom sampel kosong pada format vertikal.');
    }
    if (uniqueSamples.length > 5) {
      warnings.push(`Ditemukan ${uniqueSamples.length} sampel unik; WebSPSS memuat 5 sampel pertama.`);
    }
    const sampleNames = uniqueSamples.slice(0, 5);
    const numSamples = sampleNames.length;

    const variableDefs: VariableDefs = {};
    const activeVariables: string[] = [];
    const attrMeta = attributeColIndices.map((colIdx) => {
      const rawHeader = headers[colIdx];
      let key = slugifyVarKey(rawHeader);
      if (activeVariables.includes(key)) {
        key = `${key}_${colIdx}`;
      }
      const label = formatVarLabel(rawHeader, key, detectedMode);
      const hedonik =
        key === 'overall'
          ? detectedMode === 'hedonik' ? 'OVERALL LIKING' : 'OVERALL INTENSITY'
          : key === 'recommended'
            ? 'RECOMMENDED'
            : key === 'purchase_intent'
              ? 'PURCHASE INTENT'
              : `${scale.prefix} ${label.toUpperCase()}`;
      activeVariables.push(key);
      variableDefs[key] = { label, hedonik };
      return { colIdx, key, hedonik };
    });

    if (activeVariables.length === 0) {
      throw new Error('Tidak ditemukan kolom atribut numerik untuk diimpor.');
    }

    const panelistMap = new Map<string, DataRow>();
    const autoSampleSeen = new Map<string, Set<number>>();
    let autoIdx = 1;
    let currentAutoName = '';
    validRows.forEach((r) => {
      const sampleVal = String(r[sampleCol] ?? '').trim();
      const sIdx = sampleNames.indexOf(sampleVal);
      if (sIdx === -1) return;

      const explicitName = panelisCol !== -1 ? String(r[panelisCol] ?? '').trim().replace(/\s+/g, ' ') : '';
      let pName: string;
      let pKey: string;
      if (explicitName) {
        pName = explicitName;
        pKey = explicitName.toLowerCase();
      } else {
        if (!currentAutoName || autoSampleSeen.get(currentAutoName)?.has(sIdx)) {
          currentAutoName = `P${String(autoIdx++).padStart(2, '0')}`;
          autoSampleSeen.set(currentAutoName, new Set());
        }
        autoSampleSeen.get(currentAutoName)!.add(sIdx);
        pName = currentAutoName;
        pKey = currentAutoName.toLowerCase();
      }

      const rowPrefStr = getRowPrefString(r);
      if (!panelistMap.has(pKey)) {
        panelistMap.set(pKey, {
          'Nama Panelis': pName,
          'Jenis Kelamin': genderCol !== -1 ? parseCellValue(String(r[genderCol] ?? ''), 'Jenis Kelamin') : '',
          Usia: usiaCol !== -1 ? parseCellValue(String(r[usiaCol] ?? ''), 'Usia') : '',
          Departement: deptCol !== -1 ? parseCellValue(String(r[deptCol] ?? ''), 'Departement') : '',
          PREFERENSI: rowPrefStr ? parseCellValue(rowPrefStr, 'PREFERENSI') : '',
          ALASAN: alasanCol !== -1 ? parseCellValue(String(r[alasanCol] ?? ''), 'ALASAN') : '',
        });
      }

      const targetRow = panelistMap.get(pKey)!;
      if (genderCol !== -1 && targetRow['Jenis Kelamin'] === '' && String(r[genderCol] ?? '').trim()) {
        targetRow['Jenis Kelamin'] = parseCellValue(String(r[genderCol] ?? ''), 'Jenis Kelamin');
      }
      if (usiaCol !== -1 && targetRow.Usia === '' && String(r[usiaCol] ?? '').trim()) {
        targetRow.Usia = parseCellValue(String(r[usiaCol] ?? ''), 'Usia');
      }
      if (deptCol !== -1 && targetRow.Departement === '' && String(r[deptCol] ?? '').trim()) {
        targetRow.Departement = parseCellValue(String(r[deptCol] ?? ''), 'Departement');
      }
      if (targetRow.PREFERENSI === '' && rowPrefStr) {
        targetRow.PREFERENSI = parseCellValue(rowPrefStr, 'PREFERENSI');
      }
      if (alasanCol !== -1 && targetRow.ALASAN === '' && String(r[alasanCol] ?? '').trim()) {
        targetRow.ALASAN = parseCellValue(String(r[alasanCol] ?? ''), 'ALASAN');
      }

      const sf = sIdx === 0 ? '' : String(sIdx + 1);
      attrMeta.forEach(({ colIdx, hedonik }) => {
        const colName = hedonik + sf;
        targetRow[colName] = parseCellValue(String(r[colIdx] ?? ''), colName);
      });
      const commentColKey = getSampleCommentCol(sIdx + 1);
      if (sampleCommentColIndices.length > 0) {
        const srcCIdx = sampleCommentColIndices[0];
        targetRow[commentColKey] = parseCellValue(String(r[srcCIdx] ?? ''), commentColKey);
      } else if (targetRow[commentColKey] === undefined) {
        targetRow[commentColKey] = '';
      }
    });

    // Ensure every sample has its KOMENTAR* key initialized on every panelist row
    const finalVerticalRows = Array.from(panelistMap.values()).map((row) => {
      for (let s = 1; s <= numSamples; s++) {
        const cKey = getSampleCommentCol(s);
        if (row[cKey] === undefined) row[cKey] = '';
      }
      return row;
    });

    return {
      detectedLayout: 'vertical',
      numSamples,
      sampleNames,
      activeVariables,
      variableDefs,
      dataRows: finalVerticalRows,
      detectedMode,
      reconstructedRankingCols: useReconstructedRankSlots ? usableRankSlots.length : undefined,
      panelDate,
      isMsForms: false,
      warnings,
    };
  }

  // ==================== HORIZONTAL (WIDE) & MS FORMS FORMAT ====================
  if (attributeColIndices.length === 0) {
    throw new Error('Tidak ditemukan kolom atribut numerik (skor 1-5) pada sheet ini.');
  }

  const sampleTagsOrder: string[] = [];
  const attrOrder: { key: string; label: string; rawBase: string; scaleLabels?: string[] }[] = [];
  const gridMap = new Map<string, number>(); // `${sampleTag}::${key}` -> colIdx
  const tagToSampleDisplay = new Map<string, string>();
  const colToSampleTag = new Map<number, string>(); // tracks which sampleTag each sensory column belongs to
  const colToAttrKey = new Map<number, string>(); // tracks which attr key each sensory column belongs to

  if (isMsForms) {
    // Group repeated MS Forms question blocks sequentially or by embedded KODE XXX
    const keyByQuestionBase = new Map<string, string>();
    const occurrenceCount = new Map<string, number>();

    attributeColIndices.forEach((colIdx) => {
      const rawHeader = headers[colIdx];
      let qNorm = '';
      let parsedKey = '';
      let parsedLabel = '';
      let parsedRawBase = '';
      let parsedScaleLabels: string[] | undefined;
      let embeddedCode: string | undefined;
      let explicitTag: string | undefined;

      if (hasMultiLineMsForms && isMsFormsAttributeHeader(rawHeader)) {
        const parsed = parseMsFormsAttributeHeader(rawHeader, detectedMode);
        qNorm = parsed.questionBase.toLowerCase().replace(/\s+/g, ' ').trim();
        parsedKey = parsed.key;
        parsedLabel = parsed.label;
        parsedRawBase = parsed.questionBase;
        parsedScaleLabels = parsed.scaleLabels;
        embeddedCode = parsed.embeddedCode;
      } else {
        // Short-header MS Forms export (e.g. "Penampilan secara keseluruhan", "...2", "...3"
        // or "Penampilan Potongan Daging Tidak Hancur (Utuh)", "...2", "...3")
        const parsed = parseHorizontalAttributeHeader(rawHeader);
        parsedRawBase = parsed.base;
        qNorm = parsed.base.toLowerCase().replace(/\s+/g, ' ').trim();
        parsedKey = slugifyVarKey(parsed.base);
        if (parsed.embeddedDisplayName) {
          embeddedCode = parsed.sampleTag;
        } else if (parsed.sampleTag !== '1') {
          explicitTag = parsed.sampleTag;
        }
        parsedLabel =
          parsedKey === 'overall' && /overall\s+liking/i.test(parsed.base)
            ? 'Overall Liking'
            : formatVarLabel(parsed.base, parsedKey, detectedMode);
      }

      // If parsedKey is a standard canonical hedonic key (penampilan, aroma, tekstur, rasa, aftertaste, warna, overall, recommended, purchase_intent),
      // merge minor question wording differences between samples (e.g. sample 1 has "secara keseluruhan" and sample 2 omits it) into the same key!
      const isCanonicalKey = Boolean(DEFAULT_VARIABLE_DEFS[parsedKey]);
      let key = keyByQuestionBase.get(qNorm);
      if (!key && isCanonicalKey && attrOrder.some((a) => a.key === parsedKey)) {
        const candidateTag = embeddedCode || explicitTag;
        if (!candidateTag || !gridMap.has(`${candidateTag}::${parsedKey}`)) {
          key = parsedKey;
          keyByQuestionBase.set(qNorm, key);
        }
      }
      if (!key) {
        key = parsedKey;
        if (attrOrder.some((a) => a.key === key)) {
          key = `${key}_${attrOrder.length + 1}`;
        }
        keyByQuestionBase.set(qNorm, key);
        attrOrder.push({
          key,
          label: parsedLabel,
          rawBase: parsedRawBase,
          scaleLabels: parsedScaleLabels,
        });
      } else if (parsedScaleLabels) {
        const existing = attrOrder.find((a) => a.key === key);
        if (existing && !existing.scaleLabels) {
          existing.scaleLabels = parsedScaleLabels;
        }
      }

      let tag = '';
      if (embeddedCode) {
        tag = embeddedCode;
        if (!tagToSampleDisplay.has(tag)) {
          tagToSampleDisplay.set(tag, `Kode ${embeddedCode}`);
        }
      } else {
        const occ = (occurrenceCount.get(key) || 0) + 1;
        occurrenceCount.set(key, occ);
        tag = String(occ);
      }
      if (!sampleTagsOrder.includes(tag)) {
        sampleTagsOrder.push(tag);
      }
      gridMap.set(`${tag}::${key}`, colIdx);
      colToSampleTag.set(colIdx, tag);
      colToAttrKey.set(colIdx, key);
    });
  } else {
    attributeColIndices.forEach((colIdx) => {
      const parsed = parseHorizontalAttributeHeader(headers[colIdx]);
      const key = slugifyVarKey(parsed.base);
      if (parsed.embeddedDisplayName && !tagToSampleDisplay.has(parsed.sampleTag)) {
        tagToSampleDisplay.set(parsed.sampleTag, parsed.embeddedDisplayName);
      }
      if (!sampleTagsOrder.includes(parsed.sampleTag)) {
        sampleTagsOrder.push(parsed.sampleTag);
      }
      if (!attrOrder.some((a) => a.key === key)) {
        attrOrder.push({
          key,
          label: formatVarLabel(parsed.base, key, detectedMode),
          rawBase: parsed.base,
        });
      }
      const mapKey = `${parsed.sampleTag}::${key}`;
      if (!gridMap.has(mapKey)) {
        gridMap.set(mapKey, colIdx);
        colToSampleTag.set(colIdx, parsed.sampleTag);
        colToAttrKey.set(colIdx, key);
      } else {
        let slot = 2;
        while (gridMap.has(`${slot}::${key}`)) slot++;
        const altTag = String(slot);
        if (!sampleTagsOrder.includes(altTag)) sampleTagsOrder.push(altTag);
        gridMap.set(`${altTag}::${key}`, colIdx);
        colToSampleTag.set(colIdx, altTag);
        colToAttrKey.set(colIdx, key);
      }
    });
  }

  if (sampleTagsOrder.length > 5) {
    warnings.push(`Terdeteksi ${sampleTagsOrder.length} kelompok sampel; WebSPSS memuat 5 sampel pertama.`);
  }
  const usedTags = sampleTagsOrder.slice(0, 5);
  const numSamples = Math.max(1, usedTags.length);

  // Layer 2: Interleaved Score -> Review/Comment adjacency pairing for Panel Komersial T2B!
  // Automatically binds a non-numeric text column sitting immediately to the right of a sensory score column
  // (e.g. [Penampilan] | [Ulasan] | [Aroma] | [Ulasan2] | [Tekstur] | [Ulasan3] | [Rasa] | [Ulasan4]),
  // while preserving single end-of-block generic per-sample KOMENTAR columns (like Beef Teriyaki).
  const NON_INTERLEAVED_TARGET_KEYS = new Set(['overall', 'recommended', 'purchase_intent']);
  const assignedStructCols = new Set(structuredCommentEntries.map((e) => e.colIdx));

  // 2a. Non-numeric candidate columns sitting immediately after a sensory score column
  nonNumericCandidateCols.forEach((cIdx) => {
    if (assignedStructCols.has(cIdx)) return;
    const prevCol = cIdx - 1;
    const prevAttrKey = colToAttrKey.get(prevCol);
    const prevTag = colToSampleTag.get(prevCol);
    if (!prevAttrKey || !prevTag || NON_INTERLEAVED_TARGET_KEYS.has(prevAttrKey)) return;
    // Must contain at least some non-empty text values
    if (isColumnEmpty(validRows, cIdx)) return;
    structuredCommentEntries.push({
      colIdx: cIdx,
      field: prevAttrKey,
      sampleTag: prevTag,
    });
    assignedStructCols.add(cIdx);
  });

  // 2b. Generic comment/ulasan columns (from sampleCommentColIndices) interleaved right after sensory score columns
  const remainingSampleCommentColIndices: number[] = [];
  const interleavedCommentCandidates = sampleCommentColIndices.filter((cIdx) => {
    const prevAttrKey = colToAttrKey.get(cIdx - 1);
    return Boolean(prevAttrKey && !NON_INTERLEAVED_TARGET_KEYS.has(prevAttrKey));
  });
  const looksLikeInterleavedComments =
    interleavedCommentCandidates.length > numSamples ||
    (interleavedCommentCandidates.length >= 2 &&
      interleavedCommentCandidates.some((cIdx) => {
        const prevAttrKey = colToAttrKey.get(cIdx - 1);
        const lastAttrKey = attrOrder[attrOrder.length - 1]?.key;
        return prevAttrKey !== lastAttrKey;
      }));

  sampleCommentColIndices.forEach((cIdx) => {
    if (looksLikeInterleavedComments && !assignedStructCols.has(cIdx)) {
      const prevAttrKey = colToAttrKey.get(cIdx - 1);
      const prevTag = colToSampleTag.get(cIdx - 1);
      if (prevAttrKey && prevTag && !NON_INTERLEAVED_TARGET_KEYS.has(prevAttrKey)) {
        structuredCommentEntries.push({
          colIdx: cIdx,
          field: prevAttrKey,
          sampleTag: prevTag,
        });
        assignedStructCols.add(cIdx);
        return;
      }
    }
    remainingSampleCommentColIndices.push(cIdx);
  });

  const initialSampleNames = usedTags.map((tag, i) => {
    if (tagToSampleDisplay.has(tag)) {
      return tagToSampleDisplay.get(tag)!;
    }
    if (/^[1-5]$/.test(tag)) {
      return `Sampel ${['A', 'B', 'C', 'D', 'E'][i]}`;
    }
    if (/^[A-E]$/i.test(tag)) {
      return `Sampel ${tag.toUpperCase()}`;
    }
    return tag;
  });

  const variableDefs: VariableDefs = {};
  const activeVariables: string[] = [];
  attrOrder.forEach(({ key, label, scaleLabels }) => {
    const hedonik =
      key === 'overall'
        ? detectedMode === 'hedonik' ? 'OVERALL LIKING' : label.toUpperCase()
        : key === 'recommended'
          ? 'RECOMMENDED'
          : key === 'purchase_intent'
            ? 'PURCHASE INTENT'
            : `${scale.prefix} ${label.toUpperCase()}`;
    activeVariables.push(key);
    variableDefs[key] = scaleLabels ? { label, hedonik, scaleLabels } : { label, hedonik };
  });

  // Estimate block-to-sample-code mapping from PREFERENSI (or reconstructed Peringkat 1..N) when headers do not name the codes
  const prefEstimation = estimateSampleNamesFromPreferences(
    validRows,
    getRowPrefString,
    usedTags,
    initialSampleNames,
    activeVariables,
    gridMap
  );
  const sampleNames = prefEstimation.sampleNames;

  // Build helper to resolve which sample block a column sits inside (handles header typos like "MENU KODE 515" inside block Kode 983!)
  const findNearestPrecedingSampleIdx = (colIdx: number): number => {
    for (let c = colIdx - 1; c >= 0; c--) {
      const t = colToSampleTag.get(c);
      if (t !== undefined) {
        const idx = usedTags.indexOf(t);
        if (idx !== -1) return idx;
      }
    }
    return -1;
  };

  // Map Persepsi Harga columns to sample indices (0..numSamples-1)
  const priceColBySample = new Map<number, number>();
  let priceRangeLabel = '';
  priceColEntries.forEach((entry) => {
    if (!priceRangeLabel && entry.priceRangeLabel) {
      priceRangeLabel = entry.priceRangeLabel;
    }
    const blockIdx = findNearestPrecedingSampleIdx(entry.colIdx);
    const codeIdx = entry.embeddedCode
      ? usedTags.findIndex((t) => t.toLowerCase() === entry.embeddedCode!.toLowerCase())
      : -1;

    if (blockIdx !== -1 && !priceColBySample.has(blockIdx)) {
      if (codeIdx !== -1 && codeIdx !== blockIdx) {
        warnings.push(
          `Header kolom Harga pada blok ${sampleNames[blockIdx]} tertulis "Kode ${entry.embeddedCode}" — otomatis dipetakan ke ${sampleNames[blockIdx]} sesuai urutan blok.`
        );
      }
      priceColBySample.set(blockIdx, entry.colIdx);
    } else if (codeIdx !== -1 && !priceColBySample.has(codeIdx)) {
      priceColBySample.set(codeIdx, entry.colIdx);
    } else {
      for (let s = 0; s < numSamples; s++) {
        if (!priceColBySample.has(s)) {
          priceColBySample.set(s, entry.colIdx);
          break;
        }
      }
    }
  });

  // Map structured per-sample comment columns: sampleIdx -> field -> colIdx
  const structuredCommentsBySample = new Map<number, Map<string, number>>();
  structuredCommentEntries.forEach((entry) => {
    const blockIdx = findNearestPrecedingSampleIdx(entry.colIdx);
    const codeIdx = entry.embeddedCode
      ? usedTags.findIndex((t) => t.toLowerCase() === entry.embeddedCode!.toLowerCase())
      : -1;
    const explicitTagIdx = entry.sampleTag
      ? usedTags.findIndex((t) => t.toLowerCase() === entry.sampleTag!.toLowerCase())
      : -1;
    let targetSampleIdx = codeIdx !== -1 ? codeIdx : explicitTagIdx !== -1 ? explicitTagIdx : blockIdx;
    if (targetSampleIdx !== -1 && structuredCommentsBySample.get(targetSampleIdx)?.has(entry.field)) {
      // Handle possible typo in embeddedCode/tag by preferring current block if empty
      if (blockIdx !== -1 && !structuredCommentsBySample.get(blockIdx)?.has(entry.field)) {
        targetSampleIdx = blockIdx;
      }
    }
    if (targetSampleIdx === -1) {
      for (let s = 0; s < numSamples; s++) {
        if (!structuredCommentsBySample.get(s)?.has(entry.field)) {
          targetSampleIdx = s;
          break;
        }
      }
    }
    if (targetSampleIdx >= 0 && targetSampleIdx < numSamples) {
      if (!structuredCommentsBySample.has(targetSampleIdx)) {
        structuredCommentsBySample.set(targetSampleIdx, new Map());
      }
      structuredCommentsBySample.get(targetSampleIdx)!.set(entry.field, entry.colIdx);
    }
  });

  // Identify which active sensory variables have paired per-attribute comment/review columns
  const pairedAttrSet = new Set<string>();
  structuredCommentsBySample.forEach((fieldMap) => {
    fieldMap.forEach((_colIdx, field) => {
      if (activeVariables.includes(field)) {
        pairedAttrSet.add(field);
      }
    });
  });
  const pairedCommentAttributes = activeVariables.filter((k) => pairedAttrSet.has(k));

  // Map legacy per-sample comment columns (by matching sampleTag or positional sequence)
  const sampleCommentMap = new Map<number, number>(); // 0-based sampleIdx -> source colIdx
  if (remainingSampleCommentColIndices.length > 0) {
    const unmatched: number[] = [];
    remainingSampleCommentColIndices.forEach((cIdx) => {
      const parsed = parseHorizontalAttributeHeader(headers[cIdx]);
      const tagMatch = usedTags.findIndex(
        (t) => t.toLowerCase() === parsed.sampleTag.toLowerCase()
      );
      if (tagMatch !== -1 && !sampleCommentMap.has(tagMatch)) {
        sampleCommentMap.set(tagMatch, cIdx);
      } else {
        unmatched.push(cIdx);
      }
    });
    let nextSlot = 0;
    unmatched.forEach((cIdx) => {
      while (nextSlot < numSamples && sampleCommentMap.has(nextSlot)) nextSlot++;
      if (nextSlot < numSamples) {
        sampleCommentMap.set(nextSlot, cIdx);
        nextSlot++;
      }
    });
  }

  const isMeaningfulCommentText = (txt: string): boolean => {
    const t = txt.trim();
    if (!t) return false;
    return !/^(-+|–+|—+|\.|tidak ada|tdk ada|ga ada|gak ada|none|n\/a|ok|oke|sudah oke|sudah ok|cukup|belum ada)$/i.test(t);
  };

  const dataRows: DataRow[] = validRows.map((r, rIdx) => {
    const row: DataRow = {
      'Nama Panelis':
        panelisCol !== -1 && String(r[panelisCol] ?? '').trim()
          ? String(r[panelisCol]).trim()
          : `P${String(rIdx + 1).padStart(2, '0')}`,
      'Jenis Kelamin': genderCol !== -1 ? parseCellValue(String(r[genderCol] ?? ''), 'Jenis Kelamin') : '',
      Usia: usiaCol !== -1 ? parseCellValue(String(r[usiaCol] ?? ''), 'Usia') : '',
      Departement: deptCol !== -1 ? parseCellValue(String(r[deptCol] ?? ''), 'Departement') : '',
    };

    usedTags.forEach((tag, sIdx) => {
      const sf = sIdx === 0 ? '' : String(sIdx + 1);
      activeVariables.forEach((key) => {
        const colName = (variableDefs[key]?.hedonik || key) + sf;
        const srcIdx = gridMap.get(`${tag}::${key}`);
        row[colName] = srcIdx !== undefined ? parseCellValue(String(r[srcIdx] ?? ''), colName) : '';
      });

      // Price Perception column (stored in HARGA, HARGA2, ... auxiliary keys)
      const priceColIdx = priceColBySample.get(sIdx);
      if (priceColIdx !== undefined) {
        const pScore = parsePricePerceptionScore(r[priceColIdx]);
        if (pScore !== '') {
          row[getSamplePriceCol(sIdx + 1)] = pScore;
        }
      }

      // Structured comments (stored in __CMT_<field><sf>)
      const structMap = structuredCommentsBySample.get(sIdx);
      const summaryParts: string[] = [];
      if (structMap) {
        structMap.forEach((cIdx, field) => {
          const text = String(r[cIdx] ?? '').trim();
          row[getStructuredCommentCol(field, sIdx + 1)] = text;
          if (
            (field === 'paling_disukai' || field === 'kurang_disukai' || field === 'perbaikan') &&
            isMeaningfulCommentText(text)
          ) {
            const labelMap: Record<string, string> = {
              paling_disukai: 'Suka',
              kurang_disukai: 'Kurang',
              perbaikan: 'Saran',
            };
            summaryParts.push(`${labelMap[field]}: ${text}`);
          }
        });
      }

      const commentColKey = getSampleCommentCol(sIdx + 1);
      const commentSrcIdx = sampleCommentMap.get(sIdx);
      if (commentSrcIdx !== undefined) {
        row[commentColKey] = parseCellValue(String(r[commentSrcIdx] ?? ''), commentColKey);
      } else if (summaryParts.length > 0) {
        row[commentColKey] = summaryParts.join(' | ');
      } else {
        row[commentColKey] = '';
      }
    });

    const rowPrefStr = getRowPrefString(r);
    row['PREFERENSI'] = rowPrefStr ? parseCellValue(rowPrefStr, 'PREFERENSI') : '';
    row['ALASAN'] = alasanCol !== -1 ? parseCellValue(String(r[alasanCol] ?? ''), 'ALASAN') : '';
    return row;
  });

  const hasPriceData = priceColBySample.size > 0;
  const structuredCommentCount = structuredCommentEntries.length;
  const recommendedHedonikFormat: HedonikReportFormat | undefined =
    detectedMode === 'hedonik'
      ? activeVariables.includes('recommended') ||
        activeVariables.includes('purchase_intent') ||
        hasPriceData ||
        structuredCommentCount > 0
        ? 'panel_komersial'
        : 'standard'
      : undefined;

  void getDefaultTargetForSampleCount(numSamples);

  return {
    detectedLayout: 'horizontal',
    numSamples,
    sampleNames,
    activeVariables,
    variableDefs,
    dataRows,
    detectedMode,
    recommendedHedonikFormat,
    priceRangeLabel: priceRangeLabel || undefined,
    hasPriceData,
    structuredCommentCount,
    pairedCommentAttributes: pairedCommentAttributes.length > 0 ? pairedCommentAttributes : undefined,
    reconstructedRankingCols: useReconstructedRankSlots ? usableRankSlots.length : undefined,
    panelDate,
    isMsForms,
    extractedPrefCodes: prefEstimation.extractedPrefCodes,
    sampleMappingEstimated: prefEstimation.sampleMappingEstimated,
    sampleMappingConfidence: prefEstimation.sampleMappingConfidence,
    warnings,
  };
}
