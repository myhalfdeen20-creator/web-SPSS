import type { AnalysisResults, AnovaAttributeResult } from '../types';
import { convertDuncanToSubset } from '../stats/statistics';

export interface StructuredConclusion {
  title: string;
  headline: string;
  paragraphs: string[];
  sections: {
    heading: string;
    items: string[];
  }[];
  recommendations: string[];
}

export function formatPValue(p: number): string {
  if (!Number.isFinite(p)) return 'N/A';
  return p < 0.0001 ? '< 0.0001' : p.toFixed(4);
}

export function formatPExpr(p: number): string {
  const pv = formatPValue(p);
  return pv.startsWith('<') ? `p ${pv}` : `p = ${pv}`;
}

export function formatStat(val: number, digits = 3): string {
  if (!Number.isFinite(val)) return '∞';
  return val.toFixed(digits);
}

/**
 * Returns the active primary significance test info for a given attribute label
 * (strictly synced with Global Auto-Fallback to Friedman!).
 */
export function getPrimarySigInfo(
  results: AnalysisResults,
  attrLabel: string
): {
  method: 'Friedman' | 'ANOVA';
  statLabel: string;
  statVal: string;
  pValue: number;
  isSig: boolean;
} {
  const anova = results.anovaResults[attrLabel];
  const fried = results.friedmanResults[attrLabel];

  if (results.useFriedmanFallback && fried) {
    return {
      method: 'Friedman',
      statLabel: 'χ²',
      statVal: fried.chi2.toFixed(3),
      pValue: fried.pValue,
      isSig: fried.isSig,
    };
  }
  return {
    method: 'ANOVA',
    statLabel: 'F',
    statVal: anova ? formatStat(anova.F, 3) : '0.000',
    pValue: anova ? anova.pValue : 1,
    isSig: anova ? anova.sig : false,
  };
}

/**
 * Returns every attribute label whose Duncan MRT splits samples into >= 2 homogeneous subsets.
 */
export function getDuncanMultiSubsetAttributes(results: AnalysisResults): string[] {
  if (results.isQC || results.numSamples < 2) return [];
  return results.spiderLabels.filter((lbl) => {
    const anova = results.anovaResults[lbl];
    if (!anova) return false;
    const subsets = convertDuncanToSubset(anova.sampleMeans, results.sampleNames, anova.duncanGroups);
    return subsets.length >= 2;
  });
}

/**
 * Returns attributes with ANOVA p < 0.05 (per BT RTH Summary Report rule #4:
 * Post Hoc tables in Tab 1 show ANOVA p < 0.05 only; borderline attributes go into Tabel 6 with notes).
 */
export function getAnovaSignificantAttributes(results: AnalysisResults): string[] {
  if (results.isQC || results.numSamples < 2) return [];
  return results.spiderLabels.filter((lbl) => {
    const anova = results.anovaResults[lbl];
    return Boolean(anova && anova.sig);
  });
}

export interface SampleRoleInfo {
  idx: number;
  letter: string;
  name: string;
  isBaseline: boolean;
  roleLabel: string;
  shortRole: string;
  displayName: string;
}

/**
 * Derives Baseline (Eksisting) vs Treatment roles directly from Target Benchmark (e.g. A, B >= C).
 */
export function getSampleRoles(results: AnalysisResults): SampleRoleInfo[] {
  const baseSet = new Set(results.targetEvaluation.baseIndices || []);
  const hasBaseline = results.targetEnabled && baseSet.size > 0 && !results.targetEvaluation.error;
  const letters = ['A', 'B', 'C', 'D', 'E'];
  let treatCounter = 0;

  return results.sampleNames.map((name, idx) => {
    const isBaseline = hasBaseline && baseSet.has(idx);
    let shortRole = '';
    let roleLabel = results.isQC ? 'Sampel uji sensori' : 'Sampel uji';
    if (hasBaseline) {
      if (isBaseline) {
        shortRole = baseSet.size === 1 ? 'Eksisting' : `Baseline ${idx + 1}`;
        roleLabel = 'Produk referensi (Baseline)';
      } else {
        treatCounter += 1;
        shortRole = `P${treatCounter}`;
        roleLabel = 'Produk baru yang dibandingkan terhadap baseline';
      }
    }
    const displayName = shortRole ? `${name} (${shortRole})` : name;
    return {
      idx,
      letter: letters[idx] || String(idx + 1),
      name,
      isBaseline,
      roleLabel,
      shortRole,
      displayName,
    };
  });
}

export interface BorderlineInfo {
  isBorderline: boolean;
  isBorderlineP: boolean;
  isFriedmanSig: boolean;
  hasDuncanSplit: boolean;
  shortConclusion: string;
  detailNote: string;
}

/**
 * Detects borderline non-significant attributes (0.05 <= p < 0.10, Friedman p < 0.05, or Duncan >= 2 subsets)
 * so Tabel 6 ("Atribut tidak beda signifikan") can highlight them with a specific statistical note.
 */
export function getBorderlineInfo(results: AnalysisResults, attrLabel: string): BorderlineInfo {
  const anova = results.anovaResults[attrLabel];
  const fried = results.friedmanResults[attrLabel];
  if (!anova) {
    return {
      isBorderline: false,
      isBorderlineP: false,
      isFriedmanSig: false,
      hasDuncanSplit: false,
      shortConclusion: 'Setara secara statistik',
      detailNote: '',
    };
  }

  const isBorderlineP = !anova.sig && anova.pValue < 0.1;
  const isFriedmanSig = Boolean(fried && fried.isSig);
  const subsets = convertDuncanToSubset(anova.sampleMeans, results.sampleNames, anova.duncanGroups);
  const hasDuncanSplit = !anova.sig && subsets.length >= 2;
  const isBorderline = isBorderlineP || isFriedmanSig || hasDuncanSplit;

  const flags: string[] = [];
  if (isBorderlineP) flags.push(`borderline ANOVA p = ${anova.pValue.toFixed(4)}`);
  if (isFriedmanSig && fried) flags.push(`signifikan pada uji Friedman (p = ${fried.pValue.toFixed(4)})`);
  if (hasDuncanSplit) flags.push('terpisah pada uji lanjut Duncan');

  const shortConclusion = isBorderline
    ? `Tidak beda nyata di ANOVA (${flags.join('; ')})`
    : 'Setara secara statistik';
  const detailNote = isBorderline
    ? `${attrLabel} berada di batas signifikansi (${flags.join('; ')}), sehingga tetap perlu diperhatikan dalam pengembangan.`
    : '';

  return {
    isBorderline,
    isBorderlineP,
    isFriedmanSig,
    hasDuncanSplit,
    shortConclusion,
    detailNote,
  };
}

export function sharesDuncanLetter(g1: string, g2: string): boolean {
  for (const ch of g1) {
    if (g2.includes(ch)) return true;
  }
  return false;
}

/**
 * Returns BT RTH row status label ("Standar (Tertinggi)", "Signifikan lebih rendah", "Signifikan paling rendah", etc.).
 */
export function getDuncanRowKeterangan(
  itemIdx: number,
  group: string,
  orderedDesc: { si: number; mean: number; group: string }[],
  subsetCount: number,
  baselineSet: Set<number>
): string {
  if (subsetCount <= 1) return 'Tidak berbeda nyata dengan sampel lain';
  const top = orderedDesc[0];
  const bottom = orderedDesc[orderedDesc.length - 1];
  const isBase = baselineSet.has(itemIdx);

  if (itemIdx === top.si) {
    return isBase ? 'Standar (Tertinggi)' : 'Tertinggi';
  }
  if (sharesDuncanLetter(group, top.group) && !sharesDuncanLetter(group, bottom.group)) {
    return isBase ? 'Standar (Setara tertinggi)' : 'Setara tertinggi';
  }
  if (sharesDuncanLetter(group, top.group) && sharesDuncanLetter(group, bottom.group)) {
    return 'Posisi antara (tidak berbeda nyata dengan tertinggi maupun terendah)';
  }
  if (itemIdx === bottom.si && subsetCount >= 3 && !sharesDuncanLetter(group, top.group)) {
    return 'Signifikan paling rendah';
  }
  return 'Signifikan lebih rendah';
}

/**
 * Returns explicit Duncan difference note for Tab 3 (ANOVA & Duncan): "Berbeda nyata dengan: ...".
 */
export function getDuncanDiffNote(
  itemIdx: number,
  group: string,
  sampleNames: string[],
  duncanGroups: string[]
): string {
  const diffs = sampleNames
    .map((name, i) => ({ name, i, g: duncanGroups[i] || 'a' }))
    .filter((other) => other.i !== itemIdx && !sharesDuncanLetter(group, other.g))
    .map((other) => other.name);
  return diffs.length > 0 ? `Berbeda nyata dengan: ${diffs.join(', ')}` : 'Tidak berbeda nyata dengan sampel lain';
}

/**
 * Generates BT RTH per-sample Keterangan lines under each significant Duncan table (generalized from data,
 * including delta vs Baseline & % panelis skor >= 4 from hedonikNPct).
 */
