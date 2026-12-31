import type {
  AnalysisResults,
  AnovaAttributeResult,
  CronbachResult,
  CrosstabMatrix,
  DataRow,
  DescriptiveStat,
  DriverOfLikingItem,
  EffectSizeResult,
  FriedmanAttributeResult,
  HedonikReportFormat,
  JointT2BSampleTable,
  LeveneResult,
  PairedTTestResult,
  PreferencePanelistRow,
  PreferenceRankingResult,
  PricePerceptionSampleResult,
  PricePerceptionSummary,
  QCAttributeResult,
  ShapiroWilkResult,
  SomersDFullStats,
  SpearmanResult,
  StatisticalMethod,
  TargetConfig,
  TargetEvaluationResult,
  TestMode,
  VariableDefs,
  WilcoxonResult,
} from '../types';
import {
  SCALES,
  getActiveRowAttrsForMatrix,
  getActiveTargetAttrs,
  getColLetter,
  getSampleData,
  getSamplePriceCol,
} from '../data/presets';
import {
  chiSquarePValue,
  fPValue,
  getChiSquareCritical,
  getDuncanRangeCritical,
  getFCritical,
  getTCritical,
  normalCDF,
  normalQuantile,
  studentizedRangeCDF,
  tPValueTwoTailed,
} from './distributions';

// ==================== BASIC DESCRIPTIVES ====================

export function mean(a: number[]): number {
  const f = a.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0);
  return f.length > 0 ? f.reduce((x, y) => x + y, 0) / f.length : 0;
}

export function arithmeticMean(a: number[]): number {
  return a.length > 0 ? a.reduce((x, y) => x + y, 0) / a.length : 0;
}

export function sum(a: number[]): number {
  return a.reduce((x, y) => x + y, 0);
}

export function sumsq(a: number[]): number {
  const f = a.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0);
  if (f.length === 0) return 0;
  const m = arithmeticMean(f);
  return f.reduce((x, y) => x + Math.pow(y - m, 2), 0);
}

export function stdDev(a: number[]): number {
  const f = a.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0);
  return f.length > 1 ? Math.sqrt(sumsq(f) / (f.length - 1)) : 0;
}

export function median(a: number[]): number {
  const f = a.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0).sort((x, y) => x - y);
  if (!f.length) return 0;
  const half = Math.floor(f.length / 2);
  return f.length % 2 ? f[half] : (f[half - 1] + f[half]) / 2;
}

// ==================== SHAPIRO-WILK (ROYSTON 1992/1995 AS R94 — IBM SPSS ALIGNED) ====================

function polyEval(cc: number[], x: number): number {
  let ret = cc[cc.length - 1];
  for (let i = cc.length - 2; i >= 0; i--) {
    ret = ret * x + cc[i];
  }
  return ret;
}

/**
 * Full Royston (1992/1995) Algorithm AS R94 Shapiro-Wilk test (3 <= n <= 5000).
 * Produces W in (0, 1] and exact Royston p-value matching IBM SPSS & R `shapiro.test()`.
 */
export function shapiroWilk(data: number[]): { W: number; pValue: number; isNormal: boolean; n: number } {
  const x = [...data]
    .filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0)
    .sort((a, b) => a - b);
  const n = x.length;

  if (n < 3) {
    return { W: 1, pValue: 1, isNormal: true, n };
  }

  const range = x[n - 1] - x[0];
  if (range < 1e-12) {
    // Identical values (zero variance): SPSS flags constant data as non-normal or undefined; treat as non-normal if all identical
    return { W: 1, pValue: 0, isNormal: false, n };
  }

  const n2 = Math.floor(n / 2);
  const a = new Array<number>(n2 + 1).fill(0); // 1-indexed matching AS R94

  // Expected normal order statistics approximations (Blom)
  const m = new Array<number>(n2 + 1).fill(0);
  let summ2 = 0;
  for (let i = 1; i <= n2; i++) {
    const val = normalQuantile((i - 0.375) / (n + 0.25));
    // Note: val < 0 for i <= n/2; store positive magnitude for upper tail
    m[i] = -val;
    summ2 += 2 * m[i] * m[i];
  }
  const ssumm2 = Math.sqrt(summ2);
  const rsn = 1 / Math.sqrt(n);

  const c1 = [0.0, 0.221157, -0.147981, -2.07119, 4.434685, -2.706056];
  const c2 = [0.0, 0.042981, -0.293762, -1.752461, 5.682633, -3.582633];
  const c3 = [0.544, -0.39978, 0.025054, -0.0006714];
  const c4 = [1.3822, -0.77857, 0.062767, -0.0020322];
  const c5 = [-1.5861, -0.31082, -0.083751, 0.0038915];
  const c6 = [-0.4803, -0.082676, 0.0030302];

  const a1 = polyEval(c1, rsn) + m[1] / ssumm2;

  let i1: number;
  let fac: number;

  if (n <= 5) {
    a[1] = a1;
    if (n === 3) {
      a[1] = Math.SQRT1_2;
    } else {
      const phi = (summ2 - 2 * m[1] * m[1]) / (1 - 2 * a[1] * a[1]);
      fac = Math.sqrt(phi);
      i1 = 2;
      for (let i = i1; i <= n2; i++) {
        a[i] = m[i] / fac;
      }
    }
  } else {
    a[1] = a1;
    const a2 = polyEval(c2, rsn) + m[2] / ssumm2;
    a[2] = a2;
    const phi =
      (summ2 - 2 * m[1] * m[1] - 2 * m[2] * m[2]) /
      (1 - 2 * a[1] * a[1] - 2 * a[2] * a[2]);
    fac = Math.sqrt(phi);
    i1 = 3;
    for (let i = i1; i <= n2; i++) {
      a[i] = m[i] / fac;
    }
  }

  // Scale x to improve numerical stability
  const meanX = arithmeticMean(x);
  let ss = 0;
  for (let i = 0; i < n; i++) {
    const d = (x[i] - meanX) / range;
    ss += d * d;
  }

  let sax = 0;
  for (let i = 1; i <= n2; i++) {
    sax += a[i] * ((x[n - i] - x[i - 1]) / range);
  }

  const W = Math.max(0, Math.min(1, (sax * sax) / ss));
  const w1 = Math.max(1e-15, 1 - W);

  let pValue: number;
  if (n === 3) {
    const pi6 = 1.909859317102744; // 6 / pi
    const stqr = 1.047197551196598; // pi / 3
    pValue = pi6 * (Math.asin(Math.sqrt(W)) - stqr);
    if (W <= 0.75) pValue = 0;
    else if (W >= 1) pValue = 1;
    else pValue = Math.max(0, Math.min(1, pValue));
  } else if (n <= 11) {
    const g = -2.273 + 0.459 * n;
    const y = -Math.log(Math.max(1e-15, g - Math.log(w1)));
    const mu = polyEval(c3, n);
    const sigma = Math.exp(polyEval(c4, n));
    const z = (y - mu) / sigma;
    pValue = 1 - normalCDF(z);
  } else {
    const lnN = Math.log(n);
    const y = Math.log(w1);
    const mu = polyEval(c5, lnN);
    const sigma = Math.exp(polyEval(c6, lnN));
    const z = (y - mu) / sigma;
    pValue = 1 - normalCDF(z);
  }

  const clampedP = Math.max(0, Math.min(1, pValue));
  return {
    W: Number(W.toFixed(4)),
    pValue: roundPValuePreservingAlpha(clampedP, 0.05),
    isNormal: clampedP > 0.05,
    n,
  };
}

/**
 * Rounds a p-value to 4 decimal places while preserving its strict inequality relative to alpha
 * (e.g., 0.04996 displays as 0.0499 instead of 0.0500 when significant, and 0.05004 as 0.0501).
 */
export function roundPValuePreservingAlpha(p: number, alpha = 0.05): number {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(p) ? p : 1));
  const rounded = Number(clamped.toFixed(4));
  if (clamped < alpha && rounded >= alpha) {
    return Number((alpha - 0.0001).toFixed(4));
  }
  if (clamped > alpha && rounded <= alpha) {
    return Number((alpha + 0.0001).toFixed(4));
  }
  return rounded;
}

// ==================== LEVENE'S TEST (SPSS DEFAULT: BASED ON MEAN + EXACT F P-VALUE) ====================

