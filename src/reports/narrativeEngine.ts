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
        ? `Pada atribut utama ${overallQC.attrLabel}, ${sampleName} memperoleh skor rata-rata ${overallQC.mean.toFixed(2)} ± ${overallQC.stdDev.toFixed(2)} (95% CI: ${overallQC.ciLower.toFixed(2)}–${overallQC.ciUpper.toFixed(2)}; T2B ${overallQC.t2bPct.toFixed(1)}%), dengan deviasi ${overallQC.deviation >= 0 ? '+' : ''}${overallQC.deviation.toFixed(2)} terhadap target (One-Sample t-test: t = ${formatStat(overallQC.tStat, 2)}, p = ${formatPValue(overallQC.pValue)}).`
        : '',
    ].filter(Boolean);

    const sections: { heading: string; items: string[] }[] = [
      {
        heading: 'Ringkasan Kinerja Atribut vs Target QC',
        items: [
          `Atribut Lolos Target (≥ ${target.toFixed(2)}): ${passed.length}/${total} (${passed.length > 0 ? passed.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)})`).join(', ') : 'Tidak ada'}).`,
          `Atribut Di Bawah Target (< ${target.toFixed(2)}): ${failed.length}/${total} (${failed.length > 0 ? failed.map((r) => `${r.attrLabel} (${r.mean.toFixed(2)}, p = ${formatPValue(r.pValue)})`).join(', ') : 'Tidak ada'}).`,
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
    `Pada parameter kunci ${results.overallLabel}, ${topOverallSample} meraih rata-rata tertinggi (${topOverallScore.toFixed(2)} / ${results.scale.points}) dengan signifikansi ${overallSig.method} (${overallSig.statLabel} = ${overallSig.statVal}, p = ${formatPValue(overallSig.pValue)}, ${overallSig.isSig ? 'Signifikan' : 'Tidak Signifikan'}). ${alignmentText}`.trim(),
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
      .map((d) => `${d.attrLabel} (d = ${d.val.toFixed(3)}, p = ${formatPValue(d.pValue)})`)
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
      const prefRow = results.preference.panelistRows[pIdx];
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

