import type { AnalysisResults, DataRow, JointT2BSampleTable, PricePerceptionSampleResult } from '../types';
import { getParamColumns, getSampleCommentCol, getStructuredCommentCol } from '../data/presets';
import { fmtId, fmtPctId } from './narrativeEngine';

export const SOMERS_STRENGTH_LEGEND: Array<{ range: string; category: string }> = [
  { range: '0,00 - 0,19', category: 'Sangat Lemah' },
  { range: '0,20 - 0,39', category: 'Lemah' },
  { range: '0,40 - 0,59', category: 'Sedang' },
  { range: '0,60 - 0,79', category: 'Kuat' },
  { range: '0,80 - 1,00', category: 'Sangat Kuat' },
  { range: 'Positif', category: 'Berbanding lurus (Semakin tinggi ... semakin tinggi ...)' },
  { range: 'Negatif', category: 'Berbanding terbalik (Semakin tinggi ... semakin rendah ...)' },
];

export function classifySomersStrength(value: number): {
  label: string;
  tier: 'sangat_lemah' | 'lemah' | 'sedang' | 'kuat' | 'sangat_kuat';
} {
  const absRounded = Math.round(Math.abs(value) * 100) / 100;
  if (absRounded < 0.2) return { label: 'sangat lemah', tier: 'sangat_lemah' };
  if (absRounded < 0.4) return { label: 'lemah', tier: 'lemah' };
  if (absRounded < 0.6) return { label: 'sedang', tier: 'sedang' };
  if (absRounded < 0.8) return { label: 'kuat', tier: 'kuat' };
  return { label: 'sangat kuat', tier: 'sangat_kuat' };
}

export function formatSomersCellText(val: number | null, pVal: number | null): {
  text: string;
  value: number | null;
  pValue: number | null;
  isSig: boolean;
  isDash: boolean;
} {
  if (val === null || pVal === null || !Number.isFinite(val) || !Number.isFinite(pVal)) {
    return { text: '–', value: null, pValue: null, isSig: false, isDash: true };
  }
  const isSig = pVal < 0.05;
  return {
    text: `${fmtId(val, 2)} ${isSig ? '*' : 'ns'}`,
    value: val,
    pValue: pVal,
    isSig,
    isDash: false,
  };
}

const NOISE_COMMENT_RE =
  /^(?:-+|–+|—+|\.+|tidak\s*ada|tdk\s*ada|ga\s*ada|gak\s*ada|gk\s*ada|blm\s*ada|belum\s*ada|none|n\/a|ok|oke|okee|sudah\s*ok(?:e|ee)?|sdh\s*ok(?:e)?|cukup|baik|bagus|biasa\s*saja|standar|standard|sesuai|semua|semuanya|semua\s*suka|over\s*all\s*ok(?:e)?|overall\s*ok(?:e)?|\d)$/i;

function normalizeCommentSnippet(raw: string): string {
  const cleaned = raw
    .replace(/\r?\n/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[-•*\s]+/, '')
    .replace(/[;,\s]+$/, '')
    .trim();
  if (!cleaned) return '';
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function isSubstantiveComment(raw: string): boolean {
  const t = raw.trim();
  if (t.length < 4) return false;
  if (NOISE_COMMENT_RE.test(t)) return false;
  return true;
}

/**
 * Deterministically picks up to `maxItems` representative, deduplicated comment bullets
 * prioritizing richer descriptive phrases over 1-word generic replies.
 */
function pickRepresentativeComments(rawComments: string[], maxItems = 3): string[] {
  const seen = new Set<string>();
  const cleaned: Array<{ text: string; score: number }> = [];

  rawComments.forEach((raw) => {
    const norm = normalizeCommentSnippet(raw);
    if (!isSubstantiveComment(norm)) return;
    const dedupKey = norm.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!dedupKey || seen.has(dedupKey)) return;
    seen.add(dedupKey);
    const wordCount = dedupKey.split(/\s+/).length;
    // Prefer informative sentences (4..24 words) without huge rambling paragraphs
    const score =
      wordCount >= 4 && wordCount <= 22
        ? 100 + Math.min(20, wordCount)
        : wordCount > 22
          ? 85
          : 40 + wordCount * 5;
    const trimmed = norm.length > 160 ? `${norm.slice(0, 157).trim()}...` : norm;
    cleaned.push({ text: trimmed.endsWith('.') ? trimmed : `${trimmed}.`, score });
  });

  cleaned.sort((a, b) => b.score - a.score);
  return cleaned.slice(0, maxItems).map((c) => c.text);
}