export function buildBtRthDuncanNarrative(results: AnalysisResults, attrLabel: string): string[] {
  const anova = results.anovaResults[attrLabel];
  if (!anova) return [];

  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const hasBaseline = baseIndices.length > 0 && !results.targetEvaluation.error;
  const baseMean =
    hasBaseline
      ? baseIndices.reduce((acc, idx) => acc + (anova.sampleMeans[idx] ?? 0), 0) / baseIndices.length
      : null;

  const npctArr = results.hedonikNPct[attrLabel] || [];
  const subsets = convertDuncanToSubset(anova.sampleMeans, results.sampleNames, anova.duncanGroups);
  const orderedDesc = roles
    .map((r) => ({
      ...r,
      mean: anova.sampleMeans[r.idx] ?? 0,
      group: anova.duncanGroups[r.idx] || 'a',
      npct: npctArr[r.idx],
    }))
    .sort((a, b) => b.mean - a.mean);

  const highest = orderedDesc[0];
  const lowest = orderedDesc[orderedDesc.length - 1];
  const lines: string[] = [];

  orderedDesc.forEach((item) => {
    const t2bStr = item.npct
      ? `${item.npct.pct.toFixed(0)}% (${item.npct.count}/${item.npct.n} panelis memberi skor ≥ ${results.scale.threshold})`
      : '';

    if (item.isBaseline) {
      const status = sharesDuncanLetter(item.group, highest.group)
        ? 'Acceptable / Standar'
        : 'Baseline (Di bawah sampel tertinggi)';
      lines.push(
        `${item.displayName}: ${status} — rata-rata ${item.mean.toFixed(2)} (subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
      );
    } else if (hasBaseline && baseMean !== null) {
      const delta = item.mean - baseMean;
      const deltaStr = `${delta >= 0 ? '+' : ''}${delta.toFixed(2)} poin vs baseline`;
      const isSameAsBase = baseIndices.some((bi) => sharesDuncanLetter(item.group, anova.duncanGroups[bi] || 'a'));
      if (delta >= 0) {
        lines.push(
          `${item.displayName}: Acceptable / Memenuhi Target — skor ${item.mean.toFixed(2)} (${deltaStr}, subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
        );
      } else if (!isSameAsBase && item.idx === lowest.idx && subsets.length >= 3) {
        lines.push(
          `${item.displayName}: Need Improvement (Prioritas Kritis) — skor paling rendah ${item.mean.toFixed(2)} (${deltaStr}, subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
        );
      } else if (!isSameAsBase) {
        lines.push(
          `${item.displayName}: Need Improvement — signifikan di bawah baseline (${item.mean.toFixed(2)}, ${deltaStr}, subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
        );
      } else {
        lines.push(
          `${item.displayName}: Setara secara statistik dengan baseline — skor ${item.mean.toFixed(2)} (${deltaStr}, subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
        );
      }
    } else {
      const status =
        item.idx === highest.idx
          ? 'Tertinggi'
          : sharesDuncanLetter(item.group, highest.group)
            ? 'Setara dengan tertinggi'
            : item.idx === lowest.idx && subsets.length >= 3
              ? 'Paling rendah (Prioritas perbaikan)'
              : 'Signifikan lebih rendah';
      lines.push(
        `${item.displayName}: ${status} — rata-rata ${item.mean.toFixed(2)} (subset ${item.group}${t2bStr ? `; ${t2bStr}` : ''}).`
      );
    }
  });

  return lines;
}

/**
 * Generates clean executive Indonesian SUMMARY bullet points for a Duncan Post Hoc table.
 */
export function buildDuncanPostHocNarrative(
  attrLabel: string,
  anova: AnovaAttributeResult,
  sampleNames: string[]
): string[] {
  const items = anova.sampleMeans
    .map((m, i) => ({
      name: sampleNames[i] || `Sampel ${i + 1}`,
      mean: m,
      group: anova.duncanGroups[i] || 'a',
    }))
    .sort((a, b) => b.mean - a.mean);

  if (items.length < 2) return [];

  const highest = items[0];
  const lowest = items[items.length - 1];
  const sameAsHighest = items.slice(1).filter((it) => sharesDuncanLetter(highest.group, it.group));
  const diffFromHighest = items.slice(1).filter((it) => !sharesDuncanLetter(highest.group, it.group));
  const sameAsLowest = items.slice(0, -1).filter((it) => sharesDuncanLetter(lowest.group, it.group));

  const points: string[] = [];

  if (sameAsHighest.length > 0 && diffFromHighest.length > 0) {
    const equivList = sameAsHighest.map((it) => `${it.name} (${it.mean.toFixed(2)})`).join(', ');
    const diffList = diffFromHighest.map((it) => `${it.name} (${it.mean.toFixed(2)})`).join(', ');
    points.push(
      `${highest.name} memperoleh rata-rata ${attrLabel} tertinggi (${highest.mean.toFixed(2)}) dan tidak berbeda nyata dengan ${equivList}, namun berbeda nyata secara statistik dibandingkan ${diffList} (Duncan α = 0,05).`
    );
  } else if (diffFromHighest.length > 0) {
    const diffList = diffFromHighest.map((it) => `${it.name} (${it.mean.toFixed(2)})`).join(', ');
    points.push(
      `${highest.name} memperoleh rata-rata ${attrLabel} tertinggi (${highest.mean.toFixed(2)}) dan berbeda nyata secara statistik dibandingkan ${diffList} (Duncan α = 0,05).`
    );
  }

  if (sameAsLowest.length > 0 && !sharesDuncanLetter(lowest.group, highest.group)) {
    const bridgeList = sameAsLowest.map((it) => `${it.name} (${it.mean.toFixed(2)})`).join(', ');
    points.push(
      `${lowest.name} mencatat rata-rata ${attrLabel} terendah (${lowest.mean.toFixed(2)}), berbeda nyata dengan ${highest.name}, tetapi tidak berbeda nyata dengan ${bridgeList} yang berada pada posisi antara.`
    );
  } else if (!sharesDuncanLetter(lowest.group, highest.group)) {
    points.push(
      `${lowest.name} mencatat rata-rata ${attrLabel} terendah (${lowest.mean.toFixed(2)}) dan berada pada subset terpisah dibandingkan kelompok tertinggi.`
    );
  }

  return points;
}

export interface ComparisonMatrixRow {
  attrLabel: string;
  cells: string[];
  winnerText: string;
  isPreferenceRow?: boolean;
}

/**
 * Builds BT RTH Tabel 8 ("Perbandingan Antar Perlakuan vs Eksisting") + closing candidate summary.
 */
export function buildComparisonMatrix(results: AnalysisResults): {
  rows: ComparisonMatrixRow[];
  summaryNotes: string[];
  bestTreatmentIdx: number | null;
} {
  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline = baseIndices.length > 0 && treatIndices.length > 0 && !results.targetEvaluation.error;

  const rows: ComparisonMatrixRow[] = [];

  results.spiderLabels.forEach((lbl) => {
    const anova = results.anovaResults[lbl];
    const means = results.spiderData[lbl] || [];
    const groups = anova?.duncanGroups || means.map(() => 'a');
    const isSig = Boolean(anova?.sig);
    const border = getBorderlineInfo(results, lbl);
    const baseMean = hasBaseline
      ? baseIndices.reduce((acc, idx) => acc + (means[idx] ?? 0), 0) / baseIndices.length
      : null;

    const maxMean = Math.max(...means);
    const minMean = Math.min(...means);

    const cells = roles.map((r) => {
      const m = means[r.idx] ?? 0;
      const g = groups[r.idx] || 'a';
      if (r.isBaseline) {
        return isSig && m === maxMean ? `Terbaik / Standar (${m.toFixed(2)})` : `Standar (${m.toFixed(2)})`;
      }
      if (isSig) {
        if (m === maxMean) return `Terbaik — subset ${g} (${m.toFixed(2)})`;
        if (m === minMean && new Set(groups).size >= 3) return `Paling rendah — subset ${g} (${m.toFixed(2)})`;
        return `Lebih rendah — subset ${g} (${m.toFixed(2)})`;
      }
      if (hasBaseline && baseMean !== null) {
        const diff = m - baseMean;
        if (diff >= 0) return `Lebih baik / Terpenuhi (${m.toFixed(2)})`;
        if (border.isBorderline) return `Di bawah baseline* (${m.toFixed(2)})`;
        if (Math.abs(diff) <= 0.1) return `Setara — sangat dekat (${m.toFixed(2)})`;
        return `Setara — di bawah (${m.toFixed(2)})`;
      }
      return `Setara (${m.toFixed(2)})`;
    });

    // Winner / Closest to Target column
    let winnerText = '';
    if (hasBaseline && baseMean !== null) {
      const sortedTreats = [...treatIndices].sort((a, b) => (means[b] ?? 0) - (means[a] ?? 0));
      const bestTreat = roles[sortedTreats[0]];
      const bestTreatMean = means[sortedTreats[0]] ?? 0;
      const tiedTreats = sortedTreats.filter((idx) => Math.abs((means[idx] ?? 0) - bestTreatMean) < 1e-6);
      const treatLabel =
        tiedTreats.length > 1
          ? tiedTreats.map((idx) => roles[idx].shortRole || roles[idx].name).join(' = ')
          : bestTreat.shortRole || bestTreat.name;

      if (bestTreatMean >= baseMean) {
        winnerText = `${treatLabel} (Target Terpenuhi)`;
      } else if (isSig) {
        const topBase = baseIndices.reduce((best, idx) => ((means[idx] ?? 0) > (means[best] ?? 0) ? idx : best), baseIndices[0]);
        winnerText = `${roles[topBase].shortRole || roles[topBase].name} (Terdekat: ${treatLabel})`;
      } else {
        winnerText = `${border.isBorderline ? 'Setara*' : 'Setara'} (Terdekat: ${treatLabel})`;
      }
    } else {
      const bestIdx = means.reduce((b, v, i) => (v > (means[b] ?? -Infinity) ? i : b), 0);
      winnerText = isSig ? `${roles[bestIdx].name} (Tertinggi)` : `Setara (Tertinggi: ${roles[bestIdx].name})`;
    }

    rows.push({ attrLabel: lbl, cells, winnerText });
  });

  // Preference row at bottom of Tabel 8
  if (results.preference.hasData && results.preference.ranking.length > 0) {
    const cells = roles.map((r) => {
      const hit = results.preference.ranking.find((item) => item.idx === r.idx);
      return hit ? `Peringkat ${hit.rank} (${hit.percentage.toFixed(1)}%)` : '-';
    });
    const winner = results.preference.ranking[0];
    let winnerText = `${roles[winner.idx]?.shortRole || winner.name}`;
    if (hasBaseline) {
      const bestTreatPref = results.preference.ranking.find((item) => treatIndices.includes(item.idx));
      if (bestTreatPref && !treatIndices.includes(winner.idx)) {
        winnerText = `${roles[winner.idx]?.shortRole || winner.name} (Alternatif 1: ${roles[bestTreatPref.idx]?.shortRole || bestTreatPref.name})`;
      }
    }
    rows.push({
      attrLabel: 'Preferensi Panelis',
      cells,
      winnerText,
      isPreferenceRow: true,
    });
  }

  // Determine best treatment candidate (by preference rank if available, else overall profile mean)
  const sampleProfileMeans = roles.map((r) => {
    const vals = results.spiderLabels.map((lbl) => results.spiderData[lbl]?.[r.idx] ?? 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  });

  let bestTreatmentIdx: number | null = null;
  if (hasBaseline && treatIndices.length > 0) {
    const sortedTreats = [...treatIndices].sort((a, b) => {
      const prefA = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === a)?.score ?? 0
        : 0;
      const prefB = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === b)?.score ?? 0
        : 0;
      if (prefB !== prefA) return prefB - prefA;
      return sampleProfileMeans[b] - sampleProfileMeans[a];
    });
    bestTreatmentIdx = sortedTreats[0];
  }

  const sigAttrs = getAnovaSignificantAttributes(results);
  const summaryNotes: string[] = [];

  if (hasBaseline) {
    const baseNames = baseIndices.map((i) => roles[i].displayName).join(', ');
    const treatNames = treatIndices.map((i) => roles[i].displayName).join(' dan ');
    if (sigAttrs.length > 0) {
      summaryNotes.push(
        `Secara keseluruhan, terdapat perbedaan signifikan (p < 0,05) antara ${baseNames} dan ${treatNames} pada ${sigAttrs.length} atribut kunci: ${sigAttrs.join(', ')}.`
      );
    } else {
      summaryNotes.push(
        `Secara keseluruhan, seluruh ${results.spiderLabels.length} atribut antara ${baseNames} dan ${treatNames} tidak menunjukkan perbedaan signifikan secara statistik (p ≥ 0,05).`
      );
    }

    if (bestTreatmentIdx !== null) {
      const bestRole = roles[bestTreatmentIdx];
      const prefItem = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === bestTreatmentIdx)
        : null;
      const prefClause = prefItem
        ? `, serta meraih Peringkat #${prefItem.rank} Preferensi (${prefItem.percentage.toFixed(1)}%)`
        : '';
      summaryNotes.push(
        `Dibandingkan antar perlakuan uji, ${bestRole.displayName} menjadi kandidat perlakuan terkuat dengan rata-rata profil keseluruhan ${sampleProfileMeans[bestTreatmentIdx].toFixed(3)}${prefClause}.`
      );
    }
  } else {
    const bestOverallIdx = sampleProfileMeans.reduce((b, v, i) => (v > sampleProfileMeans[b] ? i : b), 0);
    summaryNotes.push(
      `Secara keseluruhan, ${roles[bestOverallIdx].name} mencatat rata-rata profil tertinggi (${sampleProfileMeans[bestOverallIdx].toFixed(3)}) dari ${results.spiderLabels.length} atribut yang diuji.`
    );
  }

  return { rows, summaryNotes, bestTreatmentIdx };
}

/**
 * Generates baseline-aware, purely data-driven Tindak Lanjut points (BT RTH style, generalized from data).
 */
export function buildBaselineAwareActionPlan(results: AnalysisResults): string[] {
  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline = baseIndices.length > 0 && treatIndices.length > 0 && !results.targetEvaluation.error;

  const sampleProfileMeans = roles.map((r) => {
    const vals = results.spiderLabels.map((lbl) => results.spiderData[lbl]?.[r.idx] ?? 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  });

  const sigAttrs = getAnovaSignificantAttributes(results);
  const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));
  const borderlineAttrs = nonSigAttrs.filter((lbl) => getBorderlineInfo(results, lbl).isBorderline);
  const stableAttrs = nonSigAttrs.filter((lbl) => !borderlineAttrs.includes(lbl));

  const { bestTreatmentIdx } = buildComparisonMatrix(results);
  const actions: string[] = [];

  // 1. Status Kelulusan & Kandidat Utama
  if (hasBaseline) {
    const evalRes = results.targetEvaluation;
    const baseLabel = baseIndices.map((i) => roles[i].displayName).join(', ');
    const treatLabel = treatIndices.map((i) => roles[i].displayName).join(' maupun ');
    const passedNames = evalRes.details.filter((d) => d.pass).map((d) => d.attrLabel);
    const bestRole = bestTreatmentIdx !== null ? roles[bestTreatmentIdx] : roles[treatIndices[0]];
    const bestPref = results.preference.hasData
      ? results.preference.ranking.find((x) => x.idx === bestRole.idx)
      : null;
    const otherTreats = treatIndices
      .filter((i) => i !== bestRole.idx)
      .map((i) => `${roles[i].shortRole || roles[i].name} (${sampleProfileMeans[i].toFixed(3)})`)
      .join(', ');

    if (evalRes.passCount === evalRes.total && evalRes.total > 0) {
      actions.push(
        `Status Kelulusan & Kandidat Utama: Perlakuan uji telah MEMENUHI seluruh target (${evalRes.passCount}/${evalRes.total} atribut ≥ ${baseLabel}). ${bestRole.displayName} direkomendasikan sebagai kandidat utama (rata-rata profil ${sampleProfileMeans[bestRole.idx].toFixed(3)}${bestPref ? `, Preferensi #${bestPref.rank} = ${bestPref.percentage.toFixed(1)}%` : ''}).`
      );
    } else {
      const passedClause = passedNames.length > 0 ? ` (${passedNames.join(', ')})` : '';
      actions.push(
        `Status Kelulusan & Kandidat Utama: ${treatLabel} BELUM memenuhi target penuh terhadap ${baseLabel} — baru ${evalRes.passCount} dari ${evalRes.total} atribut${passedClause} yang tercapai. Namun, ${bestRole.displayName} direkomendasikan sebagai basis pengembangan utama (rata-rata profil ${sampleProfileMeans[bestRole.idx].toFixed(3)}${otherTreats ? ` vs ${otherTreats}` : ''}${bestPref ? `; Preferensi #${bestPref.rank} = ${bestPref.percentage.toFixed(1)}%` : ''}).`
      );
    }
  } else {
    const bestIdx = sampleProfileMeans.reduce((b, v, i) => (v > sampleProfileMeans[b] ? i : b), 0);
    const bestPref = results.preference.hasData ? results.preference.ranking[0] : null;
    actions.push(
      `Kandidat Utama: ${roles[bestIdx].name} mencatat rata-rata profil tertinggi (${sampleProfileMeans[bestIdx].toFixed(3)})${bestPref ? `, sedangkan Uji Preferensi menempatkan ${bestPref.name} pada Peringkat #1 (${bestPref.percentage.toFixed(1)}%)` : ''}.`
    );
  }

  // 2. Prioritas Perbaikan per atribut signifikan (diurutkan dari effect size eta^2 terbesar)
  const sigSorted = [...sigAttrs].sort((a, b) => {
    const etaA = results.anovaResults[a]?.effectSize?.etaSquared ?? 0;
    const etaB = results.anovaResults[b]?.effectSize?.etaSquared ?? 0;
    return etaB - etaA;
  });

  sigSorted.forEach((lbl, idx) => {
    const anova = results.anovaResults[lbl];
    if (!anova) return;
    const eta = anova.effectSize?.etaSquared ?? 0;
    const means = anova.sampleMeans;
    const groups = anova.duncanGroups;

    if (hasBaseline) {
      const baseMean = baseIndices.reduce((acc, bi) => acc + (means[bi] ?? 0), 0) / baseIndices.length;
      const targetIdx = bestTreatmentIdx ?? treatIndices[0];
      const targetRole = roles[targetIdx];
      const targetMean = means[targetIdx] ?? 0;
      const lowestTreatIdx = treatIndices.reduce((lo, ti) => ((means[ti] ?? 0) < (means[lo] ?? 0) ? ti : lo), treatIndices[0]);

      if (targetMean < baseMean) {
        const extraLow =
          lowestTreatIdx !== targetIdx && (means[lowestTreatIdx] ?? 0) < targetMean
            ? `; ${roles[lowestTreatIdx].displayName} berada paling rendah (${(means[lowestTreatIdx] ?? 0).toFixed(2)}, subset ${groups[lowestTreatIdx]})`
            : '';
        actions.push(
          `Prioritas ${idx === 0 ? 'Utama' : `#${idx + 1}`} — Perbaikan ${lbl} (p = ${anova.pValue.toFixed(4)}, η² = ${eta.toFixed(3)}): Tingkatkan skor ${targetRole.displayName} dari ${targetMean.toFixed(2)} (subset ${groups[targetIdx]}) mendekati/melampaui baseline ${baseMean.toFixed(2)} (selisih ${(targetMean - baseMean).toFixed(2)} poin)${extraLow}.`
        );
      } else {
        actions.push(
          `Keunggulan ${lbl} (p = ${anova.pValue.toFixed(4)}, η² = ${eta.toFixed(3)}): ${targetRole.displayName} (${targetMean.toFixed(2)}, subset ${groups[targetIdx]}) sudah menyamai/melampaui baseline (${baseMean.toFixed(2)}) — pertahankan parameter kunci atribut ini.`
        );
      }
    } else {
      const ordered = roles
        .map((r) => ({ name: r.name, mean: means[r.idx] ?? 0, g: groups[r.idx] || 'a' }))
        .sort((a, b) => b.mean - a.mean);
      actions.push(
        `Atribut Pembeda #${idx + 1} — ${lbl} (p = ${anova.pValue.toFixed(4)}, η² = ${eta.toFixed(3)}): ${ordered[0].name} unggul signifikan (${ordered[0].mean.toFixed(2)}, subset ${ordered[0].g}) dibandingkan ${ordered[ordered.length - 1].name} (${ordered[ordered.length - 1].mean.toFixed(2)}, subset ${ordered[ordered.length - 1].g}).`
      );
    }
  });

  // 3. Catatan Perbaikan Borderline (p >= 0.05 namun p < 0.10 / Friedman sig / Duncan >= 2 subset)
  borderlineAttrs.forEach((lbl) => {
    const info = getBorderlineInfo(results, lbl);
    const means = results.spiderData[lbl] || [];
    if (hasBaseline && bestTreatmentIdx !== null) {
      const baseMean = baseIndices.reduce((acc, bi) => acc + (means[bi] ?? 0), 0) / baseIndices.length;
      const treatMean = means[bestTreatmentIdx] ?? 0;
      if (treatMean < baseMean) {
        actions.push(
          `Perhatian Borderline — ${lbl}: ${info.shortConclusion}. Skor ${roles[bestTreatmentIdx].displayName} (${treatMean.toFixed(2)}) masih di bawah baseline (${baseMean.toFixed(2)}) sehingga disarankan tetap dioptimalkan.`
        );
      }
    } else {
      actions.push(`Perhatian Borderline — ${lbl}: ${info.shortConclusion}.`);
    }
  });

  // 4. Pertahankan Atribut Stabil
  if (stableAttrs.length > 0) {
    actions.push(
      `Pertahankan Atribut Stabil (${stableAttrs.length} atribut tidak berbeda signifikan): ${stableAttrs.join(', ')} sudah relatif setara secara statistik antar sampel — pertahankan konsistensi profil dasarnya agar tidak menurun saat optimasi atribut prioritas.`
    );
  }

  // 5. Uji Ulang / Validasi Lanjutan
  if (hasBaseline) {
    const bestRole = bestTreatmentIdx !== null ? roles[bestTreatmentIdx] : roles[treatIndices[0]];
    if (results.targetEvaluation.passCount < results.targetEvaluation.total) {
      actions.push(
        `Uji Ulang Panel ${results.analysisMode === 'hedonik' ? 'Hedonik' : 'Deskriptif'}: Lakukan pengujian ulang pada ${bestRole.displayName} setelah perbaikan atribut prioritas hingga menyamai/melampaui baseline sebelum melangkah ke tahap validasi skala produksi.`
      );
    } else {
      actions.push(
        `Validasi Lanjutan: Seluruh target baseline telah terpenuhi; ${bestRole.displayName} siap dilanjutkan ke uji validasi konsumen/pilot scale dengan kontrol mutu pada atribut kunci.`
      );
    }
  } else if (results.nPanelists < 30 && results.analysisMode === 'hedonik') {
    actions.push(
      `Validasi Konsumen: Jumlah panelis saat ini (n = ${results.nPanelists}) cocok untuk skrining R&D; disarankan validasi lanjutan minimal 30–60 panelis konsumen sebelum peluncuran.`
    );
  }

  return actions;
}

/**
 * Generates clean, plain-text (zero raw markdown ### or *) structured conclusions & recommendations
 * for BOTH Multi-Sample (2-5) and QC 1-Sample modes. Used consistently by HTML Output, Summary Viewer, Excel, and PDF.
 */
export function buildStructuredConclusion(results: AnalysisResults): StructuredConclusion {
  const modeTitle = results.analysisMode === 'hedonik' ? 'Uji Hedonik (Kesukaan)' : 'Uji Deskriptif (Intensitas)';

  // ========== 1-SAMPLE CONCLUSION (QC WITH TARGET OR PURE DESCRIPTIVE) ==========
  if (results.isQC && results.qcResults) {
    const sampleName = results.sampleNames[0] || 'Sampel A';
    const total = results.qcResults.length;
    const overallQC =
      results.qcResults.find((r) => r.attrKey === results.overallKey) || results.qcResults[results.qcResults.length - 1];
    const sortedByMean = [...results.qcResults].sort((a, b) => b.mean - a.mean);
    const bestAttr = sortedByMean[0];
    const worstAttr = sortedByMean[sortedByMean.length - 1];

    if (!results.targetEnabled) {
      const avgAll =
        results.qcResults.reduce((acc, r) => acc + r.mean, 0) / Math.max(1, total);
      const avgT2b =
        results.qcResults.reduce((acc, r) => acc + r.t2bPct, 0) / Math.max(1, total);
      const top2 = sortedByMean.slice(0, 2);
      const low2 = [...sortedByMean].reverse().slice(0, 2);

      const headline = `PROFIL DESKRIPTIF 1-SAMPEL — ${sampleName} mencatat rata-rata keseluruhan ${avgAll.toFixed(2)} dari skala ${results.scale.points} (rata-rata T2B ${avgT2b.toFixed(1)}%), tertinggi pada ${bestAttr?.attrLabel || '-'} (${bestAttr?.mean.toFixed(2) ?? '0.00'}).`;
      const paragraphs: string[] = [
        `Evaluasi profil sensori 1 sampel (${modeTitle}, tanpa target benchmark) dilakukan terhadap ${sampleName} melibatkan ${results.nPanelists} panelis pada ${total} atribut (skala 1–${results.scale.points}).`,
        overallQC
          ? `Pada atribut kunci ${overallQC.attrLabel}, ${sampleName} memperoleh skor rata-rata ${overallQC.mean.toFixed(2)} ± ${overallQC.stdDev.toFixed(2)} (95% CI: ${overallQC.ciLower.toFixed(2)}–${overallQC.ciUpper.toFixed(2)}; T2B ≥ ${results.scale.threshold} sebesar ${overallQC.t2bPct.toFixed(1)}%).`
          : '',
      ].filter(Boolean);

      const sections: { heading: string; items: string[] }[] = [
        {
          heading: 'Ringkasan Profil Sensori 1 Sampel',
          items: [
            `Rata-rata Keseluruhan (${total} atribut): ${avgAll.toFixed(2)} / ${results.scale.points} (rata-rata T2B: ${avgT2b.toFixed(1)}%).`,
            `Atribut Tertinggi: ${top2.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)}, T2B ${r.t2bPct.toFixed(0)}%)`).join(', ')}.`,
            worstAttr && worstAttr !== bestAttr
              ? `Atribut Terendah: ${low2.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)}, T2B ${r.t2bPct.toFixed(0)}%)`).join(', ')}.`
              : '',
          ].filter(Boolean),
        },
      ];

      const recommendations: string[] = [
        worstAttr
          ? `Fokus Optimasi: Evaluasi atribut dengan skor relatif terendah (${worstAttr.attrLabel}, mean ${worstAttr.mean.toFixed(2)}) bila ingin meningkatkan profil sensori secara keseluruhan.`
          : `Dokumentasikan profil sensori ${sampleName} sebagai data dasar (baseline) untuk pembandingan pengembangan berikutnya.`,
        bestAttr
          ? `Pertahankan Kekuatan Produk: Jaga konsistensi pada atribut unggulan (${bestAttr.attrLabel}, mean ${bestAttr.mean.toFixed(2)}, T2B ${bestAttr.t2bPct.toFixed(0)}%).`
          : '',
      ].filter(Boolean);

      return {
        title: `Kesimpulan & Rekomendasi Profil Sensori — ${sampleName}`,
        headline,
        paragraphs,
        sections,
        recommendations,
      };
    }

    const target = results.qcTargetVal ?? 4.0;
    const passed = results.qcResults.filter((r) => r.passedTarget);
    const failed = results.qcResults.filter((r) => !r.passedTarget);
    const sigBelow = failed.filter((r) => r.sigDiffFromTarget && r.deviation < 0);

    const verdict =
      failed.length === 0
        ? `LOLOS STANDAR QC — Seluruh ${total} atribut ${sampleName} memenuhi atau melampaui target minimal ${target.toFixed(2)}.`
        : sigBelow.length > 0
          ? `PERLU TINDAKAN KOREKTIF (CAPA) — ${failed.length} dari ${total} atribut berada di bawah target ${target.toFixed(2)} (${sigBelow.length} di antaranya turun signifikan secara statistik, p < 0,05).`
          : `MEMENUHI SEBAGIAN (${passed.length}/${total} atribut lolos) — Deviasi di bawah target ${target.toFixed(2)} belum signifikan secara statistik, tetapi perlu pemantauan batch.`;

    const paragraphs: string[] = [
      `Evaluasi Quality Control 1 Sampel (${modeTitle}) dilakukan terhadap ${sampleName} dengan melibatkan ${results.nPanelists} panelis dan standar target minimal ${target.toFixed(2)} pada skala 1–${results.scale.points}.`,
      overallQC
        ? `Pada atribut utama ${overallQC.attrLabel}, ${sampleName} memperoleh skor rata-rata ${overallQC.mean.toFixed(2)} ± ${overallQC.stdDev.toFixed(2)} (95% CI: ${overallQC.ciLower.toFixed(2)}–${overallQC.ciUpper.toFixed(2)}; T2B ${overallQC.t2bPct.toFixed(1)}%), dengan deviasi ${overallQC.deviation >= 0 ? '+' : ''}${overallQC.deviation.toFixed(2)} terhadap target (One-Sample t-test: t = ${formatStat(overallQC.tStat, 2)}, ${formatPExpr(overallQC.pValue)}).`
        : '',
    ].filter(Boolean);

    const sections: { heading: string; items: string[] }[] = [
      {
        heading: 'Ringkasan Kinerja Atribut vs Target QC',
        items: [
          `Atribut Lolos Target (≥ ${target.toFixed(2)}): ${passed.length}/${total} (${passed.length > 0 ? passed.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)})`).join(', ') : 'Tidak ada'}).`,
          `Atribut Di Bawah Target (< ${target.toFixed(2)}): ${failed.length}/${total} (${failed.length > 0 ? failed.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)}, ${formatPExpr(r.pValue)})`).join(', ') : 'Tidak ada'}).`,
          bestAttr
            ? `Performa Tertinggi: ${bestAttr.attrLabel} (${bestAttr.mean.toFixed(2)}, T2B ${bestAttr.t2bPct.toFixed(1)}%).`
            : '',
          worstAttr && worstAttr !== bestAttr
            ? `Performa Terendah: ${worstAttr.attrLabel} (${worstAttr.mean.toFixed(2)}, T2B ${worstAttr.t2bPct.toFixed(1)}%).`
            : '',
        ].filter(Boolean),
      },
    ];

    const recommendations: string[] = [];
    if (failed.length === 0) {
      recommendations.push(
        `Release Batch: ${sampleName} dinyatakan layak rilis karena 100% atribut memenuhi standar QC (≥ ${target.toFixed(2)}).`
      );
      recommendations.push(
        `Dokumentasikan parameter proses produksi batch ini sebagai referensi standar emas (golden batch) untuk menjaga konsistensi mutu.`
      );
    } else {
      if (sigBelow.length > 0) {
        recommendations.push(
          `Prioritas Perbaikan Segera (Hold / CAPA): Lakukan investigasi bahan baku dan parameter proses untuk atribut yang turun signifikan (${sigBelow.map((r) => r.attrLabel).join(', ')}).`
        );
      }
      const marginalFails = failed.filter((r) => !r.sigDiffFromTarget);
      if (marginalFails.length > 0) {
        recommendations.push(
          `Monitoring Ketat: Atribut ${marginalFails.map((r) => r.attrLabel).join(', ')} berada sedikit di bawah target tanpa perbedaan signifikan; tingkatkan frekuensi pengecekan in-process QC dan jumlah panelis pada evaluasi ulang.`
        );
      }
      recommendations.push(
        `Pertahankan kekuatan pada atribut ${bestAttr?.attrLabel || 'unggulan'} agar penyesuaian formula/proses tidak menurunkan atribut yang sudah lolos.`
      );
    }

    return {
      title: `Kesimpulan & Rekomendasi QC — ${sampleName}`,
      headline: verdict,
      paragraphs,
      sections,
      recommendations,
    };
  }

  // ========== MULTI-SAMPLE (2-5) CONCLUSION ==========
  const k = results.numSamples;
  const labels = results.spiderLabels;
  const sigAttrs: string[] = [];
  const nonSigAttrs: string[] = [];

  labels.forEach((lbl) => {
    const info = getPrimarySigInfo(results, lbl);
    if (info.isSig) sigAttrs.push(lbl);
    else nonSigAttrs.push(lbl);
  });

  const overallMeans = results.spiderData[results.overallLabel] || [];
  let topOverallIdx = 0;
  overallMeans.forEach((m, i) => {
    if (m > (overallMeans[topOverallIdx] ?? -Infinity)) topOverallIdx = i;
  });
  const topOverallSample = results.sampleNames[topOverallIdx] || 'Sampel A';
  const topOverallScore = overallMeans[topOverallIdx] ?? 0;

  const pref = results.preference;
  const prefWinner = pref.hasData ? pref.ranking[0] : null;
  const evalRes = results.targetEvaluation;
  const topDriver = results.driversOfLiking[0] || null;
  const overallSig = getPrimarySigInfo(results, results.overallLabel);

  // Smart conjunction between Overall winner & Preference winner (never hardcoded "Namun"!)
  let alignmentText = '';
  if (prefWinner && !pref.isTie) {
    if (prefWinner.idx === topOverallIdx) {
      alignmentText = `Temuan ini selaras dengan Uji Preferensi di mana ${prefWinner.name} juga menempati Peringkat #1 (${prefWinner.percentage.toFixed(1)}% skor Borda).`;
    } else {
      alignmentText = `Sebagai catatan strategis, pada Uji Preferensi panelis justru menempatkan ${prefWinner.name} di Peringkat #1 (${prefWinner.percentage.toFixed(1)}% skor Borda), berbeda dari pemenang rata-rata ${results.overallLabel} (${topOverallSample}).`;
    }
  } else if (pref.isTie && pref.ranking.length >= 2) {
    alignmentText = `Pada Uji Preferensi terjadi hasil seri (tie) pada posisi puncak antara ${pref.ranking[0].name} dan ${pref.ranking[1].name} dengan skor Borda sama (${pref.ranking[0].score}).`;
  }

  const methodHeadline = results.useFriedmanFallback
    ? 'Uji Non-Parametrik Friedman (Fallback Otomatis karena asumsi normalitas/homogenitas tidak terpenuhi)'
    : results.modelLabel;

  const headline =
    sigAttrs.length > 0
      ? `Terdapat perbedaan signifikan pada ${sigAttrs.length} dari ${labels.length} atribut (${methodHeadline}), dengan performa puncak ${results.overallLabel} pada ${topOverallSample} (${topOverallScore.toFixed(2)}).`
      : `Tidak ditemukan perbedaan signifikan secara statistik pada seluruh ${labels.length} atribut (${methodHeadline}); performa tertinggi secara numerik dicatat oleh ${topOverallSample} (${topOverallScore.toFixed(2)}).`;

  const paragraphs: string[] = [
    `Analisis ${modeTitle} membandingkan ${k} sampel (${results.sampleNames.join(', ')}) dengan ${results.nPanelists} panelis menggunakan acuan signifikansi utama ${methodHeadline}.`,
    `Pada parameter kunci ${results.overallLabel}, ${topOverallSample} meraih rata-rata tertinggi (${topOverallScore.toFixed(2)} / ${results.scale.points}) dengan signifikansi ${overallSig.method} (${overallSig.statLabel} = ${overallSig.statVal}, ${formatPExpr(overallSig.pValue)}, ${overallSig.isSig ? 'Signifikan' : 'Tidak Signifikan'}). ${alignmentText}`.trim(),
  ];

  // Section 1: Statistical Findings
  const statItems: string[] = [
    `Atribut Berbeda Signifikan (p < 0,05): ${sigAttrs.length > 0 ? sigAttrs.join(', ') : 'Tidak ada'}.`,
    `Atribut Tidak Berbeda Signifikan (p ≥ 0,05): ${nonSigAttrs.length > 0 ? nonSigAttrs.join(', ') : 'Tidak ada'}.`,
  ];

  // Note any non-significant ANOVA attribute that still split into >= 2 Duncan subsets
  const duncanOnlyAttrs = getDuncanMultiSubsetAttributes(results).filter(
    (lbl) => !sigAttrs.includes(lbl)
  );
  if (duncanOnlyAttrs.length > 0 && !results.useFriedmanFallback) {
    duncanOnlyAttrs.forEach((lbl) => {
      const a = results.anovaResults[lbl];
      if (!a) return;
      const ordered = a.sampleMeans
        .map((m, i) => ({ name: results.sampleNames[i], mean: m, g: a.duncanGroups[i] }))
        .sort((x, y) => y.mean - x.mean);
      const hi = ordered[0];
      const lo = ordered[ordered.length - 1];
      statItems.push(
        `Catatan Post Hoc Duncan pada ${lbl} (ANOVA p = ${a.pValue.toFixed(3)}): terdapat perbedaan berpasangan antara ${hi.name} (${hi.mean.toFixed(2)}${hi.g}) dan ${lo.name} (${lo.mean.toFixed(2)}${lo.g}).`
      );
    });
  }

  if (!evalRes.error && evalRes.total > 0) {
    const pctTarget = ((evalRes.passCount / evalRes.total) * 100).toFixed(0);
    statItems.push(
      `Pencapaian Target (${results.targetRawInput}): ${evalRes.passCount} dari ${evalRes.total} atribut (${pctTarget}%) memenuhi target.`
    );
  }

  if (results.analysisMode === 'hedonik' && topDriver) {
    const driverList = results.driversOfLiking
      .slice(0, 3)
      .map((d) => `${d.attrLabel} (d = ${d.val.toFixed(3)}, ${formatPExpr(d.pValue)})`)
      .join(', ');
    statItems.push(`Driver of Liking Utama (Somers' d terhadap ${results.overallLabel}): ${driverList}.`);
  }

  if (results.cronbachResults.length > 0) {
    const reliabText = results.cronbachResults
      .map((c) => `${c.sampleName}: α = ${c.alpha.toFixed(3)} (${c.level})`)
      .join('; ');
    statItems.push(`Konsistensi Internal Panelis (Cronbach's Alpha lintas atribut): ${reliabText}.`);
  }

  // Section 2: Sample-by-sample highlights
  const sampleItems = results.sampleNames.map((name, si) => {
    const scores = labels.map((lbl) => ({
      lbl,
      mean: results.spiderData[lbl]?.[si] ?? 0,
      duncan: results.anovaResults[lbl]?.duncanGroups?.[si] || '',
    }));
    const sorted = [...scores].sort((a, b) => b.mean - a.mean);
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    const ov = results.spiderData[results.overallLabel]?.[si] ?? 0;
    const t2bSample = results.t2bTables[si];
    const ovT2B = t2bSample?.targetAttrs.find((t) => t.key === results.overallKey)?.targetMarginalPct;
    const t2bNote = ovT2B !== undefined ? `, Marginal T2B ${results.overallLabel} ${ovT2B.toFixed(1)}%` : '';
    return `${name}: ${results.overallLabel} = ${ov.toFixed(2)}${t2bNote}. Unggul di ${best?.lbl} (${best?.mean.toFixed(2)}), paling rendah di ${worst?.lbl} (${worst?.mean.toFixed(2)}).`;
  });

  // Actionable R&D Recommendations
  const recommendations: string[] = [];

  if (!evalRes.error && evalRes.total > 0) {
    const failedTargetAttrs = evalRes.details.filter((d) => !d.pass).map((d) => d.attrLabel);
    if (failedTargetAttrs.length === 0) {
      recommendations.push(
        `Target Formulasi Tercapai Penuh: Sampel perlakuan memenuhi seluruh kriteria "${results.targetRawInput}" (100% atribut lolos) dan siap maju ke tahap validasi skala pilot atau consumer test lebih luas.`
      );
    } else {
      recommendations.push(
        `Reformulasi Terfokus: Perbaiki ${failedTargetAttrs.length} atribut yang belum memenuhi target "${results.targetRawInput}", yaitu ${failedTargetAttrs.join(', ')}.`
      );
    }
  }

  if (results.analysisMode === 'hedonik' && topDriver) {
    recommendations.push(
      `Prioritas Driver of Liking: Fokuskan optimasi pada atribut ${topDriver.attrLabel} (d = ${topDriver.val.toFixed(3)}) karena memiliki kontribusi paling kuat dalam mendongkrak ${results.overallLabel}.`
    );
  }

  if (prefWinner && !pref.isTie && prefWinner.idx !== topOverallIdx) {
    recommendations.push(
      `Validasi Pemilihan Kandidat: Karena ${topOverallSample} unggul di rata-rata ${results.overallLabel} tetapi ${prefWinner.name} menang di Preferensi langsung, lakukan analisis komentar panelis (kolom ALASAN) untuk menggabungkan keunggulan kedua formula.`
    );
  } else {
    recommendations.push(
      `Kandidat Utama: Jadikan ${topOverallSample} sebagai acuan utama pengembangan lanjutan dengan tetap menjaga stabilitas atribut unggulannya.`
    );
  }

  if (results.nPanelists < 30 && results.analysisMode === 'hedonik') {
    recommendations.push(
      `Penguatan Daya Statistik: Jumlah panelis saat ini (n = ${results.nPanelists}) cocok untuk skrining internal R&D; disarankan uji lanjutan minimal 30–60 panelis untuk validasi pasar.`
    );
  }

  return {
    title: `Kesimpulan & Rekomendasi Strategis (${modeTitle})`,
    headline,
    paragraphs,
    sections: [
      { heading: 'Ringkasan Temuan Statistik', items: statItems },
      { heading: 'Profil Singkat Per Sampel', items: sampleItems },
    ],
    recommendations,
  };
}