export function leveneTest(groups: number[][]): LeveneResult {
  const cleanGroups = groups
    .map((g) => g.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0))
    .filter((g) => g.length > 0);
  const k = cleanGroups.length;
  const gMeans = cleanGroups.map((g) => arithmeticMean(g));
  const zScores = cleanGroups.map((g, i) => g.map((v) => Math.abs(v - gMeans[i])));
  const allZ = zScores.flat();
  const N = allZ.length;
  const df1 = k - 1;
  const df2 = N - k;

  if (df1 <= 0 || df2 <= 0) {
    return { F: 0, df1: Math.max(0, df1), df2: Math.max(0, df2), pValue: 1, isHomogeneous: true };
  }

  const grandZMean = arithmeticMean(allZ);
  let ssB = 0;
  let ssW = 0;
  zScores.forEach((z) => {
    const zm = arithmeticMean(z);
    ssB += z.length * Math.pow(zm - grandZMean, 2);
    z.forEach((v) => {
      ssW += Math.pow(v - zm, 2);
    });
  });

  const msB = ssB / df1;
  const msW = ssW / df2;
  let F = 0;
  let pValue = 1;
  if (msW <= 1e-12) {
    if (msB > 1e-12) {
      F = Infinity;
      pValue = 0;
    } else {
      F = 0;
      pValue = 1;
    }
  } else {
    F = msB / msW;
    pValue = fPValue(F, df1, df2);
  }

  return {
    F: Number.isFinite(F) ? Number(F.toFixed(4)) : F,
    df1,
    df2,
    pValue: roundPValuePreservingAlpha(pValue, 0.05),
    isHomogeneous: pValue > 0.05,
  };
}

// ==================== FRIEDMAN TEST (TIE-CORRECTED + EXACT CHI-SQUARE P-VALUE) ====================

export function friedmanTest(groups: number[][]): FriedmanAttributeResult {
  const k = groups.length;
  const n = groups[0]?.length || 0;
  const validRows: number[] = [];

  for (let ri = 0; ri < n; ri++) {
    let allValid = true;
    for (let s = 0; s < k; s++) {
      if (!groups[s][ri] || groups[s][ri] <= 0) {
        allValid = false;
        break;
      }
    }
    if (allValid) validRows.push(ri);
  }

  const nv = validRows.length;
  const df = Math.max(1, k - 1);
  if (nv < 2 || k < 2) {
    return {
      chi2: 0,
      df,
      pValue: 1,
      critical: getChiSquareCritical(df, 0.05),
      isSig: false,
      nv,
      meanRanks: new Array(k).fill(0),
    };
  }

  const Rj = new Array<number>(k).fill(0);
  let tieCorrection = 0;

  for (let pi = 0; pi < nv; pi++) {
    const ri = validRows[pi];
    const row = groups.map((g, s) => ({ val: g[ri], s })).sort((a, b) => a.val - b.val);
    let i = 0;
    while (i < k) {
      let j = i;
      while (j < k && row[j].val === row[i].val) j++;
      const t = j - i;
      if (t > 1) tieCorrection += t * t * t - t;
      const avgRank = (i + j + 1) / 2;
      for (let m = i; m < j; m++) {
        Rj[row[m].s] += avgRank;
      }
      i = j;
    }
  }

  const chi2Unc = (12 / (nv * k * (k + 1))) * Rj.reduce((a, r) => a + r * r, 0) - 3 * nv * (k + 1);
  const denom = 1 - tieCorrection / (nv * k * (k * k - 1));
  const chi2 = denom > 1e-10 ? Math.max(0, chi2Unc / denom) : 0;
  const pValue = chiSquarePValue(chi2, df);
  const critical = getChiSquareCritical(df, 0.05);

  return {
    chi2: Number(chi2.toFixed(3)),
    df,
    pValue: roundPValuePreservingAlpha(pValue, 0.05),
    critical,
    isSig: pValue < 0.05,
    nv,
    meanRanks: Rj.map((r) => Number((r / nv).toFixed(3))),
  };
}

// ==================== DUNCAN MRT (IBM SPSS HOMOGENEOUS SUBSETS & PROTECTION RULE) ====================

export function duncanMRT(
  means: number[],
  msError: number,
  n: number,
  dfError: number,
  alpha = 0.05
): string[] {
  const k = means.length;
  if (k <= 1) return ['a'];

  // Sort ascending like SPSS Homogeneous Subsets, or descending for lettering ('a' = highest mean)
  const indexed = means.map((m, i) => ({ mean: m, index: i })).sort((a, b) => b.mean - a.mean);

  // Exact zero within-group error: samples with different means are strictly different!
  if (msError <= 1e-12) {
    const letterChars = 'abcdefghijklmnopqrstuvwxyz';
    const result = new Array<string>(k).fill('a');
    let groupIdx = 0;
    for (let i = 0; i < k; i++) {
      if (i > 0 && Math.abs(indexed[i].mean - indexed[i - 1].mean) > 1e-9) {
        groupIdx++;
      }
      result[indexed[i].index] = letterChars[Math.min(groupIdx, 25)];
    }
    return result;
  }

  const se = Math.sqrt(msError / Math.max(1, n));

  // Duncan protection rule:
  // A contiguous range [i..j] (sorted descending) is homogeneous if for every sub-span or the full span p = j - i + 1,
  // (mean[i] - mean[j]) <= r_{p, df, alpha} * SE.
  // In Duncan's step-down procedure: test span [i..j]; if NOT significant, all pairs inside [i..j] are protected (homogeneous).
  const isRangeHomogeneous = (i: number, j: number): boolean => {
    if (i >= j) return true;
    const p = j - i + 1;
    const rp = getDuncanRangeCritical(p, dfError, alpha);
    const lsr = rp * se;
    return Math.abs(indexed[i].mean - indexed[j].mean) <= lsr + 1e-12;
  };

  // Find maximal contiguous homogeneous intervals [start..end]
  const intervals: [number, number][] = [];
  for (let i = 0; i < k; i++) {
    let furthest = i;
    for (let j = k - 1; j > i; j--) {
      if (isRangeHomogeneous(i, j)) {
        furthest = j;
        break;
      }
    }
    const alreadyCovered = intervals.some(([s, e]) => s <= i && e >= furthest);
    if (!alreadyCovered) {
      intervals.push([i, furthest]);
    }
  }

  const letterChars = 'abcdefghijklmnopqrstuvwxyz';
  const letters = Array.from({ length: k }, () => new Set<string>());
  intervals.forEach(([s, e], idx) => {
    const ch = letterChars[Math.min(idx, 25)];
    for (let pos = s; pos <= e; pos++) {
      letters[indexed[pos].index].add(ch);
    }
  });

  return means.map((_, i) => {
    const set = letters[i];
    return set.size > 0 ? [...set].sort().join('') : 'a';
  });
}

export interface DuncanSubsetItem {
  mean: number;
  name: string;
  group: string;
  index: number;
}

export function convertDuncanToSubset(
  means: number[],
  sampleNames: string[],
  duncanGroups: string[]
): DuncanSubsetItem[][] {
  // BT RTH Summary order: descending by mean (Subset 1 = highest 'a' -> Subset k = lowest 'c'),
  // matching standard letter notation 'a' = highest mean, 'b' = next lower, etc.
  const indexed = means
    .map((m, i) => ({
      mean: m,
      name: sampleNames[i] || `Sampel ${getColLetter(i)}`,
      group: duncanGroups[i] || 'a',
      index: i,
    }))
    .sort((a, b) => b.mean - a.mean);

  const allLetters = Array.from(new Set(indexed.flatMap((item) => item.group.split('')))).sort();
  const subsets: DuncanSubsetItem[][] = allLetters.map(() => []);

  indexed.forEach((item) => {
    item.group.split('').forEach((letter) => {
      const sIdx = allLetters.indexOf(letter);
      if (sIdx !== -1) subsets[sIdx].push(item);
    });
  });

  subsets.forEach((s) => s.sort((a, b) => b.mean - a.mean));
  return subsets.filter((s) => s.length > 0);
}

export function computeDuncanSubsetSig(
  subsetMeans: number[],
  msError: number,
  nVal: number,
  dfError: number
): number {
  if (subsetMeans.length <= 1) return 1.0;
  if (msError <= 1e-12 || dfError <= 0 || nVal <= 0) {
    const spread = Math.max(...subsetMeans) - Math.min(...subsetMeans);
    return spread <= 1e-9 ? 1.0 : 0.0;
  }
  const maxM = Math.max(...subsetMeans);
  const minM = Math.min(...subsetMeans);
  const se = Math.sqrt(msError / nVal);
  if (se <= 1e-12) return 1.0;
  const q = (maxM - minM) / se;
  const p = subsetMeans.length;
  const pq = studentizedRangeCDF(q, p, dfError);
  const sigVal = 1 - Math.pow(Math.max(0, Math.min(1, pq)), 1 / (p - 1));
  return Math.max(0, Math.min(1, sigVal));
}

