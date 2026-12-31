import type { DataRow, ScaleConfig, TargetConfig, TestMode, VariableDefs } from '../types';

export const SCALES: Record<TestMode, ScaleConfig> = {
  hedonik: {
    points: 5,
    labels: ['Sangat Tidak Suka', 'Tidak Suka', 'Agak Tidak Suka', 'Agak Suka', 'Sangat Suka'],
    threshold: 4,
    label: 'Tingkat Kesukaan',
    prefix: 'HEDONIK',
    thresholdLabel: 'Suka/Sangat Suka',
    testDescription: 'kesukaan (uji hedonik)',
  },
  deskriptif: {
    points: 5,
    labels: ['Sangat Lemah', 'Lemah', 'Cukup', 'Kuat', 'Sangat Kuat'],
    threshold: 4,
    label: 'Tingkat Intensitas',
    prefix: 'INTENSITAS',
    thresholdLabel: 'Kuat/Sangat Kuat',
    testDescription: 'intensitas (uji deskriptif)',
  },
};

export const DEFAULT_VARIABLE_DEFS: VariableDefs = {
  penampilan: { label: 'Penampilan', hedonik: 'HEDONIK PENAMPILAN' },
  warna: { label: 'Warna', hedonik: 'HEDONIK WARNA' },
  aroma: { label: 'Aroma', hedonik: 'HEDONIK AROMA' },
  tekstur: { label: 'Tekstur', hedonik: 'HEDONIK TEKSTUR' },
  rasa: { label: 'Rasa', hedonik: 'HEDONIK RASA' },
  aftertaste: { label: 'Aftertaste', hedonik: 'HEDONIK AFTER TASTE' },
  overall: { label: 'Overall Liking', hedonik: 'OVERALL LIKING' },
  recommended: { label: 'Recommended', hedonik: 'RECOMMENDED' },
  purchase_intent: { label: 'Purchase Intent', hedonik: 'PURCHASE INTENT' },
};

export const DEFAULT_HEDONIK_VARS = [
  'penampilan',
  'warna',
  'aroma',
  'tekstur',
  'rasa',
  'aftertaste',
  'overall',
  'recommended',
  'purchase_intent',
];

export const DEFAULT_DESKRIPTIF_VARS = [
  'penampilan',
  'warna',
  'aroma',
  'tekstur',
  'rasa',
  'aftertaste',
  'overall',
];

export const HEDONIC_ONLY_VARS = ['recommended', 'purchase_intent'];
export const DEFAULT_TARGET_KEYS = ['overall', 'recommended', 'purchase_intent'];

export const BASE_DEMOGRAPHIC_COLS = ['Nama Panelis', 'Jenis Kelamin', 'Usia', 'Departement'] as const;
export const TRAILING_COLS = ['PREFERENSI', 'ALASAN'] as const;

export const TEXT_COLUMNS = new Set<string>([
  'Nama Panelis',
  'Jenis Kelamin',
  'Departement',
  'PREFERENSI',
  'ALASAN',
]);

export const SAMPLE_COLORS = [
  { hex: '#2563eb', fill: 'rgba(37, 99, 235, 0.16)', border: '#2563eb', badge: 'bg-blue-600 text-white' },
  { hex: '#dc2626', fill: 'rgba(220, 38, 38, 0.16)', border: '#dc2626', badge: 'bg-red-600 text-white' },
  { hex: '#059669', fill: 'rgba(5, 150, 105, 0.16)', border: '#059669', badge: 'bg-emerald-600 text-white' },
  { hex: '#d97706', fill: 'rgba(217, 119, 6, 0.16)', border: '#d97706', badge: 'bg-amber-600 text-white' },
  { hex: '#7c3aed', fill: 'rgba(124, 58, 237, 0.16)', border: '#7c3aed', badge: 'bg-violet-600 text-white' },
];