/**
 * Generates a concise summary string for the local Panduan WebSPSS chatbot ("Jelaskan Hasil Terakhir").
 */
export function generateChatbotAnalysisSummary(results: AnalysisResults | null): string {
  if (!results) {
    return 'Belum ada hasil analisis pada sesi ini. Silakan klik tombol Analisis Lengkap atau Profesional terlebih dahulu, lalu tanyakan lagi agar saya bisa membacakan hasilnya.';
  }

  const conc = buildStructuredConclusion(results);
  const lines: string[] = [
    `📊 Ringkasan Hasil Terakhir (${results.timestamp}):`,
    `• ${conc.headline}`,
    ...conc.paragraphs.map((p) => `• ${p}`),
  ];

  if (conc.recommendations.length > 0) {
    lines.push('');
    lines.push('💡 Rekomendasi Utama:');
    conc.recommendations.slice(0, 3).forEach((rec, i) => {
      lines.push(`${i + 1}. ${rec}`);
    });
  }

  return lines.join('\n');
}

export interface QualitativeThemeRow {
  theme: string;
  panelistCount: number;
  totalPanelists: number;
  pct: number;
  positiveSummary: string;
  criticismSummary: string;
}

export interface QualitativeCommentAnalysis {
  hasComments: boolean;
  totalPanelists: number;
  commentingPanelists: number;
  themes: QualitativeThemeRow[];
}