function joinIndonesianList(items: string[]): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} dan ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, dan ${items[items.length - 1]}`;
}

function targetDisplayIndonesian(targetKey: string, fallbackLabel: string): string {
  if (targetKey === 'overall') return 'kesukaan keseluruhan';
  if (targetKey === 'recommended') return 'rekomendasi';
  if (targetKey === 'purchase_intent') return 'minat beli';
  return fallbackLabel.toLowerCase();
}

function targetShortHeader(targetKey: string, fallbackLabel: string): string {
  if (targetKey === 'overall') return 'Overall Liking';
  if (targetKey === 'recommended') return 'Recommend';
  if (targetKey === 'purchase_intent') return 'Purchase Intent';
  return fallbackLabel;
}

export interface KeteranganAttributeBlock {
  attrKey: string;
  attrLabel: string;
  likePct: number;
  dislikePct: number;
  likeCount: number;
  dislikeCount: number;
  validN: number;
  likeBullets: string[];
  dislikeBullets: string[];
  lowScoreBullets: string[];
}

export interface KeteranganSampleBlock {
  sampleIdx: number;
  sampleName: string;
  attributes: KeteranganAttributeBlock[];
  overallMostLiked: string[];
  overallDisliked: string[];
  lowScoreReasons: string[];
  improvementSuggestions: string[];
}

export interface KesimpulanT2BAttrSection {
  attrKey: string;
  attrLabel: string;
  items: Array<{
    letter: string;
    sampleIdx: number;
    sampleName: string;
    text: string;
    allPass: boolean;
  }>;
}

export interface SomersSampleRow {
  attrKey: string;
  attrLabel: string;
  cells: Record<
    string,
    {
      text: string;
      value: number | null;
      pValue: number | null;
      isSig: boolean;
      isDash: boolean;
    }
  >;
  conclusion: string;
}

export interface SomersSampleTable {
  sampleIdx: number;
  sampleName: string;
  targetAttrs: Array<{ key: string; label: string }>;
  rows: SomersSampleRow[];
  mainDriverKeys: string[];
  mainDriverLabels: string[];
  driverRangeText: string;
}

export interface ExecutiveSummaryData {
  point1Overall: string;
  point2T2BHighlights: Array<{ letter: string; sampleName: string; text: string }>;
  point3SomersDrivers: Array<{ letter: string; sampleName: string; text: string }>;
  point4LowScoreReasons: Array<{ letter: string; sampleName: string; text: string }>;
  point5Improvements: Array<{ letter: string; sampleName: string; text: string }>;
}

export interface PriceNarrativeItem {
  letter: string;
  sampleIdx: number;
  sampleName: string;
  text: string;
}

export interface PanelAcceptanceSummaryRow {
  sampleIdx: number;
  sampleName: string;
  overallT2B: number;
  recommendT2B: number | null;
  purchaseT2B: number | null;
  allTargetsPass: boolean;
  statusLabel: string;
  statusTone: 'pass' | 'warn' | 'fail';
  mainDrivers: string;
  priorityImprovement: string;
  rankLabel: string;
}

export interface HedonikPanelReportData {
  acceptanceThreshold: number;
  t2bTables: JointT2BSampleTable[];
  keteranganBySample: KeteranganSampleBlock[];
  kesimpulanT2B: KesimpulanT2BAttrSection[];
  somersTables: SomersSampleTable[];
  executiveSummary: ExecutiveSummaryData;
  rankingConclusions: Array<{ rank: number; sampleIdx: number; sampleName: string; score: number; text: string }>;
  priceConclusions: PriceNarrativeItem[];
  acceptanceSummaryRows: PanelAcceptanceSummaryRow[];
  actionPlan: Array<{ label: string; text: string }>;
}

function getNumericScore(row: DataRow, colName: string): number {
  const raw = row[colName];
  if (raw === undefined || raw === null || raw === '') return 0;
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
  return Number.isFinite(num) ? num : 0;
}

function buildSomersRowConclusion(
  attrKey: string,
  attrLabel: string,
  targetAttrs: Array<{ key: string; label: string }>,
  rowCells: SomersSampleRow['cells']
): string {
  const attrName = attrKey === 'overall' ? 'kesukaan keseluruhan' : attrLabel.toLowerCase();
  const validEntries = targetAttrs
    .map((t) => ({
      key: t.key,
      targetLabel: targetDisplayIndonesian(t.key, t.label),
      cell: rowCells[t.key],
    }))
    .filter((e) => e.cell && !e.cell.isDash && e.cell.value !== null);

  if (validEntries.length === 0) {
    return `Korelasi ${attrName} tidak dapat dihitung karena data belum mencukupi.`;
  }

  const allSig = validEntries.every((e) => e.cell.isSig);
  const noneSig = validEntries.every((e) => !e.cell.isSig);

  const buildStrengthClauses = (entries: typeof validEntries): string => {
    const groups = new Map<string, string[]>();
    entries.forEach((e) => {
      const st = classifySomersStrength(e.cell.value!).label;
      const list = groups.get(st) || [];
      list.push(e.targetLabel);
      groups.set(st, list);
    });
    const order = ['sangat kuat', 'kuat', 'sedang', 'lemah', 'sangat lemah'];
    const parts: string[] = [];
    order.forEach((st) => {
      const targets = groups.get(st);
      if (targets && targets.length > 0) {
        parts.push(`terhadap ${joinIndonesianList(targets)} ${st}`);
      }
    });
    return parts.length <= 1 ? parts[0] || '' : `${parts[0]}, serta ${parts.slice(1).join(', serta ')}`;
  };

  if (allSig || noneSig) {
    const clause = buildStrengthClauses(validEntries);
    return `Korelasi ${attrName} ${clause}. Korelasi ${allSig ? 'signifikan' : 'tidak signifikan'}.`;
  }

  const sigEntries = validEntries.filter((e) => e.cell.isSig);
  const nsEntries = validEntries.filter((e) => !e.cell.isSig);
  const sigClause = buildStrengthClauses(sigEntries);
  const nsClause = buildStrengthClauses(nsEntries);
  return `Korelasi ${attrName} ${sigClause}, korelasi signifikan. Sedangkan ${nsClause}, korelasi tidak signifikan.`;
}

function buildPriceNarrativeForSample(
  sample: PricePerceptionSampleResult,
  letter: string
): PriceNarrativeItem {
  if (sample.total === 0) {
    return {
      letter,
      sampleIdx: sample.sampleIdx,
      sampleName: sample.sampleName,
      text: 'Data persepsi harga untuk sampel ini tidak tersedia pada lembar impor.',
    };
  }
  const [c1, c2, c3, c4, c5] = sample.counts;
  const [p1, p2, p3, p4, p5] = sample.pcts.map((v) => Math.round(v));
  const favPct = Math.round(sample.favorablePct);
  const expPct = Math.round(sample.expensivePct);

  const favBreakdown: string[] = [];
  if (c4 > 0) favBreakdown.push(`${p4}% murah`);
  if (c3 > 0) favBreakdown.push(`${p3}% cukup murah`);
  if (c5 > 0) favBreakdown.push(`${p5}% sangat murah`);

  const expBreakdown: string[] = [];
  if (c2 > 0) expBreakdown.push(`${p2}% mahal`);
  if (c1 > 0) expBreakdown.push(`${p1}% sangat mahal`);

  let sentence = `Sebanyak ${favPct}% panelis menilai harga murah hingga cukup murah`;
  if (favBreakdown.length > 0) {
    sentence += ` (${joinIndonesianList(favBreakdown)})`;
  }
  if (sample.expensiveCount > 0) {
    sentence += `, sedangkan ${expPct}% menilai ${joinIndonesianList(expBreakdown)}.`;
  } else {
    sentence += '.';
  }

  const zeroNotes: string[] = [];
  if (c5 === 0) zeroNotes.push('sangat murah');
  if (c2 === 0) zeroNotes.push('mahal');
  if (c1 === 0) zeroNotes.push('sangat mahal');
  if (zeroNotes.length > 0) {
    sentence += ` Tidak ada panelis yang menilai ${zeroNotes.join(' maupun ')}.`;
  }

  if (sample.expensiveCount === 0) {
    sentence += ' Dengan demikian, harga dinilai sesuai dan cenderung murah oleh seluruh panelis.';
  } else if (favPct >= 75) {
    sentence += ` Dengan demikian, harga dinilai sesuai dan cenderung murah oleh mayoritas panelis, meskipun terdapat ${sample.expensiveCount} panelis yang menilai mahal.`;
  } else {
    sentence += ` Dengan demikian, persepsi harga masih perlu ditinjau ulang karena ${expPct}% panelis menilai harga relatif mahal.`;
  }

  return {
    letter,
    sampleIdx: sample.sampleIdx,
    sampleName: sample.sampleName,
    text: sentence,
  };
}

/**
 * Pure, deterministic builder for the Commercial New-Menu Hedonic Panel Summary Report
 * (matching Summary Panel 354: Joint T2B >= 75%, Keterangan Tabel 1, Kesimpulan T2B,
 * Somers' d Symmetric + Kategori Hubungan, 5-point Executive Summary, Borda Ranking, and optional Persepsi Harga).
 * Used identically across Summary Excel, LHP Word (.docx), and on-screen SummaryViewer.tsx.
 */
export function buildHedonikPanelReport(
  results: AnalysisResults,
  dataRows: DataRow[]
): HedonikPanelReportData {
  const threshold = results.t2bAcceptanceThreshold || 75;
  const k = results.numSamples;
  const letters = ['a', 'b', 'c', 'd', 'e'];

  // 1. Keterangan Tabel 1 (per sample × per attribute + overall + lowScoreReasons + improvements)
  const keteranganBySample: KeteranganSampleBlock[] = [];

  for (let si = 0; si < k; si++) {
    const sIdx1 = si + 1;
    const sampleName = results.sampleNames[si] || `Sampel ${si + 1}`;
    const t2bTable = results.t2bTables[si];
    const paramCols = getParamColumns(sIdx1, results.activeVariables, results.variableDefs);
    const generalCommentCol = getSampleCommentCol(sIdx1);

    const attributes: KeteranganAttributeBlock[] = [];
    const lowScorePool: string[] = [];

    if (t2bTable) {
      t2bTable.rows
        .filter((r) => r.sensoryKey !== 'overall')
        .forEach((row) => {
          const scoreCol = paramCols[row.sensoryKey];
          const cmtCol = getStructuredCommentCol(row.sensoryKey, sIdx1);

          const posRaw: string[] = [];
          const dislikeRaw: string[] = [];
          const lowRaw: string[] = [];

          dataRows.forEach((dr) => {
            const score = scoreCol ? getNumericScore(dr, scoreCol) : 0;
            const cmt = String(dr[cmtCol] ?? '').trim();
            if (!cmt) return;
            if (score >= results.scale.threshold) {
              posRaw.push(cmt);
            } else if (score > 0 && score <= 2) {
              dislikeRaw.push(cmt);
              lowRaw.push(cmt);
            } else if (score === 3) {
              lowRaw.push(cmt);
            }
          });

          const likeBullets = pickRepresentativeComments(posRaw, 3);
          const dislikeBullets =
            row.dislikeCount > 0
              ? pickRepresentativeComments(dislikeRaw.length > 0 ? dislikeRaw : lowRaw, 2)
              : [];
          const lowScoreBullets = pickRepresentativeComments(lowRaw, 2);
          lowScorePool.push(...lowScoreBullets);

          attributes.push({
            attrKey: row.sensoryKey,
            attrLabel: row.sensoryLabel,
            likePct: Math.round(row.marginalPct),
            dislikePct: Math.round(row.dislikePct),
            likeCount: row.marginalCount,
            dislikeCount: row.dislikeCount,
            validN: row.marginalValidN,
            likeBullets,
            dislikeBullets,
            lowScoreBullets,
          });
        });
    }

    const palingRaw = dataRows.map((dr) => String(dr[getStructuredCommentCol('paling_disukai', sIdx1)] ?? ''));
    const kurangRaw = dataRows.map((dr) => String(dr[getStructuredCommentCol('kurang_disukai', sIdx1)] ?? ''));
    const alasanRendahRaw = dataRows.map((dr) => String(dr[getStructuredCommentCol('alasan_rendah', sIdx1)] ?? ''));
    const perbaikanRaw = dataRows.map((dr) => String(dr[getStructuredCommentCol('perbaikan', sIdx1)] ?? ''));
    const fallbackGeneral = dataRows.map((dr) => String(dr[generalCommentCol] ?? ''));

    const overallMostLiked = pickRepresentativeComments(
      palingRaw.some(isSubstantiveComment) ? palingRaw : fallbackGeneral,
      4
    );
    const overallDisliked = pickRepresentativeComments(kurangRaw, 4);
    const lowScoreReasons = pickRepresentativeComments(
      alasanRendahRaw.some(isSubstantiveComment) ? [...alasanRendahRaw, ...kurangRaw] : [...lowScorePool, ...kurangRaw],
      4
    );
    const improvementSuggestions = pickRepresentativeComments(
      perbaikanRaw.some(isSubstantiveComment) ? perbaikanRaw : kurangRaw,
      4
    );

    keteranganBySample.push({
      sampleIdx: si,
      sampleName,
      attributes,
      overallMostLiked,
      overallDisliked,
      lowScoreReasons,
      improvementSuggestions,
    });
  }

  // 2. Kesimpulan T2B (grouped by attribute across all samples)
  const kesimpulanT2B: KesimpulanT2BAttrSection[] = [];
  const firstT2b = results.t2bTables[0];
  if (firstT2b) {
    firstT2b.rows.forEach((baseRow) => {
      const items: KesimpulanT2BAttrSection['items'] = [];

      results.t2bTables.forEach((tbl, si) => {
        const row = tbl.rows.find((r) => r.sensoryKey === baseRow.sensoryKey);
        if (!row) return;
        const targetReadings = tbl.targetAttrs.map((t) => {
          const pct = row.jointByTarget[t.key]?.pct ?? 0;
          return {
            key: t.key,
            shortLabel: targetShortHeader(t.key, t.label).toLowerCase(),
            pct,
            pass: pct >= threshold - 1e-9,
          };
        });

        const scoreStr = targetReadings
          .map((tr) => `${fmtPctId(tr.pct, 1)} (${tr.shortLabel})`)
          .join(', ');
        const passed = targetReadings.filter((tr) => tr.pass);
        const failed = targetReadings.filter((tr) => !tr.pass);
        const allPass = failed.length === 0;

        let statusSentence = '';
        if (baseRow.sensoryKey === 'overall') {
          if (allPass) {
            statusSentence = `Seluruh parameter telah mencapai target acceptance level ≥${threshold}%, sehingga secara umum produk telah mencapai tingkat penerimaan yang diharapkan.`;
          } else if (passed.length > 0) {
            statusSentence = `Nilai ${joinIndonesianList(passed.map((p) => p.shortLabel))} ≥${threshold}%, namun ${joinIndonesianList(failed.map((f) => f.shortLabel))} <${threshold}%, sehingga secara umum produk belum sepenuhnya mencapai tingkat penerimaan yang diharapkan.`;
          } else {
            statusSentence = `Seluruh parameter masih <${threshold}% (di bawah acceptance level), sehingga produk perlu perbaikan menyeluruh agar mencapai tingkat penerimaan yang diharapkan.`;
          }
        } else {
          if (allPass) {
            statusSentence = `Seluruh nilai ≥${threshold}% (mencapai acceptance level).`;
          } else if (passed.length > 0) {
            statusSentence = `Nilai ${joinIndonesianList(passed.map((p) => p.shortLabel))} ≥${threshold}%, namun ${joinIndonesianList(failed.map((f) => f.shortLabel))} <${threshold}%.`;
          } else {
            statusSentence = `Seluruh nilai <${threshold}% (di bawah acceptance level).`;
          }

          const ketAttr = keteranganBySample[si]?.attributes.find((a) => a.attrKey === baseRow.sensoryKey);
          if (ketAttr) {
            if (ketAttr.likeBullets.length > 0) {
              const posJoined = ketAttr.likeBullets
                .slice(0, 2)
                .map((b) => b.replace(/\.$/, ''))
                .join('; ');
              statusSentence += ` Panelis menyukai atribut ini (${ketAttr.likePct}%): ${posJoined}.`;
            }
            if (ketAttr.dislikePct === 0) {
              statusSentence += ` Tidak ada panelis yang menyatakan ketidaksukaan pada atribut ${baseRow.sensoryLabel.toLowerCase()}.`;
            } else if (ketAttr.dislikeBullets.length > 0) {
              const negJoined = ketAttr.dislikeBullets
                .slice(0, 2)
                .map((b) => b.replace(/\.$/, ''))
                .join('; ');
              statusSentence += ` Namun ${ketAttr.dislikePct}% panelis kurang menyukai karena: ${negJoined}.`;
            } else {
              statusSentence += ` Sebanyak ${ketAttr.dislikePct}% panelis menyatakan tidak menyukai atribut ini.`;
            }
          }
        }

        items.push({
          letter: letters[si] || String(si + 1),
          sampleIdx: si,
          sampleName: tbl.sampleName,
          text: `${tbl.sampleName} memiliki nilai ${scoreStr}. ${statusSentence}`,
          allPass,
        });
      });

      kesimpulanT2B.push({
        attrKey: baseRow.sensoryKey,
        attrLabel: baseRow.sensoryKey === 'overall' ? 'Overall' : baseRow.sensoryLabel,
        items,
      });
    });
  }

  // 3. Somers' d Symmetric Tables (Tabel 2)
  const somersTables: SomersSampleTable[] = [];
  if (results.somersOverall && results.somersPerSample.length > 0) {
    const rowAttrs = results.somersOverall.rowAttrs;
    const targetAttrs = results.somersOverall.targetAttrs.map((t) => ({
      key: t.key,
      label: targetShortHeader(t.key, t.label),
    }));

    results.somersPerSample.forEach((sp) => {
      const rows: SomersSampleRow[] = rowAttrs.map((ra) => {
        const cells: SomersSampleRow['cells'] = {};
        targetAttrs.forEach((t) => {
          const st = sp.cells[ra.key]?.[t.key];
          cells[t.key] = st
            ? formatSomersCellText(st.symmetric.value, st.symmetric.p)
            : formatSomersCellText(null, null);
        });
        const conclusion = buildSomersRowConclusion(ra.key, ra.label, targetAttrs, cells);
        return {
          attrKey: ra.key,
          attrLabel: ra.label,
          cells,
          conclusion,
        };
      });

      // Identify main drivers: sensory attributes (not 'overall') with >= 2 significant targets or mean |d| >= 0.40 & sig
      const mainDrivers: Array<{ key: string; label: string; minTierRank: number; maxTierRank: number }> = [];
      const tierRankMap = { sangat_lemah: 0, lemah: 1, sedang: 2, kuat: 3, sangat_kuat: 4 };
      const tierLabelByRank = ['sangat lemah', 'lemah', 'sedang', 'kuat', 'sangat kuat'];

      rows
        .filter((r) => r.attrKey !== 'overall')
        .forEach((r) => {
          const sigVals = targetAttrs
            .map((t) => r.cells[t.key])
            .filter((c) => c && !c.isDash && c.value !== null && c.isSig && Math.round(Math.abs(c.value) * 100) / 100 >= 0.4);
          if (sigVals.length >= Math.max(2, targetAttrs.length - 1)) {
            const ranks = sigVals.map((c) => tierRankMap[classifySomersStrength(c.value!).tier]);
            mainDrivers.push({
              key: r.attrKey,
              label: r.attrLabel.toLowerCase(),
              minTierRank: Math.min(...ranks),
              maxTierRank: Math.max(...ranks),
            });
          }
        });

      const minRank = mainDrivers.length > 0 ? Math.min(...mainDrivers.map((d) => d.minTierRank)) : 2;
      const maxRank = mainDrivers.length > 0 ? Math.max(...mainDrivers.map((d) => d.maxTierRank)) : 2;
      const driverRangeText =
        minRank === maxRank
          ? tierLabelByRank[minRank]
          : `${tierLabelByRank[minRank]} hingga ${tierLabelByRank[maxRank]}`;

      somersTables.push({
        sampleIdx: sp.sampleIdx,
        sampleName: sp.sampleName,
        targetAttrs,
        rows,
        mainDriverKeys: mainDrivers.map((d) => d.key),
        mainDriverLabels: mainDrivers.map((d) => d.label),
        driverRangeText,
      });
    });
  }

  // 4. Executive Summary (5 Points matching Summary Panel 354)
  const overallReadings = results.t2bTables.map((tbl) => {
    const ovRow = tbl.rows.find((r) => r.sensoryKey === 'overall');
    const ovTargetKey = tbl.targetAttrs.find((t) => t.key === 'overall')?.key || tbl.targetAttrs[0]?.key || '';
    const ovPct = ovRow && ovTargetKey ? ovRow.jointByTarget[ovTargetKey]?.pct ?? 0 : 0;
    return { sampleName: tbl.sampleName, pct: ovPct, pass: ovPct >= threshold - 1e-9 };
  });

  const allPassOverall = overallReadings.length > 0 && overallReadings.every((o) => o.pass);
  const passedOverall = overallReadings.filter((o) => o.pass);
  const failedOverall = overallReadings.filter((o) => !o.pass);
  const readingParts = overallReadings.map((o) => `${o.sampleName} sebesar ${fmtPctId(o.pct, 1)}`);

  let point1Overall = '';
  if (allPassOverall) {
    point1Overall = `Berdasarkan hasil analisis T2B (Top 2 Box), seluruh sampel memiliki overall liking ≥${threshold}%, yaitu ${joinIndonesianList(readingParts)}. Hal ini menunjukkan bahwa seluruh produk telah mencapai tingkat penerimaan yang diharapkan oleh panelis.`;
  } else if (passedOverall.length > 0) {
    point1Overall = `Berdasarkan hasil analisis T2B (Top 2 Box), nilai overall liking masing-masing sampel adalah ${joinIndonesianList(readingParts)}. Sebanyak ${passedOverall.length} dari ${overallReadings.length} sampel mencapai acceptance level ≥${threshold}% (${passedOverall.map((p) => p.sampleName).join(', ')}), sedangkan ${failedOverall.map((f) => f.sampleName).join(', ')} masih berada di bawah target ${threshold}%.`;
  } else {
    point1Overall = `Berdasarkan hasil analisis T2B (Top 2 Box), nilai overall liking masing-masing sampel adalah ${joinIndonesianList(readingParts)}. Seluruh sampel masih berada di bawah target acceptance level ${threshold}% sehingga memerlukan perbaikan formulasi sebelum peluncuran.`;
  }

  const point2T2BHighlights = results.t2bTables.map((tbl, si) => {
    const sensoryRows = tbl.rows.filter((r) => r.sensoryKey !== 'overall');
    const rowAvgs = sensoryRows.map((row) => {
      const vals = tbl.targetAttrs.map((t) => row.jointByTarget[t.key]?.pct ?? 0);
      const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      const ovVal = row.jointByTarget['overall']?.pct ?? vals[0] ?? 0;
      return { row, avg, ovVal };
    });
    rowAvgs.sort((a, b) => b.avg - a.avg || b.ovVal - a.ovVal);
    const bestAvg = rowAvgs[0]?.avg ?? 0;
    const worstAvg = rowAvgs[rowAvgs.length - 1]?.avg ?? 0;
    const bestRows = rowAvgs.filter((x) => Math.abs(x.avg - bestAvg) < 0.05).map((x) => x.row);
    const worstRows = rowAvgs.filter((x) => Math.abs(x.avg - worstAvg) < 0.05).map((x) => x.row);

    const fmtRowTargets = (r: (typeof sensoryRows)[number]) =>
      tbl.targetAttrs
        .map((t) => `${targetShortHeader(t.key, t.label)} ${fmtPctId(r.jointByTarget[t.key]?.pct ?? 0, 1)}`)
        .join('; ');

    const bestNames = joinIndonesianList(bestRows.map((r) => r.sensoryLabel.toLowerCase()));
    const worstNames = joinIndonesianList(worstRows.map((r) => r.sensoryLabel.toLowerCase()));
    const bestDesc = bestRows[0] ? fmtRowTargets(bestRows[0]) : '';
    const worstDesc = worstRows[0] ? fmtRowTargets(worstRows[0]) : '';

    const isUniform = Math.abs(bestAvg - worstAvg) < 0.05;
    const worstAllPass =
      worstRows.length > 0 &&
      tbl.targetAttrs.every((t) => (worstRows[0].jointByTarget[t.key]?.pct ?? 0) >= threshold - 1e-9);

    let text: string;
    if (isUniform) {
      text = worstAllPass
        ? `Seluruh atribut (${bestNames}) memperoleh tingkat penerimaan yang seragam dan sangat baik (${bestDesc}), seluruhnya telah melampaui acceptance level ≥${threshold}% sehingga konsistensi profil sensori cukup dipertahankan.`
        : `Seluruh atribut (${bestNames}) memperoleh tingkat penerimaan yang seragam namun masih di bawah acceptance level (${worstDesc}), sehingga diperlukan evaluasi dan perbaikan menyeluruh pada profil sensori sampel.`;
    } else if (worstAllPass) {
      text = `Atribut ${bestNames} memperoleh tingkat penerimaan tertinggi (${bestDesc}), sedangkan ${worstNames} relatif paling rendah (${worstDesc}). Seluruh atribut telah melampaui acceptance level ≥${threshold}%, dengan ruang penguatan lanjutan pada ${worstNames}.`;
    } else {
      text = `Atribut ${bestNames} memperoleh tingkat penerimaan tertinggi (${bestDesc}), sedangkan ${worstNames} merupakan atribut dengan tingkat penerimaan terendah (${worstDesc}). Hal ini menunjukkan bahwa optimasi ${worstNames} masih menjadi prioritas perbaikan.`;
    }

    return {
      letter: letters[si] || String(si + 1),
      sampleName: tbl.sampleName,
      text,
    };
  });

  const point3SomersDrivers = somersTables.map((st, si) => {
    const targetNames = joinIndonesianList(st.targetAttrs.map((t) => targetDisplayIndonesian(t.key, t.label)));
    if (st.mainDriverLabels.length > 0) {
      return {
        letter: letters[si] || String(si + 1),
        sampleName: st.sampleName,
        text: `Atribut ${joinIndonesianList(st.mainDriverLabels)} memiliki hubungan ${st.driverRangeText} dan signifikan terhadap ${targetNames}. Hasil ini menunjukkan bahwa atribut tersebut merupakan faktor utama (driver) yang memengaruhi penerimaan produk oleh panelis.`,
      };
    }
    return {
      letter: letters[si] || String(si + 1),
      sampleName: st.sampleName,
      text: `Belum ditemukan atribut tunggal yang berkorelasi kuat dan signifikan secara serentak terhadap ${targetNames}, sehingga penerimaan panelis dipengaruhi secara gabungan oleh keseluruhan profil sensori produk.`,
    };
  });

  const point4LowScoreReasons = keteranganBySample.map((ket, si) => {
    const text =
      ket.lowScoreReasons.length > 0
        ? ket.lowScoreReasons.map((b) => b.replace(/\.$/, '')).join('; ') + '.'
        : 'Tidak ada keluhan spesifik atau catatan negatif yang dominan dari panelis pemberi skor 1–3.';
    return {
      letter: letters[si] || String(si + 1),
      sampleName: ket.sampleName,
      text,
    };
  });

  const point5Improvements = keteranganBySample.map((ket, si) => {
    const text =
      ket.improvementSuggestions.length > 0
        ? ket.improvementSuggestions.map((b) => b.replace(/\.$/, '')).join('; ') + '.'
        : 'Mempertahankan konsistensi atribut yang telah disukai sambil memantau atribut dengan nilai T2B terendah.';
    return {
      letter: letters[si] || String(si + 1),
      sampleName: ket.sampleName,
      text,
    };
  });

  // 5. Ranking & Price Conclusions
  const rankingConclusions = results.preference.hasData
    ? results.preference.ranking.map((item, idx) => {
        const ket = keteranganBySample[item.idx];
        const posSummary = ket?.overallMostLiked.slice(0, 2).map((b) => b.replace(/\.$/, '')).join('; ');
        const negSummary = ket?.overallDisliked.slice(0, 2).map((b) => b.replace(/\.$/, '')).join('; ');
        const ordLabel =
          idx === 0
            ? `meraih skor tertinggi (${item.score} poin)`
            : idx === results.preference.ranking.length - 1
              ? `berada di urutan terakhir (${item.score} poin)`
              : `berada di urutan ke-${idx + 1} (${item.score} poin)`;

        let text = `${item.name} ${ordLabel}`;
        if (posSummary) {
          text += ` karena ${posSummary}.`;
        } else {
          text += ` dengan persentase preferensi ${fmtPctId(item.percentage, 1)}.`;
        }
        if (negSummary) {
          text += ` Namun masih dinilai perlu perbaikan pada: ${negSummary}.`;
        }
        return {
          rank: item.rank,
          sampleIdx: item.idx,
          sampleName: item.name,
          score: item.score,
          text,
        };
      })
    : [];

  const priceConclusions: PriceNarrativeItem[] = results.pricePerception.hasData
    ? results.pricePerception.samples.map((s, si) =>
        buildPriceNarrativeForSample(s, letters[si] || String(si + 1))
      )
    : [];

  // 6. Acceptance Summary Table & Action Plan (for LHP Word Bagian C & D)
  const acceptanceSummaryRows: PanelAcceptanceSummaryRow[] = results.t2bTables.map((tbl, si) => {
    const ovRow = tbl.rows.find((r) => r.sensoryKey === 'overall');
    const overallT2B = ovRow?.jointByTarget['overall']?.pct ?? 0;
    const recommendT2B = ovRow?.jointByTarget['recommended']?.pct ?? null;
    const purchaseT2B = ovRow?.jointByTarget['purchase_intent']?.pct ?? null;

    const targetVals = [overallT2B, recommendT2B, purchaseT2B].filter((v): v is number => v !== null);
    const allTargetsPass = targetVals.every((v) => v >= threshold - 1e-9);
    const overallPasses = overallT2B >= threshold - 1e-9;

    const sensoryRows = tbl.rows.filter((r) => r.sensoryKey !== 'overall');
    const sortedWorst = [...sensoryRows].sort((a, b) => {
      const aAvg = tbl.targetAttrs.reduce((acc, t) => acc + (a.jointByTarget[t.key]?.pct ?? 0), 0);
      const bAvg = tbl.targetAttrs.reduce((acc, t) => acc + (b.jointByTarget[t.key]?.pct ?? 0), 0);
      return aAvg - bAvg;
    });
    const worstAttr = sortedWorst[0];
    const allSensoryPass =
      sensoryRows.length > 0 &&
      sensoryRows.every((row) =>
        tbl.targetAttrs.every((t) => (row.jointByTarget[t.key]?.pct ?? 0) >= threshold - 1e-9)
      );
    const somers = somersTables[si];
    const prefItem = results.preference.ranking.find((r) => r.idx === si);

    return {
      sampleIdx: si,
      sampleName: tbl.sampleName,
      overallT2B,
      recommendT2B,
      purchaseT2B,
      allTargetsPass,
      statusLabel: allTargetsPass
        ? `Mencapai Acceptance Level (≥${threshold}%)`
        : overallPasses
          ? `Sebagian <${threshold}% (Perlu Optimasi)`
          : `Di Bawah Acceptance Level (<${threshold}%)`,
      statusTone: allTargetsPass ? 'pass' : overallPasses ? 'warn' : 'fail',
      mainDrivers:
        somers && somers.mainDriverLabels.length > 0
          ? somers.mainDriverLabels.map((l) => l.charAt(0).toUpperCase() + l.slice(1)).join(', ')
          : 'Profil sensori menyeluruh',
      priorityImprovement: allSensoryPass
        ? `Pertahankan konsistensi (seluruh atribut ≥${threshold}%)`
        : worstAttr
          ? `${worstAttr.sensoryLabel} (T2B Overall ${fmtPctId(worstAttr.jointByTarget['overall']?.pct ?? worstAttr.marginalPct, 1)})`
          : '-',
      rankLabel: prefItem ? `Peringkat #${prefItem.rank} (${prefItem.score} poin)` : '-',
    };
  });

  const actionPlan: Array<{ label: string; text: string }> = [];
  const topRank = results.preference.hasData ? results.preference.ranking[0] : null;
  const passingSamples = acceptanceSummaryRows.filter((r) => r.allTargetsPass);
  if (passingSamples.length > 0) {
    actionPlan.push({
      label: 'Kandidat Menu Siap Lanjut',
      text: `${passingSamples.map((s) => s.sampleName).join(', ')} telah mencapai acceptance level ≥${threshold}% pada seluruh parameter utama${topRank ? `, dengan ${topRank.name} menempati peringkat #1 preferensi panelis (${topRank.score} poin)` : ''}. Kandidat ini dapat diprioritaskan untuk tahap finalisasi menu.`,
    });
  }
  const needOptSamples = acceptanceSummaryRows.filter((r) => !r.allTargetsPass);
  if (needOptSamples.length > 0) {
    actionPlan.push({
      label: 'Reformulasi / Optimasi Atribut Prioritas',
      text: `${needOptSamples.map((s) => `${s.sampleName} (fokus: ${s.priorityImprovement})`).join('; ')} masih memiliki parameter di bawah ${threshold}% sehingga perlu penyesuaian sebelum uji panel lanjutan.`,
    });
  }
  actionPlan.push({
    label: 'Fokus Perbaikan Berdasarkan Driver of Liking & Saran Panelis',
    text: 'Prioritaskan perbaikan pada atribut yang memiliki korelasi Somers\' d sedang hingga sangat kuat serta menindaklanjuti saran panelis terkait penyajian, kemasan, dan keseimbangan rasa agar skor panelis meningkat ke rentang 4–5.',
  });
  if (results.pricePerception.hasData) {
    const validPriceSamples = results.pricePerception.samples.filter((s) => s.total > 0);
    const avgFav =
      validPriceSamples.length > 0
        ? validPriceSamples.reduce((acc, s) => acc + s.favorablePct, 0) / validPriceSamples.length
        : 0;
    const rangeSuffix = results.pricePerception.priceRangeLabel
      ? ` ${results.pricePerception.priceRangeLabel}`
      : '';
    const priceText =
      avgFav >= 70
        ? `Mayoritas panelis (rata-rata ${avgFav.toFixed(1)}%) menilai rentang harga${rangeSuffix} sesuai hingga murah; lakukan penyelarasan akhir dengan HPP dan margin komersial sebelum peluncuran.`
        : avgFav >= 50
          ? `Sebagian besar panelis (rata-rata ${avgFav.toFixed(1)}%) menilai rentang harga${rangeSuffix} cukup sesuai, namun masih terdapat sensitivitas harga; tinjau ulang proporsi porsi, persepsi nilai, dan margin komersial.`
          : `Hanya rata-rata ${avgFav.toFixed(1)}% panelis yang menilai rentang harga${rangeSuffix} sesuai/murah (mayoritas cenderung menilai mahal); diperlukan evaluasi strategi harga, efisiensi HPP, atau peningkatan perceived value sebelum peluncuran.`;
    actionPlan.push({
      label: 'Validasi Harga Jual Menu',
      text: priceText,
    });
  }

  return {
    acceptanceThreshold: threshold,
    t2bTables: results.t2bTables,
    keteranganBySample,
    kesimpulanT2B,
    somersTables,
    executiveSummary: {
      point1Overall,
      point2T2BHighlights,
      point3SomersDrivers,
      point4LowScoreReasons,
      point5Improvements,
    },
    rankingConclusions,
    priceConclusions,
    acceptanceSummaryRows,
    actionPlan,
  };
}