export function getColLetter(c: number): string {
  if (c < 0) return '';
  let colStr = '';
  let idx = c;
  do {
    colStr = String.fromCharCode(65 + (idx % 26)) + colStr;
    idx = Math.floor(idx / 26) - 1;
  } while (idx >= 0);
  return colStr;
}

export function getCellRef(row: number, col: number): string {
  return `${getColLetter(Math.max(0, col))}${row + 1}`;
}

export function getSampleCommentCol(sampleIndex1Based: number): string {
  return sampleIndex1Based === 1 ? 'KOMENTAR' : `KOMENTAR${sampleIndex1Based}`;
}

export function getSamplePriceCol(sampleIndex1Based: number): string {
  return sampleIndex1Based === 1 ? 'HARGA' : `HARGA${sampleIndex1Based}`;
}

export function getStructuredCommentCol(field: string, sampleIndex1Based: number): string {
  const sf = sampleIndex1Based === 1 ? '' : String(sampleIndex1Based);
  return `__CMT_${field}${sf}`;
}

export function isAuxiliaryRowKey(colName: string): boolean {
  const t = String(colName ?? '').trim();
  return /^HARGA\d*$/i.test(t) || /^__CMT_/i.test(t);
}

export function isSampleCommentCol(colName: string): boolean {
  return /^KOMENTAR\d*$/i.test(String(colName ?? '').trim());
}

export function isTextColumn(colName: string): boolean {
  return TEXT_COLUMNS.has(colName) || isSampleCommentCol(colName) || /^__CMT_/i.test(colName);
}

/**
 * Safely parses user input / clipboard cells without corrupting text columns like PREFERENSI ("102;305") or ALASAN ("manis, gurih").
 */
export function parseCellValue(raw: string, colName: string): string | number {
  const trimmed = String(raw ?? '').trim();
  if (trimmed === '') return '';
  if (isTextColumn(colName)) {
    return trimmed;
  }
  const normalized = trimmed.replace(',', '.');
  if (/^-?\d+(\.\d+)?$/.test(normalized)) {
    const num = Number(normalized);
    return Number.isFinite(num) ? num : trimmed;
  }
  return trimmed;
}

export function getActiveSensoryAttrs(activeVariables: string[]): string[] {
  return activeVariables.filter((v) => !DEFAULT_TARGET_KEYS.includes(v));
}

export function getActiveTargetAttrs(activeVariables: string[]): string[] {
  return activeVariables.filter((v) => DEFAULT_TARGET_KEYS.includes(v));
}

export function getActiveRowAttrsForMatrix(activeVariables: string[]): string[] {
  const sensory = getActiveSensoryAttrs(activeVariables);
  return activeVariables.includes('overall') ? [...sensory, 'overall'] : sensory;
}

export function generateColumns(
  numSamples: number,
  activeVariables: string[],
  variableDefs: VariableDefs
): string[] {
  const cols: string[] = [...BASE_DEMOGRAPHIC_COLS];
  const pb = activeVariables.map((v) => variableDefs[v]?.hedonik || v);
  for (let s = 1; s <= numSamples; s++) {
    const sf = s === 1 ? '' : String(s);
    pb.forEach((p) => cols.push(p + sf));
    cols.push(getSampleCommentCol(s));
  }
  cols.push(...TRAILING_COLS);
  return cols;
}

export function getColumnSampleIndex(
  colIndex: number,
  numSamples: number,
  activeVariablesLength: number
): number {
  const blockWidth = activeVariablesLength + 1; // numeric variables + per-sample KOMENTAR
  if (colIndex < BASE_DEMOGRAPHIC_COLS.length || activeVariablesLength <= 0) return -1;
  const sampleIndex = Math.floor((colIndex - BASE_DEMOGRAPHIC_COLS.length) / blockWidth);
  if (sampleIndex >= numSamples) return -1;
  return sampleIndex;
}

export function isSensoryScoreColumn(
  colName: string,
  colIndex: number,
  numSamples: number,
  activeVariablesLength: number
): boolean {
  return getColumnSampleIndex(colIndex, numSamples, activeVariablesLength) >= 0 && !isTextColumn(colName);
}