/**
 * Extracts unique non-empty panelist department names from Data Editor rows (e.g., "QA, QC, Produksi").
 */
export function extractUniqueDepartments(dataRows: Record<string, string | number>[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  dataRows.forEach((row) => {
    const raw = String(row['Departement'] ?? '').trim();
    if (!raw || raw === '-') return;
    const norm = raw.toLowerCase();
    if (!seen.has(norm)) {
      seen.add(norm);
      list.push(raw);
    }
  });
  return list;
}

const COMMENT_THEMES: { name: string; regex: RegExp }[] = [
  {
    name: 'Profil Rasa & Keseimbangan Bumbu',
    regex:
      /rasa|bumbu|manis|asin|gurih|umami|pedas|asam|pahit|hambar|keasinan|kemanisan|aftertaste|teriyaki|saus|flavor|flavour|off[- ]?flavor|amis|enak|lezat|sedap|balance|seimbang/i,
  },
  {
    name: 'Penampilan & Bentuk Produk',
    regex:
      /penampilan|tampil|bentuk|utuh|hancur|sobek|potong|ukuran|besar|kecil|rapi|berantakan|padat|kompak|visual|porsi|lembar/i,
  },
  {
    name: 'Tekstur, Keempukan & Juiciness',
    regex:
      /tekstur|empuk|alot|keras|lembut|kenyal|renyah|crispy|juicy|juiciness|basah|kering|dry|seret|lembek|lumer|digigit|gigit|menyatu|crunchy|moist/i,
  },
  {
    name: 'Warna & Aroma',
    regex:
      /warna|pucat|gelap|coklat|cokelat|glossy|mengkilap|kilap|glaze|browning|gosong|aroma|bau|wangi|harum|smoky|beraroma/i,
  },
];

const NEGATIVE_COMMENT_REGEX =
  /kurang|terlalu|tidak|tdk|nggak|gak|\bga\b|belum|hancur|kering|\bdry\b|pucat|alot|keras|hambar|amis|gosong|keasinan|kemanisan|perlu|improve|perbaik|sobek|lembek|seret|berlebih|pahit|asam|berantakan/i;

const POSITIVE_COMMENT_REGEX =
  /enak|\bpas\b|balance|seimbang|utuh|empuk|lembut|juicy|gurih|glossy|mengkilap|wangi|harum|suka|bagus|baik|mantap|\boke\b|\bok\b|cocok|sesuai|paling|favorit|lezat|sedap|renyah|crispy|kenyal|rapi|menarik/i;

interface RawCommentEntry {
  panelistIdx: number;
  sampleLabel: string;
  text: string;
}

function summarizeGroupedSnippets(entries: RawCommentEntry[], emptyFallback: string): string {
  if (entries.length === 0) return emptyFallback;
  const bySample = new Map<string, { count: number; quotes: string[] }>();
  entries.forEach((e) => {
    const entry = bySample.get(e.sampleLabel) || { count: 0, quotes: [] };
    const clean = e.text.replace(/\s+/g, ' ').trim();
    if (clean) {
      entry.count += 1;
      if (!entry.quotes.includes(clean)) {
        entry.quotes.push(clean);
      }
    }
    bySample.set(e.sampleLabel, entry);
  });

  const parts: string[] = [];
  bySample.forEach(({ count, quotes }, sampleLabel) => {
    if (count === 0) return;
    const shown = quotes
      .slice(0, 2)
      .map((q) => (q.length > 72 ? `${q.slice(0, 69)}…` : q))
      .join('; ');
    parts.push(`${sampleLabel} (${count} catatan): "${shown}"`);
  });
  return parts.length > 0 ? parts.join('. ') : emptyFallback;
}

/**
 * Deterministically aggregates per-sample KOMENTAR* columns + overall ALASAN column into
 * sensory themes with panelist frequency, positive findings, and improvement notes for LHP Tabel 12.
 */
export function analyzeQualitativeComments(
  results: AnalysisResults,
  dataRows: Record<string, string | number>[]
): QualitativeCommentAnalysis {
  const roles = getSampleRoles(results);
  const k = results.numSamples;
  const totalPanelists = results.nPanelists || dataRows.length || 1;
  const entries: RawCommentEntry[] = [];
  const commentingSet = new Set<number>();

  dataRows.forEach((row, pIdx) => {
    // 1. Per-sample KOMENTAR columns (KOMENTAR, KOMENTAR2, ...)
    for (let si = 0; si < k; si++) {
      const colKey = si === 0 ? 'KOMENTAR' : `KOMENTAR${si + 1}`;
      const txt = String(row[colKey] ?? '').trim();
      if (txt && txt !== '-') {
        commentingSet.add(pIdx);
        const sLabel = results.isQC
          ? results.sampleNames[si] || 'Sampel QC'
          : roles[si]?.displayName || results.sampleNames[si] || `Sampel ${si + 1}`;
        entries.push({ panelistIdx: pIdx, sampleLabel: sLabel, text: txt });
      }
    }

    // 2. Overall preference ALASAN column (attributed to panelist's Rank #1 sample if available)
    const alasanTxt = String(row['ALASAN'] ?? '').trim();
    if (alasanTxt && alasanTxt !== '-') {
      commentingSet.add(pIdx);
      let sLabel = 'Preferensi Umum';
      const prefRow = results.preference.panelistRows.find((pr) => pr.no === pIdx + 1);
      if (prefRow && prefRow.ranks[0] && prefRow.ranks[0] !== '-') {
        const matchedIdx = results.sampleNames.findIndex((n) => n === prefRow.ranks[0]);
        sLabel =
          matchedIdx >= 0 && roles[matchedIdx]
            ? `Pemilih ${roles[matchedIdx].displayName}`
            : `Pemilih ${prefRow.ranks[0]}`;
      } else if (results.isQC) {
        sLabel = results.sampleNames[0] || 'Sampel QC';
      }
      entries.push({ panelistIdx: pIdx, sampleLabel: sLabel, text: alasanTxt });
    }
  });

  if (entries.length === 0) {
    return {
      hasComments: false,
      totalPanelists,
      commentingPanelists: 0,
      themes: [],
    };
  }

  const themeBuckets = new Map<
    string,
    { panelists: Set<number>; positives: RawCommentEntry[]; criticisms: RawCommentEntry[] }
  >();

  const ensureBucket = (name: string) => {
    if (!themeBuckets.has(name)) {
      themeBuckets.set(name, { panelists: new Set(), positives: [], criticisms: [] });
    }
    return themeBuckets.get(name)!;
  };

  entries.forEach((entry) => {
    const matchedThemes = COMMENT_THEMES.filter((t) => t.regex.test(entry.text)).map((t) => t.name);
    const assignedThemes = matchedThemes.length > 0 ? matchedThemes : ['Catatan Umum Panelis'];

    const isNeg = NEGATIVE_COMMENT_REGEX.test(entry.text);
    const isPos = POSITIVE_COMMENT_REGEX.test(entry.text);

    assignedThemes.forEach((themeName) => {
      const bucket = ensureBucket(themeName);
      bucket.panelists.add(entry.panelistIdx);
      if (isNeg && !isPos) {
        bucket.criticisms.push(entry);
      } else if (isPos && !isNeg) {
        bucket.positives.push(entry);
      } else if (isNeg && isPos) {
        bucket.positives.push(entry);
        bucket.criticisms.push(entry);
      } else {
        bucket.positives.push(entry);
      }
    });
  });

  const themes: QualitativeThemeRow[] = Array.from(themeBuckets.entries())
    .map(([theme, data]) => ({
      theme,
      panelistCount: data.panelists.size,
      totalPanelists,
      pct: (data.panelists.size / totalPanelists) * 100,
      positiveSummary: summarizeGroupedSnippets(
        data.positives,
        'Belum ada catatan positif spesifik pada tema ini.'
      ),
      criticismSummary: summarizeGroupedSnippets(
        data.criticisms,
        'Tidak ada catatan kritik khusus dari panelis pada tema ini.'
      ),
    }))
    .sort((a, b) => b.panelistCount - a.panelistCount);

  return {
    hasComments: true,
    totalPanelists,
    commentingPanelists: commentingSet.size,
    themes,
  };
}

// =============================================================================
// PLAIN-LANGUAGE INDONESIAN NARRATIVE BUILDERS (LHP & SUMMARY EXCEL)
// Gaya bahasa lugas, koma desimal Indonesia (4,36 / 44,0%), tanpa jargon statistik di kalimat narasi.
// =============================================================================

/** Formats a number with Indonesian comma decimal separator for narrative text (e.g. 4.36 -> "4,36"). */
export function fmtId(val: number, digits = 2): string {
  if (!Number.isFinite(val)) return '-';
  return val.toFixed(digits).replace('.', ',');
}

/** Formats a percentage with Indonesian comma decimal separator for narrative text (e.g. 44.0 -> "44,0%"). */
export function fmtPctId(val: number, digits = 1): string {
  if (!Number.isFinite(val)) return '-';
  return `${val.toFixed(digits).replace('.', ',')}%`;
}

function joinListId(items: string[], conjunction = 'dan'): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')}, ${conjunction} ${items[items.length - 1]}`;
}

