import type {
  DataRow,
  HedonikReportFormat,
  ProjectSnapshot,
  StatisticalMethod,
  TargetConfig,
  TestMode,
  VariableDefs,
} from '../types';
import {
  generateColumns,
  getDefaultTargetForSampleCount,
  getDefaultVarDefsForMode,
} from '../data/presets';

export const MAX_PROJECT_JSON_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PROJECT_ROWS = 5000;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates and sanitizes an untrusted ProjectSnapshot (from JSON file import or localStorage),
 * stripping prototype-pollution keys and guaranteeing valid shapes for all fields.
 */
export function sanitizeProjectSnapshot(
  raw: unknown,
  fallbackProjectName = 'Evaluasi Sensorik R&D'
): ProjectSnapshot | null {
  if (!isPlainRecord(raw)) return null;
  if (
    !Array.isArray(raw.dataRows) ||
    raw.dataRows.length === 0 ||
    !Array.isArray(raw.activeVariables) ||
    raw.activeVariables.length === 0 ||
    !isPlainRecord(raw.variableDefs)
  ) {
    return null;
  }

  const numSamplesRaw = Number(raw.numSamples);
  const k = Number.isFinite(numSamplesRaw)
    ? Math.min(5, Math.max(1, Math.trunc(numSamplesRaw)))
    : 4;
  const mode: TestMode = raw.testMode === 'deskriptif' ? 'deskriptif' : 'hedonik';
  const statisticalMethod: StatisticalMethod =
    raw.statisticalMethod === 'auto_fallback' ? 'auto_fallback' : 'anova_duncan';
  const hedonikReportFormat: HedonikReportFormat =
    raw.hedonikReportFormat === 'panel_komersial' ? 'panel_komersial' : 'standard';

  // Sanitize variableDefs (strip forbidden keys & validate structure)
  const cleanDefs: VariableDefs = {};
  const defaultDefs = getDefaultVarDefsForMode(mode);
  const usedHedonikCols = new Set<string>();

  for (const [key, val] of Object.entries(raw.variableDefs)) {
    if (FORBIDDEN_KEYS.has(key) || !key.trim() || !isPlainRecord(val)) continue;
    const label =
      typeof val.label === 'string' && val.label.trim() ? val.label.trim().slice(0, 120) : key;
    let hedonik =
      typeof val.hedonik === 'string' && val.hedonik.trim()
        ? val.hedonik.trim().slice(0, 120)
        : label.toUpperCase();
    // Ensure unique column base key across variables
    if (usedHedonikCols.has(hedonik)) {
      let suffix = 2;
      while (usedHedonikCols.has(`${hedonik}_${suffix}`)) suffix++;
      hedonik = `${hedonik}_${suffix}`;
    }
    usedHedonikCols.add(hedonik);

    const scaleLabels =
      Array.isArray(val.scaleLabels) &&
      val.scaleLabels.length > 0 &&
      val.scaleLabels.every((s) => typeof s === 'string')
        ? val.scaleLabels.slice(0, 10).map((s) => s.slice(0, 120))
        : undefined;

    cleanDefs[key] = scaleLabels ? { label, hedonik, scaleLabels } : { label, hedonik };
  }

  // Sanitize activeVariables (only non-forbidden unique strings that exist in cleanDefs)
  const cleanActive: string[] = [];
  const seenActive = new Set<string>();
  for (const item of raw.activeVariables) {
    if (typeof item !== 'string') continue;
    const key = item.trim();
    if (!key || FORBIDDEN_KEYS.has(key) || seenActive.has(key)) continue;
    if (!cleanDefs[key]) {
      if (defaultDefs[key]) {
        cleanDefs[key] = { ...defaultDefs[key] };
      } else {
        continue;
      }
    }
    seenActive.add(key);
    cleanActive.push(key);
    if (cleanActive.length >= 60) break;
  }

  if (cleanActive.length === 0) return null;

  // Sanitize sampleNames (trimmed, non-empty, unique)
  const letters = ['A', 'B', 'C', 'D', 'E'];
  const rawNames = Array.isArray(raw.sampleNames) ? raw.sampleNames : [];
  const cleanSampleNames: string[] = [];
  const usedSampleNames = new Set<string>();
  for (let i = 0; i < k; i++) {
    const candidate =
      typeof rawNames[i] === 'string' && rawNames[i].trim()
        ? rawNames[i].trim().slice(0, 80)
        : `Sampel ${letters[i]}`;
    let finalName = candidate;
    if (usedSampleNames.has(finalName.toLowerCase())) {
      let idx = 2;
      while (usedSampleNames.has(`${candidate} (${idx})`.toLowerCase())) idx++;
      finalName = `${candidate} (${idx})`;
    }
    usedSampleNames.add(finalName.toLowerCase());
    cleanSampleNames.push(finalName);
  }

  // Sanitize dataRows (plain objects with primitive cell values only, no prototype keys)
  const cleanRows: DataRow[] = [];
  const limit = Math.min(raw.dataRows.length, MAX_PROJECT_ROWS);
  for (let i = 0; i < limit; i++) {
    const r = raw.dataRows[i];
    if (!isPlainRecord(r)) continue;
    const cleanRow: DataRow = {};
    for (const [col, cell] of Object.entries(r)) {
      if (FORBIDDEN_KEYS.has(col)) continue;
      if (typeof cell === 'number' && Number.isFinite(cell)) {
        cleanRow[col] = cell;
      } else if (typeof cell === 'string') {
        cleanRow[col] = cell.length > 2000 ? cell.slice(0, 2000) : cell;
      } else if (cell === null || cell === undefined) {
        cleanRow[col] = '';
      } else {
        cleanRow[col] = String(cell).slice(0, 2000);
      }
    }
    cleanRows.push(cleanRow);
  }

  if (cleanRows.length === 0) return null;

  // Sanitize targetConfig
  const fallbackTarget = getDefaultTargetForSampleCount(k);
  let cleanTarget: TargetConfig = fallbackTarget;
  if (isPlainRecord(raw.targetConfig)) {
    const tc = raw.targetConfig;
    const numTarget = Number(tc.numericTarget);
    const validNum = Number.isFinite(numTarget) && numTarget >= 1 && numTarget <= 5 ? numTarget : 4.0;
    cleanTarget = {
      enabled: tc.enabled === false ? false : true,
      rawInput:
        typeof tc.rawInput === 'string' ? tc.rawInput.slice(0, 200) : fallbackTarget.rawInput,
      treatments: Array.isArray(tc.treatments)
        ? tc.treatments.filter((t): t is string => typeof t === 'string').slice(0, 10)
        : fallbackTarget.treatments,
      baselines: Array.isArray(tc.baselines)
        ? tc.baselines.filter((b): b is string => typeof b === 'string').slice(0, 10)
        : fallbackTarget.baselines,
      numericTarget: validNum,
      isValid: typeof tc.isValid === 'boolean' ? tc.isValid : true,
    };
  }

  const projectName =
    typeof raw.projectName === 'string' && raw.projectName.trim()
      ? raw.projectName.trim().slice(0, 160)
      : fallbackProjectName;
  const panelDate =
    typeof raw.panelDate === 'string' && raw.panelDate.trim()
      ? raw.panelDate.trim().slice(0, 40)
      : undefined;
  const priceRangeLabel =
    typeof raw.priceRangeLabel === 'string' && raw.priceRangeLabel.trim()
      ? raw.priceRangeLabel.trim().slice(0, 80)
      : undefined;

  return {
    projectName,
    panelDate,
    numSamples: k,
    sampleNames: cleanSampleNames,
    dataColumns: generateColumns(k, cleanActive, cleanDefs),
    dataRows: cleanRows,
    variableDefs: cleanDefs,
    activeVariables: cleanActive,
    testMode: mode,
    statisticalMethod,
    hedonikReportFormat,
    priceRangeLabel,
    targetConfig: cleanTarget,
  };
}