export function isInvalidSensoryScore(val: string | number | undefined): boolean {
  if (val === undefined || val === null) return false;
  const str = String(val).trim();
  if (str === '') return false;
  const num = typeof val === 'number' ? val : Number(str.replace(',', '.'));
  if (!Number.isFinite(num)) return true;
  return num < 1 || num > 5;
}

export function inspectSensoryDataQuality(
  dataRows: DataRow[],
  dataColumns: string[],
  numSamples: number,
  activeVariablesLength: number
): {
  validPanelistRows: number;
  invalidCells: Array<{ row: number; col: number; colName: string; value: string }>;
} {
  const sensoryColIndices: number[] = [];
  dataColumns.forEach((col, ci) => {
    if (isSensoryScoreColumn(col, ci, numSamples, activeVariablesLength)) {
      sensoryColIndices.push(ci);
    }
  });

  let validPanelistRows = 0;
  const invalidCells: Array<{ row: number; col: number; colName: string; value: string }> = [];

  dataRows.forEach((row, ri) => {
    let rowHasValidScore = false;
    sensoryColIndices.forEach((ci) => {
      const colName = dataColumns[ci];
      const raw = row[colName];
      if (raw === undefined || raw === null || String(raw).trim() === '') return;
      if (isInvalidSensoryScore(raw)) {
        invalidCells.push({ row: ri, col: ci, colName, value: String(raw) });
      } else {
        rowHasValidScore = true;
      }
    });
    if (rowHasValidScore) validPanelistRows++;
  });

  return { validPanelistRows, invalidCells };
}

const SHORT_COLUMN_MAP: Record<string, string> = {
  'jenis kelamin': 'Gender',
  departement: 'Dept',
  preferensi: 'Preferensi',
  alasan: 'Alasan',
  komentar: 'Komentar',
  'overall liking': 'Overall',
  'overall intensity': 'Overall',
  recommended: 'Recom.',
  'purchase intent': 'Purchase',
  'after taste': 'Aftertaste',
};

/**
 * Produces a concise, readable column header label for the spreadsheet UI
 * by stripping redundant mode prefixes ("HEDONIK ", "INTENSITAS ") and sample suffixes,
 * without altering the underlying data key used for SPSS stats and Excel export.
 */
export function formatCompactColumnHeader(
  colName: string,
  colIndex: number,
  numSamples: number,
  activeVariables: string[],
  variableDefs: VariableDefs
): string {
  if (isSampleCommentCol(colName)) return 'Komentar';
  const lower = colName.trim().toLowerCase();
  if (SHORT_COLUMN_MAP[lower]) return SHORT_COLUMN_MAP[lower];

  const sIdx = getColumnSampleIndex(colIndex, numSamples, activeVariables.length);
  if (sIdx >= 0 && activeVariables.length > 0) {
    const blockWidth = activeVariables.length + 1;
    const varIdx = (colIndex - BASE_DEMOGRAPHIC_COLS.length) % blockWidth;
    if (varIdx >= activeVariables.length) return 'Komentar';
    const varKey = activeVariables[varIdx];
    const baseLabel = (variableDefs[varKey]?.label || colName).trim();

    let cleaned = baseLabel
      .replace(/^(?:(?:HEDONIK|INTENSITAS|TINGKAT|SKOR|NILAI|UJI)\s+)+/i, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleaned) cleaned = baseLabel;

    const cleanedLower = cleaned.toLowerCase();
    if (SHORT_COLUMN_MAP[cleanedLower]) return SHORT_COLUMN_MAP[cleanedLower];

    // Normalize ALL-CAPS custom names into readable Title Case
    if (cleaned.length > 3 && cleaned === cleaned.toUpperCase()) {
      cleaned = cleaned
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
    }
    return cleaned;
  }

  return colName;
}