/**
 * Formats Duncan table Keterangan cell cleanly like LHP example:
 * "Standar (Tertinggi — 92% skor ≥ 4)" or "Signifikan lebih rendah (28% skor ≥ 4)".
 */
export function formatDuncanKeteranganWithT2B(
  itemIdx: number,
  group: string,
  orderedDesc: { si: number; mean: number; group: string }[],
  subsetCount: number,
  baselineSet: Set<number>,
  t2bPct?: number,
  threshold = 4
): string {
  const baseKet = getDuncanRowKeterangan(itemIdx, group, orderedDesc, subsetCount, baselineSet);
  if (t2bPct === undefined || !Number.isFinite(t2bPct)) return baseKet;
  const pctStr = `${Math.round(t2bPct)}% skor ≥ ${threshold}`;
  if (baseKet.endsWith(')')) {
    return `${baseKet.slice(0, -1)} — ${pctStr})`;
  }
  return `${baseKet} (${pctStr})`;
}

/**
 * Produces 2 plain-language summary paragraphs directly under the ANOVA / Significance table
 * (matching LHP example: zero p-value / η² / subset jargon inside sentences).
 */
export function buildPlainAnovaSummary(results: AnalysisResults): string[] {
  const roles = getSampleRoles(results);
  const nAttrs = results.spiderLabels.length;
  const sigAttrs = results.useFriedmanFallback
    ? results.spiderLabels.filter((lbl) => getPrimarySigInfo(results, lbl).isSig)
    : getAnovaSignificantAttributes(results);
  const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));

  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    treatIndices.length > 0 &&
    !results.targetEvaluation.error;

  const paragraphs: string[] = [];

  // Paragraph 1: Significant attributes & who leads
  if (sigAttrs.length > 0) {
    // Count how often each sample leads significant attributes
    const winCounts = new Map<number, number>();
    sigAttrs.forEach((lbl) => {
      const means = results.spiderData[lbl] || [];
      let bestIdx = 0;
      means.forEach((v, i) => {
        if (v > (means[bestIdx] ?? -Infinity)) bestIdx = i;
      });
      winCounts.set(bestIdx, (winCounts.get(bestIdx) || 0) + 1);
    });
    const sortedLeaders = Array.from(winCounts.entries()).sort((a, b) => b[1] - a[1]);
    const [topLeaderIdx, topWinCnt] = sortedLeaders[0] || [0, 0];
    const topLeaderRole = roles[topLeaderIdx];
    const otherNames = roles
      .filter((r) => r.idx !== topLeaderIdx)
      .map((r) => r.displayName);

    let leaderSentence = '';
    if (topLeaderRole && topWinCnt === sigAttrs.length) {
      const attrRef =
        sigAttrs.length === 1
          ? 'atribut tersebut'
          : `seluruh ${sigAttrs.length} atribut utama tersebut`;
      leaderSentence = ` Pada ${attrRef}, ${topLeaderRole.displayName} masih lebih unggul dibandingkan ${joinListId(otherNames, 'maupun')}.`;
    } else if (topLeaderRole && topWinCnt >= Math.ceil(sigAttrs.length / 2)) {
      leaderSentence = ` ${topLeaderRole.displayName} unggul pada sebagian besar atribut yang berbeda nyata (${topWinCnt} dari ${sigAttrs.length} atribut).`;
    } else {
      leaderSentence = ' Keunggulan pada atribut yang berbeda nyata tersebar di antara sampel yang diuji.';
    }

    paragraphs.push(
      `Dari ${nAttrs} atribut yang dinilai oleh ${results.nPanelists} panelis, terdapat ${sigAttrs.length} atribut yang berbeda nyata (signifikan), yaitu ${joinListId(sigAttrs)}.${leaderSentence}`
    );
  } else {
    paragraphs.push(
      `Dari ${nAttrs} atribut yang dinilai oleh ${results.nPanelists} panelis, tidak ada atribut yang berbeda nyata antar sampel — secara keseluruhan performa semua sampel relatif setara.`
    );
  }

  // Paragraph 2: Equivalent (non-significant) attributes & target attainment
  const borderlineAttrs = nonSigAttrs.filter((lbl) => getBorderlineInfo(results, lbl).isBorderline);
  const borderlineClause =
    borderlineAttrs.length > 0
      ? ` Sebagai catatan, ${joinListId(borderlineAttrs)} memiliki selisih skor yang cukup dekat dengan batas perbedaan nyata sehingga tetap perlu dicermati.`
      : '';

  if (nonSigAttrs.length > 0) {
    let targetClause = '';
    if (hasBaseline && results.targetEvaluation.total > 0) {
      const baseNames = joinListId(baseIndices.map((i) => roles[i].displayName));
      const treatNames = joinListId(treatIndices.map((i) => roles[i].shortRole || roles[i].name));
      const passedDetails = results.targetEvaluation.details.filter((d) => d.pass);
      const passCount = results.targetEvaluation.passCount;
      const total = results.targetEvaluation.total;

      if (passCount === total) {
        targetClause = ` Seluruh ${total} atribut perlakuan (${treatNames}) sudah menyamai atau melampaui target ${baseNames}.`;
      } else if (passCount > 0) {
        const detailSnippet =
          passedDetails.length <= 2
            ? passedDetails
                .map((d) => {
                  const means = results.spiderData[d.attrLabel] || [];
                  const tParts = treatIndices
                    .map((ti) => `${roles[ti].shortRole || roles[ti].name} = ${fmtId(means[ti] ?? 0)}`)
                    .join('; ');
                  const bParts = baseIndices
                    .map((bi) => `${roles[bi].shortRole || roles[bi].name} = ${fmtId(means[bi] ?? 0)}`)
                    .join('; ');
                  return `${d.attrLabel}: ${tParts} vs ${bParts}`;
                })
                .join(' | ')
            : joinListId(passedDetails.map((d) => d.attrLabel));
        targetClause = ` Artinya, profil dasar ${treatNames} sudah mendekati standar, namun baru ${passCount} dari ${total} atribut (${detailSnippet}) yang mencapai target minimal menyamai ${baseNames}.`;
      } else {
        targetClause = ` Meskipun demikian, belum ada atribut pada ${treatNames} yang skor rata-ratanya mencapai atau melampaui target ${baseNames}.`;
      }
    }

    paragraphs.push(
      `Sebaliknya, ${nonSigAttrs.length} atribut lainnya sudah setara secara statistik (tidak berbeda nyata), meliputi ${joinListId(nonSigAttrs)}.${targetClause}${borderlineClause}`
    );
  } else if (hasBaseline && results.targetEvaluation.total > 0) {
    const baseNames = joinListId(baseIndices.map((i) => roles[i].displayName));
    paragraphs.push(
      `Seluruh ${nAttrs} atribut menunjukkan perbedaan nyata antar sampel, dengan ${results.targetEvaluation.passCount} dari ${results.targetEvaluation.total} atribut mencapai target minimal menyamai ${baseNames}.`
    );
  }

  return paragraphs;
}

/**
 * Produces 1 direct, plain-Indonesian Pembahasan paragraph under each significant Duncan table
 * (no p-value, η², subset a/b, or Acceptable/Need Improvement jargon).
 */
export function buildPlainDuncanSummary(results: AnalysisResults, attrLabel: string): string {
  const anova = results.anovaResults[attrLabel];
  if (!anova) return '';

  const roles = getSampleRoles(results);
  const npctArr = results.hedonikNPct[attrLabel] || [];
  const ordered = roles
    .map((r) => ({
      ...r,
      mean: anova.sampleMeans[r.idx] ?? 0,
      group: anova.duncanGroups[r.idx] || 'a',
      npct: npctArr[r.idx],
    }))
    .sort((a, b) => b.mean - a.mean);

  if (ordered.length < 2) return '';

  const top = ordered[0];
  const sameAsTop = ordered.slice(1).filter((it) => sharesDuncanLetter(it.group, top.group));
  const lowerThanTop = ordered.slice(1).filter((it) => !sharesDuncanLetter(it.group, top.group));

  const formatItem = (it: (typeof ordered)[number]) => `${it.displayName} (${fmtId(it.mean)})`;
  const parts: string[] = [];

  if (sameAsTop.length > 0 && lowerThanTop.length > 0) {
    const gapMin = top.mean - lowerThanTop[0].mean;
    const gapMax = top.mean - lowerThanTop[lowerThanTop.length - 1].mean;
    const gapStr =
      lowerThanTop.length > 1 && Math.abs(gapMax - gapMin) >= 0.05
        ? `terpaut ${fmtId(gapMin)}–${fmtId(gapMax)} poin`
        : `terpaut ${fmtId(gapMax)} poin`;
    parts.push(
      `Pada atribut ${attrLabel}, ${formatItem(top)} mencatat skor tertinggi dan setara secara statistik dengan ${joinListId(sameAsTop.map(formatItem))}, sedangkan ${joinListId(lowerThanTop.map(formatItem))} berada lebih rendah secara nyata (${gapStr} di bawah nilai tertinggi).`
    );
  } else if (lowerThanTop.length > 0) {
    const gapMin = top.mean - lowerThanTop[0].mean;
    const gapMax = top.mean - lowerThanTop[lowerThanTop.length - 1].mean;
    const gapStr =
      lowerThanTop.length > 1 && Math.abs(gapMax - gapMin) >= 0.05
        ? `terpaut ${fmtId(gapMin)}–${fmtId(gapMax)} poin`
        : `terpaut ${fmtId(gapMax)} poin`;

    // Check if the lower samples themselves differ from each other
    const distinctLowGroups = new Set(lowerThanTop.map((x) => x.group));
    const lowTail =
      lowerThanTop.length >= 2 && distinctLowGroups.size === 1
        ? `${joinListId(lowerThanTop.map(formatItem))} sama-sama lebih rendah secara nyata (${gapStr})`
        : `${joinListId(lowerThanTop.map(formatItem))} lebih rendah secara nyata (${gapStr})`;

    parts.push(
      `Skor ${attrLabel} ${formatItem(top)} paling tinggi dibandingkan sampel lain, sedangkan ${lowTail}.`
    );
  } else {
    parts.push(
      `Skor ${attrLabel} tertinggi dicatat oleh ${formatItem(top)}, dan selisih antar sampel masih berada dalam kelompok yang berdekatan.`
    );
  }

  // Add brief panelist T2B contrast between top and lowest sample
  const lowest = ordered[ordered.length - 1];
  if (top.npct && lowest.npct && top.idx !== lowest.idx) {
    parts.push(
      `Proporsi panelis yang memberi skor ≥ ${results.scale.threshold} mencapai ${Math.round(top.npct.pct)}% pada ${top.displayName}, berbanding ${Math.round(lowest.npct.pct)}% pada ${lowest.displayName}.`
    );
  }

  return parts.join(' ');
}