// ==================== PAIRED T-TEST, ONE-SAMPLE T-TEST, WILCOXON SIGNED-RANK ====================

export function pairedTTest(a: number[], b: number[]): PairedTTestResult {
  const diffs: number[] = [];
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    if (a[i] > 0 && b[i] > 0) diffs.push(a[i] - b[i]);
  }
  const nd = diffs.length;
  if (nd < 2) {
    return { tStat: 0, df: 0, pValue: 1, meanDiff: 0, isSig: false, verySig: false, nPairs: nd };
  }
  const mdiff = arithmeticMean(diffs);
  const variance = diffs.reduce((acc, d) => acc + Math.pow(d - mdiff, 2), 0) / (nd - 1);
  const sdiff = Math.sqrt(variance);
  const se = sdiff / Math.sqrt(nd);
  const df = nd - 1;

  let tStat = 0;
  let pValue = 1;
  if (se <= 1e-12) {
    if (Math.abs(mdiff) > 1e-12) {
      tStat = Infinity;
      pValue = 0;
    } else {
      tStat = 0;
      pValue = 1;
    }
  } else {
    tStat = Math.abs(mdiff) / se;
    pValue = tPValueTwoTailed(tStat, df);
  }

  return {
    tStat: Number.isFinite(tStat) ? Number(tStat.toFixed(4)) : tStat,
    df,
    pValue: roundPValuePreservingAlpha(pValue, 0.05),
    meanDiff: Number(mdiff.toFixed(4)),
    isSig: pValue < 0.05,
    verySig: pValue < 0.01,
    nPairs: nd,
  };
}

export function oneSampleTTest(values: number[], target: number): {
  tStat: number;
  df: number;
  pValue: number;
  sigDiff: boolean;
} {
  const clean = values.filter((v) => typeof v === 'number' && !Number.isNaN(v) && v > 0);
  const n = clean.length;
  if (n < 2) return { tStat: 0, df: 0, pValue: 1, sigDiff: false };
  const m = arithmeticMean(clean);
  const sd = stdDev(clean);
  const se = sd / Math.sqrt(n);
  const df = n - 1;
  const diff = m - target;
  let tStat = 0;
  let pValue = 1;
  if (se <= 1e-12) {
    if (Math.abs(diff) > 1e-12) {
      tStat = diff > 0 ? Infinity : -Infinity;
      pValue = 0;
    } else {
      tStat = 0;
      pValue = 1;
    }
  } else {
    tStat = diff / se;
    pValue = tPValueTwoTailed(tStat, df);
  }
  return {
    tStat: Number.isFinite(tStat) ? Number(tStat.toFixed(3)) : tStat,
    df,
    pValue: roundPValuePreservingAlpha(pValue, 0.05),
    sigDiff: pValue < 0.05,
  };
}

/**
 * Wilcoxon Signed-Rank Test (paired 2-sample non-parametric, aligned with IBM SPSS).
 */
export function wilcoxonSignedRank(a: number[], b: number[]): WilcoxonResult {
  const len = Math.min(a.length, b.length);
  const diffs: number[] = [];
  let nPairs = 0;
  for (let i = 0; i < len; i++) {
    if (a[i] > 0 && b[i] > 0) {
      nPairs++;
      const d = a[i] - b[i];
      if (Math.abs(d) > 1e-12) diffs.push(d);
    }
  }
  const nr = diffs.length;
  if (nr === 0) {
    return { W: 0, z: 0, pValue: 1, isSig: false, nPairs, nNonZero: 0 };
  }

  const ranked = diffs
    .map((d) => ({ d, abs: Math.abs(d), rank: 0 }))
    .sort((x, y) => x.abs - y.abs);

  let tieCorr = 0;
  let i = 0;
  while (i < nr) {
    let j = i;
    while (j < nr && Math.abs(ranked[j].abs - ranked[i].abs) <= 1e-12) j++;
    const t = j - i;
    if (t > 1) tieCorr += t * t * t - t;
    const avgRank = (i + j + 1) / 2;
    for (let m = i; m < j; m++) ranked[m].rank = avgRank;
    i = j;
  }

  let wPos = 0;
  let wNeg = 0;
  ranked.forEach((item) => {
    if (item.d > 0) wPos += item.rank;
    else wNeg += item.rank;
  });

  const W = Math.min(wPos, wNeg);
  const meanW = (nr * (nr + 1)) / 4;
  const varW = (nr * (nr + 1) * (2 * nr + 1) - tieCorr / 2) / 24;
  const sdW = Math.sqrt(Math.max(0, varW));
  const z = sdW > 0 ? (wPos - meanW) / sdW : 0;
  const pValue = 2 * (1 - normalCDF(Math.abs(z)));

  return {
    W: Number(W.toFixed(1)),
    z: Number(z.toFixed(3)),
    pValue: roundPValuePreservingAlpha(pValue, 0.05),
    isSig: pValue < 0.05,
    nPairs,
    nNonZero: nr,
  };
}

// ==================== CORRELATION & RELIABILITY ====================

export function pearsonCorrelation(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return 0;
  const xs = x.slice(0, n);
  const ys = y.slice(0, n);
  const mx = arithmeticMean(xs);
  const my = arithmeticMean(ys);
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const xd = xs[i] - mx;
    const yd = ys[i] - my;
    num += xd * yd;
    dx += xd * xd;
    dy += yd * yd;
  }
  return dx > 0 && dy > 0 ? num / Math.sqrt(dx * dy) : 0;
}

export function spearmanCorrelation(x: number[], y: number[]): { rho: number; pValue: number; n: number } {
  const n = Math.min(x.length, y.length);
  if (n < 3) return { rho: 0, pValue: 1, n };
  const rank = (arr: number[]) => {
    const sorted = arr.slice(0, n).map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const r = new Array<number>(n);
    let i = 0;
    while (i < n) {
      let j = i;
      while (j < n && sorted[j].v === sorted[i].v) j++;
      const avg = (i + j + 1) / 2;
      for (let m = i; m < j; m++) r[sorted[m].i] = avg;
      i = j;
    }
    return r;
  };
  const rho = pearsonCorrelation(rank(x), rank(y));
  const clamped = Math.max(-1, Math.min(1, rho));
  const denom = Math.max(1e-12, 1 - clamped * clamped);
  const t = Math.abs(clamped) >= 1 - 1e-12 ? Infinity : clamped * Math.sqrt((n - 2) / denom);
  const pValue = tPValueTwoTailed(t, n - 2);
  return { rho: Number(clamped.toFixed(4)), pValue: roundPValuePreservingAlpha(pValue, 0.05), n };
}

/**
 * Cronbach's Alpha across sensory attributes (items) for internal consistency (SPSS RELIABILITY).
 */
export function cronbachAlpha(dataMatrix: number[][]): {
  alpha: number;
  nItems: number;
  nCases: number;
  isReliable: boolean;
  level: string;
} {
  const validMatrix = dataMatrix.filter((row) => row.length >= 2 && row.every((val) => val > 0));
  const k = validMatrix[0]?.length || 0;
  const n = validMatrix.length;
  if (n < 2 || k < 2) {
    return { alpha: 0, nItems: k, nCases: n, isReliable: false, level: 'N/A (Data < 2)' };
  }
  const itemVars: number[] = [];
  for (let j = 0; j < k; j++) {
    const col = validMatrix.map((r) => r[j]);
    itemVars.push(sumsq(col) / (n - 1));
  }
  const totalScores = validMatrix.map((r) => sum(r));
  const totalVar = sumsq(totalScores) / (n - 1);
  if (totalVar <= 1e-12) {
    return { alpha: 0, nItems: k, nCases: n, isReliable: false, level: 'Varians Nol' };
  }
  const rawAlpha = (k / (k - 1)) * (1 - sum(itemVars) / totalVar);
  const alpha = Math.min(1, rawAlpha);
  let level = 'Rendah';
  if (alpha >= 0.8) level = 'Sangat Baik';
  else if (alpha >= 0.7) level = 'Baik';
  else if (alpha >= 0.6) level = 'Diterima';
  return {
    alpha: Number(alpha.toFixed(3)),
    nItems: k,
    nCases: n,
    isReliable: alpha >= 0.6,
    level,
  };
}

// ==================== SOMERS' D & CROSSTAB (IBM SPSS EXACT FORMULA WITH SIGNED T) ====================