export function getParamColumns(
  sampleIndex1Based: number,
  activeVariables: string[],
  variableDefs: VariableDefs
): Record<string, string> {
  const sf = sampleIndex1Based === 1 ? '' : String(sampleIndex1Based);
  const obj: Record<string, string> = {};
  activeVariables.forEach((k) => {
    const base = variableDefs[k]?.hedonik || k;
    obj[k] = base + sf;
  });
  return obj;
}

export function getSampleData(
  sampleIndex1Based: number,
  dataRows: DataRow[],
  activeVariables: string[],
  variableDefs: VariableDefs
): Record<string, number>[] {
  const cols = getParamColumns(sampleIndex1Based, activeVariables, variableDefs);
  return dataRows.map((r) => {
    const obj: Record<string, number> = {};
    activeVariables.forEach((k) => {
      const val = r[cols[k]];
      if (val !== undefined && val !== null && val !== '') {
        const parsed = typeof val === 'number' ? val : Number(String(val).replace(',', '.'));
        obj[k] = Number.isFinite(parsed) ? parsed : 0;
      } else {
        obj[k] = 0;
      }
    });
    return obj;
  });
}

export function getDefaultTargetForSampleCount(k: number): TargetConfig {
  if (k === 1) {
    return {
      enabled: true,
      rawInput: '4.0',
      treatments: [],
      baselines: [],
      numericTarget: 4.0,
      isValid: true,
    };
  }
  if (k === 2) {
    return {
      enabled: true,
      rawInput: 'B >= A',
      treatments: ['B'],
      baselines: ['A'],
      numericTarget: 4.0,
      isValid: true,
    };
  }
  return {
    enabled: true,
    rawInput: 'B, C >= A',
    treatments: ['B', 'C'],
    baselines: ['A'],
    numericTarget: 4.0,
    isValid: true,
  };
}

/**
 * Updates PREFERENSI tokens whenever sampleNames change so preference rankings never break after rename or blind-coding.
 */
export function remapPreferencesOnRename(
  rows: DataRow[],
  oldNames: string[],
  newNames: string[]
): DataRow[] {
  const mapUpper = new Map<string, string>();
  oldNames.forEach((oldName, idx) => {
    if (idx < newNames.length && oldName && newNames[idx]) {
      mapUpper.set(oldName.trim().toUpperCase(), newNames[idx]);
      mapUpper.set(oldName.trim().toUpperCase().replace(/^KODE\s+/i, ''), newNames[idx]);
    }
  });

  return rows.map((row) => {
    const rawPref = String(row['PREFERENSI'] ?? '').trim();
    if (!rawPref) return row;
    const sep = rawPref.includes(';') ? ';' : rawPref.includes('>') ? '>' : ',';
    const tokens = rawPref
      .split(/[;,>]/)
      .map((t) => t.trim())
      .filter(Boolean);
    const updated = tokens.map((token) => {
      const key = token.toUpperCase();
      return mapUpper.get(key) ?? mapUpper.get(key.replace(/^KODE\s+/i, '')) ?? token;
    });
    return {
      ...row,
      PREFERENSI: updated.join(sep),
    };
  });
}

export function getDefaultVarDefsForMode(mode: TestMode): VariableDefs {
  const scale = SCALES[mode];
  const copy: VariableDefs = JSON.parse(JSON.stringify(DEFAULT_VARIABLE_DEFS));
  Object.keys(copy).forEach((key) => {
    if (key === 'overall') {
      copy[key].label = mode === 'hedonik' ? 'Overall Liking' : 'Overall Intensity';
      copy[key].hedonik = mode === 'hedonik' ? 'OVERALL LIKING' : 'OVERALL INTENSITY';
    } else if (!HEDONIC_ONLY_VARS.includes(key)) {
      copy[key].hedonik = `${scale.prefix} ${copy[key].label.toUpperCase()}`;
    }
  });
  return copy;
}

type RawSampleRowTuple = [string, number, number, string, number[][]];