export interface PlainSpiderSampleBlock {
  sampleIdx: number;
  header: string;
  overall: string;
  strength: string;
  improvement: string;
}

/**
 * Generates LHP-style 3-point Spider Plot commentary for EVERY sample
 * (Secara Keseluruhan, Keunggulan, Perlu Perbaikan / Catatan) using Indonesian comma decimals.
 */
export function buildPlainSpiderSampleBlocks(results: AnalysisResults): PlainSpiderSampleBlock[] {
  const roles = getSampleRoles(results);
  const nAttrs = results.spiderLabels.length;
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const hasBaseline =
    !results.isQC &&
    results.targetEnabled &&
    baseIndices.length > 0 &&
    !results.targetEvaluation.error;

  const sampleData = roles.map((role) => {
    const entries = results.spiderLabels.map((lbl) => ({
      lbl,
      val: results.spiderData[lbl]?.[role.idx] ?? 0,
    }));
    const avg = entries.reduce((acc, e) => acc + e.val, 0) / Math.max(1, entries.length);
    const sorted = [...entries].sort((a, b) => b.val - a.val);
    return { role, entries, avg, sorted };
  });

  const grandAvg =
    sampleData.reduce((acc, s) => acc + s.avg, 0) / Math.max(1, sampleData.length);
  const maxSampleAvg = Math.max(...sampleData.map((s) => s.avg));

  return sampleData.map(({ role, avg, sorted }) => {
    const top1 = sorted[0];
    const top2 = sorted[1];
    const low1 = sorted[sorted.length - 1];
    const range = top1 && low1 ? top1.val - low1.val : 0;

    let positionPhrase = '';
    if (!results.isQC && sampleData.length > 1) {
      if (Math.abs(avg - maxSampleAvg) < 0.005) {
        positionPhrase = `tertinggi di angka ${fmtId(avg)} dari skala ${results.scale.points}`;
      } else if (avg >= grandAvg - 0.02) {
        positionPhrase = `berada di angka ${fmtId(avg)} dari skala ${results.scale.points} (di atas rata-rata seluruh sampel ${fmtId(grandAvg)})`;
      } else {
        positionPhrase = `berada di angka ${fmtId(avg)} dari skala ${results.scale.points} (di bawah rata-rata seluruh sampel ${fmtId(grandAvg)})`;
      }
    } else {
      positionPhrase = `berada di angka ${fmtId(avg)} dari skala ${results.scale.points}`;
    }

    const balancePhrase =
      range <= 0.65
        ? `Profil penilaiannya merata dan stabil (rentang ${fmtId(low1?.val ?? 0)}–${fmtId(top1?.val ?? 0)}).`
        : range <= 1.0
          ? `Variasi skor antar atribut cukup moderat (rentang ${fmtId(low1?.val ?? 0)}–${fmtId(top1?.val ?? 0)}).`
          : `Penilaiannya cukup jomplang antar atribut (rentang ${fmtId(low1?.val ?? 0)}–${fmtId(top1?.val ?? 0)}), karena ada atribut yang jatuh cukup rendah.`;

    const overall = `Rata-rata ${nAttrs} atribut ${positionPhrase}. ${balancePhrase}`;

    // Strength sentence (mention if it equals/exceeds baseline!)
    let topBaseNote = '';
    if (top1 && hasBaseline && !role.isBaseline) {
      const baseMean =
        baseIndices.reduce((acc, bi) => acc + (results.spiderData[top1.lbl]?.[bi] ?? 0), 0) /
        baseIndices.length;
      if (top1.val > baseMean + 0.005) {
        topBaseNote = ' — melampaui standar';
      } else if (Math.abs(top1.val - baseMean) <= 0.005) {
        topBaseNote = ' — setara standar';
      }
    }
    const strength = top1
      ? `Nilai tertinggi ada pada ${top1.lbl} (${fmtId(top1.val)}${topBaseNote})${top2 ? `, disusul ${top2.lbl} (${fmtId(top2.val)}).` : '.'}`
      : '-';

    // Improvement / Note sentence
    let improvement = '-';
    if (low1) {
      if (role.isBaseline) {
        improvement = `Skor relatif terendahnya ada pada ${low1.lbl} (${fmtId(low1.val)}), namun secara keseluruhan tetap menjadi standar acuan utama perbaikan.`;
      } else if (hasBaseline) {
        const baseMean =
          baseIndices.reduce((acc, bi) => acc + (results.spiderData[low1.lbl]?.[bi] ?? 0), 0) /
          baseIndices.length;
        const gap = baseMean - low1.val;
        const gapNote =
          gap > 0.05
            ? ` — terpaut ${fmtId(gap)} poin dari standar ${fmtId(baseMean)}`
            : '';
        improvement = `Titik terlemahnya adalah ${low1.lbl} (${fmtId(low1.val)}${gapNote}). Aspek ini menjadi prioritas utama perbaikan.`;
      } else {
        improvement = `Titik terlemahnya adalah ${low1.lbl} (${fmtId(low1.val)}). Aspek ini menjadi fokus utama jika ingin meningkatkan penerimaan produk.`;
      }
    }

    const header = results.isQC
      ? `${role.name}${results.targetEnabled ? ' (Sampel QC)' : ''}`
      : role.displayName;

    return {
      sampleIdx: role.idx,
      header,
      overall,
      strength,
      improvement,
    };
  });
}

export interface PlainRankingNarrative {
  intro: string;
  bullets: { title: string; detail: string }[];
}

/**
 * Generates plain-Indonesian Ranking discussion matching LHP Tabel 12 style.
 */
export function buildPlainRankingNarrative(results: AnalysisResults): PlainRankingNarrative {
  if (!results.preference.hasData || results.preference.ranking.length === 0) {
    return {
      intro: 'Belum ada data urutan preferensi panelis yang terisi.',
      bullets: [],
    };
  }

  const roles = getSampleRoles(results);
  const ranking = results.preference.ranking;
  const totalN = results.preference.totalValidPanelists;
  const top = ranking[0];
  const topName = roles[top.idx]?.displayName || top.name;

  const intro = results.preference.isTie
    ? `Dari hasil pemeringkatan kesukaan ${totalN} panelis, terjadi skor seri di posisi teratas antara ${roles[ranking[0].idx]?.displayName || ranking[0].name} dan ${roles[ranking[1]?.idx ?? 0]?.displayName || ranking[1]?.name}:`
    : `Dari hasil pemeringkatan kesukaan ${totalN} panelis, ${topName} menjadi pilihan utama yang paling diminati:`;

  const bullets = ranking.map((item, idx) => {
    const role = roles[item.idx];
    const displayName = role ? role.displayName : item.name;
    const r1 = item.rankCounts[0] ?? 0;
    const title = `${displayName} — Peringkat ${item.rank} (${item.score} poin | ${fmtPctId(item.percentage)}):`;

    let detail = '';
    if (idx === 0) {
      const next = ranking[1];
      const leadStr =
        next && item.score > next.score
          ? `, unggul ${item.score - next.score} poin di atas ${roles[next.idx]?.displayName || next.name}`
          : '';
      detail = `Dipilih paling banyak di posisi pertama oleh ${r1} dari ${totalN} panelis (rata-rata ${fmtId(item.average)} poin)${leadStr}.`;
    } else if (idx === ranking.length - 1) {
      const prev = ranking[idx - 1];
      const diffPrev = prev ? prev.score - item.score : 0;
      detail = `Menempati posisi terakhir (dipilih peringkat pertama oleh ${r1} dari ${totalN} panelis; rata-rata ${fmtId(item.average)} poin${diffPrev > 0 ? `, terpaut ${diffPrev} poin di bawah ${roles[prev.idx]?.displayName || prev.name}` : ''}).`;
    } else {
      const next = ranking[idx + 1];
      const diffNext = next ? item.score - next.score : 0;
      const leadClause =
        diffNext > 0
          ? `unggul ${diffNext <= 3 ? 'tipis ' : ''}(+${diffNext} poin) di atas ${roles[next.idx]?.displayName || next.name}`
          : `memiliki poin sama dengan ${roles[next.idx]?.displayName || next.name}`;
      detail = `Berada di posisi tengah — ${leadClause} (dipilih peringkat pertama oleh ${r1} dari ${totalN} panelis; rata-rata ${fmtId(item.average)} poin).`;
    }

    return { title, detail };
  });

  return { intro, bullets };
}

/**
 * Plain-language Comparison Matrix for Summary Excel (zero "subset a/b" or "borderline*" jargon, comma decimals).
 */
export function buildPlainComparisonMatrix(results: AnalysisResults): {
  rows: ComparisonMatrixRow[];
  summaryNotes: string[];
  bestTreatmentIdx: number | null;
} {
  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    treatIndices.length > 0 &&
    !results.targetEvaluation.error;

  const rows: ComparisonMatrixRow[] = [];

  results.spiderLabels.forEach((lbl) => {
    const anova = results.anovaResults[lbl];
    const sigInfo = getPrimarySigInfo(results, lbl);
    const means = results.spiderData[lbl] || [];
    const groups = anova?.duncanGroups || means.map(() => 'a');
    const isSig = results.useFriedmanFallback ? sigInfo.isSig : Boolean(anova?.sig);
    const baseMean = hasBaseline
      ? baseIndices.reduce((acc, idx) => acc + (means[idx] ?? 0), 0) / baseIndices.length
      : null;

    const maxMean = Math.max(...means);
    const minMean = Math.min(...means);

    const cells = roles.map((r) => {
      const m = means[r.idx] ?? 0;
      const g = groups[r.idx] || 'a';
      if (r.isBaseline) {
        return isSig && Math.abs(m - maxMean) < 0.0005
          ? `Terbaik / Standar (${fmtId(m)})`
          : `Standar (${fmtId(m)})`;
      }
      if (isSig) {
        const topIdx = means.reduce((b, v, i) => (v > (means[b] ?? -Infinity) ? i : b), 0);
        const topGroup = groups[topIdx] || 'a';
        if (Math.abs(m - maxMean) < 0.0005) return `Tertinggi (${fmtId(m)})`;
        if (sharesDuncanLetter(g, topGroup)) return `Setara tertinggi (${fmtId(m)})`;
        if (Math.abs(m - minMean) < 0.0005 && new Set(groups).size >= 3) {
          return `Paling rendah (${fmtId(m)})`;
        }
        return `Signifikan lebih rendah (${fmtId(m)})`;
      }
      if (hasBaseline && baseMean !== null) {
        const diff = m - baseMean;
        if (diff >= -1e-6) return `Memenuhi target (${fmtId(m)})`;
        if (Math.abs(diff) <= 0.1) return `Setara — sangat dekat (${fmtId(m)})`;
        return `Setara — sedikit di bawah (${fmtId(m)})`;
      }
      return `Setara (${fmtId(m)})`;
    });

    let winnerText = '';
    if (hasBaseline && baseMean !== null) {
      const sortedTreats = [...treatIndices].sort((a, b) => (means[b] ?? 0) - (means[a] ?? 0));
      const bestTreat = roles[sortedTreats[0]];
      const bestTreatMean = means[sortedTreats[0]] ?? 0;
      const tiedTreats = sortedTreats.filter((idx) => Math.abs((means[idx] ?? 0) - bestTreatMean) < 1e-6);
      const treatLabel =
        tiedTreats.length > 1
          ? tiedTreats.map((idx) => roles[idx].shortRole || roles[idx].name).join(' = ')
          : bestTreat.shortRole || bestTreat.name;

      if (bestTreatMean >= baseMean - 1e-6) {
        winnerText = `${treatLabel} (Target terpenuhi)`;
      } else if (isSig) {
        const topBase = baseIndices.reduce((best, idx) => ((means[idx] ?? 0) > (means[best] ?? 0) ? idx : best), baseIndices[0]);
        winnerText = `${roles[topBase].shortRole || roles[topBase].name} (Terdekat: ${treatLabel})`;
      } else {
        winnerText = `Setara (Terdekat: ${treatLabel})`;
      }
    } else {
      const bestIdx = means.reduce((b, v, i) => (v > (means[b] ?? -Infinity) ? i : b), 0);
      winnerText = isSig ? `${roles[bestIdx].name} (Tertinggi)` : `Setara (Tertinggi: ${roles[bestIdx].name})`;
    }

    rows.push({ attrLabel: lbl, cells, winnerText });
  });

  if (results.preference.hasData && results.preference.ranking.length > 0) {
    const cells = roles.map((r) => {
      const hit = results.preference.ranking.find((item) => item.idx === r.idx);
      return hit ? `Peringkat ${hit.rank} (${fmtPctId(hit.percentage)})` : '-';
    });
    const winner = results.preference.ranking[0];
    let winnerText = `${roles[winner.idx]?.shortRole || winner.name}`;
    if (hasBaseline) {
      const bestTreatPref = results.preference.ranking.find((item) => treatIndices.includes(item.idx));
      if (bestTreatPref && !treatIndices.includes(winner.idx)) {
        winnerText = `${roles[winner.idx]?.shortRole || winner.name} (Alternatif 1: ${roles[bestTreatPref.idx]?.shortRole || bestTreatPref.name})`;
      }
    }
    rows.push({
      attrLabel: 'Preferensi Panelis',
      cells,
      winnerText,
      isPreferenceRow: true,
    });
  }

  const sampleProfileMeans = roles.map((r) => {
    const vals = results.spiderLabels.map((lbl) => results.spiderData[lbl]?.[r.idx] ?? 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  });

  let bestTreatmentIdx: number | null = null;
  if (hasBaseline && treatIndices.length > 0) {
    const sortedTreats = [...treatIndices].sort((a, b) => {
      const prefA = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === a)?.score ?? 0
        : 0;
      const prefB = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === b)?.score ?? 0
        : 0;
      if (prefB !== prefA) return prefB - prefA;
      return sampleProfileMeans[b] - sampleProfileMeans[a];
    });
    bestTreatmentIdx = sortedTreats[0];
  }

  const sigAttrs = results.useFriedmanFallback
    ? results.spiderLabels.filter((lbl) => getPrimarySigInfo(results, lbl).isSig)
    : getAnovaSignificantAttributes(results);

  const summaryNotes: string[] = [];
  if (hasBaseline) {
    const baseNames = joinListId(baseIndices.map((i) => roles[i].displayName));
    const treatNames = joinListId(treatIndices.map((i) => roles[i].displayName));
    if (sigAttrs.length > 0) {
      summaryNotes.push(
        `Secara keseluruhan, terdapat perbedaan nyata antara ${baseNames} dan ${treatNames} pada ${sigAttrs.length} atribut utama: ${joinListId(sigAttrs)}.`
      );
    } else {
      summaryNotes.push(
        `Secara keseluruhan, seluruh ${results.spiderLabels.length} atribut antara ${baseNames} dan ${treatNames} sudah setara secara statistik.`
      );
    }
    if (bestTreatmentIdx !== null) {
      const bestRole = roles[bestTreatmentIdx];
      const prefItem = results.preference.hasData
        ? results.preference.ranking.find((x) => x.idx === bestTreatmentIdx)
        : null;
      const prefClause = prefItem
        ? ` dan berada di Peringkat ${prefItem.rank} preferensi panelis (${fmtPctId(prefItem.percentage)})`
        : '';
      summaryNotes.push(
        `Di antara perlakuan yang diuji, ${bestRole.displayName} menjadi kandidat terkuat dengan rata-rata profil ${fmtId(sampleProfileMeans[bestTreatmentIdx])}${prefClause}.`
      );
    }
  } else {
    const bestOverallIdx = sampleProfileMeans.reduce((b, v, i) => (v > sampleProfileMeans[b] ? i : b), 0);
    summaryNotes.push(
      `Secara keseluruhan, ${roles[bestOverallIdx].name} mencatat rata-rata profil tertinggi (${fmtId(sampleProfileMeans[bestOverallIdx])}) dari ${results.spiderLabels.length} atribut yang diuji.`
    );
  }

  return { rows, summaryNotes, bestTreatmentIdx };
}