export function buildCrosstabMatrix(x: number[], y: number[], scalePoints = 5): CrosstabMatrix | null {
  const n = Math.min(x.length, y.length);
  if (n < 3) return null;
  const vals = Array.from({ length: scalePoints }, (_, i) => i + 1);
  const freq = Array.from({ length: scalePoints }, () => Array(scalePoints).fill(0));
  let validPairs = 0;

  for (let i = 0; i < n; i++) {
    const xi = Math.round(x[i]);
    const yi = Math.round(y[i]);
    if (xi >= 1 && xi <= scalePoints && yi >= 1 && yi <= scalePoints) {
      freq[xi - 1][yi - 1]++;
      validPairs++;
    }
  }
  if (validPairs < 3) return null;

  const rowTotals = freq.map((row) => row.reduce((a, b) => a + b, 0));
  const colTotals = vals.map((_, j) => freq.reduce((acc, row) => acc + row[j], 0));
  const grandTotal = rowTotals.reduce((a, b) => a + b, 0);

  return { valsX: vals, valsY: vals, freq, rowTotals, colTotals, grandTotal };
}

export function somersDFullStats(x: number[], y: number[]): SomersDFullStats {
  const validX: number[] = [];
  const validY: number[] = [];
  const nRaw = Math.min(x.length, y.length);
  for (let i = 0; i < nRaw; i++) {
    const xi = Number(x[i]);
    const yi = Number(y[i]);
    if (Number.isFinite(xi) && Number.isFinite(yi) && xi > 0 && yi > 0) {
      validX.push(xi);
      validY.push(yi);
    }
  }

  const n = validX.length;
  if (n < 3) {
    const empty = { value: 0, se: 0, t: 0, p: 1 };
    return { symmetric: empty, yDependent: empty, xDependent: empty, nValid: n };
  }

  const catX = [...new Set(validX)].sort((a, b) => a - b);
  const catY = [...new Set(validY)].sort((a, b) => a - b);
  const R = catX.length;
  const C = catY.length;

  const matrix = Array.from({ length: R }, () => Array(C).fill(0));
  for (let k = 0; k < n; k++) {
    matrix[catX.indexOf(validX[k])][catY.indexOf(validY[k])]++;
  }

  const rowSum = new Array<number>(R).fill(0);
  const colSum = new Array<number>(C).fill(0);
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < C; j++) {
      rowSum[i] += matrix[i][j];
      colSum[j] += matrix[i][j];
    }
  }

  const C_ij = Array.from({ length: R }, () => Array(C).fill(0));
  const D_ij = Array.from({ length: R }, () => Array(C).fill(0));
  const d_ij = Array.from({ length: R }, () => Array(C).fill(0));

  for (let i = 0; i < R; i++) {
    for (let j = 0; j < C; j++) {
      let cVal = 0;
      let dVal = 0;
      for (let h = 0; h < R; h++) {
        for (let k = 0; k < C; k++) {
          if ((h < i && k < j) || (h > i && k > j)) cVal += matrix[h][k];
          if ((h < i && k > j) || (h > i && k < j)) dVal += matrix[h][k];
        }
      }
      C_ij[i][j] = cVal;
      D_ij[i][j] = dVal;
      d_ij[i][j] = cVal - dVal;
    }
  }

  let P = 0;
  let Q = 0;
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < C; j++) {
      P += matrix[i][j] * C_ij[i][j];
      Q += matrix[i][j] * D_ij[i][j];
    }
  }
  const D_val = P - Q;

  const sumR2 = rowSum.reduce((acc, v) => acc + v * v, 0);
  const sumC2 = colSum.reduce((acc, v) => acc + v * v, 0);
  const wr = n * n - sumR2;
  const wc = n * n - sumC2;
  const ws = wr + wc;

  const dSym = ws > 0 ? (2 * D_val) / ws : 0;
  const dXDep = wc > 0 ? D_val / wc : 0;
  const dYDep = wr > 0 ? D_val / wr : 0;

  let sumNd2 = 0;
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < C; j++) {
      sumNd2 += matrix[i][j] * d_ij[i][j] * d_ij[i][j];
    }
  }
  const var0 = Math.max(0, sumNd2 - (D_val * D_val) / n);
  const ase0Sym = ws > 0 ? (4 / ws) * Math.sqrt(var0) : 0;

  // Signed Approximate T (matches IBM SPSS; uses exact Kendall null variance when perfect association collapses var0 to 0)
  let tVal = 0;
  if (ase0Sym > 1e-12) {
    tVal = dSym / ase0Sym;
  } else if (Math.abs(D_val) > 1e-12) {
    const S = D_val / 2;
    const tR1 = rowSum.reduce((acc, r) => acc + r * (r - 1) * (2 * r + 5), 0);
    const tC1 = colSum.reduce((acc, c) => acc + c * (c - 1) * (2 * c + 5), 0);
    const tR2 = rowSum.reduce((acc, r) => acc + r * (r - 1) * (r - 2), 0);
    const tC2 = colSum.reduce((acc, c) => acc + c * (c - 1) * (c - 2), 0);
    const tR3 = rowSum.reduce((acc, r) => acc + r * (r - 1), 0);
    const tC3 = colSum.reduce((acc, c) => acc + c * (c - 1), 0);
    const v0 = (n * (n - 1) * (2 * n + 5) - tR1 - tC1) / 18;
    const v1 = n > 2 ? (tR2 * tC2) / (9 * n * (n - 1) * (n - 2)) : 0;
    const v2 = n > 1 ? (tR3 * tC3) / (2 * n * (n - 1)) : 0;
    const kendallVar0 = Math.max(1e-12, v0 + v1 + v2);
    tVal = S / Math.sqrt(kendallVar0);
  }
  const pVal = 2 * (1 - normalCDF(Math.abs(tVal)));

  let ase1XDep = 0;
  let ase1YDep = 0;
  let ase1Sym = 0;

  if (wc > 0) {
    let sumVR2 = 0;
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const vR = wc * d_ij[i][j] - D_val * (n - colSum[j]);
        sumVR2 += matrix[i][j] * vR * vR;
      }
    }
    ase1XDep = (2 / (wc * wc)) * Math.sqrt(Math.max(0, sumVR2));
  }

  if (wr > 0) {
    let sumVC2 = 0;
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const vC = wr * d_ij[i][j] - D_val * (n - rowSum[i]);
        sumVC2 += matrix[i][j] * vC * vC;
      }
    }
    ase1YDep = (2 / (wr * wr)) * Math.sqrt(Math.max(0, sumVC2));
  }

  if (ws > 0) {
    let sumVSym2 = 0;
    for (let i = 0; i < R; i++) {
      for (let j = 0; j < C; j++) {
        const vSym = ws * d_ij[i][j] - D_val * (2 * n - rowSum[i] - colSum[j]);
        sumVSym2 += matrix[i][j] * vSym * vSym;
      }
    }
    ase1Sym = (4 / (ws * ws)) * Math.sqrt(Math.max(0, sumVSym2));
  }

  return {
    symmetric: { value: dSym, se: ase1Sym, t: tVal, p: pVal },
    yDependent: { value: dYDep, se: ase1YDep, t: tVal, p: pVal },
    xDependent: { value: dXDep, se: ase1XDep, t: tVal, p: pVal },
    nValid: n,
  };
}

// ==================== EFFECT SIZE, BALANCE, PREFERENCE, TARGET ====================

export function calculateEffectSize(
  ssSample: number,
  ssTotal: number,
  dfBetween: number,
  msError: number
): EffectSizeResult {
  const etaSquared = ssTotal > 0 ? Number((ssSample / ssTotal).toFixed(3)) : 0;
  const omegaSquared =
    ssTotal + msError > 0
      ? Number(Math.max(0, (ssSample - dfBetween * msError) / (ssTotal + msError)).toFixed(3))
      : 0;
  let interpretation: EffectSizeResult['interpretation'] = 'Sangat Kecil';
  if (etaSquared >= 0.14) interpretation = 'Besar';
  else if (etaSquared >= 0.06) interpretation = 'Sedang';
  else if (etaSquared >= 0.01) interpretation = 'Kecil';
  return { etaSquared, omegaSquared, interpretation };
}

/**
 * Checks balanced design across ALL active attributes (requiring value > 0 for every panelist × sample).
 */
export function validateBalancedDesignAllAttrs(
  sampleDataBySample: Record<string, number>[][],
  activeVariables: string[],
  n: number,
  k: number
): { balanced: boolean; incompletePanelists: number } {
  let incompletePanelists = 0;
  for (let ri = 0; ri < n; ri++) {
    let panelistComplete = true;
    for (const attr of activeVariables) {
      for (let s = 0; s < k; s++) {
        const val = sampleDataBySample[s]?.[ri]?.[attr];
        if (typeof val !== 'number' || Number.isNaN(val) || val <= 0) {
          panelistComplete = false;
          break;
        }
      }
      if (!panelistComplete) break;
    }
    if (!panelistComplete) incompletePanelists++;
  }
  return { balanced: incompletePanelists === 0, incompletePanelists };
}