const SAMPLE_PRESETS_HEDONIK: Record<number, RawSampleRowTuple[]> = {
  1: [
    ['P01', 2, 1, 'PR', [[4, 4, 4, 4, 4, 4, 4, 5, 4]]],
    ['P02', 1, 2, 'RND', [[4, 3, 4, 4, 4, 4, 4, 4, 4]]],
    ['P03', 2, 1, 'QA', [[5, 4, 5, 4, 5, 4, 5, 5, 5]]],
    ['P04', 1, 2, 'PR', [[4, 3, 5, 4, 4, 4, 4, 4, 4]]],
    ['P05', 2, 2, 'QA', [[4, 4, 4, 4, 5, 4, 4, 4, 4]]],
    ['P06', 1, 1, 'RND', [[5, 4, 4, 5, 4, 4, 5, 4, 5]]],
  ],
  2: [
    ['P01', 2, 1, 'PR', [[4, 4, 4, 4, 4, 4, 4, 5, 4], [2, 4, 4, 2, 4, 4, 4, 3, 3]]],
    ['P02', 1, 2, 'RND', [[4, 2, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 2, 4, 4, 4, 4, 4]]],
    ['P03', 2, 1, 'QA', [[5, 4, 5, 4, 5, 4, 5, 5, 5], [4, 4, 4, 2, 5, 4, 4, 3, 3]]],
    ['P04', 1, 2, 'PR', [[4, 2, 5, 4, 4, 4, 4, 4, 4], [5, 5, 5, 4, 5, 5, 5, 5, 5]]],
    ['P05', 2, 2, 'QA', [[4, 4, 4, 4, 5, 4, 4, 4, 4], [4, 4, 4, 2, 4, 4, 2, 2, 2]]],
  ],
  3: [
    ['P01', 2, 1, 'PR', [[4, 4, 4, 4, 4, 4, 4, 5, 4], [3, 4, 3, 2, 3, 3, 3, 2, 2], [5, 5, 5, 5, 5, 5, 5, 5, 5]]],
    ['P02', 1, 2, 'RND', [[4, 2, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 2, 4, 4, 4, 3, 3], [4, 4, 4, 4, 4, 4, 4, 4, 4]]],
    ['P03', 2, 1, 'QA', [[5, 4, 5, 4, 5, 4, 5, 5, 5], [4, 4, 4, 2, 5, 4, 4, 3, 3], [4, 5, 5, 4, 5, 5, 5, 5, 5]]],
    ['P04', 1, 2, 'PR', [[4, 2, 5, 4, 4, 4, 4, 4, 4], [5, 5, 5, 4, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 4, 4, 4]]],
    ['P05', 2, 2, 'QA', [[4, 4, 4, 4, 5, 4, 4, 4, 4], [4, 4, 4, 2, 4, 4, 2, 2, 2], [5, 5, 5, 5, 5, 5, 5, 5, 5]]],
  ],
  4: [
    ['P01', 2, 1, 'PR', [[4, 4, 4, 4, 4, 4, 4, 5, 4], [2, 4, 4, 2, 4, 4, 4, 3, 3], [5, 5, 5, 5, 5, 5, 5, 5, 5], [3, 3, 3, 3, 3, 3, 3, 3, 2]]],
    ['P02', 1, 2, 'RND', [[4, 2, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 2, 4, 4, 4, 3, 3], [4, 4, 4, 4, 4, 4, 4, 4, 4], [3, 3, 3, 3, 3, 3, 3, 2, 2]]],
    ['P03', 2, 1, 'QA', [[5, 4, 5, 4, 5, 4, 5, 5, 5], [4, 4, 4, 2, 5, 4, 4, 3, 3], [4, 5, 5, 4, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 4, 4, 4]]],
    ['P04', 1, 2, 'PR', [[4, 2, 5, 4, 4, 4, 4, 4, 4], [5, 5, 5, 4, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 5, 5, 5, 5, 5, 5]]],
    ['P05', 2, 2, 'QA', [[4, 4, 4, 4, 5, 4, 4, 4, 4], [4, 4, 4, 2, 4, 4, 2, 2, 2], [5, 5, 5, 5, 5, 5, 5, 5, 5], [4, 4, 3, 4, 3, 3, 3, 3, 2]]],
  ],
  5: [
    ['P01', 2, 1, 'PR', [[4, 4, 4, 4, 4, 4, 4, 5, 4], [2, 4, 4, 2, 4, 4, 4, 3, 3], [5, 5, 5, 5, 5, 5, 5, 5, 5], [3, 3, 3, 3, 3, 3, 3, 3, 2], [4, 4, 4, 4, 5, 4, 4, 4, 4]]],
    ['P02', 1, 2, 'RND', [[4, 2, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 2, 4, 4, 4, 3, 3], [4, 4, 4, 4, 4, 4, 4, 4, 4], [3, 3, 3, 3, 3, 3, 3, 2, 2], [4, 3, 4, 4, 4, 4, 4, 4, 3]]],
    ['P03', 2, 1, 'QA', [[5, 4, 5, 4, 5, 4, 5, 5, 5], [4, 4, 4, 2, 5, 4, 4, 3, 3], [4, 5, 5, 4, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 4, 4, 4], [5, 5, 4, 4, 5, 5, 4, 4, 4]]],
    ['P04', 1, 2, 'PR', [[4, 2, 5, 4, 4, 4, 4, 4, 4], [5, 5, 5, 4, 5, 5, 5, 5, 5], [4, 4, 4, 4, 4, 4, 4, 4, 4], [5, 5, 5, 5, 5, 5, 5, 5, 5], [3, 4, 4, 4, 4, 4, 4, 4, 3]]],
    ['P05', 2, 2, 'QA', [[4, 4, 4, 4, 5, 4, 4, 4, 4], [4, 4, 4, 2, 4, 4, 2, 2, 2], [5, 5, 5, 5, 5, 5, 5, 5, 5], [4, 4, 3, 4, 3, 3, 3, 3, 2], [5, 4, 4, 4, 4, 4, 4, 4, 4]]],
  ],
};