export interface SampleStatusSummaryRow {
  role: SampleRoleInfo;
  statusLines: string[];
  statusTone: 'pass' | 'fail' | 'warn';
  strengthBullets: string[];
  weaknessBullets: string[];
}

/**
 * Shared builder for LHP Tabel 14 / Summary Excel "Ringkasan Status Pencapaian Target Kualitas Sensori per Sampel".
 * Purely plain Indonesian, comma decimals, zero statistical jargon.
 */
export function buildSampleStatusSummaryRows(results: AnalysisResults): SampleStatusSummaryRow[] {
  const roles = getSampleRoles(results);
  const nAttrs = results.spiderLabels.length;
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    !results.targetEvaluation.error;

  const baseShortLabel =
    baseIndices.length === 1
      ? roles[baseIndices[0]]?.shortRole || roles[baseIndices[0]]?.name || 'Standar'
      : 'Standar';

  const orderedRoles = [...roles].sort((a, b) => {
    if (a.isBaseline !== b.isBaseline) return a.isBaseline ? -1 : 1;
    const avgA =
      results.spiderLabels.reduce((acc, lbl) => acc + (results.spiderData[lbl]?.[a.idx] ?? 0), 0) /
      Math.max(1, nAttrs);
    const avgB =
      results.spiderLabels.reduce((acc, lbl) => acc + (results.spiderData[lbl]?.[b.idx] ?? 0), 0) /
      Math.max(1, nAttrs);
    return avgB - avgA;
  });

  return orderedRoles.map((role) => {
    const prefEntry = results.preference.hasData
      ? results.preference.ranking.find((r) => r.idx === role.idx)
      : undefined;

    const attrStats = results.spiderLabels.map((lbl) => {
      const means = results.spiderData[lbl] || [];
      const mean = means[role.idx] ?? 0;
      const maxMean = Math.max(...means);
      const minMean = Math.min(...means);
      const baseMean = hasBaseline
        ? baseIndices.reduce((acc, bi) => acc + (means[bi] ?? 0), 0) / baseIndices.length
        : mean;
      const anova = results.anovaResults[lbl];
      const sigInfo = getPrimarySigInfo(results, lbl);
      const isSig = results.useFriedmanFallback ? sigInfo.isSig : Boolean(anova?.sig);
      const duncanGroup = anova?.duncanGroups[role.idx] || 'a';
      const baseGroup = hasBaseline ? anova?.duncanGroups[baseIndices[0]] || 'a' : 'a';
      const sigBelowBase =
        !role.isBaseline &&
        hasBaseline &&
        isSig &&
        mean < baseMean &&
        (!anova || !sharesDuncanLetter(duncanGroup, baseGroup));
      const sigWinner = isSig && Math.abs(mean - maxMean) < 0.0005;
      const isLowestAttr = isSig && Math.abs(mean - minMean) < 0.0005;
      return {
        lbl,
        mean,
        baseMean,
        passVsBase: mean >= baseMean - 1e-6,
        sigBelowBase,
        sigWinner,
        isLowestAttr,
      };
    });

    const sortedBest = [...attrStats].sort((a, b) => b.mean - a.mean);
    const overallMean =
      attrStats.reduce((acc, x) => acc + x.mean, 0) / Math.max(1, attrStats.length);

    const statusLines: string[] = [];
    let statusTone: 'pass' | 'fail' | 'warn' = 'warn';
    const strengthBullets: string[] = [];
    const weaknessBullets: string[] = [];

    if (role.isBaseline) {
      statusTone = 'pass';
      if (prefEntry) {
        statusLines.push(`Standar / Peringkat ${prefEntry.rank}`);
        statusLines.push(`(Preferensi: ${fmtPctId(prefEntry.percentage)})`);
      } else {
        statusLines.push('Standar / Acuan');
      }

      const sigWins = attrStats.filter((x) => x.sigWinner);
      if (sigWins.length > 0) {
        strengthBullets.push(
          `Unggul nyata pada ${joinListId(sigWins.map((x) => `${x.lbl} (${fmtId(x.mean)})`))}.`
        );
      } else {
        const top2 = sortedBest.slice(0, 2);
        strengthBullets.push(
          `Rata-rata profil ${fmtId(overallMean)}; nilai tertinggi pada ${joinListId(top2.map((x) => `${x.lbl} (${fmtId(x.mean)})`))}.`
        );
      }
      if (prefEntry?.rank === 1) {
        strengthBullets.push('Pilihan utama mayoritas panelis.');
      }

      weaknessBullets.push('Tidak ada kelemahan kritis; menjadi acuan standar perbaikan.');
    } else if (hasBaseline) {
      const passList = attrStats.filter((x) => x.passVsBase);
      const passCnt = passList.length;
      const allPass = passCnt === attrStats.length;
      statusTone = allPass ? 'pass' : 'fail';

      statusLines.push(allPass ? 'Memenuhi Target' : 'Belum Memenuhi Target');
      statusLines.push(`${passCnt}/${attrStats.length} atribut ≥ ${baseShortLabel}`);
      if (prefEntry) {
        statusLines.push(`Peringkat ${prefEntry.rank} (${fmtPctId(prefEntry.percentage)})`);
      }

      if (passList.length > 0) {
        const passedTop = passList.slice(0, 2);
        strengthBullets.push(
          `Menyamai/melampaui standar pada ${joinListId(passedTop.map((x) => `${x.lbl} (${fmtId(x.mean)})`))}.`
        );
      }
      const top2 = sortedBest.slice(0, 2);
      strengthBullets.push(
        `Rata-rata profil ${fmtId(overallMean)}; skor terbaik di ${joinListId(top2.map((x) => `${x.lbl} (${fmtId(x.mean)})`))}.`
      );

      const critList = attrStats.filter((x) => x.sigBelowBase);
      if (critList.length > 0) {
        weaknessBullets.push(
          `Kalah nyata pada ${joinListId(critList.map((c) => `${c.lbl} (${fmtId(c.mean)})`))}.`
        );
      } else if (passCnt < attrStats.length) {
        const lower = attrStats
          .filter((x) => !x.passVsBase)
          .sort((a, b) => (a.mean - a.baseMean) - (b.mean - b.baseMean))
          .slice(0, 3);
        weaknessBullets.push(
          `Skor masih sedikit di bawah standar pada ${joinListId(lower.map((c) => `${c.lbl} (${fmtId(c.mean)})`))} (belum berbeda nyata).`
        );
      } else {
        weaknessBullets.push('Tidak ada kelemahan signifikan dibanding standar.');
      }
    } else {
      statusTone = prefEntry?.rank === 1 ? 'pass' : 'warn';
      if (prefEntry) {
        statusLines.push(`Peringkat ${prefEntry.rank}`);
        statusLines.push(`(Preferensi: ${fmtPctId(prefEntry.percentage)})`);
      } else {
        statusLines.push(`Rata-rata ${fmtId(overallMean)}`);
      }

      const top2 = sortedBest.slice(0, 2);
      strengthBullets.push(
        `Rata-rata profil ${fmtId(overallMean)}; unggul pada ${joinListId(top2.map((x) => `${x.lbl} (${fmtId(x.mean)})`))}.`
      );

      const lowest = sortedBest[sortedBest.length - 1];
      weaknessBullets.push(
        lowest
          ? `Skor terendah pada ${lowest.lbl} (${fmtId(lowest.mean)}).`
          : 'Tidak ada catatan kelemahan khusus.'
      );
    }

    return {
      role,
      statusLines,
      statusTone,
      strengthBullets,
      weaknessBullets,
    };
  });
}

export interface PlainLabeledPoint {
  label: string;
  text: string;
}

/**
 * Generates concise, plain-Indonesian numbered Conclusion points (Bagian C) matching LHP style.
 */
export function buildPlainConclusionPoints(results: AnalysisResults): PlainLabeledPoint[] {
  const roles = getSampleRoles(results);
  const nAttrs = results.spiderLabels.length;
  const sigAttrs = results.useFriedmanFallback
    ? results.spiderLabels.filter((lbl) => getPrimarySigInfo(results, lbl).isSig)
    : getAnovaSignificantAttributes(results);
  const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));

  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    treatIndices.length > 0 &&
    !results.targetEvaluation.error;

  const sampleAvgs = roles.map((r) => {
    const vals = results.spiderLabels.map((lbl) => results.spiderData[lbl]?.[r.idx] ?? 0);
    return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  });

  const points: PlainLabeledPoint[] = [];

  // Point 1: Status Kualitas Sensori
  if (hasBaseline && results.targetEvaluation.total > 0) {
    const treatLabel = joinListId(treatIndices.map((i) => roles[i].displayName), 'maupun');
    const baseLabel = joinListId(baseIndices.map((i) => roles[i].displayName));
    const passCount = results.targetEvaluation.passCount;
    const total = results.targetEvaluation.total;
    const passedNames = results.targetEvaluation.details.filter((d) => d.pass).map((d) => d.attrLabel);

    if (passCount === total) {
      points.push({
        label: 'Status Kualitas Sensori',
        text: `${treatLabel} telah MEMENUHI target menyamai atau melampaui ${baseLabel} pada seluruh ${total} atribut yang diuji.`,
      });
    } else {
      const passedClause = passedNames.length > 0 ? ` (${joinListId(passedNames)})` : '';
      const lagClause =
        sigAttrs.length > 0
          ? `, sedangkan ${sigAttrs.length} atribut utama (${joinListId(sigAttrs)}) masih tertinggal di bawah standar`
          : '';
      points.push({
        label: 'Status Kualitas Sensori',
        text: `${treatLabel} BELUM memenuhi target menyamai ${baseLabel}. Baru ${passCount} dari ${total} atribut${passedClause} yang mencapai target${lagClause}.`,
      });
    }
  } else {
    const bestIdx = sampleAvgs.reduce((b, v, i) => (v > sampleAvgs[b] ? i : b), 0);
    points.push({
      label: 'Ringkasan Hasil Uji Sensori',
      text:
        sigAttrs.length > 0
          ? `Dari ${nAttrs} atribut yang dinilai oleh ${results.nPanelists} panelis, ${sigAttrs.length} atribut berbeda nyata (${joinListId(sigAttrs)}) dan ${roles[bestIdx].displayName} mencatat rata-rata profil tertinggi (${fmtId(sampleAvgs[bestIdx])}).`
          : `Dari ${nAttrs} atribut yang dinilai oleh ${results.nPanelists} panelis, tidak ada perbedaan nyata antar sampel; ${roles[bestIdx].displayName} mencatat rata-rata tertinggi secara angka (${fmtId(sampleAvgs[bestIdx])}).`,
    });
  }

  // Point 2: Profil Atribut yang Sudah Setara
  if (nonSigAttrs.length > 0) {
    points.push({
      label: 'Profil Atribut yang Sudah Setara',
      text: `Sebanyak ${nonSigAttrs.length} dari ${nAttrs} atribut (${joinListId(nonSigAttrs)}) sudah setara secara statistik antar sampel. Artinya, karakter dasar pada atribut-atribut tersebut sudah cukup baik dan perlu dipertahankan.`,
    });
  }

  // Point 3: Pilihan Panelis & Kandidat Terkuat
  const { bestTreatmentIdx } = buildPlainComparisonMatrix(results);
  const topPref = results.preference.hasData ? results.preference.ranking[0] : null;
  if (hasBaseline && bestTreatmentIdx !== null) {
    const bestRole = roles[bestTreatmentIdx];
    const prefBest = results.preference.hasData
      ? results.preference.ranking.find((x) => x.idx === bestTreatmentIdx)
      : null;
    const prefLeadClause =
      topPref && topPref.idx !== bestTreatmentIdx
        ? `Pada uji ranking, ${roles[topPref.idx]?.displayName || topPref.name} tetap menjadi pilihan utama (${fmtPctId(topPref.percentage)}), sedangkan `
        : '';
    const bestPrefClause = prefBest
      ? ` dengan peringkat ${prefBest.rank} preferensi (${fmtPctId(prefBest.percentage)})`
      : '';
    points.push({
      label: 'Kandidat Perlakuan Terkuat',
      text: `${prefLeadClause}${bestRole.displayName} menjadi kandidat perlakuan terdekat dengan rata-rata profil ${fmtId(sampleAvgs[bestTreatmentIdx])}${bestPrefClause}.`,
    });
  } else if (topPref) {
    const topPrefRole = roles[topPref.idx];
    points.push({
      label: 'Pilihan Utama Panelis',
      text: `Pada uji ranking preferensi (${results.preference.totalValidPanelists} panelis), ${topPrefRole ? topPrefRole.displayName : topPref.name} menempati peringkat 1 dengan ${topPref.score} poin (${fmtPctId(topPref.percentage)}).`,
    });
  }

  return points;
}