export function calculatePreferenceRanking(
  dataRows: DataRow[],
  numSamples: number,
  sampleNames: string[]
): PreferenceRankingResult {
  const k = numSamples;
  const activeNames = sampleNames.slice(0, k);
  const scores = new Array<number>(k).fill(0);
  const rankCounts = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const panelistRows: PreferencePanelistRow[] = [];
  let validRows = 0;

  dataRows.forEach((row, rowIdx) => {
    const pref = String(row['PREFERENSI'] ?? '').trim();
    const comment = String(row['ALASAN'] ?? '').trim();
    const panelis = String(row['Nama Panelis'] ?? '').trim() || `Panelis ${rowIdx + 1}`;
    const resolvedRanks = new Array<string>(k).fill('');

    if (pref) {
      const tokens = pref
        .split(/[;,>]/)
        .map((t) => t.trim().toUpperCase().replace(/^KODE\s+/i, ''))
        .filter(Boolean);

      let matchedAny = false;
      const usedIndices = new Set<number>();
      tokens.forEach((token, rankIdx) => {
        if (rankIdx >= k) return;
        let idx = activeNames.findIndex(
          (sn) => sn.toUpperCase() === token || sn.toUpperCase().replace(/^KODE\s+/i, '') === token
        );
        if (idx === -1) {
          const colLetterIdx = activeNames.findIndex((_, i) => getColLetter(i) === token);
          if (colLetterIdx !== -1) idx = colLetterIdx;
          else if (token.length === 1 && token >= 'A' && token <= 'Z') {
            const codeIdx = token.charCodeAt(0) - 65;
            if (codeIdx >= 0 && codeIdx < k) idx = codeIdx;
          }
        }
        if (idx >= 0 && idx < k && !usedIndices.has(idx)) {
          scores[idx] += k - rankIdx;
          rankCounts[idx][rankIdx] += 1;
          resolvedRanks[rankIdx] = activeNames[idx] || `Sampel ${getColLetter(idx)}`;
          usedIndices.add(idx);
          matchedAny = true;
        }
      });
      if (matchedAny) {
        validRows++;
        panelistRows.push({
          no: rowIdx + 1,
          panelis,
          ranks: resolvedRanks,
          comment,
        });
      }
    }
  });

  const totalScore = scores.reduce((a, b) => a + b, 0);
  const ranking = activeNames.map((name, i) => {
    const score = scores[i];
    const average = validRows > 0 ? score / validRows : 0;
    const percentage = totalScore > 0 ? (score / totalScore) * 100 : 0;
    return {
      name,
      idx: i,
      score,
      average,
      percentage,
      rank: 1,
      rankCounts: rankCounts[i],
    };
  });

  ranking.sort((a, b) => b.score - a.score);
  let curRank = 1;
  for (let i = 0; i < ranking.length; i++) {
    if (i > 0 && ranking[i].score < ranking[i - 1].score) {
      curRank = i + 1;
    }
    ranking[i].rank = curRank;
  }

  const hasData = ranking.length > 0 && ranking[0].score > 0;
  const isTie = ranking.length >= 2 && ranking[0].score === ranking[1].score && ranking[0].score > 0;
  return { ranking, panelistRows, totalValidPanelists: validRows, isTie, hasData };
}

export function parseTargetString(str: string): { treatments: string[]; baselines: string[] } | null {
  const cleanStr = String(str || '').replace(/kode/gi, '').trim();
  const parts = cleanStr.split('>=');
  if (parts.length !== 2) return null;
  const treatments = parts[0]
    .trim()
    .split(/,|dan/i)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  const baselines = parts[1]
    .trim()
    .split(/,|dan/i)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  if (treatments.length === 0 || baselines.length === 0) return null;
  return { treatments, baselines };
}

export function resolveTargetIndices(codes: string[], sampleNames: string[], numSamples: number): number[] {
  const activeNames = sampleNames.slice(0, numSamples);
  const stripPrefix = (s: string) => s.trim().toUpperCase().replace(/^KODE\s+/i, '').trim();
  const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const indices: number[] = [];

  codes.forEach((code) => {
    const codeUpper = code.trim().toUpperCase();
    const codeStripped = stripPrefix(codeUpper);
    if (!codeUpper) return;

    // 1. Exact sample name match first (full or without leading "KODE ")
    const exactIdx = activeNames.findIndex((s) => {
      const su = s.trim().toUpperCase();
      return su === codeUpper || stripPrefix(su) === codeStripped;
    });
    if (exactIdx !== -1) {
      if (!indices.includes(exactIdx)) indices.push(exactIdx);
      return;
    }

    // 2. Exact single-letter positional alias (A..E)
    if (/^[A-E]$/.test(codeUpper)) {
      const letterIdx = activeNames.findIndex((_, i) => getColLetter(i) === codeUpper);
      if (letterIdx !== -1) {
        if (!indices.includes(letterIdx)) indices.push(letterIdx);
        return;
      }
    }

    // 3. Word-boundary match (prevents substring collisions such as "10" matching "102")
    const boundaryRe = new RegExp(`(^|[^A-Z0-9])${escapeRegExp(codeStripped)}($|[^A-Z0-9])`);
    const boundaryIdx = activeNames.findIndex((s) => boundaryRe.test(s.trim().toUpperCase()));
    if (boundaryIdx !== -1 && !indices.includes(boundaryIdx)) {
      indices.push(boundaryIdx);
    }
  });
  return indices;
}

export function validateTargetString(
  rawInput: string,
  numSamples: number,
  sampleNames: string[],
  maxScale = 5
): { valid: boolean; message: string; parsed?: { treatments: string[]; baselines: string[] }; numericValue?: number } {
  const trimmed = rawInput.trim();
  if (numSamples === 1) {
    const val = Number(trimmed.replace(',', '.'));
    if (!trimmed || Number.isNaN(val)) {
      return { valid: false, message: 'Harus berupa angka (contoh: 4.0)' };
    }
    if (val < 1 || val > maxScale) {
      return { valid: false, message: `Nilai target harus antara 1 sampai ${maxScale}` };
    }
    return { valid: true, message: `Target QC valid (${val.toFixed(2)})`, numericValue: val };
  }

  if (!trimmed.includes('>=')) {
    return { valid: false, message: 'Format harus mengandung ">=" (contoh: B >= A)' };
  }
  const parsed = parseTargetString(trimmed);
  if (!parsed) {
    return { valid: false, message: 'Format tidak valid (contoh: B, C >= A)' };
  }
  const uniqueTreatTokens = Array.from(new Set(parsed.treatments.map((t) => t.toLowerCase())));
  const uniqueBaseTokens = Array.from(new Set(parsed.baselines.map((t) => t.toLowerCase())));
  const treatIndices = resolveTargetIndices(parsed.treatments, sampleNames, numSamples);
  const baseIndices = resolveTargetIndices(parsed.baselines, sampleNames, numSamples);
  if (treatIndices.length !== uniqueTreatTokens.length || baseIndices.length !== uniqueBaseTokens.length) {
    return { valid: false, message: 'Salah satu kode/nama sampel tidak ditemukan pada sampel aktif' };
  }
  const baseSet = new Set(baseIndices);
  if (treatIndices.some((idx) => baseSet.has(idx))) {
    return { valid: false, message: 'Sampel uji tidak boleh sama dengan sampel pembanding (baseline)' };
  }
  return { valid: true, message: 'Target perbandingan valid', parsed };
}

export function evaluateTargetFromResults(
  anovaResults: Record<string, AnovaAttributeResult>,
  targetRawInput: string,
  sampleNames: string[],
  numSamples: number
): TargetEvaluationResult {
  const keys = Object.keys(anovaResults);
  if (keys.length === 0) {
    return { passCount: 0, total: 0, details: [], baseIndices: [], treatIndices: [] };
  }
  const parsed = parseTargetString(targetRawInput);
  if (!parsed) {
    return { passCount: 0, total: 0, details: [], baseIndices: [], treatIndices: [], error: 'Target tidak valid' };
  }
  const baseIndices = resolveTargetIndices(parsed.baselines, sampleNames, numSamples);
  const treatIndices = resolveTargetIndices(parsed.treatments, sampleNames, numSamples);
  if (baseIndices.length === 0 || treatIndices.length === 0) {
    return { passCount: 0, total: 0, details: [], baseIndices: [], treatIndices: [], error: 'Sampel tidak ditemukan' };
  }

  let passCount = 0;
  const details = keys.map((attr) => {
    const res = anovaResults[attr];
    const baseMeans = baseIndices.map((i) => ({
      idx: i,
      name: sampleNames[i] || `Sampel ${getColLetter(i)}`,
      mean: res.sampleMeans[i] ?? 0,
    }));
    const avgBaseMean = arithmeticMean(baseMeans.map((b) => b.mean));
    const treatMeans = treatIndices.map((i) => {
      const m = res.sampleMeans[i] ?? 0;
      return {
        idx: i,
        name: sampleNames[i] || `Sampel ${getColLetter(i)}`,
        mean: m,
        pass: m >= avgBaseMean - 1e-9,
      };
    });
    const allPass = treatMeans.every((t) => t.pass);
    if (allPass) passCount++;
    return { attrLabel: attr, pass: allPass, avgBaseMean, baseMeans, treatMeans };
  });

  return { passCount, total: keys.length, details, baseIndices, treatIndices };
}