export function buildPresetData(
  k: number,
  mode: TestMode,
  activeVariables: string[],
  variableDefs: VariableDefs
): { sampleNames: string[]; dataRows: DataRow[]; targetConfig: TargetConfig } {
  const clampedK = Math.min(5, Math.max(1, k));
  const sampleNames = ['A', 'B', 'C', 'D', 'E'].slice(0, clampedK).map((l) => `Sampel ${l}`);
  const pb = activeVariables.map((v) => variableDefs[v]?.hedonik || v);
  const rawTuples = SAMPLE_PRESETS_HEDONIK[clampedK] || SAMPLE_PRESETS_HEDONIK[4];

  const dataRows: DataRow[] = rawTuples.map(([name, gender, age, dept, scores]) => {
    const row: DataRow = {
      'Nama Panelis': name,
      'Jenis Kelamin': gender,
      Usia: age,
      Departement: dept,
    };

    const sampleScores = scores.map((s, i) => ({
      sample: sampleNames[i] || getColLetter(i),
      score: s.slice(0, Math.min(7, activeVariables.length)).reduce((a, b) => a + b, 0),
    }));
    sampleScores.sort((a, b) => b.score - a.score);

    scores.forEach((s, i) => {
      const sf = i === 0 ? '' : String(i + 1);
      pb.forEach((p, pi) => {
        const val = s[pi];
        row[p + sf] = val !== undefined ? val : (mode === 'hedonik' ? 4 : 3);
      });
      row[getSampleCommentCol(i + 1)] = '';
    });

    row['PREFERENSI'] = clampedK > 1 ? sampleScores.map((s) => s.sample).join(';') : sampleNames[0];
    row['ALASAN'] = '';
    return row;
  });

  return {
    sampleNames,
    dataRows,
    targetConfig: getDefaultTargetForSampleCount(clampedK),
  };
}
