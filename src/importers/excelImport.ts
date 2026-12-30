import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';
import type { DataRow, TestMode, VariableDefs } from '../types';
import {
  DEFAULT_VARIABLE_DEFS,
  SCALES,
  getDefaultTargetForSampleCount,
  getSampleCommentCol,
  parseCellValue,
} from '../data/presets';

export type ImportLayout = 'auto' | 'horizontal' | 'vertical';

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

  const dataRows = rawRows.slice(headerIdx + 1).map((r) => {
    const padded: (string | number)[] = [];
    for (let c = 0; c < width; c++) {
      padded.push(r[c] ?? '');
    }
    return padded;
  });

  return { name, headers, rows: dataRows };
}

function readSheetsWithSheetJS(buffer: ArrayBuffer): ParsedSheet[] {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array', cellDates: false });
  const sheets: ParsedSheet[] = [];

  wb.SheetNames.forEach((sheetName) => {
    const ws = wb.Sheets[sheetName];
    if (!ws) return;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '', raw: true });
    const rawRows: (string | number)[][] = [];
    let maxCol = 0;

    matrix.forEach((r) => {
      if (!Array.isArray(r)) return;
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
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = await file.text();
    const sheet = parseCsvText(text);
    return sheet.headers.length > 0 ? [sheet] : [];
  }

  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}

function slugifyVarKey(name: string): string {
  const clean = name
    .toLowerCase()
    .replace(/^(hedonik|intensitas|skor|nilai|uji)\s+/i, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (clean.includes('overall') || clean.includes('keseluruhan')) return 'overall';
  if (clean.includes('recommend') || clean.includes('rekomendasi')) return 'recommended';
  if (clean.includes('purchase') || clean.includes('beli') || clean.includes('minat')) return 'purchase_intent';
  if (clean.includes('after') && clean.includes('taste')) return 'aftertaste';
  if (clean === 'penampilan' || clean === 'appearance') return 'penampilan';
  if (clean === 'warna' || clean === 'color' || clean === 'colour') return 'warna';
  if (clean === 'aroma' || clean === 'bau' || clean === 'odor') return 'aroma';
  if (clean === 'tekstur' || clean === 'texture' || clean === 'mouthfeel') return 'tekstur';
  if (clean === 'rasa' || clean === 'taste' || clean === 'flavor' || clean === 'flavour') return 'rasa';
  return clean || 'atribut';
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
  | 'alasan'
  | 'sample'
  | 'index'
  | 'date'
  | 'ignore'
  | null;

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

  // Broken helper columns like "Rank 1", "Rank 2", "Rank 3", "Ranking 1"
  if (/^(rank|ranking|rangking|urutan)\s*[1-5]$/.test(norm)) {
    return 'ignore';
  }

  if (norm.includes('tanggal') || norm === 'tgl' || norm === 'date' || norm === 'panel date') {
    return 'date';
  }

  // Check ALASAN / KOMENTAR BEFORE PREFERENSI because MS Forms reason prompts often mention "Ranking 1"!
  if (
    norm.includes('alasan') ||
    norm.includes('komentar') ||
    norm.includes('catatan') ||
    norm === 'comment' ||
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
 * Extracts clean question text, readable attribute label, canonical key, and 1-5 scale labels
 * from Microsoft Forms multi-line headers (e.g. "Seberapa padat...?\nSkala:1 = Sangat tidak padat...5 = Sangat padat3").
 */
export function parseMsFormsAttributeHeader(
  rawHeader: string,
  mode: TestMode
): {
  questionBase: string;
  key: string;
  label: string;
  scaleLabels?: string[];
} {
  const cleaned = rawHeader.replace(/\u00A0/g, ' ').trim();
  const skalaSplit = cleaned.split(/(?:\r?\n|\s*)skala\s*:/i);
  const rawQuestion = (skalaSplit[0] || cleaned).trim();
  // Strip trailing MS Forms duplicate artifact digits (e.g. "...rasakan?2" or "...padat3")
  const questionBase = rawQuestion.replace(/\s*\d+$/, '').trim();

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

  let key = '';
  let label = '';

  if (/keseluruhan|overall/.test(qLower)) {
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

  return { questionBase, key, label, scaleLabels };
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
function parseHorizontalAttributeHeader(header: string): { base: string; sampleTag: string } {
  const trimmed = header.replace(/\u00A0/g, ' ').trim();

  // Pattern 1: WebSPSS / MS Forms trailing digit (2..9) attached directly or with space
  // Checked FIRST so "Penampilan (Utuh)2" and "Rasa Gurih/Umami khas3" match sampleTag="2"/"3"!
  const trailingNum = trimmed.match(/^(.+?)\s*([2-9])$/);
  if (trailingNum && !/\b(?:skala|skala\s*1|1\s*[-–]\s*)$/i.test(trailingNum[1].trim())) {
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

/**
 * Strips trailing/embedded Excel summary rows (e.g. `=AVERAGE(L2:L26)`, "RATA - RATA", blank-panelist footer rows).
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
    attributeColIndices: number[];
  }
): { cleanedRows: (string | number)[][]; removedCount: number } {
  const hasAnyPanelistName =
    cols.panelisCol !== -1 && rows.some((r) => String(r[cols.panelisCol] ?? '').trim() !== '');

  const cleanedRows: (string | number)[][] = [];
  let removedCount = 0;

  for (const r of rows) {
    const firstNonEmpty = String(
      r[cols.panelisCol] ?? r[cols.idCol] ?? r[0] ?? ''
    )
      .trim()
      .toLowerCase();

    if (/^(rata\s*-?\s*rata|average|mean|total|jumlah|summary|ringkasan)\b/.test(firstNonEmpty)) {
      removedCount++;
      continue;
    }

    if (hasAnyPanelistName) {
      const pEmpty = String(r[cols.panelisCol] ?? '').trim() === '';
      const idEmpty = cols.idCol === -1 || String(r[cols.idCol] ?? '').trim() === '';
      const gEmpty = cols.genderCol === -1 || String(r[cols.genderCol] ?? '').trim() === '';
      const dEmpty = cols.deptCol === -1 || String(r[cols.deptCol] ?? '').trim() === '';
      const prEmpty = cols.prefCol === -1 || String(r[cols.prefCol] ?? '').trim() === '';
      const alEmpty = cols.alasanCol === -1 || String(r[cols.alasanCol] ?? '').trim() === '';

      if (pEmpty && idEmpty && gEmpty && dEmpty && prEmpty && alEmpty) {
        removedCount++;
        continue;
      }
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
  prefCol: number,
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
  if (prefCol === -1 || k < 2 || k > 5) {
    return { sampleNames: currentSampleNames, sampleMappingEstimated: false };
  }

  // Extract unique preference codes preserving order of first appearance
  const extractedPrefCodes: string[] = [];
  const parsedPrefs: string[][] = validRows.map((r) => {
    const raw = String(r[prefCol] ?? '').trim();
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

  headers.forEach((h, idx) => {
    const role = isDemographicHeader(h);
    if (role === 'ignore') return;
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

  // Distinguish overall preference ALASAN vs per-sample KOMENTAR columns
  const sampleCommentColIndices: number[] = [];
  commentColIndices.forEach((idx) => {
    const h = headers[idx].trim();
    const isPrefReasonHeader =
      /alasan|memilih|ranking|rangking|peringkat|preferensi/i.test(h) &&
      !/^(komentar|catatan|comment|notes)\s*[\d_-]/i.test(h);
    const isAfterPref = prefCol !== -1 && idx > prefCol;

    if (alasanCol === -1 && (isPrefReasonHeader || isAfterPref)) {
      alasanCol = idx;
    } else {
      sampleCommentColIndices.push(idx);
    }
  });

  // If no explicit ALASAN was found and there is only 1 generic comment column after all attributes in non-vertical mode, keep it as ALASAN unless it explicitly says KOMENTAR/CATATAN
  if (alasanCol === -1 && sampleCommentColIndices.length === 1 && sampleCol === -1) {
    const onlyIdx = sampleCommentColIndices[0];
    const h = headers[onlyIdx].trim();
    if (!/^(komentar|catatan|comment|notes)\b/i.test(h)) {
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

  // Filter numeric attribute columns
  const attributeColIndices = candidateAttrCols.filter((idx) => isNumericColumn(rows, idx));

  // Strip trailing summary/average rows (e.g. MS Forms row 27 `=AVERAGE(L2:L26)`)
  const { cleanedRows: validRows, removedCount } = stripSummaryRows(rows, {
    idCol,
    panelisCol,
    genderCol,
    deptCol,
    prefCol,
    alasanCol,
    attributeColIndices,
  });

  if (removedCount > 0) {
    warnings.push(`Melewati ${removedCount} baris ringkasan/rata-rata otomatis (bukan baris panelis).`);
  }

  if (validRows.length === 0) {
    throw new Error('Tidak ditemukan baris data panelis yang valid pada sheet ini.');
  }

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
  const detectedMode: TestMode =
    options?.modeOverride
      ? options.modeOverride
      : /deskriptif|descriptive|intensitas/.test(fileHint)
        ? 'deskriptif'
        : /hedonik|hedonic|kesukaan/.test(fileHint)
          ? 'hedonik'
          : allJoined.includes('intensitas') ||
              allJoined.includes('deskriptif') ||
              (hasMultiLineMsForms && /seberapa|skala\s*:/i.test(attrJoined) && !/hedonik|overall liking|kesukaan/.test(attrJoined))
            ? 'deskriptif'
            : allJoined.includes('hedonik') || allJoined.includes('overall liking') || allJoined.includes('purchase')
              ? 'hedonik'
              : fallbackMode;

  const scale = SCALES[detectedMode];

  // Determine layout
  let layout: 'horizontal' | 'vertical';
  if (requestedLayout === 'horizontal' || requestedLayout === 'vertical') {
    layout = requestedLayout;
  } else {
    layout = !isMsForms && sampleCol !== -1 ? 'vertical' : 'horizontal';
  }

  if (layout === 'vertical' && sampleCol === -1) {
    for (let idx = 0; idx < headers.length; idx++) {
      if ([idCol, dateCol, panelisCol, genderCol, usiaCol, deptCol, prefCol, alasanCol].includes(idx)) continue;
      if (attributeColIndices.includes(idx)) continue;
      if (isDemographicHeader(headers[idx]) === 'ignore') continue;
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
    let autoIdx = 1;
    validRows.forEach((r) => {
      const sampleVal = String(r[sampleCol] ?? '').trim();
      const sIdx = sampleNames.indexOf(sampleVal);
      if (sIdx === -1) return;

      const pName =
        panelisCol !== -1 && String(r[panelisCol] ?? '').trim()
          ? String(r[panelisCol]).trim()
          : `P${String(autoIdx++).padStart(2, '0')}`;

      if (!panelistMap.has(pName)) {
        panelistMap.set(pName, {
          'Nama Panelis': pName,
          'Jenis Kelamin': genderCol !== -1 ? parseCellValue(String(r[genderCol] ?? ''), 'Jenis Kelamin') : '',
          Usia: usiaCol !== -1 ? parseCellValue(String(r[usiaCol] ?? ''), 'Usia') : '',
          Departement: deptCol !== -1 ? parseCellValue(String(r[deptCol] ?? ''), 'Departement') : '',
          PREFERENSI: prefCol !== -1 ? parseCellValue(String(r[prefCol] ?? ''), 'PREFERENSI') : '',
          ALASAN: alasanCol !== -1 ? parseCellValue(String(r[alasanCol] ?? ''), 'ALASAN') : '',
        });
      }

      const targetRow = panelistMap.get(pName)!;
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

  if (isMsForms) {
    // Group repeated MS Forms question blocks sequentially into Sample 1 (A), Sample 2 (B), Sample 3 (C)...
    const keyByQuestionBase = new Map<string, string>();
    const occurrenceCount = new Map<string, number>();

    attributeColIndices.forEach((colIdx) => {
      const rawHeader = headers[colIdx];
      let qNorm = '';
      let parsedKey = '';
      let parsedLabel = '';
      let parsedRawBase = '';
      let parsedScaleLabels: string[] | undefined;

      if (hasMultiLineMsForms && isMsFormsAttributeHeader(rawHeader)) {
        const parsed = parseMsFormsAttributeHeader(rawHeader, detectedMode);
        qNorm = parsed.questionBase.toLowerCase().replace(/\s+/g, ' ').trim();
        parsedKey = parsed.key;
        parsedLabel = parsed.label;
        parsedRawBase = parsed.questionBase;
        parsedScaleLabels = parsed.scaleLabels;
      } else {
        // Short-header MS Forms export (e.g. "Penampilan Potongan Daging Tidak Hancur (Utuh)", "...2", "...3")
        const parsed = parseHorizontalAttributeHeader(rawHeader);
        parsedRawBase = parsed.base;
        qNorm = parsed.base.toLowerCase().replace(/\s+/g, ' ').trim();
        parsedKey = slugifyVarKey(parsed.base);
        parsedLabel =
          parsedKey === 'overall' && /overall\s+liking/i.test(parsed.base)
            ? 'Overall Liking'
            : formatDescriptiveHeaderLabel(parsed.base);
      }

      let key = keyByQuestionBase.get(qNorm);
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

      const occ = (occurrenceCount.get(key) || 0) + 1;
      occurrenceCount.set(key, occ);
      const tag = String(occ);
      if (!sampleTagsOrder.includes(tag)) {
        sampleTagsOrder.push(tag);
      }
      gridMap.set(`${tag}::${key}`, colIdx);
    });
  } else {
    attributeColIndices.forEach((colIdx) => {
      const parsed = parseHorizontalAttributeHeader(headers[colIdx]);
      const key = slugifyVarKey(parsed.base);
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
      } else {
        let slot = 2;
        while (gridMap.has(`${slot}::${key}`)) slot++;
        const altTag = String(slot);
        if (!sampleTagsOrder.includes(altTag)) sampleTagsOrder.push(altTag);
        gridMap.set(`${altTag}::${key}`, colIdx);
      }
    });
  }

  if (sampleTagsOrder.length > 5) {
    warnings.push(`Terdeteksi ${sampleTagsOrder.length} kelompok sampel; WebSPSS memuat 5 sampel pertama.`);
  }
  const usedTags = sampleTagsOrder.slice(0, 5);
  const numSamples = Math.max(1, usedTags.length);

  const initialSampleNames = usedTags.map((tag, i) => {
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

  // Estimate block-to-sample-code mapping from PREFERENSI when headers do not name the codes
  const prefEstimation = estimateSampleNamesFromPreferences(
    validRows,
    prefCol,
    usedTags,
    initialSampleNames,
    activeVariables,
    gridMap
  );
  const sampleNames = prefEstimation.sampleNames;

  // Map per-sample comment columns (by matching sampleTag or positional sequence)
  const sampleCommentMap = new Map<number, number>(); // 0-based sampleIdx -> source colIdx
  if (sampleCommentColIndices.length > 0) {
    const unmatched: number[] = [];
    sampleCommentColIndices.forEach((cIdx) => {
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
      const commentColKey = getSampleCommentCol(sIdx + 1);
      const commentSrcIdx = sampleCommentMap.get(sIdx);
      row[commentColKey] =
        commentSrcIdx !== undefined ? parseCellValue(String(r[commentSrcIdx] ?? ''), commentColKey) : '';
    });

    row['PREFERENSI'] = prefCol !== -1 ? parseCellValue(String(r[prefCol] ?? ''), 'PREFERENSI') : '';
    row['ALASAN'] = alasanCol !== -1 ? parseCellValue(String(r[alasanCol] ?? ''), 'ALASAN') : '';
    return row;
  });

  void getDefaultTargetForSampleCount(numSamples);

  return {
    detectedLayout: 'horizontal',
    numSamples,
    sampleNames,
    activeVariables,
    variableDefs,
    dataRows,
    detectedMode,
    panelDate,
    isMsForms,
    extractedPrefCodes: prefEstimation.extractedPrefCodes,
    sampleMappingEstimated: prefEstimation.sampleMappingEstimated,
    sampleMappingConfidence: prefEstimation.sampleMappingConfidence,
    warnings,
  };
}
