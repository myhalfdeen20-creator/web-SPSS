/**
 * Exact statistical distributions & critical values aligned with IBM SPSS.
 */

export function logGamma(x: number): number {
  if (x <= 0) return NaN;
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const g = 7;
  const c = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  const z = x - 1;
  let s = c[0];
  for (let i = 1; i < g + 2; i++) s += c[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(s);
}

function betacf(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 1e-14;
  const fpMin = 1e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpMin) d = fpMin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

export function ibeta(a: number, b: number, x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (front * betacf(a, b, x)) / a;
  }
  return 1 - (front * betacf(b, a, 1 - x)) / b;
}

/**
 * Exact upper-tail F-distribution p-value: P(F_{df1, df2} >= F)
 */
export function fPValue(F: number, df1: number, df2: number): number {
  if (df1 <= 0 || df2 <= 0) return 1;
  if (F <= 0 || Number.isNaN(F)) return 1;
  if (!Number.isFinite(F)) return 0;
  const x = df2 / (df2 + df1 * F);
  const cdf = ibeta(df2 / 2, df1 / 2, x);
  return Math.max(0, Math.min(1, cdf));
}

/**
 * Exact two-tailed Student's t p-value: P(|T_df| >= |t|)
 */
export function tPValueTwoTailed(t: number, df: number): number {
  if (df <= 0 || Number.isNaN(t)) return 1;
  if (!Number.isFinite(t)) return 0;
  return fPValue(t * t, 1, df);
}

/**
 * Regularized upper incomplete gamma Q(a, x) for exact Chi-Square p-value.
 */
function gammaPSeries(a: number, x: number): number {
  const maxIter = 200;
  const eps = 1e-14;
  let ap = a;
  let sum = 1 / a;
  let del = sum;
  for (let n = 1; n <= maxIter; n++) {
    ap += 1;
    del *= x / ap;
    sum += del;
    if (Math.abs(del) < Math.abs(sum) * eps) break;
  }
  return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
}

function gammaQContinuedFraction(a: number, x: number): number {
  const maxIter = 200;
  const eps = 1e-14;
  const fpMin = 1e-30;
  let b = x + 1 - a;
  let c = 1 / fpMin;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i <= maxIter; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < fpMin) d = fpMin;
    c = b + an / c;
    if (Math.abs(c) < fpMin) c = fpMin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
}

/**
 * Exact upper-tail Chi-Square p-value: P(Chi2_df >= chi2)
 */
export function chiSquarePValue(chi2: number, df: number): number {
  if (df <= 0 || chi2 <= 0 || Number.isNaN(chi2)) return 1;
  if (!Number.isFinite(chi2)) return 0;
  const a = df / 2;
  const x = chi2 / 2;
  const q = x < a + 1 ? 1 - gammaPSeries(a, x) : gammaQContinuedFraction(a, x);
  return Math.max(0, Math.min(1, q));
}

/**
 * High-precision standard normal CDF (Abramowitz & Stegun 7.1.26 via erfc).
 */