export const PRICE_PERCEPTION_CATEGORIES: [string, string, string, string, string] = [
  'Sangat Mahal',
  'Mahal',
  'Cukup Murah',
  'Murah',
  'Sangat Murah',
];

function parsePriceScoreFromRow(raw: string | number | undefined): number {
  if (raw === undefined || raw === null || raw === '') return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const r = Math.round(raw);
    return r >= 1 && r <= 5 ? r : 0;
  }
  const str = String(raw).trim();
  if (!str) return 0;
  const lead = str.match(/^([1-5])(?:\s*[.):-]|$)/);
  if (lead) return Number(lead[1]);
  const lower = str.toLowerCase();
  if (lower.includes('sangat mahal')) return 1;
  if (lower.includes('sangat murah')) return 5;
  if (lower.includes('cukup murah') || lower.includes('sesuai')) return 3;
  if (lower.includes('mahal')) return 2;
  if (lower.includes('murah')) return 4;
  return 0;
}

export function calculatePricePerception(
  dataRows: DataRow[],
  k: number,
  sampleNames: string[],
  priceRangeLabel = ''
): PricePerceptionSummary {
  const samples: PricePerceptionSampleResult[] = [];
  let anyData = false;

  for (let si = 0; si < k; si++) {
    const colKey = getSamplePriceCol(si + 1);
    const counts: [number, number, number, number, number] = [0, 0, 0, 0, 0];
    dataRows.forEach((row) => {
      const score = parsePriceScoreFromRow(row[colKey]);
      if (score >= 1 && score <= 5) {
        counts[score - 1] += 1;
      }
    });
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > 0) anyData = true;
    const pcts: [number, number, number, number, number] = [
      total > 0 ? (counts[0] / total) * 100 : 0,
      total > 0 ? (counts[1] / total) * 100 : 0,
      total > 0 ? (counts[2] / total) * 100 : 0,
      total > 0 ? (counts[3] / total) * 100 : 0,
      total > 0 ? (counts[4] / total) * 100 : 0,
    ];
    const favorableCount = counts[2] + counts[3] + counts[4];
    const expensiveCount = counts[0] + counts[1];
    samples.push({
      sampleIdx: si,
      sampleName: sampleNames[si] || `Sampel ${getColLetter(si)}`,
      counts,
      pcts,
      total,
      favorableCount,
      favorablePct: total > 0 ? (favorableCount / total) * 100 : 0,
      expensiveCount,
      expensivePct: total > 0 ? (expensiveCount / total) * 100 : 0,
    });
  }

  return {
    hasData: anyData,
    priceRangeLabel: priceRangeLabel.trim(),
    categories: PRICE_PERCEPTION_CATEGORIES,
    samples,
  };
}

// ==================== UNIFIED ANALYSIS ENGINE (SINGLE SOURCE OF TRUTH) ====================

export interface RunAnalysisParams {
  dataRows: DataRow[];
  numSamples: number;
  sampleNames: string[];
  activeVariables: string[];
  variableDefs: VariableDefs;
  testMode: TestMode;
  targetConfig: TargetConfig;
  isGold: boolean;
  statisticalMethod?: StatisticalMethod;
  hedonikReportFormat?: HedonikReportFormat;
  t2bAcceptanceThreshold?: number;
  priceRangeLabel?: string;
  panelDate?: string;
}

