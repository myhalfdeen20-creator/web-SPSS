import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePreferenceRanking,
  cronbachAlpha,
  duncanMRT,
  friedmanTest,
  leveneTest,
  oneSampleTTest,
  pairedTTest,
  runFullAnalysis,
  shapiroWilk,
  somersDFullStats,
  spearmanCorrelation,
  validateBalancedDesignAllAttrs,
  validateTargetString,
  wilcoxonSignedRank,
} from './statistics';
import {
  DEFAULT_HEDONIK_VARS,
  buildPresetData,
  formatCompactColumnHeader,
  generateColumns,
  getDefaultVarDefsForMode,
  getSampleCommentCol,
  isTextColumn,
  parseCellValue,
  remapPreferencesOnRename,
} from '../data/presets';
import { getDuncanRangeCritical } from './distributions';
import { buildStructuredConclusion } from '../reports/narrativeEngine';

describe('IBM SPSS Statistics Engine', () => {
  it('Royston Shapiro-Wilk (AS R94) distinguishes normal vs bimodal/skewed for n > 10', () => {
    // Bimodal extreme data (n = 20) — original broken formula gave W=1.0, p=1.0!
    const bimodal = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5];
    const swBimodal = shapiroWilk(bimodal);
    assert.ok(swBimodal.W < 0.75, `Expected W < 0.75 for bimodal, got ${swBimodal.W}`);
    assert.ok(swBimodal.pValue < 0.001, `Expected p < 0.001 for bimodal, got ${swBimodal.pValue}`);
    assert.equal(swBimodal.isNormal, false);

    // Skewed data (n = 20)
    const skewed = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 4, 5, 5];
    const swSkewed = shapiroWilk(skewed);
    assert.equal(swSkewed.isNormal, false);
    assert.ok(swSkewed.pValue < 0.01);

    // Near-normal bell-shaped sample (n = 15)
    const normalSample = [2.1, 2.5, 2.7, 2.8, 2.9, 3.0, 3.0, 3.1, 3.1, 3.2, 3.3, 3.4, 3.5, 3.7, 4.0];
    const swNormal = shapiroWilk(normalSample);
    assert.ok(swNormal.W > 0.94, `Expected W > 0.94 for bell curve, got ${swNormal.W}`);
    assert.ok(swNormal.pValue > 0.2, `Expected p > 0.2 for bell curve, got ${swNormal.pValue}`);
    assert.equal(swNormal.isNormal, true);
  });

  it('Levene test computes exact mean-based F and p-value', () => {
    // Identical spreads -> homogeneous
    const eq = leveneTest([
      [3, 4, 5, 4, 3],
      [2, 3, 4, 3, 2],
    ]);
    assert.equal(eq.isHomogeneous, true);
    assert.ok(eq.pValue > 0.5);

    // Wildly different variances -> non-homogeneous
    const uneq = leveneTest([
      [4, 4, 4, 4, 4, 4, 4, 4],
      [1, 5, 1, 5, 1, 5, 1, 5],
    ]);
    assert.equal(uneq.isHomogeneous, false);
    assert.ok(uneq.pValue < 0.01);
  });

  it('Duncan MRT works accurately for small df (df = 4 < 10) and zero-error cases', () => {
    const r2df4 = getDuncanRangeCritical(2, 4, 0.05);
    assert.ok(r2df4 > 3.5 && r2df4 < 4.5, `Expected r(2, df=4) around 3.93, got ${r2df4}`);

    // Zero error with distinct means -> distinct letters a, b, c
    const zeroErrGroups = duncanMRT([5.0, 3.0, 4.0], 0, 5, 12);
    assert.deepEqual(zeroErrGroups, ['a', 'c', 'b']);

    // Clear separation with variance
    const sepGroups = duncanMRT([4.8, 2.1, 4.7], 0.12, 10, 27);
    assert.equal(sepGroups[0], 'a');
    assert.equal(sepGroups[2], 'a');
    assert.equal(sepGroups[1], 'b');
  });

  it('Friedman test applies tie correction and exact Chi-Square p-value', () => {
    // Consistently ranked 1 < 3 < 5 across 8 panelists -> highly significant
    const fSig = friedmanTest([
      [1, 1, 2, 1, 2, 1, 2, 1],
      [3, 3, 3, 3, 3, 3, 3, 3],
      [5, 5, 5, 4, 5, 5, 5, 5],
    ]);
    assert.equal(fSig.isSig, true);
    assert.ok(fSig.pValue < 0.001, `Expected p < 0.001, got ${fSig.pValue}`);
    assert.equal(fSig.df, 2);
    assert.ok(fSig.meanRanks[2] > fSig.meanRanks[1] && fSig.meanRanks[1] > fSig.meanRanks[0]);
  });

  it('Paired t-test handles constant non-zero difference (zero SD) and normal diffs', () => {
    const constDiff = pairedTTest([5, 5, 5, 5, 5], [3, 3, 3, 3, 3]);
    assert.equal(constDiff.isSig, true);
    assert.equal(constDiff.pValue, 0);
    assert.equal(constDiff.tStat, Infinity);

    const zeroDiff = pairedTTest([4, 4, 4, 4], [4, 4, 4, 4]);
    assert.equal(zeroDiff.isSig, false);
    assert.equal(zeroDiff.pValue, 1);
  });

  it('Wilcoxon Signed-Rank detects consistent paired difference', () => {
    const w = wilcoxonSignedRank([5, 5, 4, 5, 4, 5, 5, 4], [2, 3, 2, 2, 1, 2, 3, 2]);
    assert.equal(w.isSig, true);
    assert.ok(w.pValue < 0.02);
    assert.equal(w.nPairs, 8);
  });

  it('One-Sample t-test for QC detects pass vs significant drop below target', () => {
    const below = oneSampleTTest([2, 2, 3, 2, 2, 3], 4.0);
    assert.equal(below.sigDiff, true);
    assert.ok(below.tStat < 0);
    assert.ok(below.pValue < 0.01);

    const onTarget = oneSampleTTest([4, 4, 5, 3, 4, 4], 4.0);
    assert.equal(onTarget.sigDiff, false);
  });

  it('Somers d preserves signed Approx. T and direction', () => {
    const pos = somersDFullStats([1, 2, 3, 4, 5, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 2, 2, 3, 4, 5]);
    assert.ok(pos.yDependent.value > 0.8);
    assert.ok(pos.yDependent.t > 0, 'Expected positive signed T');
    assert.ok(pos.yDependent.p < 0.01);

    const neg = somersDFullStats([1, 2, 3, 4, 5, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 5, 4, 3, 2, 1]);
    assert.ok(neg.yDependent.value < -0.8);
    assert.ok(neg.yDependent.t < 0, 'Expected negative signed T for inverse association');
  });

  it('Cronbach Alpha measures internal consistency across sensory attributes', () => {
    const consistentMatrix = [
      [5, 5, 5, 4],
      [4, 4, 4, 4],
      [3, 3, 3, 3],
      [2, 2, 2, 2],
      [1, 1, 2, 1],
    ];
    const ca = cronbachAlpha(consistentMatrix);
    assert.ok(ca.alpha > 0.9, `Expected high Cronbach alpha, got ${ca.alpha}`);
    assert.equal(ca.isReliable, true);
    assert.equal(ca.nItems, 4);
    assert.equal(ca.nCases, 5);
  });

  it('Spearman correlation computes exact monotonic rho', () => {
    const sp = spearmanCorrelation([1, 2, 3, 4, 5, 6], [2, 4, 6, 8, 10, 12]);
    assert.equal(sp.rho, 1);
    assert.ok(sp.pValue < 0.001);
  });

  it('validateBalancedDesignAllAttrs detects missing values in non-first attributes', () => {
    const sampleData = [
      [{ penampilan: 4, warna: 4 }, { penampilan: 5, warna: 0 }], // missing warna for panelist 2
      [{ penampilan: 3, warna: 3 }, { penampilan: 4, warna: 4 }],
    ];
    const check = validateBalancedDesignAllAttrs(sampleData, ['penampilan', 'warna'], 2, 2);
    assert.equal(check.balanced, false);
    assert.equal(check.incompletePanelists, 1);
  });

  it('parseCellValue & remapPreferencesOnRename preserve blind codes and comma reasons', () => {
    assert.equal(parseCellValue('102;305', 'PREFERENSI'), '102;305');
    assert.equal(parseCellValue('manis, gurih, renyah', 'ALASAN'), 'manis, gurih, renyah');
    assert.equal(parseCellValue('4,5', 'HEDONIK RASA'), 4.5);

    const remapped = remapPreferencesOnRename(
      [{ PREFERENSI: 'Sampel B;Sampel A' }],
      ['Sampel A', 'Sampel B'],
      ['312', '487']
    );
    assert.equal(remapped[0].PREFERENSI, '487;312');

    const pref = calculatePreferenceRanking(remapped, 2, ['312', '487']);
    assert.equal(pref.hasData, true);
    assert.equal(pref.ranking[0].name, '487');
    assert.equal(pref.ranking[0].score, 2);
  });

  it('runFullAnalysis handles both QC 1-Sample and Multi-Sample (with Global Friedman Fallback & Joint T2B)', () => {
    const varDefs = getDefaultVarDefsForMode('hedonik');

    // QC 1-Sample
    const preset1 = buildPresetData(1, 'hedonik', DEFAULT_HEDONIK_VARS, varDefs);
    const qcRes = runFullAnalysis({
      dataRows: preset1.dataRows,
      numSamples: 1,
      sampleNames: preset1.sampleNames,
      activeVariables: DEFAULT_HEDONIK_VARS,
      variableDefs: varDefs,
      testMode: 'hedonik',
      targetConfig: preset1.targetConfig,
      isGold: true,
    });
    assert.equal(qcRes.isQC, true);
    assert.equal(qcRes.qcResults?.length, DEFAULT_HEDONIK_VARS.length);
    const qcConc = buildStructuredConclusion(qcRes);
    assert.ok(!qcConc.headline.includes('###'), 'No raw markdown in conclusion');

    // Multi-Sample 4 samples Gold mode
    const preset4 = buildPresetData(4, 'hedonik', DEFAULT_HEDONIK_VARS, varDefs);
    const multiRes = runFullAnalysis({
      dataRows: preset4.dataRows,
      numSamples: 4,
      sampleNames: preset4.sampleNames,
      activeVariables: DEFAULT_HEDONIK_VARS,
      variableDefs: varDefs,
      testMode: 'hedonik',
      targetConfig: preset4.targetConfig,
      isGold: true,
    });
    assert.equal(multiRes.isQC, false);
    assert.equal(multiRes.numSamples, 4);
    assert.equal(multiRes.t2bTables.length, 4);
    assert.equal(multiRes.cronbachResults.length, 4);
    assert.ok(multiRes.spearmanResults.length > 0);
    // Verify Crosstab X/Y label alignment (sensory is X, target is Y)
    const firstCt = multiRes.somersPerSample[0]?.crosstabs[0];
    assert.ok(firstCt, 'Expected crosstab entries for hedonik mode');
    assert.equal(firstCt.targetKey, 'overall');
    assert.notEqual(firstCt.sensoryKey, 'overall');
  });

  it('validateTargetString validates QC numeric target and multi-sample comparison targets', () => {
    assert.equal(validateTargetString('4.2', 1, ['Sampel A']).valid, true);
    assert.equal(validateTargetString('6.5', 1, ['Sampel A']).valid, false);
    assert.equal(validateTargetString('B, C >= A', 3, ['Sampel A', 'Sampel B', 'Sampel C']).valid, true);
    assert.equal(validateTargetString('Z >= A', 3, ['Sampel A', 'Sampel B', 'Sampel C']).valid, false);
  });

  it('formatCompactColumnHeader shortens Hedonik, Deskriptif, custom attributes, and per-sample Komentar cleanly', () => {
    const defs = getDefaultVarDefsForMode('deskriptif');
    defs.manis_karamel = {
      label: 'INTENSITAS RASA MANIS KARAMEL',
      hedonik: 'INTENSITAS RASA MANIS KARAMEL',
    };
    const active = ['penampilan', 'overall', 'manis_karamel'];
    const cols = generateColumns(2, active, defs);
    assert.equal(cols[7], getSampleCommentCol(1));
    assert.equal(cols[11], getSampleCommentCol(2));
    assert.equal(isTextColumn('KOMENTAR'), true);
    assert.equal(isTextColumn('KOMENTAR2'), true);

    assert.equal(formatCompactColumnHeader('Jenis Kelamin', 1, 2, active, defs), 'Gender');
    assert.equal(formatCompactColumnHeader('Departement', 3, 2, active, defs), 'Dept');
    assert.equal(formatCompactColumnHeader('INTENSITAS PENAMPILAN', 4, 2, active, defs), 'Penampilan');
    assert.equal(formatCompactColumnHeader('OVERALL INTENSITY', 5, 2, active, defs), 'Overall');
    assert.equal(formatCompactColumnHeader('KOMENTAR', 7, 2, active, defs), 'Komentar');
    assert.equal(
      formatCompactColumnHeader('INTENSITAS RASA MANIS KARAMEL2', 10, 2, active, defs),
      'Rasa Manis Karamel'
    );
    assert.equal(formatCompactColumnHeader('KOMENTAR2', 11, 2, active, defs), 'Komentar');
  });

  it('matches real IBM SPSS Kani Roll One-Way ANOVA + BT RTH descending Duncan subsets, borderline rules, Borda counts, and 5-tab Summary Excel', async () => {
    const { convertDuncanToSubset, computeDuncanSubsetSig } = await import('./statistics');
    const {
      getAnovaSignificantAttributes,
      getBorderlineInfo,
      getDuncanMultiSubsetAttributes,
      buildBtRthDuncanNarrative,
      buildBaselineAwareActionPlan,
    } = await import('../reports/narrativeEngine');
    const { buildSummaryWorkbook } = await import('../exporters/excelExport');

    // Exact 25-panelist Kani Roll scores from UJI_DESKRIPTIF_KANI_ROLL_01_Juli_2026 (3 samples x 10 attributes)
    // Order: [padat, kompak, lembut, juicy, kenyal, keras, mudah, menyatu, offflavor, overall]
    const s1 = [
      [4,5,5,4,4,2,5,5,1,5],[3,3,3,2,3,3,3,3,2,3],[3,3,4,3,4,2,4,3,3,3],[3,3,3,4,3,3,4,4,2,4],[4,4,4,3,3,2,4,4,4,4],
      [3,3,3,3,3,2,4,3,1,3],[3,3,3,3,3,3,3,3,2,3],[4,4,3,5,4,4,4,4,1,4],[4,4,4,4,4,2,5,4,1,4],[3,3,4,4,3,2,4,3,1,4],
      [4,4,4,4,4,3,4,4,1,4],[4,4,4,4,4,3,4,4,1,4],[4,4,4,4,4,1,5,4,1,5],[4,4,4,2,4,2,3,4,4,3],[3,4,4,3,4,3,3,4,2,3],
      [4,3,4,4,4,2,2,4,1,3],[4,4,3,3,3,3,3,3,1,3],[4,4,4,4,3,3,4,4,3,3],[2,2,5,3,4,1,4,4,4,3],[3,4,4,4,4,1,2,4,1,3],
      [3,2,3,2,3,3,3,3,2,3],[2,4,4,4,3,2,4,3,2,3],[3,4,4,4,4,2,4,4,1,4],[4,4,3,4,4,3,3,3,1,3],[3,3,3,3,3,3,3,3,2,3],
    ];
    const s2 = [
      [5,4,2,2,2,4,2,3,1,2],[3,3,3,2,3,2,2,2,2,3],[3,3,3,3,2,3,3,4,2,3],[3,3,3,3,3,3,4,3,2,4],[4,4,3,3,5,3,4,4,4,4],
      [2,3,3,4,2,2,4,3,2,2],[3,3,2,2,3,3,3,3,2,2],[4,4,4,4,5,4,4,5,1,5],[4,4,4,4,4,2,4,4,1,4],[3,3,4,4,3,2,4,3,1,4],
      [3,4,3,4,4,3,4,3,1,4],[3,4,3,4,5,3,3,4,1,3],[4,4,3,3,3,3,3,3,1,3],[5,5,4,3,5,2,4,4,4,3],[4,4,3,3,4,3,3,4,2,4],
      [4,3,4,5,4,2,4,2,1,4],[3,4,3,3,4,3,3,3,1,3],[4,4,4,3,3,3,4,4,4,4],[4,4,3,2,2,4,3,4,1,3],[5,3,4,4,3,2,4,3,1,4],
      [5,5,2,1,2,4,2,4,3,2],[3,3,3,3,3,2,3,3,2,3],[3,4,4,3,3,2,4,4,2,3],[5,3,3,2,2,3,2,3,1,3],[4,3,2,2,3,3,3,3,2,2],
    ];
    const s3 = [
      [4,4,4,4,4,2,4,4,1,4],[3,3,3,4,4,3,3,4,2,4],[4,3,4,4,4,2,3,3,3,3],[4,4,4,4,4,3,4,4,2,4],[4,3,3,2,3,3,3,3,3,3],
      [2,3,3,4,4,2,4,3,1,3],[4,4,4,4,4,3,4,4,2,4],[4,4,4,4,3,3,3,4,2,5],[4,4,4,4,4,2,4,4,1,4],[4,4,4,4,3,2,4,2,1,4],
      [4,4,4,4,4,3,4,4,1,4],[3,4,3,4,4,3,4,4,1,3],[4,4,3,4,4,3,3,3,1,4],[5,5,5,4,5,2,4,5,2,5],[4,4,4,4,4,3,3,3,2,4],
      [3,2,4,5,4,2,4,2,1,3],[3,3,3,3,3,3,3,3,1,3],[5,4,4,5,4,3,4,4,5,5],[2,3,3,3,3,3,3,3,5,3],[4,4,4,4,3,2,4,3,1,4],
      [4,4,4,4,3,2,4,5,1,4],[3,3,3,3,3,3,3,3,2,3],[4,3,3,2,3,3,3,3,2,4],[3,3,3,3,3,3,3,3,1,4],[3,3,4,4,3,3,3,3,2,4],
    ];
    const prefs = [
      'C;B;A;','C;A;B;','B;A;C;','C;A;B;','A;B;C;','A;B;C;','C;A;B;','B;A;C;','A;C;B;','C;B;A;',
      'A;C;B;','A;C;B;','A;B;C;','C;B;A;','C;A;B;','B;C;A;','B;A;C;','C;B;A;','A;C;B;','B;C;A;',
      'C;A;B;','C;B;A;','C;B;A;','B;A;C;','C;A;B;',
    ];

    const attrKeys = ['padat','kompak','lembut','juicy','kenyal','keras','mudah','menyatu','offflavor','overall'];
    const attrLabels = [
      'Kepadatan Isian','Kekompakan Isian','Kelembutan Isian','Juiciness Isian','Kekenyalan Isian',
      'Kekerasan Isian','Kemudahan Digigit','Kemenyatuan Isian','Off-Flavor','Overall Tekstur',
    ];
    const varDefs: Record<string, { label: string; hedonik: string; scaleLabels?: string[] }> = {};
    attrKeys.forEach((k, idx) => {
      varDefs[k] = {
        label: attrLabels[idx],
        hedonik: attrLabels[idx].toUpperCase(),
        scaleLabels: ['Skala 1', 'Skala 2', 'Skala 3', 'Skala 4', 'Skala 5'],
      };
    });

    const dataRows = Array.from({ length: 25 }, (_, i) => {
      const row: Record<string, string | number> = {
        'Nama Panelis': `Panelis ${i + 1}`,
        'Jenis Kelamin': i % 2 === 0 ? 'Laki - Laki' : 'Perempuan',
        Usia: '2. 26 - 30 tahun',
        Departement: 'QA',
        PREFERENSI: prefs[i],
        ALASAN: `Komentar panelis ${i + 1}`,
      };
      attrKeys.forEach((k, aIdx) => {
        const col = varDefs[k].hedonik;
        row[col] = s1[i][aIdx];
        row[`${col}2`] = s2[i][aIdx];
        row[`${col}3`] = s3[i][aIdx];
      });
      return row;
    });

    const sampleNames = ['Kode 203', 'Kode 946', 'Kode 715'];

    // 1. One-Way ANOVA + Duncan mode (IBM SPSS exact)
    const spssRes = runFullAnalysis({
      dataRows,
      numSamples: 3,
      sampleNames,
      activeVariables: attrKeys,
      variableDefs: varDefs,
      testMode: 'deskriptif',
      targetConfig: {
        rawInput: 'B, C >= A',
        treatments: ['B', 'C'],
        baselines: ['A'],
        numericTarget: 4.0,
        isValid: true,
      },
      isGold: true,
      statisticalMethod: 'anova_duncan',
      panelDate: '2026-07-02',
    });

    assert.equal(spssRes.statisticalMethod, 'anova_duncan');
    assert.equal(spssRes.useFriedmanFallback, false);

    // Check exact IBM SPSS F and Sig. values (tolerance 0.002)
    assert.ok(Math.abs(spssRes.anovaResults['Kelembutan Isian'].F - 5.864) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Kelembutan Isian'].pValue - 0.004) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Juiciness Isian'].F - 4.965) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Juiciness Isian'].pValue - 0.010) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Kekerasan Isian'].F - 2.297) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Kekerasan Isian'].pValue - 0.108) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Overall Tekstur'].F - 3.861) < 0.002);
    assert.ok(Math.abs(spssRes.anovaResults['Overall Tekstur'].pValue - 0.026) < 0.002);

    // Check ANOVA p < 0.05 filter (strictly 3 attributes: excludes Kekerasan Isian p=0.108)
    const anovaSigAttrs = getAnovaSignificantAttributes(spssRes);
    assert.deepEqual(anovaSigAttrs, [
      'Kelembutan Isian',
      'Juiciness Isian',
      'Overall Tekstur',
    ]);

    // Check borderline detection catches Kekerasan Isian (p=0.108 >= 0.05, 2 Duncan subsets)
    const kerasBorderline = getBorderlineInfo(spssRes, 'Kekerasan Isian');
    assert.equal(kerasBorderline.isBorderline, true);
    assert.equal(kerasBorderline.hasDuncanSplit, true);

    // Check multi-subset helper still identifies all 4 attributes with >= 2 Duncan subsets
    const multiSubsetAttrs = getDuncanMultiSubsetAttributes(spssRes);
    assert.deepEqual(multiSubsetAttrs, [
      'Kelembutan Isian',
      'Juiciness Isian',
      'Kekerasan Isian',
      'Overall Tekstur',
    ]);

    // Check BT RTH descending Duncan subset order (Subset 1 = highest mean 'a', Subset 2 = lowest mean 'b')
    const lembutAnova = spssRes.anovaResults['Kelembutan Isian'];
    const lembutSubsets = convertDuncanToSubset(lembutAnova.sampleMeans, sampleNames, lembutAnova.duncanGroups);
    assert.equal(lembutSubsets.length, 2);
    assert.equal(lembutSubsets[0].length, 2); // Kode 203 (3.72) & Kode 715 (3.64) in Subset 1 (highest 'a')
    assert.equal(lembutSubsets[0][0].name, 'Kode 203');
    assert.equal(lembutSubsets[0][1].name, 'Kode 715');
    assert.equal(lembutSubsets[1][0].name, 'Kode 946'); // lowest mean 3.16 in Subset 2 ('b')
    const sig1 = computeDuncanSubsetSig(lembutSubsets[0].map((x) => x.mean), lembutAnova.msError, lembutAnova.harmonicMeanN, lembutAnova.dfError);
    const sig2 = computeDuncanSubsetSig(lembutSubsets[1].map((x) => x.mean), lembutAnova.msError, lembutAnova.harmonicMeanN, lembutAnova.dfError);
    assert.ok(Math.abs(sig1 - 0.652) < 0.03, `Expected Subset 1 Sig. near 0.652, got ${sig1}`);
    assert.equal(sig2, 1.0);

    const narrative = buildBtRthDuncanNarrative(spssRes, 'Kelembutan Isian');
    assert.ok(narrative.length >= 1);

    const actionPlan = buildBaselineAwareActionPlan(spssRes);
    assert.ok(actionPlan.length >= 3);

    // 2. Auto-Fallback mode should activate Friedman fallback on discrete 1-5 non-normal data
    const fallbackRes = runFullAnalysis({
      dataRows,
      numSamples: 3,
      sampleNames,
      activeVariables: attrKeys,
      variableDefs: varDefs,
      testMode: 'deskriptif',
      targetConfig: {
        rawInput: 'B, C >= A',
        treatments: ['B', 'C'],
        baselines: ['A'],
        numericTarget: 4.0,
        isValid: true,
      },
      isGold: true,
      statisticalMethod: 'auto_fallback',
      panelDate: '2026-07-02',
    });
    assert.equal(fallbackRes.useFriedmanFallback, true);

    // 3. Preference Ranking Borda + rankCounts + panelistRows
    assert.equal(spssRes.preference.hasData, true);
    assert.equal(spssRes.preference.ranking[0].name, 'Kode 715');
    assert.equal(spssRes.preference.ranking[0].score, 55);
    assert.deepEqual(spssRes.preference.ranking[0].rankCounts, [12, 6, 7]);
    assert.equal(spssRes.preference.ranking[1].name, 'Kode 203');
    assert.equal(spssRes.preference.ranking[1].score, 49);
    assert.deepEqual(spssRes.preference.ranking[1].rankCounts, [7, 10, 8]);
    assert.equal(spssRes.preference.ranking[2].name, 'Kode 946');
    assert.equal(spssRes.preference.ranking[2].score, 46);
    assert.deepEqual(spssRes.preference.ranking[2].rankCounts, [6, 9, 10]);
    assert.equal(spssRes.preference.panelistRows.length, 25);
    assert.deepEqual(spssRes.preference.panelistRows[0].ranks, ['Kode 715', 'Kode 946', 'Kode 203']);

    // 4. 5-tab BT RTH Summary Report Excel builder
    const wb = buildSummaryWorkbook(spssRes, dataRows, 'Kani Roll Konsistensi', '2026-07-02');
    assert.deepEqual(
      wb.worksheets.map((ws) => ws.name),
      ['SUMMARY REPORT', 'Spider Web', 'ANOVA & Duncan', 'Uji Ranking & Komentar', 'Data Panelis']
    );

    const extractSheetText = (sheetName: string): string => {
      const ws = wb.getWorksheet(sheetName)!;
      const lines: string[] = [];
      ws.eachRow((row) => {
        row.eachCell((cell) => {
          if (cell.value !== null && cell.value !== undefined) lines.push(String(cell.value));
        });
      });
      return lines.join('\n');
    };

    // Tab 1: SUMMARY REPORT — Plain-Indonesian prose, ANOVA p<0.05 only for Duncan, status summary table, zero embedded Spider Web chart
    const wsSummary = wb.getWorksheet('SUMMARY REPORT')!;
    assert.equal(wsSummary.getImages().length, 0);
    const sumJoined = extractSheetText('SUMMARY REPORT');
    assert.ok(sumJoined.includes('Tabel 1. Tujuan Pengujian'));
    assert.ok(sumJoined.includes('Tabel 2. Tabel Signifikansi'));
    assert.ok(sumJoined.includes('Uji Lanjutan Duncan — Kelembutan Isian'));
    assert.ok(!sumJoined.includes('Uji Lanjutan Duncan — Kekerasan Isian'), 'Kekerasan Isian (p=0.108) must NOT be in Tab 1 Duncan');
    assert.ok(sumJoined.includes('Atribut Tidak Berbeda Signifikan'));
    assert.ok(sumJoined.includes('Kekerasan Isian'));
    assert.ok(sumJoined.includes('selisih tipis, perlu dicermati'));
    assert.ok(sumJoined.includes('Preferensi Panelis'));
    assert.ok(sumJoined.includes('Perbandingan Antar Perlakuan'));
    assert.ok(sumJoined.includes('Ringkasan Status Pencapaian Target Kualitas Sensori per Sampel'));
    assert.ok(sumJoined.includes('KESIMPULAN'));
    assert.ok(sumJoined.includes('TINDAK LANJUT'));
    // Zero statistical jargon in Tab 1 narrative prose
    assert.ok(!sumJoined.includes('η²='), 'Tab 1 narrative must not contain η²=');
    assert.ok(!sumJoined.includes('Need Improvement'), 'Tab 1 narrative must not contain Need Improvement');
    assert.ok(!sumJoined.includes('Acceptable'), 'Tab 1 narrative must not contain Acceptable');
    assert.ok(!sumJoined.includes('subset a'), 'Tab 1 narrative must not contain subset a');
    assert.ok(!sumJoined.includes('subset b'), 'Tab 1 narrative must not contain subset b');
    assert.ok(!sumJoined.includes('borderline ANOVA'), 'Tab 1 narrative must not contain borderline ANOVA');
    // Indonesian comma decimals in narrative text
    assert.ok(/\d+,\d+/.test(sumJoined), 'Tab 1 narrative should use Indonesian comma decimals');

    // Tab 2: Spider Web — clean non-duplicated table + overall average + 3-point per-sample plain discussion
    const spiderJoined = extractSheetText('Spider Web');
    assert.ok(spiderJoined.includes('SPIDER WEB CHART DATA & ANALISIS'));
    assert.ok(spiderJoined.includes('RATA-RATA KESELURUHAN PER SAMPEL'));
    assert.ok(spiderJoined.includes('PEMBAHASAN SPIDER WEB CHART'));
    assert.ok(spiderJoined.includes('• Secara Keseluruhan:'));
    assert.ok(spiderJoined.includes('• Keunggulan:'));
    assert.ok(spiderJoined.includes('• Perlu Perbaikan / Catatan:'));

    // Tab 3: ANOVA & Duncan — SPSS Descriptives + 3-row ANOVA + full Duncan including Kekerasan Isian
    const anovaJoined = extractSheetText('ANOVA & Duncan');
    assert.ok(anovaJoined.includes('Between Groups'));
    assert.ok(anovaJoined.includes('Within Groups'));
    assert.ok(anovaJoined.includes('Total'));
    assert.ok(anovaJoined.includes('Duncan_a — Kekerasan Isian'));

    // Tab 4: Uji Ranking & Komentar — translated sample names, Borda totals, panelist comments
    const rankJoined = extractSheetText('Uji Ranking & Komentar');
    assert.ok(rankJoined.includes('Rekapitulasi Ranking'));
    assert.ok(rankJoined.includes('Data Urutan & Komentar Panelis'));
    assert.ok(rankJoined.includes('Kode 715'));
    assert.ok(rankJoined.includes('55'));

    // Tab 5: Data Panelis — live =AVERAGE(...) and live T2B =IF(COUNT(...)>0,COUNTIF(...,">=4")/COUNT(...),0) formulas across all 3 samples
    const wsData = wb.getWorksheet('Data Panelis')!;
    let avgRowCount = 0;
    let t2bRowCount = 0;
    wsData.eachRow((row) => {
      const label = row.getCell(1).value;
      if (label === 'RATA - RATA') {
        avgRowCount++;
        for (let col = 2; col <= 11; col++) {
          const val = row.getCell(col).value as { formula?: string; result?: number };
          assert.ok(val && typeof val.formula === 'string' && val.formula.startsWith('AVERAGE('), `Missing AVERAGE formula at col ${col}`);
        }
      } else if (typeof label === 'string' && label.startsWith('T2B (% Skor')) {
        t2bRowCount++;
        for (let col = 2; col <= 11; col++) {
          const val = row.getCell(col).value as { formula?: string; result?: number };
          assert.ok(val && typeof val.formula === 'string' && val.formula.includes('COUNTIF('), `Missing COUNTIF T2B formula at col ${col}`);
        }
      }
    });
    assert.equal(avgRowCount, 3);
    assert.equal(t2bRowCount, 3);

    // 5. Per-sample KOMENTAR + Qualitative Comments Analysis + LHP DOCX generation (Multi-Sample & 1-Sample QC)
    const { readFileSync } = await import('node:fs');
    const { analyzeQualitativeComments } = await import('../reports/narrativeEngine');
    const { buildLhpDocxBuffer } = await import('../exporters/docxExport');

    // Enrich dataRows with realistic per-sample comments without changing numeric stats
    const enrichedRows = dataRows.map((r, idx) => ({
      ...r,
      KOMENTAR: idx < 8 ? 'Isian lembut dan juicy, rasa gurih seimbang' : '',
      KOMENTAR2: idx < 6 ? 'Tekstur agak keras dan kering, kurang lembut' : '',
      KOMENTAR3: idx < 7 ? 'Warna glossy menarik, aroma sedap dan rasa manis pas' : '',
    }));

    // Verify per-sample KOMENTAR columns do not alter ANOVA F-statistic
    const spssResWithComments = runFullAnalysis({
      dataRows: enrichedRows,
      numSamples: 3,
      sampleNames,
      activeVariables: attrKeys,
      variableDefs: varDefs,
      testMode: 'deskriptif',
      targetConfig: {
        rawInput: 'B, C >= A',
        treatments: ['B', 'C'],
        baselines: ['A'],
        numericTarget: 4.0,
        isValid: true,
      },
      isGold: true,
      statisticalMethod: 'anova_duncan',
      panelDate: '2026-07-02',
    });
    assert.equal(
      spssResWithComments.anovaResults['Kelembutan Isian'].F,
      spssRes.anovaResults['Kelembutan Isian'].F
    );

    const qual = analyzeQualitativeComments(spssResWithComments, enrichedRows);
    assert.equal(qual.hasComments, true);
    assert.ok(qual.themes.length >= 2, `Expected >=2 detected qualitative themes, got ${qual.themes.length}`);
    assert.ok(qual.themes.some((t) => t.panelistCount >= 6));
    assert.ok(qual.themes.some((t) => t.positiveSummary.includes('8 catatan')));

    // Verify Summary Excel includes Qualitative Comment Summary Table when comments exist
    const wbWithComments = buildSummaryWorkbook(spssResWithComments, enrichedRows, 'Kani Roll Konsistensi', '2026-07-02');
    const extractFromWb = (workbook: typeof wbWithComments, sheetName: string): string => {
      const ws = workbook.getWorksheet(sheetName)!;
      const lines: string[] = [];
      ws.eachRow((row) => {
        row.eachCell((cell) => {
          if (cell.value !== null && cell.value !== undefined) lines.push(String(cell.value));
        });
      });
      return lines.join('\n');
    };
    assert.ok(
      extractFromWb(wbWithComments, 'SUMMARY REPORT').includes('Ringkasan Komentar Kualitatif Panelis'),
      'Summary Excel Tab 1 must include Ringkasan Komentar Kualitatif Panelis when comments exist'
    );
    assert.ok(
      extractFromWb(wbWithComments, 'Uji Ranking & Komentar').includes('Ringkasan Komentar Kualitatif Panelis'),
      'Summary Excel Tab 4 must include Ringkasan Komentar Kualitatif Panelis when comments exist'
    );

    // Verify LHP DOCX generates valid ZIP (PK\x03\x04) with corporate header & plain-Indonesian narrative
    const JSZip = (await import('jszip')).default;
    const logoBytes = new Uint8Array(readFileSync('public/assets/aistudio/logo_b6273e21.jpg'));
    const multiDocx = await buildLhpDocxBuffer({
      results: spssResWithComments,
      dataRows: enrichedRows,
      projectName: 'Kani Roll Konsistensi',
      panelDate: '2026-07-02',
      logoBytes,
      spiderChartBytes: null,
    });
    assert.equal(multiDocx[0], 0x50); // 'P'
    assert.equal(multiDocx[1], 0x4b); // 'K'
    assert.ok(multiDocx.byteLength > 15000, `Expected substantial DOCX size, got ${multiDocx.byteLength}`);

    const multiTargetZip = await JSZip.loadAsync(multiDocx);
    const multiTargetXml = await multiTargetZip.file('word/document.xml')!.async('string');
    assert.ok(multiTargetXml.includes('Pembahasan: '), 'Word LHP must contain Pembahasan under Duncan tables');
    assert.ok(!multiTargetXml.includes('η² ='), 'Word LHP narrative must not contain η² =');
    assert.ok(!multiTargetXml.includes('subset Duncan'), 'Word LHP narrative must not contain subset Duncan');
    assert.ok(!multiTargetXml.includes('Need Improvement'), 'Word LHP narrative must not contain Need Improvement');
    assert.ok(!multiTargetXml.includes('Acceptable'), 'Word LHP narrative must not contain Acceptable');
    assert.ok(!multiTargetXml.includes('ANOVA p ='), 'Word LHP narrative must not contain ANOVA p =');
    assert.ok(multiTargetXml.includes('Status Kualitas Sensori:'), 'Word LHP conclusion must have bold Status Kualitas Sensori label');
    assert.ok(multiTargetXml.includes('Ringkasan Status Pencapaian Target Kualitas Sensori per Sampel'));

    // Verify 1-Sample QC mode LHP DOCX & Summary Excel adapt cleanly with plain Indonesian prose
    const qcPreset = buildPresetData(1, 'hedonik', DEFAULT_HEDONIK_VARS, getDefaultVarDefsForMode('hedonik'));
    qcPreset.dataRows[0].KOMENTAR = 'Rasa gurih pas dan warna menarik';
    qcPreset.dataRows[1].KOMENTAR = 'Tekstur agak keras perlu diperbaiki';
    const qcRes = runFullAnalysis({
      dataRows: qcPreset.dataRows,
      numSamples: 1,
      sampleNames: qcPreset.sampleNames,
      activeVariables: DEFAULT_HEDONIK_VARS,
      variableDefs: getDefaultVarDefsForMode('hedonik'),
      testMode: 'hedonik',
      targetConfig: qcPreset.targetConfig,
      isGold: true,
      panelDate: '2026-07-02',
    });
    const qcWb = buildSummaryWorkbook(qcRes, qcPreset.dataRows, 'QC Batch Kani Roll', '2026-07-02');
    const qcSummaryTxt = extractFromWb(qcWb, '1. Ringkasan Eksekutif');
    assert.ok(qcSummaryTxt.includes('Ringkasan Status Pencapaian Target QC'));
    assert.ok(qcSummaryTxt.includes('Ringkasan Komentar Kualitatif Panelis'));
    assert.ok(qcSummaryTxt.includes('TINDAK LANJUT'));
    assert.ok(!qcSummaryTxt.includes('p ='), '1-sample Summary Excel narrative must not contain p =');

    const qcDocx = await buildLhpDocxBuffer({
      results: qcRes,
      dataRows: qcPreset.dataRows,
      projectName: 'QC Batch Kani Roll',
      panelDate: '2026-07-02',
      logoBytes,
      spiderChartBytes: null,
    });
    assert.equal(qcDocx[0], 0x50);
    assert.equal(qcDocx[1], 0x4b);
    assert.ok(qcDocx.byteLength > 10000, `Expected substantial QC DOCX size, got ${qcDocx.byteLength}`);
    const qcDocZip = await JSZip.loadAsync(qcDocx);
    const qcDocXml = await qcDocZip.file('word/document.xml')!.async('string');
    assert.ok(!qcDocXml.includes(', p ='), '1-sample QC Word LHP status table must not embed p =');
    assert.ok(qcDocXml.includes('Status Pencapaian Target:'));

    // 6. Optional Target Benchmark OFF (Multi-Sample Komparatif Murni & 1-Sample Profil Deskriptif)
    const { getSampleRoles } = await import('../reports/narrativeEngine');

    const multiNoTargetRes = runFullAnalysis({
      dataRows: enrichedRows,
      numSamples: 3,
      sampleNames,
      activeVariables: attrKeys,
      variableDefs: varDefs,
      testMode: 'deskriptif',
      targetConfig: {
        rawInput: 'B, C >= A',
        treatments: ['B', 'C'],
        baselines: ['A'],
        numericTarget: 4.0,
        isValid: true,
        enabled: false,
      },
      isGold: true,
      statisticalMethod: 'anova_duncan',
      panelDate: '2026-07-02',
    });
    assert.equal(multiNoTargetRes.targetEnabled, false);
    assert.equal(multiNoTargetRes.targetRawInput, '');
    assert.equal(multiNoTargetRes.targetEvaluation.total, 0);
    assert.equal(multiNoTargetRes.targetEvaluation.error, undefined);
    // Core statistics remain 100% identical to target-enabled run
    assert.equal(
      multiNoTargetRes.anovaResults['Kelembutan Isian'].F,
      spssRes.anovaResults['Kelembutan Isian'].F
    );
    assert.equal(
      multiNoTargetRes.anovaResults['Kelembutan Isian'].pValue,
      spssRes.anovaResults['Kelembutan Isian'].pValue
    );
    const noTargetRoles = getSampleRoles(multiNoTargetRes);
    assert.ok(noTargetRoles.every((r) => !r.isBaseline && r.shortRole === '' && r.displayName === r.name));

    // Summary Excel Tab 1 Target row is left blank when target is disabled
    const noTargetWb = buildSummaryWorkbook(multiNoTargetRes, enrichedRows, 'Kani Roll Komparatif', '2026-07-02');
    const noTargetSummary = noTargetWb.getWorksheet('SUMMARY REPORT')!;
    let foundBlankTargetRow = false;
    noTargetSummary.eachRow((row) => {
      if (row.getCell(1).value === 'Target:') {
        assert.equal(row.getCell(2).value, '');
        foundBlankTargetRow = true;
      }
    });
    assert.equal(foundBlankTargetRow, true, 'Expected blank Target: row in Summary Excel when target is disabled');

    // LHP DOCX Page 1 fixed DXA layout & unchecked Uji Kesesuaian Standar when target is disabled
    const multiNoTargetDocx = await buildLhpDocxBuffer({
      results: multiNoTargetRes,
      dataRows: enrichedRows,
      projectName: 'Kani Roll Komparatif',
      panelDate: '2026-07-02',
      logoBytes,
      spiderChartBytes: null,
    });
    const multiZip = await JSZip.loadAsync(multiNoTargetDocx);
    const multiDocXml = await multiZip.file('word/document.xml')!.async('string');
    assert.ok(multiDocXml.includes('w:tblLayout w:type="fixed"'), 'Page 1 tables must use fixed layout');
    assert.ok(multiDocXml.includes('w:gridCol w:w="3700"'), 'Page 1 key-value tables must use shared 3700 DXA label column');
    assert.ok(multiDocXml.includes('Ringkasan Profil &amp; Peringkat Kualitas Sensori per Sampel'));
    assert.ok(!multiDocXml.includes('7E7E7E'), 'Old stretched gray checkbox fill must be gone');
    // Uji Kesesuaian Standar must be unchecked (☐) when target is disabled, while Uji Panelis Internal stays checked (☑)
    const cellsXml = multiDocXml.split('</w:tc>');
    const stdCellIdx = cellsXml.findIndex((c) => c.includes('Uji Kesesuaian Standar'));
    assert.ok(stdCellIdx > 0, 'Found Uji Kesesuaian Standar cell');
    assert.ok(
      cellsXml[stdCellIdx - 1].includes('☐') && !cellsXml[stdCellIdx - 1].includes('☑'),
      'Uji Kesesuaian Standar should be unchecked when target is OFF'
    );
    const panelisCellIdx = cellsXml.findIndex((c) => c.includes('Uji Panelis Internal'));
    assert.ok(panelisCellIdx > 0, 'Found Uji Panelis Internal cell');
    assert.ok(
      cellsXml[panelisCellIdx - 1].includes('☑'),
      'Uji Panelis Internal should remain checked'
    );

    // 1-Sample Profil Deskriptif (targetConfig.enabled = false)
    const singleNoTargetRes = runFullAnalysis({
      dataRows: qcPreset.dataRows,
      numSamples: 1,
      sampleNames: qcPreset.sampleNames,
      activeVariables: DEFAULT_HEDONIK_VARS,
      variableDefs: getDefaultVarDefsForMode('hedonik'),
      testMode: 'hedonik',
      targetConfig: { ...qcPreset.targetConfig, enabled: false },
      isGold: true,
      panelDate: '2026-07-02',
    });
    assert.equal(singleNoTargetRes.isQC, true);
    assert.equal(singleNoTargetRes.targetEnabled, false);
    assert.equal(singleNoTargetRes.qcTargetVal, undefined);
    assert.equal(singleNoTargetRes.targetRawInput, '');
    const singleNoTargetConc = buildStructuredConclusion(singleNoTargetRes);
    assert.ok(singleNoTargetConc.headline.includes('PROFIL DESKRIPTIF'));
    assert.ok(!singleNoTargetConc.headline.includes('CAPA'));

    const singleNoTargetWb = buildSummaryWorkbook(singleNoTargetRes, qcPreset.dataRows, 'Profil Tunggal', '2026-07-02');
    assert.ok(singleNoTargetWb.getWorksheet('2. Profil Deskriptif'), 'Expected 2. Profil Deskriptif tab for 1-sample non-target mode');

    const singleNoTargetDocx = await buildLhpDocxBuffer({
      results: singleNoTargetRes,
      dataRows: qcPreset.dataRows,
      projectName: 'Profil Tunggal',
      panelDate: '2026-07-02',
      logoBytes,
      spiderChartBytes: null,
    });
    assert.equal(singleNoTargetDocx[0], 0x50);
    assert.equal(singleNoTargetDocx[1], 0x4b);
    const singleZip = await JSZip.loadAsync(singleNoTargetDocx);
    const singleDocXml = await singleZip.file('word/document.xml')!.async('string');
    assert.ok(singleDocXml.includes('Ringkasan Profil Kualitas Sensori'));
    assert.ok(!singleDocXml.includes('One-Sample t-Test'));
    assert.ok(!singleDocXml.includes('Ringkasan Status Pencapaian Target QC'));
  });

  it('Audit fixes: 1-sample no-target Full Excel, CSV safety, exact target matching, score validation, and p-value rounding', async () => {
    const { resolveTargetIndices, roundPValuePreservingAlpha } = await import('./statistics');
    const { buildFullExcelWorkbook, buildCsvString, sanitizeCsvCell } = await import('../exporters/excelExport');
    const { generateColumns, inspectSensoryDataQuality, isInvalidSensoryScore } = await import('../data/presets');

    // 1. resolveTargetIndices: exact match & word-boundary (no "10" matching "102")
    assert.deepEqual(resolveTargetIndices(['102'], ['10', '102', '205'], 3), [1]);
    assert.deepEqual(resolveTargetIndices(['10'], ['102', '10', '205'], 3), [1]);
    assert.deepEqual(resolveTargetIndices(['10'], ['Kode 102 (P1)', 'Kode 10 (Eksisting)'], 2), [1]);
    assert.deepEqual(resolveTargetIndices(['A'], ['C', 'A', 'B'], 3), [1]);
    assert.deepEqual(resolveTargetIndices(['B', 'C'], ['Sampel A', 'Sampel B', 'Sampel C'], 3), [1, 2]);

    // 2. roundPValuePreservingAlpha: never displays 0.0500 when strictly < 0.05 or > 0.05
    assert.equal(roundPValuePreservingAlpha(0.04996), 0.0499);
    assert.equal(roundPValuePreservingAlpha(0.05004), 0.0501);
    assert.equal(roundPValuePreservingAlpha(0.05), 0.05);
    assert.equal(roundPValuePreservingAlpha(0.00001), 0);

    // 3. CSV formula injection neutralization while preserving valid signed numbers
    assert.equal(sanitizeCsvCell('=SUM(A1:A5)'), "'=SUM(A1:A5)");
    assert.equal(sanitizeCsvCell('+cmd|calc'), "'+cmd|calc");
    assert.equal(sanitizeCsvCell('@HYPERLINK("x")'), `"'@HYPERLINK(""x"")"`);
    assert.equal(sanitizeCsvCell('-1.25'), '-1.25');
    assert.equal(sanitizeCsvCell(4), '4');
    const csvOut = buildCsvString([{ Nama: '=1+1', Skor: 4 }], ['Nama', 'Skor']);
    assert.equal(csvOut, "Nama,Skor\r\n'=1+1,4");

    // 4. Sensory 1-5 score validation ignores text/demographics & catches out-of-range sensory scores
    assert.equal(isInvalidSensoryScore(''), false);
    assert.equal(isInvalidSensoryScore(1), false);
    assert.equal(isInvalidSensoryScore(5), false);
    assert.equal(isInvalidSensoryScore(0), true);
    assert.equal(isInvalidSensoryScore(44), true);
    assert.equal(isInvalidSensoryScore('abc'), true);

    const varDefs = getDefaultVarDefsForMode('hedonik');
    const cols1 = generateColumns(1, DEFAULT_HEDONIK_VARS, varDefs);
    const qcPreset = buildPresetData(1, 'hedonik', DEFAULT_HEDONIK_VARS, varDefs);
    const goodQuality = inspectSensoryDataQuality(qcPreset.dataRows, cols1, 1, DEFAULT_HEDONIK_VARS.length);
    assert.equal(goodQuality.invalidCells.length, 0);
    assert.equal(goodQuality.validPanelistRows, qcPreset.dataRows.length);

    const badRows = qcPreset.dataRows.map((r, i) =>
      i === 0 ? { ...r, 'HEDONIK PENAMPILAN': 44, Usia: 32, KOMENTAR: 'Enak sekali' } : r
    );
    const badQuality = inspectSensoryDataQuality(badRows, cols1, 1, DEFAULT_HEDONIK_VARS.length);
    assert.equal(badQuality.invalidCells.length, 1);
    assert.equal(badQuality.invalidCells[0].colName, 'HEDONIK PENAMPILAN');
    assert.equal(badQuality.invalidCells[0].value, '44');

    // 5. 1-Sample Full Excel when targetEnabled = false hides QC Target/t-Stat/Status columns
    const singleNoTargetRes = runFullAnalysis({
      dataRows: qcPreset.dataRows,
      numSamples: 1,
      sampleNames: qcPreset.sampleNames,
      activeVariables: DEFAULT_HEDONIK_VARS,
      variableDefs: varDefs,
      testMode: 'hedonik',
      targetConfig: { ...qcPreset.targetConfig, enabled: false },
      isGold: true,
    });
    const fullWb = buildFullExcelWorkbook(singleNoTargetRes, qcPreset.dataRows, cols1, 'Profil 1 Sampel');
    assert.deepEqual(
      fullWb.worksheets.map((ws) => ws.name),
      ['1. Data Mentah', '2. Informasi Analisis', '3. Profil Deskriptif', '4. Kesimpulan & Grafik']
    );
    const ws3 = fullWb.getWorksheet('3. Profil Deskriptif')!;
    const headers3: string[] = [];
    ws3.getRow(1).eachCell((cell) => headers3.push(String(cell.value)));
    assert.ok(!headers3.includes('Target QC'));
    assert.ok(!headers3.includes('Status Target'));
    assert.ok(headers3.includes('Mean'));
    assert.ok(headers3.includes('T2B (≥4) %'));
  });

  it('audit regressions: target overlap rejection, project JSON sanitization, panelist comment alignment, and dynamic price action plan', async () => {
    const { validateTargetString } = await import('./statistics');
    const { sanitizeProjectSnapshot } = await import('../utils/projectValidation');
    const { analyzeQualitativeComments } = await import('../reports/narrativeEngine');
    const { buildHedonikPanelReport } = await import('../reports/hedonikPanelReport');
    const { DEFAULT_HEDONIK_VARS, getDefaultVarDefsForMode } = await import('../data/presets');

    // 1. Target validation rejects treatment/baseline overlap & deduplicates tokens
    const samples = ['Sampel A', 'Sampel B', 'Sampel C'];
    assert.equal(validateTargetString('A >= A', 3, samples).valid, false);
    assert.equal(validateTargetString('A, B >= A', 3, samples).valid, false);
    assert.equal(validateTargetString('B, B >= A', 3, samples).valid, true);
    assert.equal(validateTargetString('B, C >= A', 3, samples).valid, true);

    // 2. Project JSON sanitization strips prototype-pollution keys & deduplicates names
    const maliciousRaw = JSON.parse(
      '{"projectName":"Audit Test","numSamples":2,"sampleNames":["S1","S1"],"activeVariables":["rasa","aroma","__proto__"],"variableDefs":{"rasa":{"label":"Rasa","hedonik":"HEDONIK RASA"},"aroma":{"label":"Aroma","hedonik":"HEDONIK RASA"},"__proto__":{"label":"Evil","hedonik":"EVIL"}},"dataRows":[{"Nama Panelis":"P1","HEDONIK RASA":4,"HEDONIK RASA2":5,"__proto__":{"polluted":true},"constructor":"bad"}]}'
    );
    const cleaned = sanitizeProjectSnapshot(maliciousRaw);
    assert.ok(cleaned !== null);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.deepEqual(cleaned!.activeVariables, ['rasa', 'aroma']);
    assert.deepEqual(cleaned!.sampleNames, ['S1', 'S1 (2)']);
    assert.notEqual(cleaned!.variableDefs.rasa.hedonik, cleaned!.variableDefs.aroma.hedonik);
    assert.equal(Object.prototype.hasOwnProperty.call(cleaned!.dataRows[0], 'constructor'), false);
    assert.equal(sanitizeProjectSnapshot(null), null);
    assert.equal(sanitizeProjectSnapshot({ dataRows: [] }), null);

    // 3. Qualitative comment alignment when row 0 has empty PREFERENSI and row 1 has valid PREFERENSI
    const varDefs = getDefaultVarDefsForMode('hedonik');
    const activeVars = ['rasa', 'overall'];
    const alignedRows = [
      {
        'Nama Panelis': 'P1',
        'HEDONIK RASA': 4,
        'OVERALL LIKING': 4,
        'HEDONIK RASA2': 5,
        'OVERALL LIKING2': 5,
        PREFERENSI: '',
        ALASAN: '',
      },
      {
        'Nama Panelis': 'P2',
        'HEDONIK RASA': 2,
        'OVERALL LIKING': 2,
        'HEDONIK RASA2': 5,
        'OVERALL LIKING2': 5,
        PREFERENSI: 'Sampel B;Sampel A',
        ALASAN: 'Rasa gurih lebih nikmat dan seimbang',
      },
    ];
    const alignedRes = runFullAnalysis({
      dataRows: alignedRows,
      numSamples: 2,
      sampleNames: ['Sampel A', 'Sampel B'],
      activeVariables: activeVars,
      variableDefs: varDefs,
      testMode: 'hedonik',
      targetConfig: { enabled: false, rawInput: '', treatments: [], baselines: [], numericTarget: 4, isValid: true },
      isGold: true,
    });
    const qual = analyzeQualitativeComments(alignedRes, alignedRows);
    assert.equal(qual.hasComments, true);
    const rasaTheme = qual.themes.find((t) => t.theme.toLowerCase().includes('rasa'));
    assert.ok(rasaTheme !== undefined);
    const p2Quote = `${rasaTheme!.positiveSummary} ${rasaTheme!.criticismSummary}`;
    assert.ok(
      p2Quote.includes('Sampel B'),
      `Expected P2 ALASAN to map to Sampel B despite P1 missing PREFERENSI, got: ${p2Quote}`
    );

    // 4. Hedonik panel price perception action plan reacts when price is perceived expensive (<50% favorable)
    const expRows = Array.from({ length: 6 }, (_, i) => ({
      'Nama Panelis': `P${i + 1}`,
      'HEDONIK PENAMPILAN': 4,
      'HEDONIK AROMA': 4,
      'HEDONIK RASA': 4,
      'HEDONIK TEKSTUR': 4,
      'OVERALL LIKING': 4,
      RECOMMENDED: 4,
      'PURCHASE INTENT': 4,
      'HEDONIK PENAMPILAN2': 5,
      'HEDONIK AROMA2': 5,
      'HEDONIK RASA2': 5,
      'HEDONIK TEKSTUR2': 5,
      'OVERALL LIKING2': 5,
      RECOMMENDED2: 5,
      'PURCHASE INTENT2': 5,
      HARGA: 'Sangat mahal',
      HARGA2: 'Mahal',
      PREFERENSI: 'Sampel B;Sampel A',
    }));
    const expRes = runFullAnalysis({
      dataRows: expRows,
      numSamples: 2,
      sampleNames: ['Sampel A', 'Sampel B'],
      activeVariables: [...DEFAULT_HEDONIK_VARS],
      variableDefs: varDefs,
      testMode: 'hedonik',
      targetConfig: { enabled: false, rawInput: '', treatments: [], baselines: [], numericTarget: 4, isValid: true },
      isGold: true,
      hedonikReportFormat: 'panel_komersial',
      priceRangeLabel: 'Rp 50.000',
    });
    const panelReport = buildHedonikPanelReport(expRes, expRows);
    const priceAction = panelReport.actionPlan.find((a) => a.label === 'Validasi Harga Jual Menu');
    assert.ok(priceAction !== undefined);
    assert.ok(
      priceAction!.text.toLowerCase().includes('mahal'),
      `Expected expensive price warning when favorablePct=0%, got: ${priceAction!.text}`
    );
  });
});