export function normalCDF(z: number): number {
  if (Number.isNaN(z)) return 0.5;
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/**
 * Acklam's high-precision inverse standard normal CDF (quantile function, accurate to ~1e-9).
 * Required by Royston (1992/1995) Shapiro-Wilk AS R94.
 */
export function normalQuantile(p: number): number {
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p === 0.5) return 0;

  const a = [
    -3.969683028665376e1,
    2.209460984245205e2,
    -2.759285104469687e2,
    1.38357751867269e2,
    -3.066479806614716e1,
    2.506628277459239,
  ];
  const b = [
    -5.447609879822406e1,
    1.615858368580409e2,
    -1.556989798598866e2,
    6.680131188771972e1,
    -1.328068155288572e1,
  ];
  const c = [
    -7.784894002430293e-3,
    -3.223964580411365e-1,
    -2.400758277161838,
    -2.549732539343734,
    4.374664141464968,
    2.938163982698783,
  ];
  const d = [
    7.784695709041462e-3,
    3.224671290700398e-1,
    2.445134137142996,
    3.754408661907416,
  ];

  const pLow = 0.02425;
  const pHigh = 1 - pLow;

  let q: number;
  let r: number;
  if (p < pLow) {
    q = Math.sqrt(-2 * Math.log(p));
    return (
      (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
    );
  }
  if (p <= pHigh) {
    q = p - 0.5;
    r = q * q;
    return (
      ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
      (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1)
    );
  }
  q = Math.sqrt(-2 * Math.log(1 - p));
  return -(
    (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
    ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1)
  );
}

/**
 * Exact two-tailed t-critical via bisection on exact tPValueTwoTailed.
 */
export function getTCritical(df: number, alpha = 0.05): number {
  if (df <= 0) return 0;
  let lo = 0;
  let hi = 200;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (tPValueTwoTailed(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Exact F-critical via bisection on exact fPValue.
 */
export function getFCritical(df1: number, df2: number, alpha = 0.05): number {
  if (df1 <= 0 || df2 <= 0) return 0;
  let lo = 0;
  let hi = 1;
  while (fPValue(hi, df1, df2) > alpha && hi < 1e7) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (fPValue(mid, df1, df2) > alpha) lo = mid;
    else hi = mid;
  }
  return Number(((lo + hi) / 2).toFixed(3));
}

export function getChiSquareCritical(df: number, alpha = 0.05): number {
  if (df <= 0) return 0;
  let lo = 0;
  let hi = Math.max(10, df * 5);
  while (chiSquarePValue(hi, df) > alpha && hi < 1e5) hi *= 2;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (chiSquarePValue(mid, df) > alpha) lo = mid;
    else hi = mid;
  }
  return Number(((lo + hi) / 2).toFixed(3));
}

/**
 * Studentized Range CDF P(Q_{p, df} <= q) via 2D Simpson quadrature (aligned with IBM SPSS Duncan).
 */
export function studentizedRangeCDF(q: number, p: number, df: number): number {
  if (q <= 0 || p < 2) return 0;
  if (df <= 0) return 0;

  if (df > 500) {
    // Asymptotic normal range CDF for very large df
    const du = 12 / 60;
    let inner = 0;
    for (let uj = 0; uj <= 60; uj++) {
      const u = -6 + uj * du;
      const wu = uj === 0 || uj === 60 ? 1 : uj % 2 === 1 ? 4 : 2;
      const pdf = 0.3989422804014327 * Math.exp((-u * u) / 2);
      const cdfDiff = Math.max(0, normalCDF(u + q) - normalCDF(u));
      inner += wu * p * pdf * Math.pow(cdfDiff, p - 1);
    }
    return Math.max(0, Math.min(1, (inner * du) / 3));
  }

  const sSd = 1 / Math.sqrt(2 * df);
  const sMin = Math.max(0.001, 1 - 6 * sSd);
  const sMax = 1 + 6 * sSd;
  const nS = 40;
  const ds = (sMax - sMin) / nS;
  const lnCoef = (df / 2) * Math.log(df) - logGamma(df / 2) - (df / 2 - 1) * Math.log(2);

  let totalProb = 0;
  for (let si = 0; si <= nS; si++) {
    const s = sMin + si * ds;
    const ws = si === 0 || si === nS ? 1 : si % 2 === 1 ? 4 : 2;
    const logFs = lnCoef + (df - 1) * Math.log(s) - (df * s * s) / 2;
    if (logFs < -60) continue;
    const fs = Math.exp(logFs);
    const nU = 60;
    const du = 12 / nU;
    let inner = 0;
    for (let uj = 0; uj <= nU; uj++) {
      const u = -6 + uj * du;
      const wu = uj === 0 || uj === nU ? 1 : uj % 2 === 1 ? 4 : 2;
      const pdf = 0.3989422804014327 * Math.exp((-u * u) / 2);
      const cdfDiff = Math.max(0, normalCDF(u + q * s) - normalCDF(u));
      inner += wu * p * pdf * Math.pow(cdfDiff, p - 1);
    }
    totalProb += ws * fs * ((inner * du) / 3);
  }

  return Math.max(0, Math.min(1, (totalProb * ds) / 3));
}

const duncanCriticalCache = new Map<string, number>();

/**
 * Exact Duncan Multiple Range critical value r_{p, df, alpha} for ALL df >= 1 (including df < 10!).
 * Duncan uses protection level alpha_p = 1 - (1 - alpha)^(p - 1).
 */
export function getDuncanRangeCritical(p: number, df: number, alpha = 0.05): number {
  if (p < 2) return 0;
  const clampedDf = Math.max(1, Math.round(df));
  const key = `${p}_${clampedDf}_${alpha}`;
  const cached = duncanCriticalCache.get(key);
  if (cached !== undefined) return cached;

  const targetCDF = Math.pow(1 - alpha, p - 1);
  let lo = 0.5;
  let hi = clampedDf === 1 ? 40 : clampedDf <= 3 ? 15 : 8;
  while (studentizedRangeCDF(hi, p, clampedDf) < targetCDF && hi < 200) {
    hi *= 2;
  }
  for (let iter = 0; iter < 36; iter++) {
    const mid = (lo + hi) / 2;
    if (studentizedRangeCDF(mid, p, clampedDf) < targetCDF) lo = mid;
    else hi = mid;
  }
  const result = Number(((lo + hi) / 2).toFixed(4));
  duncanCriticalCache.set(key, result);
  return result;
}