export function runFullAnalysis(params: RunAnalysisParams): AnalysisResults {
  const {
    dataRows,
    numSamples,
    activeVariables,
    variableDefs,
    testMode,
    targetConfig,
    isGold,
    panelDate,
  } = params;
  const statisticalMethod: StatisticalMethod =
    params.statisticalMethod ?? (isGold ? 'auto_fallback' : 'anova_duncan');
  const t2bAcceptanceThreshold =
    typeof params.t2bAcceptanceThreshold === 'number' && params.t2bAcceptanceThreshold > 0
      ? params.t2bAcceptanceThreshold
      : 75;

  const k = numSamples;
  const n = dataRows.length;
  const activeSampleNames = params.sampleNames.slice(0, k);
  const pricePerception = calculatePricePerception(
    dataRows,
    k,
    activeSampleNames,
    params.priceRangeLabel || ''
  );
  const hasStructuredComments = dataRows.some((row) =>
    Object.keys(row).some((key) => key.startsWith('__CMT_') && String(row[key] ?? '').trim() !== '')
  );
  const resolvedHedonikFormat: HedonikReportFormat =
    testMode !== 'hedonik' || k === 1
      ? 'standard'
      : params.hedonikReportFormat ??
        (pricePerception.hasData || hasStructuredComments ? 'panel_komersial' : 'standard');
  const scale = SCALES[testMode];
  const pk = [...activeVariables];
  const sl = pk.map((v) => variableDefs[v]?.label || v);
  const overallKey = pk.includes('overall') ? 'overall' : pk[pk.length - 1] || '';
  const overallLabel = variableDefs[overallKey]?.label || (testMode === 'hedonik' ? 'Overall Liking' : 'Overall Intensity');

  // Pre-extract sample data ONCE (eliminates O(n*k*p) repeated extraction!)
  const sampleDataBySample: Record<string, number>[][] = [];
  for (let s = 1; s <= k; s++) {
    sampleDataBySample.push(getSampleData(s, dataRows, pk, variableDefs));
  }

  // Descriptives & Spider Mean Data
  const descriptives: DescriptiveStat[] = [];
  const spiderData: Record<string, number[]> = {};
  pk.forEach((p, pi) => {
    const lbl = sl[pi];
    spiderData[lbl] = [];
    for (let si = 0; si < k; si++) {
      const vals = sampleDataBySample[si].map((r) => r[p]).filter((v) => v > 0);
      const nn = vals.length;
      const m = mean(vals);
      const sd = stdDev(vals);
      const se = nn > 0 ? sd / Math.sqrt(nn) : 0;
      const tCrit = nn > 1 ? getTCritical(nn - 1, 0.05) : 0;
      const ci = tCrit * se;
      spiderData[lbl].push(m);
      descriptives.push({
        attrKey: p,
        attrLabel: lbl,
        sampleIdx: si,
        sampleName: activeSampleNames[si] || `Sampel ${getColLetter(si)}`,
        n: nn,
        mean: m,
        stdDev: sd,
        stdError: se,
        ciLower: m - ci,
        ciUpper: m + ci,
        min: nn > 0 ? Math.min(...vals) : null,
        max: nn > 0 ? Math.max(...vals) : null,
      });
    }
  });

  const targetEnabled = targetConfig.enabled !== false;

  // ========== 1-SAMPLE MODE (QC WITH TARGET OR DESCRIPTIVE PROFILE WITHOUT TARGET) ==========
  if (k === 1) {
    const rawTarget =
      typeof targetConfig.numericTarget === 'number' &&
      !Number.isNaN(targetConfig.numericTarget) &&
      targetConfig.numericTarget >= 1
        ? targetConfig.numericTarget
        : 4.0;
    const targetVal = Math.min(scale.points, Math.max(1, rawTarget));

    const qcResults: QCAttributeResult[] = pk.map((p, pi) => {
      const vals = sampleDataBySample[0].map((r) => r[p]).filter((v) => v > 0);
      const nn = vals.length;
      const m = mean(vals);
      const sd = stdDev(vals);
      const se = nn > 0 ? sd / Math.sqrt(nn) : 0;
      const tCrit = nn > 1 ? getTCritical(nn - 1, 0.05) : 0;
      const ci = tCrit * se;
      const oneSample = oneSampleTTest(vals, targetVal);
      const t2bCount = vals.filter((v) => v >= scale.threshold).length;
      const t2bPct = nn > 0 ? (t2bCount / nn) * 100 : 0;
      return {
        attrKey: p,
        attrLabel: sl[pi],
        n: nn,
        mean: m,
        stdDev: sd,
        stdError: se,
        ciLower: m - ci,
        ciUpper: m + ci,
        target: targetVal,
        deviation: m - targetVal,
        tStat: oneSample.tStat,
        df: oneSample.df,
        pValue: oneSample.pValue,
        sigDiffFromTarget: oneSample.sigDiff,
        passedTarget: m >= targetVal - 1e-9,
        t2bCount,
        t2bPct,
      };
    });

    return {
      timestamp: new Date().toLocaleString('id-ID'),
      panelDate,
      isQC: true,
      isGold: false,
      analysisMode: testMode,
      statisticalMethod,
      hedonikReportFormat: 'standard',
      t2bAcceptanceThreshold,
      numSamples: 1,
      nPanelists: n,
      sampleNames: activeSampleNames,
      activeVariables: pk,
      variableDefs: JSON.parse(JSON.stringify(variableDefs)),
      overallKey,
      overallLabel,
      scale,
      spiderLabels: sl,
      spiderData,
      descriptives,
      qcTargetVal: targetEnabled ? targetVal : undefined,
      qcResults,
      modelLabel: targetEnabled
        ? 'QC Single-Sample Evaluation (One-Sample t-test vs Target)'
        : 'Profil Deskriptif 1-Sampel (Tanpa Target QC)',
      isBalanced: true,
      incompletePanelists: 0,
      useFriedmanFallback: false,
      normalityResults: {},
      leveneResults: {},
      anovaResults: {},
      friedmanResults: {},
      pairedTTestResults: {},
      wilcoxonResults: {},
      hedonikNPct: {},
      cronbachResults: [],
      spearmanResults: [],
      preference: { ranking: [], panelistRows: [], totalValidPanelists: 0, isTie: false, hasData: false },
      pricePerception,
      targetEnabled,
      targetEvaluation: { passCount: 0, total: 0, details: [], baseIndices: [], treatIndices: [] },
      targetRawInput: targetEnabled ? String(targetVal) : '',
      driversOfLiking: [],
      t2bTables: [],
      somersOverall: null,
      somersPerSample: [],
    };
  }

  // ========== MULTI-SAMPLE (2-5 SAMPLES) ==========
  const normalityResults: Record<string, ShapiroWilkResult[]> = {};
  const leveneResults: Record<string, LeveneResult> = {};
  const balCheck = validateBalancedDesignAllAttrs(sampleDataBySample, pk, n, k);
  let useFriedmanFallback = false;

  if (isGold) {
    pk.forEach((p, pi) => {
      const lbl = sl[pi];
      normalityResults[lbl] = [];
      const groups: number[][] = [];
      for (let si = 0; si < k; si++) {
        const vals = sampleDataBySample[si].map((r) => r[p]).filter((v) => v > 0);
        groups.push(vals);
        const sw = shapiroWilk(vals);
        normalityResults[lbl].push({
          sample: si + 1,
          sampleName: activeSampleNames[si],
          ...sw,
        });
      }
      leveneResults[lbl] = leveneTest(groups);
    });

    const allNormal = Object.values(normalityResults).flat().every((x) => x.isNormal);
    const allHomogen = Object.values(leveneResults).every((x) => x.isHomogeneous);
    if (statisticalMethod === 'auto_fallback' && (!allNormal || !allHomogen)) {
      useFriedmanFallback = true; // Global fallback when Auto-Fallback mode is active
    }
  }

  // ANOVA (One-Way ANOVA SPSS when statisticalMethod === 'anova_duncan', or Two-Way RCBD when Auto-Fallback & Balanced & Parametric)
  const anovaResults: Record<string, AnovaAttributeResult> = {};
  const friedmanResults: Record<string, FriedmanAttributeResult> = {};
  const pairedTTestResults: Record<string, PairedTTestResult> = {};
  const wilcoxonResults: Record<string, WilcoxonResult> = {};
  const hedonikNPct: Record<string, { sampleIdx: number; count: number; n: number; pct: number }[]> = {};
  const dfBetween = k - 1;

  pk.forEach((p, pi) => {
    const lbl = sl[pi];
    const matrix = sampleDataBySample.map((sd) => sd.map((r) => r[p]));
    const cleanGroups = matrix.map((g) => g.filter((v) => v > 0));
    const allVals = cleanGroups.flat();
    const validN = allVals.length;
    const grandMean = validN > 0 ? arithmeticMean(allVals) : 0;
    const sampleMeans = cleanGroups.map((g) => mean(g));
    const sampleNs = cleanGroups.map((g) => g.length);
    const ssTotal = allVals.reduce((acc, v) => acc + Math.pow(v - grandMean, 2), 0);

    let ssSample = 0;
    for (let s = 0; s < k; s++) {
      ssSample += sampleNs[s] * Math.pow(sampleMeans[s] - grandMean, 2);
    }
    const harmonicMeanN =
      k / sampleNs.reduce((acc, ns) => acc + 1 / Math.max(1, ns), 0);
    const dfTotal = Math.max(0, validN - 1);

    const runTwoWay =
      statisticalMethod === 'auto_fallback' &&
      isGold &&
      !useFriedmanFallback &&
      balCheck.balanced &&
      n >= 2;
    let ssPanelis: number | undefined;
    let dfPanelis: number | undefined;
    let msPanelis: number | undefined;
    let ssError = 0;
    let dfError = 0;

    if (runTwoWay) {
      dfPanelis = Math.max(0, n - 1);
      dfError = Math.max(0, (k - 1) * (n - 1));
      let ssP = 0;
      for (let ri = 0; ri < n; ri++) {
        const rowVals = matrix.map((col) => col[ri]).filter((v) => v > 0);
        const rm = arithmeticMean(rowVals);
        ssP += rowVals.length * Math.pow(rm - grandMean, 2);
      }
      ssPanelis = ssP;
      msPanelis = dfPanelis > 0 ? ssP / dfPanelis : 0;
      ssError = Math.max(0, ssTotal - ssSample - ssP);
    } else {
      dfError = Math.max(0, validN - k);
      ssError = Math.max(0, ssTotal - ssSample);
    }

    const msSample = dfBetween > 0 ? ssSample / dfBetween : 0;
    const msError = dfError > 0 ? ssError / dfError : 0;

    let F = 0;
    let pValue = 1;
    if (msError <= 1e-12) {
      if (msSample > 1e-12) {
        F = Infinity;
        pValue = 0;
      } else {
        F = 0;
        pValue = 1;
      }
    } else {
      F = msSample / msError;
      pValue = fPValue(F, dfBetween, dfError);
    }

    const fCrit = getFCritical(dfBetween, dfError, 0.05);
    const sig = pValue < 0.05;
    const duncanGroups = duncanMRT(sampleMeans, msError, harmonicMeanN, dfError, 0.05);
    const effectSize = calculateEffectSize(ssSample, ssTotal, dfBetween, msError);

    anovaResults[lbl] = {
      attrKey: p,
      attrLabel: lbl,
      isTwoWay: runTwoWay,
      ssSample,
      dfBetween,
      msSample,
      ssPanelis,
      dfPanelis,
      msPanelis,
      ssError,
      dfError,
      msError,
      ssTotal,
      dfTotal,
      F,
      fCrit,
      pValue: roundPValuePreservingAlpha(pValue, 0.05),
      sig,
      sampleMeans,
      sampleNs,
      harmonicMeanN,
      duncanGroups,
      effectSize,
    };

    friedmanResults[lbl] = friedmanTest(matrix);

    if (k === 2) {
      pairedTTestResults[lbl] = pairedTTest(matrix[0], matrix[1]);
      if (isGold) {
        wilcoxonResults[lbl] = wilcoxonSignedRank(matrix[0], matrix[1]);
      }
    }

    hedonikNPct[lbl] = cleanGroups.map((g, si) => {
      const count = g.filter((v) => v >= scale.threshold).length;
      const pct = g.length > 0 ? (count / g.length) * 100 : 0;
      return { sampleIdx: si, count, n: g.length, pct };
    });
  });

  // Cronbach's Alpha (Internal consistency across sensory attributes per sample — SPSS RELIABILITY!)
  const cronbachResults: CronbachResult[] = [];
  const spearmanResults: SpearmanResult[] = [];
  if (isGold) {
    for (let si = 0; si < k; si++) {
      const itemMatrix = sampleDataBySample[si].map((row) => pk.map((p) => row[p]));
      const ca = cronbachAlpha(itemMatrix);
      cronbachResults.push({
        sampleName: activeSampleNames[si],
        ...ca,
      });
    }

    // Spearman correlation with Overall (shown even during Friedman fallback!)
    pk.filter((p) => p !== overallKey).forEach((p) => {
      const x: number[] = [];
      const y: number[] = [];
      for (let si = 0; si < k; si++) {
        sampleDataBySample[si].forEach((row) => {
          if (row[overallKey] > 0 && row[p] > 0) {
            x.push(row[overallKey]);
            y.push(row[p]);
          }
        });
      }
      const sp = spearmanCorrelation(x, y);
      const absRho = Math.abs(sp.rho);
      const strength: SpearmanResult['strength'] =
        absRho >= 0.7 ? 'Kuat' : absRho >= 0.4 ? 'Sedang' : 'Lemah';
      spearmanResults.push({
        attrKey: p,
        attrLabel: variableDefs[p]?.label || p,
        rho: sp.rho,
        pValue: sp.pValue,
        n: sp.n,
        strength,
      });
    });
  }

  // Somers' d, Crosstabs (X = Sensory, Y = Target consistently everywhere!), Driver of Liking, Joint T2B (Hedonik)
  let somersOverall: AnalysisResults['somersOverall'] = null;
  const somersPerSample: AnalysisResults['somersPerSample'] = [];
  const driversOfLiking: DriverOfLikingItem[] = [];
  const t2bTables: JointT2BSampleTable[] = [];

  if (testMode === 'hedonik') {
    const rowAttrKeys = getActiveRowAttrsForMatrix(pk);
    const targetAttrKeys = getActiveTargetAttrs(pk);

    if (rowAttrKeys.length > 0 && targetAttrKeys.length > 0) {
      const rowAttrs = rowAttrKeys.map((key) => ({ key, label: variableDefs[key]?.label || key }));
      const targetAttrs = targetAttrKeys.map((key) => ({ key, label: variableDefs[key]?.label || key }));
      const overallCells: Record<string, Record<string, SomersDFullStats | null>> = {};

      rowAttrKeys.forEach((sensory) => {
        overallCells[sensory] = {};
        targetAttrKeys.forEach((target) => {
          if (sensory === target) {
            overallCells[sensory][target] = null;
            return;
          }
          const x: number[] = [];
          const y: number[] = [];
          for (let si = 0; si < k; si++) {
            sampleDataBySample[si].forEach((row) => {
              if (row[sensory] > 0 && row[target] > 0) {
                x.push(row[sensory]);
                y.push(row[target]);
              }
            });
          }
          if (x.length >= 3) {
            const st = somersDFullStats(x, y);
            overallCells[sensory][target] = st;
            if (target === 'overall' && sensory !== 'overall' && st.symmetric.p < 0.05) {
              driversOfLiking.push({
                attrKey: sensory,
                attrLabel: variableDefs[sensory]?.label || sensory,
                val: st.symmetric.value,
                absVal: Math.abs(st.symmetric.value),
                pValue: st.symmetric.p,
              });
            }
          } else {
            overallCells[sensory][target] = null;
          }
        });
      });

      driversOfLiking.sort((a, b) => b.absVal - a.absVal);
      somersOverall = { rowAttrs, targetAttrs, cells: overallCells };

      // Per-sample Somers' d, Crosstab SPSS, & Joint T2B
      for (let si = 0; si < k; si++) {
        const sData = sampleDataBySample[si];
        const sName = activeSampleNames[si];
        const sCells: Record<string, Record<string, SomersDFullStats | null>> = {};
        const crosstabs: AnalysisResults['somersPerSample'][number]['crosstabs'] = [];

        rowAttrKeys.forEach((sensory) => {
          sCells[sensory] = {};
          targetAttrKeys.forEach((target) => {
            if (sensory === target) {
              sCells[sensory][target] = null;
              return;
            }
            const x: number[] = [];
            const y: number[] = [];
            sData.forEach((row) => {
              if (row[sensory] > 0 && row[target] > 0) {
                x.push(row[sensory]);
                y.push(row[target]);
              }
            });
            if (x.length >= 3) {
              const st = somersDFullStats(x, y);
              sCells[sensory][target] = st;
              const mat = buildCrosstabMatrix(x, y, scale.points);
              if (mat) {
                crosstabs.push({
                  targetKey: target,
                  targetLabel: variableDefs[target]?.label || target,
                  sensoryKey: sensory,
                  sensoryLabel: variableDefs[sensory]?.label || sensory,
                  matrix: mat,
                  stats: st,
                });
              }
            } else {
              sCells[sensory][target] = null;
            }
          });
        });

        somersPerSample.push({
          sampleIdx: si,
          sampleName: sName,
          n: sData.length,
          cells: sCells,
          crosstabs,
        });

        // Joint T2B Table (Atribut >= 4 DAN Target >= 4 per user choice #3)
        const targetMeta = targetAttrKeys.map((target) => {
          const validT = sData.filter((r) => r[target] > 0);
          const countT = validT.filter((r) => r[target] >= scale.threshold).length;
          return {
            key: target,
            label: variableDefs[target]?.label || target,
            targetMarginalPct: validT.length > 0 ? (countT / validT.length) * 100 : 0,
          };
        });

        const t2bRows = rowAttrKeys.map((sensory) => {
          const jointByTarget: Record<string, { pct: number; count: number; validN: number }> = {};
          targetAttrKeys.forEach((target) => {
            const validPairs = sData.filter((r) => r[sensory] > 0 && r[target] > 0);
            const jointCount = validPairs.filter(
              (r) => r[sensory] >= scale.threshold && r[target] >= scale.threshold
            ).length;
            jointByTarget[target] = {
              pct: validPairs.length > 0 ? (jointCount / validPairs.length) * 100 : 0,
              count: jointCount,
              validN: validPairs.length,
            };
          });
          const validScores = sData.map((r) => r[sensory]).filter((v) => v > 0);
          const marginalCount = validScores.filter((v) => v >= scale.threshold).length;
          const dislikeCount = validScores.filter((v) => v <= 2).length;
          return {
            sensoryKey: sensory,
            sensoryLabel: variableDefs[sensory]?.label || sensory,
            jointByTarget,
            marginalCount,
            marginalValidN: validScores.length,
            marginalPct: validScores.length > 0 ? (marginalCount / validScores.length) * 100 : 0,
            dislikeCount,
            dislikePct: validScores.length > 0 ? (dislikeCount / validScores.length) * 100 : 0,
            mean: mean(validScores),
          };
        });

        t2bTables.push({
          sampleIdx: si,
          sampleName: sName,
          totalResponden: sData.length,
          targetAttrs: targetMeta,
          rows: t2bRows,
        });
      }
    }
  }

  const preference = calculatePreferenceRanking(dataRows, k, activeSampleNames);
  const targetEvaluation: TargetEvaluationResult = targetEnabled
    ? evaluateTargetFromResults(anovaResults, targetConfig.rawInput, activeSampleNames, k)
    : { passCount: 0, total: 0, details: [], baseIndices: [], treatIndices: [] };

  let modelLabel = 'One-Way ANOVA + Duncan (IBM SPSS)';
  if (statisticalMethod === 'anova_duncan') {
    modelLabel = isGold
      ? 'One-Way ANOVA + Duncan (IBM SPSS · Profesional)'
      : 'One-Way ANOVA + Duncan (IBM SPSS)';
  } else if (isGold) {
    if (useFriedmanFallback) {
      modelLabel = 'Friedman Non-Parametrik (Global Fallback — Profesional)';
    } else if (!balCheck.balanced) {
      modelLabel = 'One-Way ANOVA (Data Tidak Seimbang — Profesional)';
    } else {
      modelLabel = 'Two-Way ANOVA RCBD (Profesional)';
    }
  }

  return {
    timestamp: new Date().toLocaleString('id-ID'),
    panelDate,
    isQC: false,
    isGold,
    analysisMode: testMode,
    statisticalMethod,
    hedonikReportFormat: resolvedHedonikFormat,
    t2bAcceptanceThreshold,
    numSamples: k,
    nPanelists: n,
    sampleNames: activeSampleNames,
    activeVariables: pk,
    variableDefs: JSON.parse(JSON.stringify(variableDefs)),
    overallKey,
    overallLabel,
    scale,
    spiderLabels: sl,
    spiderData,
    descriptives,
    modelLabel,
    isBalanced: balCheck.balanced,
    incompletePanelists: balCheck.incompletePanelists,
    useFriedmanFallback,
    normalityResults,
    leveneResults,
    anovaResults,
    friedmanResults,
    pairedTTestResults,
    wilcoxonResults,
    hedonikNPct,
    cronbachResults,
    spearmanResults,
    preference,
    pricePerception,
    targetEnabled,
    targetEvaluation,
    targetRawInput: targetEnabled ? targetConfig.rawInput : '',
    driversOfLiking,
    t2bTables,
    somersOverall,
    somersPerSample,
  };
}