/**
 * Generates concise, plain-Indonesian Action Plan points (Bagian D / Tindak Lanjut)
 * with zero statistical jargon (no p-value, η², subset a/b, or borderline ANOVA).
 */
export function buildPlainActionPlan(results: AnalysisResults): PlainLabeledPoint[] {
  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    treatIndices.length > 0 &&
    !results.targetEvaluation.error;

  const sigAttrs = results.useFriedmanFallback
    ? results.spiderLabels.filter((lbl) => getPrimarySigInfo(results, lbl).isSig)
    : getAnovaSignificantAttributes(results);
  const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));
  const { bestTreatmentIdx } = buildPlainComparisonMatrix(results);

  const actions: PlainLabeledPoint[] = [];

  // 1. Priority improvements for lagging significant attributes (sorted by largest gap vs baseline)
  if (hasBaseline) {
    const laggingSig = sigAttrs
      .map((lbl) => {
        const means = results.spiderData[lbl] || [];
        const baseMean =
          baseIndices.reduce((acc, bi) => acc + (means[bi] ?? 0), 0) / baseIndices.length;
        const treatMeans = treatIndices.map((ti) => means[ti] ?? 0);
        const minT = Math.min(...treatMeans);
        const maxT = Math.max(...treatMeans);
        return { lbl, baseMean, minT, maxT, gap: baseMean - minT };
      })
      .filter((x) => x.gap > 0.01)
      .sort((a, b) => b.gap - a.gap);

    if (laggingSig.length > 0) {
      const detailList = laggingSig
        .map((x) => {
          const rangeStr =
            treatIndices.length > 1 && Math.abs(x.maxT - x.minT) >= 0.01
              ? `${fmtId(x.minT)}–${fmtId(x.maxT)}`
              : fmtId(x.minT);
          return `${x.lbl} (${rangeStr} vs standar ${fmtId(x.baseMean)})`;
        })
        .join(', ');
      actions.push({
        label: 'Prioritas Perbaikan Atribut Utama',
        text: `Fokuskan perbaikan formula dan proses pada ${laggingSig.length} atribut yang masih tertinggal nyata dari standar, yaitu ${detailList}.`,
      });
    } else if (results.targetEvaluation.passCount < results.targetEvaluation.total) {
      const failedAttrs = results.targetEvaluation.details
        .filter((d) => !d.pass)
        .map((d) => d.attrLabel);
      actions.push({
        label: 'Optimasi Atribut Mendekati Standar',
        text: `Lakukan penyempurnaan ringan pada ${joinListId(failedAttrs)} agar skor rata-ratanya dapat menyamai atau melampaui standar.`,
      });
    } else {
      actions.push({
        label: 'Pertahankan Standar Formulasi & Proses',
        text: `Seluruh ${results.targetEvaluation.total} atribut sudah memenuhi target; dokumentasikan parameter formula dan proses terbaik sebagai acuan produksi.`,
      });
    }

    // 2. Maintain equivalent attributes
    if (nonSigAttrs.length > 0 && laggingSig.length > 0) {
      actions.push({
        label: 'Jaga Konsistensi Atribut yang Sudah Setara',
        text: `Pertahankan profil pada ${nonSigAttrs.length} atribut yang sudah setara (${joinListId(nonSigAttrs)}) agar tidak menurun saat dilakukan perbaikan pada atribut prioritas.`,
      });
    }

    // 3. Re-test / Verification step
    const bestRole = bestTreatmentIdx !== null ? roles[bestTreatmentIdx] : roles[treatIndices[0]];
    if (results.targetEvaluation.passCount < results.targetEvaluation.total) {
      actions.push({
        label: 'Verifikasi Ulang Melalui Uji Panel',
        text: `Gunakan ${bestRole.displayName} sebagai basis perbaikan, lalu lakukan uji panel lanjutan (${results.analysisMode === 'hedonik' ? 'Hedonik' : 'Deskriptif'} & Ranking) hingga seluruh atribut utama menyamai standar sebelum tahap validasi berikutnya.`,
      });
    } else {
      actions.push({
        label: 'Lanjut ke Tahap Validasi',
        text: `${bestRole.displayName} siap dilanjutkan ke tahap validasi skala produksi atau evaluasi manajemen dengan pengawasan konsistensi mutu.`,
      });
    }
  } else {
    // No baseline target
    const sampleAvgs = roles.map((r) => {
      const vals = results.spiderLabels.map((lbl) => results.spiderData[lbl]?.[r.idx] ?? 0);
      return vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });
    const bestIdx = sampleAvgs.reduce((b, v, i) => (v > sampleAvgs[b] ? i : b), 0);
    const bestRole = roles[bestIdx];

    if (sigAttrs.length > 0) {
      actions.push({
        label: 'Fokus pada Atribut Pembeda Utama',
        text: `Gunakan ${sigAttrs.length} atribut yang berbeda nyata (${joinListId(sigAttrs)}) sebagai pertimbangan utama dalam memilih kandidat terbaik.`,
      });
    }
    actions.push({
      label: 'Pengembangan Kandidat Utama',
      text: `Jadikan ${bestRole.displayName} (rata-rata ${fmtId(sampleAvgs[bestIdx])}) sebagai acuan utama pengembangan dengan tetap memperbaiki atribut terendahnya.`,
    });
    if (results.nPanelists < 30 && results.analysisMode === 'hedonik') {
      actions.push({
        label: 'Validasi Skala Lebih Luas',
        text: `Jumlah panelis saat ini (${results.nPanelists} orang) cocok untuk penyaringan awal R&D; disarankan uji lanjutan dengan 30–60 panelis sebelum keputusan final.`,
      });
    }
  }

  return actions;
}

/**
 * Generates plain-Indonesian 1-Sample (QC with target OR Pure Descriptive) narrative bundle
 * for Summary Excel & Word LHP (zero p-value / t-stat jargon inside narrative sentences).
 */
export function buildPlainQcSummary(results: AnalysisResults): {
  introParagraph: string;
  statusText: string;
  strengthText: string;
  weaknessText: string;
  conclusionPoints: PlainLabeledPoint[];
  actionPoints: PlainLabeledPoint[];
} {
  const qcRows = results.qcResults || [];
  const sampleName = results.sampleNames[0] || 'Sampel';
  const sorted = [...qcRows].sort((a, b) => b.mean - a.mean);
  const top2 = sorted.slice(0, 2);
  const low2 = [...sorted].reverse().slice(0, 2);
  const avgAll = qcRows.reduce((acc, r) => acc + r.mean, 0) / Math.max(1, qcRows.length);
  const avgT2b = qcRows.reduce((acc, r) => acc + r.t2bPct, 0) / Math.max(1, qcRows.length);

  if (results.targetEnabled) {
    const targetVal = results.qcTargetVal ?? 4.0;
    const passCount = qcRows.filter((r) => r.passedTarget).length;
    const failRows = qcRows.filter((r) => !r.passedTarget);
    const allPass = failRows.length === 0;

    const introParagraph = allPass
      ? `Berdasarkan pengujian terhadap ${results.nPanelists} panelis pada ${sampleName}, seluruh ${qcRows.length} atribut berhasil memenuhi standar target minimal (${fmtId(targetVal)}).`
      : `Berdasarkan pengujian terhadap ${results.nPanelists} panelis pada ${sampleName}, sebanyak ${passCount} dari ${qcRows.length} atribut memenuhi target minimal (${fmtId(targetVal)}), sedangkan ${failRows.length} atribut masih berada di bawah target yaitu ${joinListId(failRows.map((f) => `${f.attrLabel} (${fmtId(f.mean)})`))}.`;

    const statusText = `${allPass ? 'Memenuhi Target' : 'Belum Memenuhi Target'}\n(${passCount}/${qcRows.length} atribut ≥ ${fmtId(targetVal)})`;
    const strengthText = `Skor tertinggi pada ${joinListId(top2.map((x) => `${x.attrLabel} (${fmtId(x.mean)})`))}.`;
    const weaknessText =
      failRows.length > 0
        ? `Belum mencapai target pada ${joinListId(failRows.map((x) => `${x.attrLabel} (${fmtId(x.mean)})`))}.`
        : 'Tidak ada atribut yang berada di bawah standar target.';

    const conclusionPoints: PlainLabeledPoint[] = [
      {
        label: 'Status Pencapaian Target',
        text: allPass
          ? `${sampleName} LOLOS seluruh standar target (${passCount}/${qcRows.length} atribut ≥ ${fmtId(targetVal)}).`
          : `${sampleName} BELUM memenuhi target secara penuh — baru ${passCount} dari ${qcRows.length} atribut yang mencapai minimal ${fmtId(targetVal)}.`,
      },
      {
        label: 'Profil Tertinggi & Terendah',
        text:
          sorted.length > 0
            ? `Penilaian tertinggi ada pada ${sorted[0].attrLabel} (rata-rata ${fmtId(sorted[0].mean)}; ${Math.round(sorted[0].t2bPct)}% skor ≥ ${results.scale.threshold}), sedangkan terendah pada ${sorted[sorted.length - 1].attrLabel} (rata-rata ${fmtId(sorted[sorted.length - 1].mean)}).`
            : '-',
      },
    ];

    const actionPoints: PlainLabeledPoint[] = allPass
      ? [
          {
            label: 'Pertahankan Standar Produksi',
            text: `Seluruh ${qcRows.length} atribut telah memenuhi target minimal ${fmtId(targetVal)}; jadikan parameter batch ini sebagai acuan standar produksi.`,
          },
          {
            label: 'Pemantauan Berkala',
            text: 'Lanjutkan evaluasi sensori rutin pada batch berikutnya untuk menjaga konsistensi kualitas.',
          },
        ]
      : [
          {
            label: 'Perbaikan Atribut di Bawah Target',
            text: `Fokuskan evaluasi bahan dan proses pada ${joinListId(failRows.map((f) => `${f.attrLabel} (${fmtId(f.mean)})`))} hingga mencapai minimal ${fmtId(targetVal)}.`,
          },
          {
            label: 'Jaga Atribut yang Sudah Lolos',
            text: `Pertahankan konsistensi pada ${passCount} atribut yang sudah memenuhi target agar tidak ikut turun saat perbaikan dilakukan.`,
          },
          {
            label: 'Verifikasi Ulang Panel',
            text: 'Lakukan uji panel ulang setelah perbaikan dilakukan sebelum rilis batch produksi.',
          },
        ];

    return { introParagraph, statusText, strengthText, weaknessText, conclusionPoints, actionPoints };
  }

  // Pure 1-sample descriptive (no target)
  const introParagraph = `Berdasarkan penilaian ${results.nPanelists} panelis terhadap ${sampleName}, rata-rata skor keseluruhan (${qcRows.length} atribut) berada di angka ${fmtId(avgAll)} dari skala ${results.scale.points} (${fmtPctId(avgT2b)} panelis memberi skor ≥ ${results.scale.threshold}).${sorted.length > 1 ? ` Skor tertinggi dicatat pada ${sorted[0].attrLabel} (${fmtId(sorted[0].mean)}), sedangkan skor relatif terendah pada ${sorted[sorted.length - 1].attrLabel} (${fmtId(sorted[sorted.length - 1].mean)}).` : ''}`;

  const statusText = `Rata-rata ${fmtId(avgAll)} / ${results.scale.points}\n(${fmtPctId(avgT2b)} skor ≥ ${results.scale.threshold})`;
  const strengthText = `Skor tertinggi pada ${joinListId(top2.map((x) => `${x.attrLabel} (${fmtId(x.mean)})`))}.`;
  const weaknessText = `Skor relatif terendah pada ${joinListId(low2.map((x) => `${x.attrLabel} (${fmtId(x.mean)})`))}.`;

  const conclusionPoints: PlainLabeledPoint[] = [
    {
      label: 'Profil Keseluruhan',
      text: `${sampleName} mencatat rata-rata keseluruhan ${fmtId(avgAll)} dari skala ${results.scale.points} dengan ${fmtPctId(avgT2b)} penilaian berada pada skor ≥ ${results.scale.threshold}.`,
    },
    {
      label: 'Atribut Menonjol & Area Perhatian',
      text:
        sorted.length > 0
          ? `Kekuatan utama ada pada ${sorted[0].attrLabel} (${fmtId(sorted[0].mean)}), sementara area dengan skor paling rendah ada pada ${sorted[sorted.length - 1].attrLabel} (${fmtId(sorted[sorted.length - 1].mean)}).`
          : '-',
    },
  ];

  const actionPoints: PlainLabeledPoint[] = [
    {
      label: 'Fokus Evaluasi Area Terendah',
      text:
        sorted.length > 0
          ? `Pertimbangkan perbaikan pada atribut ${sorted[sorted.length - 1].attrLabel} (${fmtId(sorted[sorted.length - 1].mean)}) bila ingin meningkatkan kualitas profil sensori secara keseluruhan.`
          : 'Simpan profil sensori ini sebagai data dasar untuk evaluasi pengembangan berikutnya.',
    },
    {
      label: 'Pertahankan Kekuatan Produk',
      text:
        sorted.length > 0
          ? `Jaga konsistensi proses yang mendukung penilaian tinggi pada ${sorted[0].attrLabel} (${fmtId(sorted[0].mean)}).`
          : 'Lakukan pemantauan berkala untuk menjaga kestabilan kualitas sensori.',
    },
  ];

  return { introParagraph, statusText, strengthText, weaknessText, conclusionPoints, actionPoints };
}


