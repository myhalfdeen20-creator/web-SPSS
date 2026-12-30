import ExcelJS from 'exceljs';
import type { AnalysisResults, DataRow, ProjectSnapshot, TestMode } from '../types';
import {
  buildBaselineAwareActionPlan,
  buildBtRthDuncanNarrative,
  buildComparisonMatrix,
  buildStructuredConclusion,
  formatPValue,
  formatStat,
  getAnovaSignificantAttributes,
  getBorderlineInfo,
  getDuncanDiffNote,
  getDuncanRowKeterangan,
  getSampleRoles,
} from '../reports/narrativeEngine';
import { arithmeticMean, computeDuncanSubsetSig, convertDuncanToSubset, stdDev } from '../stats/statistics';
import { getTCritical } from '../stats/distributions';
import { getSampleData } from '../data/presets';
import { renderSpiderChartToDataUrl } from '../utils/spiderChart';

const HEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E293B' },
};

const SUBHEADER_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF1F5F9' },
};

const PASS_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFD1FAE5' },
};

const FAIL_FILL: ExcelJS.Fill = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFFEE2E2' },
};

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
};

function styleHeaderRow(row: ExcelJS.Row): void {
  row.eachCell((cell) => {
    cell.fill = HEADER_FILL;
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = THIN_BORDER;
  });
  row.height = 24;
}

function styleDataRow(row: ExcelJS.Row, centerCols: number[] = []): void {
  row.eachCell((cell, colNumber) => {
    cell.font = { size: 10, color: { argb: 'FF0F172A' } };
    cell.border = THIN_BORDER;
    cell.alignment = {
      vertical: 'middle',
      horizontal: centerCols.includes(colNumber) ? 'center' : 'left',
      wrapText: true,
    };
  });
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 10, maxWidth = 42): void {
  ws.columns.forEach((col) => {
    let maxLen = minWidth;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const val = cell.value !== null && cell.value !== undefined ? String(cell.value) : '';
      const firstLine = val.split('\n')[0] || '';
      maxLen = Math.max(maxLen, Math.min(maxWidth, firstLine.length + 3));
    });
    col.width = maxLen;
  });
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeFilename(name: string, ext: string): string {
  const clean = name
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_');
  const base = clean || 'WebSPSS_Report';
  return base.toLowerCase().endsWith(ext) ? base : `${base}${ext}`;
}

function makeSafeSheetName(raw: string, usedNames: Set<string>): string {
  const cleaned = raw.replace(/[\\/?*[\]:]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Sheet';
  let base = cleaned.slice(0, 31).trim();
  let candidate = base;
  let suffix = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const tag = ` (${suffix++})`;
    candidate = `${base.slice(0, 31 - tag.length).trim()}${tag}`;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function colIndexToExcelLetter(colIdx1Based: number): string {
  let n = colIdx1Based;
  let letter = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function formatDisplayDate(rawDate?: string, fallbackTimestamp?: string): string {
  if (rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    const [y, m, d] = rawDate.trim().split('-').map(Number);
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    if (m >= 1 && m <= 12) {
      return `${String(d).padStart(2, '0')} ${months[m - 1]} ${y}`;
    }
  }
  return rawDate?.trim() || fallbackTimestamp || new Date().toLocaleDateString('id-ID');
}

function embedSpiderChart(
  wb: ExcelJS.Workbook,
  ws: ExcelJS.Worksheet,
  results: AnalysisResults,
  startRow: number
): void {
  if (typeof document === 'undefined') return;
  const roles = getSampleRoles(results);
  const seriesNames = results.isQC
    ? results.sampleNames
    : roles.map((r) => r.displayName);
  const dataUrl = renderSpiderChartToDataUrl(results, 880, 660, {
    seriesNames,
    showDataLabels: true,
    legendPosition: 'bottom',
  });
  if (!dataUrl) return;
  const imgId = wb.addImage({ base64: dataUrl, extension: 'png' });
  ws.addImage(imgId, {
    tl: { col: 0, row: startRow },
    ext: { width: 620, height: 465 },
  });
}

/**
 * Builds the Full Excel Report workbook — supports BOTH Multi-Sample (Sheets 1-11 + Spider Chart PNG)
 * and 1-Sample (QC with target or Descriptive-only without target, Sheets 1-4 + Chart PNG).
 */
export function buildFullExcelWorkbook(
  results: AnalysisResults,
  dataRows: DataRow[],
  dataColumns: string[],
  projectName: string
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WebSPSS';
  wb.created = new Date();

  // Sheet 1: Data Mentah
  const ws1 = wb.addWorksheet('1. Data Mentah');
  ws1.addRow([`Data Mentah — ${projectName || 'Proyek WebSPSS'}`]).font = { bold: true, size: 12 };
  const h1 = ws1.addRow(['#', ...dataColumns]);
  styleHeaderRow(h1);
  dataRows.forEach((row, idx) => {
    const r = ws1.addRow([idx + 1, ...dataColumns.map((c) => row[c] ?? '')]);
    styleDataRow(r, [1]);
  });
  autoFitColumns(ws1);

  // ========== 1-SAMPLE WORKBOOK (QC / DESCRIPTIVE-ONLY) ==========
  if (results.isQC && results.qcResults) {
    const qcTargetOn = results.targetEnabled;
    const ws2 = wb.addWorksheet(qcTargetOn ? '2. Informasi QC' : '2. Informasi Analisis');
    ws2.addRow(['Parameter', 'Nilai']);
    styleHeaderRow(ws2.getRow(1));
    const infoRows: Array<[string, string | number]> = [
      ['Nama Proyek', projectName || '-'],
      ['Tanggal Analisis', results.timestamp],
      ['Mode Uji', results.analysisMode === 'hedonik' ? 'Uji Hedonik (Skala 1-5)' : 'Uji Deskriptif (Skala 1-5)'],
      ['Sampel Dievaluasi', results.sampleNames[0] || 'Sampel A'],
      ['Jumlah Panelis (n)', results.nPanelists],
    ];
    if (qcTargetOn) {
      infoRows.push(['Standar Target QC', (results.qcTargetVal ?? 4.0).toFixed(2)]);
    } else {
      infoRows.push(['Status Target', 'Nonaktif (Profil Deskriptif)']);
    }
    infoRows.push(['Metode Statistik', results.modelLabel]);
    infoRows.forEach((pair) => {
      const r = ws2.addRow(pair);
      styleDataRow(r);
    });
    autoFitColumns(ws2, 18, 50);

    if (qcTargetOn) {
      const ws3 = wb.addWorksheet('3. Evaluasi QC & t-Test');
      const h3 = ws3.addRow([
        'Atribut',
        'N',
        'Mean',
        'SD',
        'SE',
        '95% CI Lower',
        '95% CI Upper',
        'Target QC',
        'Deviasi',
        't-Stat',
        'df',
        'p-Value',
        'T2B (≥4) %',
        'Status Target',
      ]);
      styleHeaderRow(h3);
      results.qcResults.forEach((item) => {
        const r = ws3.addRow([
          item.attrLabel,
          item.n,
          Number(item.mean.toFixed(3)),
          Number(item.stdDev.toFixed(3)),
          Number(item.stdError.toFixed(3)),
          Number(item.ciLower.toFixed(3)),
          Number(item.ciUpper.toFixed(3)),
          Number(item.target.toFixed(2)),
          Number(item.deviation.toFixed(3)),
          formatStat(item.tStat, 3),
          item.df,
          formatPValue(item.pValue),
          `${item.t2bPct.toFixed(1)}% (${item.t2bCount}/${item.n})`,
          item.passedTarget ? 'LOLOS' : 'DI BAWAH TARGET',
        ]);
        styleDataRow(r, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
        const statusCell = r.getCell(14);
        statusCell.fill = item.passedTarget ? PASS_FILL : FAIL_FILL;
        statusCell.font = { bold: true, size: 10, color: { argb: item.passedTarget ? 'FF065F46' : 'FF991B1B' } };
      });
      autoFitColumns(ws3);
    } else {
      const ws3 = wb.addWorksheet('3. Profil Deskriptif');
      const h3 = ws3.addRow([
        'Atribut',
        'N',
        'Mean',
        'SD',
        'SE',
        '95% CI Lower',
        '95% CI Upper',
        'T2B (≥4) %',
      ]);
      styleHeaderRow(h3);
      results.qcResults.forEach((item) => {
        const r = ws3.addRow([
          item.attrLabel,
          item.n,
          Number(item.mean.toFixed(3)),
          Number(item.stdDev.toFixed(3)),
          Number(item.stdError.toFixed(3)),
          Number(item.ciLower.toFixed(3)),
          Number(item.ciUpper.toFixed(3)),
          `${item.t2bPct.toFixed(1)}% (${item.t2bCount}/${item.n})`,
        ]);
        styleDataRow(r, [2, 3, 4, 5, 6, 7, 8]);
      });
      autoFitColumns(ws3);
    }

    const ws4 = wb.addWorksheet('4. Kesimpulan & Grafik');
    const conc = buildStructuredConclusion(results);
    ws4.addRow([conc.title]).font = { bold: true, size: 13 };
    ws4.addRow([conc.headline]).font = { bold: true, size: 11 };
    ws4.addRow([]);
    conc.paragraphs.forEach((p) => ws4.addRow([p]));
    ws4.addRow([]);
    conc.sections.forEach((sec) => {
      const sh = ws4.addRow([sec.heading]);
      sh.font = { bold: true, size: 11 };
      sec.items.forEach((it) => ws4.addRow([`• ${it}`]));
      ws4.addRow([]);
    });
    ws4.addRow([qcTargetOn ? 'Rekomendasi & CAPA' : 'Rekomendasi']).font = { bold: true, size: 11 };
    conc.recommendations.forEach((rec, i) => ws4.addRow([`${i + 1}. ${rec}`]));
    ws4.getColumn(1).width = 100;
    embedSpiderChart(wb, ws4, results, ws4.rowCount + 2);

    return wb;
  }

  // ========== MULTI-SAMPLE WORKBOOK (SHEETS 2 - 11) ==========
  // Sheet 2: Informasi
  const ws2 = wb.addWorksheet('2. Informasi Analisis');
  styleHeaderRow(ws2.addRow(['Parameter', 'Detail']));
  [
    ['Nama Proyek', projectName || '-'],
    ['Waktu Analisis', results.timestamp],
    ['Mode Uji', results.analysisMode === 'hedonik' ? 'Uji Hedonik (Kesukaan 1-5)' : 'Uji Deskriptif (Intensitas 1-5)'],
    ['Tipe Analisis', results.isGold ? 'Mode Profesional (Asumsi + Non-Parametrik + Reliabilitas)' : 'Mode Standar Lengkap'],
    ['Acuan Signifikansi Utama', results.useFriedmanFallback ? 'Friedman Test (Global Auto-Fallback)' : results.modelLabel],
    ['Desain Panelis', results.isBalanced ? 'Balanced (Lengkap)' : `Unbalanced (${results.incompletePanelists} panelis tidak lengkap)`],
    ['Jumlah Panelis (n)', results.nPanelists],
    ['Jumlah Sampel (k)', results.numSamples],
    ['Daftar Sampel', results.sampleNames.join(', ')],
    ['Target Perbandingan', results.targetRawInput || '-'],
  ].forEach((pair) => styleDataRow(ws2.addRow(pair)));
  autoFitColumns(ws2, 20, 60);

  // Sheet 3: Descriptive Statistics
  const ws3 = wb.addWorksheet('3. Descriptive');
  styleHeaderRow(ws3.addRow(['Atribut', 'Sampel', 'N', 'Mean', 'SD', 'SE', '95% CI Lower', '95% CI Upper', 'Min', 'Max']));
  results.descriptives.forEach((d) => {
    styleDataRow(
      ws3.addRow([
        d.attrLabel,
        d.sampleName,
        d.n,
        Number(d.mean.toFixed(3)),
        Number(d.stdDev.toFixed(3)),
        Number(d.stdError.toFixed(3)),
        Number(d.ciLower.toFixed(3)),
        Number(d.ciUpper.toFixed(3)),
        d.min ?? '-',
        d.max ?? '-',
      ]),
      [3, 4, 5, 6, 7, 8, 9, 10]
    );
  });
  autoFitColumns(ws3);

  // Sheet 3b: Normalitas & Homogenitas (Gold)
  if (results.isGold && Object.keys(results.normalityResults).length > 0) {
    const ws3b = wb.addWorksheet('3b. Asumsi (SW & Levene)');
    styleHeaderRow(ws3b.addRow(['Atribut', 'Sampel', 'N', 'Shapiro-Wilk W', 'SW p-Value', 'Normal?', 'Levene F', 'Levene p-Value', 'Homogen?']));
    results.spiderLabels.forEach((lbl) => {
      const swList = results.normalityResults[lbl] || [];
      const lev = results.leveneResults[lbl];
      swList.forEach((sw, idx) => {
        const r = ws3b.addRow([
          lbl,
          sw.sampleName,
          sw.n,
          sw.W,
          formatPValue(sw.pValue),
          sw.isNormal ? 'Normal' : 'Tidak Normal',
          idx === 0 && lev ? formatStat(lev.F, 3) : '',
          idx === 0 && lev ? formatPValue(lev.pValue) : '',
          idx === 0 && lev ? (lev.isHomogeneous ? 'Homogen' : 'Tidak Homogen') : '',
        ]);
        styleDataRow(r, [3, 4, 5, 6, 7, 8, 9]);
      });
    });
    autoFitColumns(ws3b);
  }

  // Sheet 4: ANOVA
  const ws4 = wb.addWorksheet('4. ANOVA');
  styleHeaderRow(ws4.addRow(['Atribut', 'Model', 'SS Sampel', 'df1', 'MS Sampel', 'SS Error', 'df2', 'MS Error', 'F-Stat', 'p-Value', 'η²', 'ω²', 'Status']));
  results.spiderLabels.forEach((lbl) => {
    const a = results.anovaResults[lbl];
    if (!a) return;
    const r = ws4.addRow([
      lbl,
      a.isTwoWay ? 'Two-Way RCBD' : 'One-Way ANOVA',
      Number(a.ssSample.toFixed(3)),
      a.dfBetween,
      Number(a.msSample.toFixed(3)),
      Number(a.ssError.toFixed(3)),
      a.dfError,
      Number(a.msError.toFixed(3)),
      formatStat(a.F, 3),
      formatPValue(a.pValue),
      a.effectSize.etaSquared,
      a.effectSize.omegaSquared,
      a.sig ? 'Signifikan' : 'Tidak Signifikan',
    ]);
    styleDataRow(r, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    r.getCell(13).fill = a.sig ? PASS_FILL : SUBHEADER_FILL;
  });
  autoFitColumns(ws4);

  // Sheet 4b: Paired t-test & Wilcoxon (k = 2)
  if (results.numSamples === 2) {
    const ws4b = wb.addWorksheet('4b. Paired t & Wilcoxon');
    styleHeaderRow(ws4b.addRow(['Atribut', 'N Pairs', 'Mean Diff', 'Paired t', 'df', 't p-Value', 'Wilcoxon W', 'Wilcoxon Z', 'Wilcoxon p-Value']));
    results.spiderLabels.forEach((lbl) => {
      const pt = results.pairedTTestResults[lbl];
      const wx = results.wilcoxonResults[lbl];
      styleDataRow(
        ws4b.addRow([
          lbl,
          pt?.nPairs ?? 0,
          pt ? pt.meanDiff.toFixed(3) : '-',
          pt ? formatStat(pt.tStat, 3) : '-',
          pt?.df ?? 0,
          pt ? formatPValue(pt.pValue) : '-',
          wx ? wx.W.toFixed(1) : '-',
          wx ? wx.z.toFixed(3) : '-',
          wx ? formatPValue(wx.pValue) : '-',
        ]),
        [2, 3, 4, 5, 6, 7, 8, 9]
      );
    });
    autoFitColumns(ws4b);
  }

  // Sheet 5: Friedman
  const ws5 = wb.addWorksheet('5. Friedman');
  styleHeaderRow(ws5.addRow(['Atribut', 'N Valid', 'Chi-Square (χ²)', 'df', 'p-Value', 'Status', ...results.sampleNames.map((s) => `Mean Rank ${s}`)]));
  results.spiderLabels.forEach((lbl) => {
    const f = results.friedmanResults[lbl];
    if (!f) return;
    const r = ws5.addRow([
      lbl,
      f.nv,
      f.chi2,
      f.df,
      formatPValue(f.pValue),
      f.isSig ? 'Signifikan' : 'Tidak Signifikan',
      ...f.meanRanks,
    ]);
    styleDataRow(r, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    r.getCell(6).fill = f.isSig ? PASS_FILL : SUBHEADER_FILL;
  });
  autoFitColumns(ws5);

  // Sheet 6: Duncan MRT (BT RTH descending order: Subset 1 = highest 'a' -> Subset k = lowest)
  const ws6 = wb.addWorksheet('6. Duncan SPSS');
  styleHeaderRow(ws6.addRow(['Atribut', 'Sampel', 'Mean', 'Notasi Duncan', 'Subset 1', 'Subset 2', 'Subset 3', 'Subset 4', 'Subset 5']));
  results.spiderLabels.forEach((lbl) => {
    const a = results.anovaResults[lbl];
    if (!a) return;
    const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
    const orderedSamples = results.sampleNames
      .map((sn, si) => ({ sn, si, mean: a.sampleMeans[si] ?? 0 }))
      .sort((x, y) => y.mean - x.mean);
    orderedSamples.forEach(({ sn, si, mean: mVal }) => {
      const subCols = [0, 1, 2, 3, 4].map((subIdx) => {
        const found = subsets[subIdx]?.find((it) => it.index === si);
        return found ? Number(found.mean.toFixed(3)) : '';
      });
      styleDataRow(
        ws6.addRow([lbl, sn, Number(mVal.toFixed(3)), a.duncanGroups[si] || 'a', ...subCols]),
        [3, 4, 5, 6, 7, 8, 9]
      );
    });
    const sigCols = [0, 1, 2, 3, 4].map((subIdx) => {
      const sub = subsets[subIdx];
      if (!sub || sub.length === 0) return '';
      const sigVal = computeDuncanSubsetSig(sub.map((x) => x.mean), a.msError, a.harmonicMeanN, a.dfError);
      return Number(sigVal.toFixed(3));
    });
    const sigRow = ws6.addRow([lbl, 'Sig. Subset', '', '', ...sigCols]);
    styleDataRow(sigRow, [5, 6, 7, 8, 9]);
    sigRow.eachCell((cell) => { cell.fill = SUBHEADER_FILL; cell.font = { italic: true, size: 9 }; });
  });
  autoFitColumns(ws6);

  // Sheet 7: Hedonik / Intensitas N%
  const ws7 = wb.addWorksheet(`7. ${results.scale.prefix} N%`);
  styleHeaderRow(ws7.addRow(['Atribut', ...results.sampleNames.map((s) => `${s} (N ≥ ${results.scale.threshold} / %)` )]));
  results.spiderLabels.forEach((lbl) => {
    const items = results.hedonikNPct[lbl] || [];
    styleDataRow(
      ws7.addRow([
        lbl,
        ...items.map((it) => `${it.count}/${it.n} (${it.pct.toFixed(1)}%)`),
      ]),
      [2, 3, 4, 5, 6]
    );
  });
  autoFitColumns(ws7);

  // Sheet 8a/8b/8c: Somers' d & Crosstab (Hedonik)
  if (results.analysisMode === 'hedonik' && results.somersOverall) {
    const ws8 = wb.addWorksheet("8a. Somers' d Overall");
    const targetCols = results.somersOverall.targetAttrs;
    styleHeaderRow(
      ws8.addRow([
        'Atribut Sensorik (X)',
        ...targetCols.flatMap((t) => [`${t.label} (d Y-dep)`, `${t.label} (p-Val)`]),
      ])
    );
    results.somersOverall.rowAttrs.forEach((ra) => {
      const vals = targetCols.flatMap((t) => {
        const cell = results.somersOverall?.cells[ra.key]?.[t.key];
        if (!cell) return ['-', '-'];
        return [Number(cell.yDependent.value.toFixed(3)), formatPValue(cell.yDependent.p)];
      });
      styleDataRow(ws8.addRow([ra.label, ...vals]), [2, 3, 4, 5, 6, 7]);
    });
    autoFitColumns(ws8);

    const ws8c = wb.addWorksheet('8c. Crosstab SPSS');
    styleHeaderRow(ws8c.addRow(['Sampel', 'Atribut (X)', 'Target (Y)', 'N Valid', "Somers' d Sym", "Somers' d Y-Dep", 'Approx T', 'Approx Sig']));
    results.somersPerSample.forEach((sp) => {
      sp.crosstabs.forEach((ct) => {
        styleDataRow(
          ws8c.addRow([
            sp.sampleName,
            ct.sensoryLabel,
            ct.targetLabel,
            ct.stats.nValid,
            Number(ct.stats.symmetric.value.toFixed(3)),
            Number(ct.stats.yDependent.value.toFixed(3)),
            Number(ct.stats.yDependent.t.toFixed(3)),
            formatPValue(ct.stats.yDependent.p),
          ]),
          [4, 5, 6, 7, 8]
        );
      });
    });
    autoFitColumns(ws8c);
  }

  // Sheet 9: Preferensi & 9b Reliabilitas + Spearman
  const ws9 = wb.addWorksheet('9. Preferensi & Reliabilitas');
  ws9.addRow(['Ranking Preferensi (Metode Borda Count)']).font = { bold: true, size: 11 };
  styleHeaderRow(ws9.addRow(['Peringkat', 'Sampel', 'Total Skor', 'Rata-rata', 'Persentase (%)']));
  results.preference.ranking.forEach((item) => {
    styleDataRow(
      ws9.addRow([`#${item.rank}`, item.name, item.score, Number(item.average.toFixed(2)), `${item.percentage.toFixed(1)}%`]),
      [1, 3, 4, 5]
    );
  });

  if (results.cronbachResults.length > 0) {
    ws9.addRow([]);
    ws9.addRow(["Reliabilitas Internal Panelis (Cronbach's Alpha Lintas Atribut)"]).font = { bold: true, size: 11 };
    styleHeaderRow(ws9.addRow(['Sampel', 'Cronbach α', 'Jumlah Item', 'N Valid', 'Kategori']));
    results.cronbachResults.forEach((c) => {
      styleDataRow(ws9.addRow([c.sampleName, c.alpha, c.nItems, c.nCases, c.level]), [2, 3, 4, 5]);
    });
  }

  if (results.spearmanResults.length > 0) {
    ws9.addRow([]);
    ws9.addRow([`Korelasi Spearman terhadap ${results.overallLabel}`]).font = { bold: true, size: 11 };
    styleHeaderRow(ws9.addRow(['Atribut', 'Spearman ρ', 'p-Value', 'N', 'Kekuatan']));
    results.spearmanResults.forEach((sp) => {
      styleDataRow(ws9.addRow([sp.attrLabel, sp.rho, formatPValue(sp.pValue), sp.n, sp.strength]), [2, 3, 4, 5]);
    });
  }
  autoFitColumns(ws9);

  // Sheet 10: Joint T2B (Hedonik)
  if (results.analysisMode === 'hedonik' && results.t2bTables.length > 0) {
    const ws10 = wb.addWorksheet('10. Joint T2B');
    ws10.addRow(['Definisi Joint T2B: Proporsi panelis yang memberi skor Atribut ≥ 4 DAN Target ≥ 4 secara bersamaan. Kolom Marginal T2B menunjukkan proporsi skor Atribut ≥ 4 secara mandiri.']).font = { italic: true, size: 10 };
    results.t2bTables.forEach((tbl) => {
      ws10.addRow([]);
      ws10.addRow([`Sampel: ${tbl.sampleName} (N = ${tbl.totalResponden})`]).font = { bold: true, size: 11 };
      styleHeaderRow(
        ws10.addRow([
          'Atribut Sensorik',
          ...tbl.targetAttrs.map((t) => `Joint T2B ${t.label} (%)`),
          'Marginal T2B (≥4)',
          'Dislike (≤2)',
          'Mean',
        ])
      );
      tbl.rows.forEach((row) => {
        styleDataRow(
          ws10.addRow([
            row.sensoryLabel,
            ...tbl.targetAttrs.map((t) => {
              const j = row.jointByTarget[t.key];
              return j ? `${j.pct.toFixed(1)}% (${j.count}/${j.validN})` : '-';
            }),
            `${row.marginalPct.toFixed(1)}% (${row.marginalCount}/${row.marginalValidN})`,
            `${row.dislikePct.toFixed(1)}%`,
            Number(row.mean.toFixed(2)),
          ]),
          [2, 3, 4, 5, 6, 7]
        );
      });
    });
    autoFitColumns(ws10);
  }

  // Sheet 11: Kesimpulan & Spider Chart PNG
  const ws11 = wb.addWorksheet('11. Kesimpulan & Grafik');
  const conc = buildStructuredConclusion(results);
  ws11.addRow([conc.title]).font = { bold: true, size: 13 };
  ws11.addRow([conc.headline]).font = { bold: true, size: 11 };
  ws11.addRow([]);
  conc.paragraphs.forEach((p) => ws11.addRow([p]));
  ws11.addRow([]);
  conc.sections.forEach((sec) => {
    ws11.addRow([sec.heading]).font = { bold: true, size: 11 };
    sec.items.forEach((it) => ws11.addRow([`• ${it}`]));
    ws11.addRow([]);
  });
  ws11.addRow(['Rekomendasi Strategis R&D']).font = { bold: true, size: 11 };
  conc.recommendations.forEach((rec, i) => ws11.addRow([`${i + 1}. ${rec}`]));
  ws11.getColumn(1).width = 100;
  embedSpiderChart(wb, ws11, results, ws11.rowCount + 2);

  return wb;
}

/**
 * Full Excel Report — triggers browser download of buildFullExcelWorkbook().
 */
export async function downloadFullExcel(
  results: AnalysisResults,
  dataRows: DataRow[],
  dataColumns: string[],
  projectName: string,
  fileName: string
): Promise<void> {
  const wb = buildFullExcelWorkbook(results, dataRows, dataColumns, projectName);
  const buffer = await wb.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    sanitizeFilename(fileName, '.xlsx')
  );
}

/**
 * Builds the default R&D Summary Report Excel workbook:
 * - Multi-Sample (2-5): `<Sample 1>`, `<Sample 2>`, ..., `<Sample k>`, `KESIMPULAN`, `Uji Ranking`
 *   (matching standard Sensory R&D Summary Report format with live =AVERAGE formulas, SPSS Total descriptives,
 *   3-row ANOVA, Duncan >= 2 subsets + SUMMARY, Spider Chart PNG, and translated Ranking table + Borda counts).
 * - QC 1-Sample: `1. Ringkasan Eksekutif` + `2. Pencapaian Target QC`.
 */
export function buildSummaryWorkbook(
  results: AnalysisResults,
  dataRows: DataRow[],
  projectName: string,
  panelDate?: string
): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'WebSPSS';
  wb.created = new Date();

  const displayDate = formatDisplayDate(panelDate || results.panelDate, results.timestamp);
  const modeLabel = results.analysisMode === 'hedonik' ? 'Uji Hedonik' : 'Uji Deskriptif';
  const modeUpper = modeLabel.toUpperCase();

  // ========== 1-SAMPLE SUMMARY WORKBOOK (QC WITH TARGET OR PURE DESCRIPTIVE) ==========
  if (results.isQC && results.qcResults) {
    const conc = buildStructuredConclusion(results);
    const ws1 = wb.addWorksheet('1. Ringkasan Eksekutif');
    ws1.addRow([
      results.targetEnabled
        ? `Executive Summary QC — ${projectName || 'Proyek WebSPSS'}`
        : `Executive Summary Profil Sensori — ${projectName || 'Proyek WebSPSS'}`,
    ]).font = { bold: true, size: 14 };
    ws1.addRow([`Tanggal: ${displayDate} | Panelis: ${results.nPanelists} | Mode: ${results.analysisMode.toUpperCase()}`]).font = { italic: true, size: 10 };
    ws1.addRow(['Target', results.targetEnabled && results.qcTargetVal !== undefined ? `≥ ${results.qcTargetVal.toFixed(2)}` : '']);
    ws1.addRow([]);
    ws1.addRow([conc.headline]).font = { bold: true, size: 11 };
    conc.paragraphs.forEach((p) => ws1.addRow([p]));
    ws1.addRow([]);
    ws1.addRow(['Rekomendasi Utama']).font = { bold: true, size: 11 };
    conc.recommendations.forEach((r, i) => ws1.addRow([`${i + 1}. ${r}`]));
    ws1.getColumn(1).width = 100;
    embedSpiderChart(wb, ws1, results, ws1.rowCount + 2);

    if (results.targetEnabled) {
      const ws2 = wb.addWorksheet('2. Pencapaian Target QC');
      styleHeaderRow(ws2.addRow(['Atribut', 'Mean Aktual', 'Target QC', 'Deviasi', 'p-Value', 'T2B %', 'Status']));
      results.qcResults.forEach((item) => {
        const r = ws2.addRow([
          item.attrLabel,
          Number(item.mean.toFixed(2)),
          Number(item.target.toFixed(2)),
          Number(item.deviation.toFixed(2)),
          formatPValue(item.pValue),
          `${item.t2bPct.toFixed(1)}%`,
          item.passedTarget ? 'LOLOS' : 'BELUM LOLOS',
        ]);
        styleDataRow(r, [2, 3, 4, 5, 6, 7]);
        r.getCell(7).fill = item.passedTarget ? PASS_FILL : FAIL_FILL;
      });
      autoFitColumns(ws2);
    } else {
      const ws2 = wb.addWorksheet('2. Profil Deskriptif');
      styleHeaderRow(ws2.addRow(['Atribut', 'N', 'Mean', 'SD', '95% CI', `T2B (≥${results.scale.threshold}) %`]));
      results.qcResults.forEach((item) => {
        const r = ws2.addRow([
          item.attrLabel,
          item.n,
          Number(item.mean.toFixed(2)),
          Number(item.stdDev.toFixed(2)),
          `[${item.ciLower.toFixed(2)}, ${item.ciUpper.toFixed(2)}]`,
          `${item.t2bPct.toFixed(1)}%`,
        ]);
        styleDataRow(r, [2, 3, 4, 5, 6]);
      });
      autoFitColumns(ws2);
    }
    return wb;
  }

  // ========== MULTI-SAMPLE 5-TAB EXECUTIVE R&D SUMMARY REPORT (BT RTH FORMAT) ==========
  const usedSheetNames = new Set<string>();
  const k = results.numSamples;
  const activeVars = results.activeVariables;
  const sampleDataBySample: Record<string, number>[][] = [];
  for (let s = 1; s <= k; s++) {
    sampleDataBySample.push(getSampleData(s, dataRows, activeVars, results.variableDefs));
  }

  const roles = getSampleRoles(results);
  const baseIndices = results.targetEvaluation.baseIndices || [];
  const treatIndices = results.targetEvaluation.treatIndices || [];
  const baseSet = new Set(baseIndices);
  const hasBaseline =
    results.targetEnabled &&
    baseIndices.length > 0 &&
    treatIndices.length > 0 &&
    !results.targetEvaluation.error;

  const sigAttrs = getAnovaSignificantAttributes(results);
  const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));

  // ==================== TAB 1: SUMMARY REPORT ====================
  const wsSum = wb.addWorksheet(makeSafeSheetName('SUMMARY REPORT', usedSheetNames));
  const sumTitle = wsSum.addRow([`HASIL ANALISIS ${modeUpper}`]);
  sumTitle.font = { bold: true, size: 14, color: { argb: 'FF0F172A' } };

  [
    ['Produk', projectName || 'Proyek WebSPSS'],
    ['Tanggal', displayDate],
    ['Jumlah Panelis', `${results.nPanelists} Panelis`],
  ].forEach(([label, val]) => {
    const r = wsSum.addRow([label, val]);
    r.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF334155' } };
    r.getCell(2).font = { size: 10, color: { argb: 'FF0F172A' } };
  });

  wsSum.addRow([]);
  wsSum.addRow(['Kode Sampel & Deskripsi (isi manual bila diperlukan):']).font = {
    bold: true,
    size: 10,
    color: { argb: 'FF1E293B' },
  };
  roles.forEach((role) => {
    const r = wsSum.addRow([role.displayName, '']);
    r.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    r.getCell(1).border = THIN_BORDER;
    r.getCell(2).border = THIN_BORDER;
  });

  wsSum.addRow([]);
  // Empty product photo placeholder table (ready for manual paste in Excel)
  styleHeaderRow(wsSum.addRow(['Gambar', ...roles.map((r) => r.displayName)]));
  const photoRow = wsSum.addRow(['(Tempel foto produk di sini)', ...roles.map(() => '')]);
  photoRow.height = 68;
  photoRow.eachCell((cell, colNum) => {
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.font = { italic: true, size: 9, color: { argb: 'FF94A3B8' } };
    if (colNum === 1) cell.fill = SUBHEADER_FILL;
  });

  wsSum.addRow([]);

  // Tabel 1. Tujuan Pengujian
  let tableNum = 1;
  wsSum.addRow([`Tabel ${tableNum}. Tujuan Pengujian`]).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  tableNum += 1;
  styleHeaderRow(wsSum.addRow(['Sampel', 'Kode', 'Peran', 'Perlakuan']));
  // Order baseline first then treatments (matching BT RTH Tabel 1)
  const orderedRolesForTujuan = hasBaseline
    ? [...roles.filter((r) => r.isBaseline), ...roles.filter((r) => !r.isBaseline)]
    : roles;
  orderedRolesForTujuan.forEach((role) => {
    const r = wsSum.addRow([
      role.shortRole || `Sampel ${role.letter}`,
      role.name,
      role.roleLabel,
      '', // Intentionally blank per user preference #2
    ]);
    styleDataRow(r, [1, 2]);
  });
  if (results.targetEnabled && results.targetRawInput) {
    const targetText = hasBaseline
      ? `Target: ${treatIndices.map((i) => roles[i].displayName).join(' dan ')} ≥ ${baseIndices.map((i) => roles[i].displayName).join(', ')} dalam kualitas sensori (${results.targetRawInput})`
      : `Target: ${results.targetRawInput}`;
    wsSum.addRow([targetText]).font = { bold: true, italic: true, size: 10, color: { argb: 'FF1D4ED8' } };
  } else {
    const blankTargetRow = wsSum.addRow(['Target:', '']);
    blankTargetRow.getCell(1).font = { bold: true, size: 10, color: { argb: 'FF334155' } };
  }

  wsSum.addRow([]);

  // KESIMPULAN ANALISA + Tabel 2. Tabel Signifikansi
  wsSum.addRow([`KESIMPULAN ANALISA ${results.analysisMode === 'hedonik' ? 'HEDONIK' : 'DESKRIPTIF'}`]).font = {
    bold: true,
    size: 12,
    color: { argb: 'FF0F172A' },
  };
  wsSum.addRow([`Tabel ${tableNum}. Tabel Signifikansi`]).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  tableNum += 1;
  styleHeaderRow(
    wsSum.addRow([
      'Atribut',
      ...roles.map((r) => r.displayName),
      'p-value',
      'Sig vs α=0.05',
      'Kesimpulan',
    ])
  );

  results.spiderLabels.forEach((lbl) => {
    const a = results.anovaResults[lbl];
    const means = roles.map((r) => Number((results.spiderData[lbl]?.[r.idx] ?? 0).toFixed(3)));
    const pVal = a ? a.pValue : 1;
    const isSig = Boolean(a && a.sig);
    const r = wsSum.addRow([
      lbl,
      ...means,
      Number(pVal.toFixed(4)),
      isSig ? 'p < 0.05' : 'p ≥ 0.05',
      isSig ? 'Berbeda Signifikan' : 'Tidak Berbeda Signifikan',
    ]);
    styleDataRow(r, [...Array.from({ length: k }, (_, i) => i + 2), k + 2, k + 3, k + 4]);
    for (let c = 2; c <= k + 1; c++) r.getCell(c).numFmt = '0.000';
    r.getCell(k + 2).numFmt = '0.0000';
    r.getCell(k + 4).fill = isSig ? PASS_FILL : SUBHEADER_FILL;
    if (isSig) {
      r.getCell(k + 4).font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
    }
  });

  wsSum.addRow([]);

  // UJI LANJUTAN DUNCAN (ANOVA p < 0.05 ONLY per user preference #4; descending Subset 1='a' per #3)
  wsSum.addRow(['UJI LANJUTAN DUNCAN']).font = { bold: true, size: 12, color: { argb: 'FF0F172A' } };
  if (sigAttrs.length === 0) {
    wsSum.addRow([
      'Tidak terdapat atribut yang berbeda signifikan secara statistik pada Uji ANOVA (seluruh atribut memiliki p ≥ 0,05).',
    ]).font = { italic: true, size: 10, color: { argb: 'FF475569' } };
    wsSum.addRow([]);
  } else {
    sigAttrs.forEach((lbl) => {
      const a = results.anovaResults[lbl];
      if (!a) return;
      const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
      const subHeaders = subsets.map((_, idx) => `Subset ${idx + 1}`);

      wsSum.addRow([`Tabel ${tableNum}. Duncan_a - ${lbl}`]).font = {
        bold: true,
        size: 11,
        color: { argb: 'FF1D4ED8' },
      };
      tableNum += 1;
      styleHeaderRow(wsSum.addRow(['Nama Produk', 'N', 'Huruf Duncan', ...subHeaders, 'Keterangan']));

      const orderedDesc = roles
        .map((role) => ({
          role,
          si: role.idx,
          n: a.sampleNs[role.idx] ?? results.nPanelists,
          mean: a.sampleMeans[role.idx] ?? 0,
          group: a.duncanGroups[role.idx] || 'a',
        }))
        .sort((x, y) => y.mean - x.mean);

      orderedDesc.forEach((item) => {
        const subCells = subsets.map((sub) => {
          const hit = sub.find((it) => it.index === item.si);
          return hit ? Number(item.mean.toFixed(2)) : '';
        });
        const ket = getDuncanRowKeterangan(item.si, item.group, orderedDesc, subsets.length, baseSet);
        const r = wsSum.addRow([item.role.displayName, item.n, item.group, ...subCells, ket]);
        styleDataRow(r, [2, 3, ...subsets.map((_, idx) => idx + 4)]);
        for (let c = 4; c < 4 + subsets.length; c++) {
          if (typeof r.getCell(c).value === 'number') r.getCell(c).numFmt = '0.00';
        }
      });

      const duncanLines = buildBtRthDuncanNarrative(results, lbl);
      if (duncanLines.length > 0) {
        wsSum.addRow(['Keterangan:']).font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
        duncanLines.forEach((line) => {
          const lr = wsSum.addRow([line]);
          lr.getCell(1).alignment = { wrapText: true, vertical: 'top' };
        });
      }
      wsSum.addRow([]);
    });
  }

  // Tabel Atribut tidak beda signifikan (ANOVA p >= 0.05, with special borderline notes!)
  wsSum.addRow([`Tabel ${tableNum}. Atribut tidak beda signifikan`]).font = {
    bold: true,
    size: 11,
    color: { argb: 'FF1E293B' },
  };
  tableNum += 1;

  if (nonSigAttrs.length === 0) {
    wsSum.addRow(['Seluruh atribut menunjukkan perbedaan signifikan (p < 0,05).']).font = {
      italic: true,
      size: 10,
      color: { argb: 'FF475569' },
    };
  } else {
    const borderlineNotes: string[] = [];
    if (hasBaseline) {
      const baseHeaderLabel = `Baseline (Target) ${baseIndices.map((i) => roles[i].displayName).join(', ')}`;
      styleHeaderRow(
        wsSum.addRow([
          'Atribut',
          ...treatIndices.map((i) => roles[i].displayName),
          baseHeaderLabel,
          'Kesimpulan',
        ])
      );

      nonSigAttrs.forEach((lbl) => {
        const means = results.spiderData[lbl] || [];
        const baseMean = baseIndices.reduce((acc, bi) => acc + (means[bi] ?? 0), 0) / baseIndices.length;
        const border = getBorderlineInfo(results, lbl);
        if (border.isBorderline && border.detailNote) borderlineNotes.push(border.detailNote);

        const treatCells = treatIndices.map((ti) => {
          const m = means[ti] ?? 0;
          return `${m.toFixed(2)} ${m >= baseMean ? '✅' : '❌'}`;
        });
        const allPass = treatIndices.every((ti) => (means[ti] ?? 0) >= baseMean);
        const anyPass = treatIndices.some((ti) => (means[ti] ?? 0) >= baseMean);

        let kesText = border.shortConclusion;
        if (!border.isBorderline) {
          if (allPass) {
            kesText = 'Target terpenuhi — seluruh perlakuan ≥ baseline (tidak berbeda signifikan)';
          } else if (anyPass) {
            kesText = 'Setara secara statistik (sebagian perlakuan memenuhi target baseline)';
          } else {
            const closestIdx = treatIndices.reduce((b, ti) => ((means[ti] ?? 0) > (means[b] ?? 0) ? ti : b), treatIndices[0]);
            const diff = (means[closestIdx] ?? 0) - baseMean;
            kesText = `Setara secara statistik (${roles[closestIdx].shortRole || roles[closestIdx].name} terdekat baseline, selisih ${diff.toFixed(2)})`;
          }
        }

        const r = wsSum.addRow([lbl, ...treatCells, Number(baseMean.toFixed(2)), kesText]);
        styleDataRow(r, [...Array.from({ length: treatIndices.length }, (_, i) => i + 2), treatIndices.length + 2]);
        r.getCell(treatIndices.length + 2).numFmt = '0.00';
        if (allPass) {
          r.getCell(treatIndices.length + 3).fill = PASS_FILL;
        }
      });
    } else {
      styleHeaderRow(wsSum.addRow(['Atribut', ...roles.map((r) => r.name), 'Kesimpulan']));
      nonSigAttrs.forEach((lbl) => {
        const means = roles.map((r) => Number((results.spiderData[lbl]?.[r.idx] ?? 0).toFixed(2)));
        const border = getBorderlineInfo(results, lbl);
        if (border.isBorderline && border.detailNote) borderlineNotes.push(border.detailNote);
        const r = wsSum.addRow([lbl, ...means, border.shortConclusion]);
        styleDataRow(r, Array.from({ length: k }, (_, i) => i + 2));
        for (let c = 2; c <= k + 1; c++) r.getCell(c).numFmt = '0.00';
      });
    }

    // Keterangan under Tabel Atribut Tidak Beda Signifikan
    wsSum.addRow(['Keterangan:']).font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    const nonSigNotes: string[] = [
      `${nonSigAttrs.length} dari ${results.spiderLabels.length} atribut TIDAK BERBEDA NYATA (p ≥ 0,05) — profil antar sampel relatif setara secara statistik.`,
    ];
    if (hasBaseline && results.targetEvaluation.total > 0) {
      const passedNonSig = results.targetEvaluation.details.filter(
        (d) => d.pass && nonSigAttrs.includes(d.attrLabel)
      );
      nonSigNotes.push(
        `Dari atribut tidak berbeda signifikan, ${passedNonSig.length} atribut memenuhi target nilai ≥ Baseline${passedNonSig.length > 0 ? ` (${passedNonSig.map((d) => d.attrLabel).join(', ')})` : ''}.`
      );
    }
    borderlineNotes.forEach((bn) => nonSigNotes.push(`Catatan penting: ${bn}`));
    nonSigNotes.forEach((line) => {
      const lr = wsSum.addRow([line]);
      lr.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    });
  }

  wsSum.addRow([]);

  // Tabel Preferensi Panelis
  wsSum.addRow([`Tabel ${tableNum}. Preferensi panelis`]).font = {
    bold: true,
    size: 11,
    color: { argb: 'FF1E293B' },
  };
  tableNum += 1;
  styleHeaderRow(wsSum.addRow(['Rank', 'Nama Sampel', 'Total Poin', 'Rata-rata Poin', 'Persentase Poin', 'Status']));
  if (results.preference.hasData && results.preference.ranking.length > 0) {
    let altNum = 0;
    results.preference.ranking.forEach((item, idx) => {
      const role = roles[item.idx];
      const r1Count = item.rankCounts[0] ?? 0;
      let statusLabel = '';
      if (idx === 0) {
        statusLabel = `${role?.isBaseline ? 'Pemenang (Standar' : 'Pemenang ('} — dipilih #1 oleh ${r1Count}/${results.preference.totalValidPanelists} panelis)`;
      } else {
        altNum += 1;
        statusLabel = `Alternatif ${altNum} (Dipilih #1 oleh ${r1Count}/${results.preference.totalValidPanelists} panelis)`;
      }
      const r = wsSum.addRow([
        item.rank,
        role ? role.displayName : item.name,
        item.score,
        Number(item.average.toFixed(2)),
        `${item.percentage.toFixed(1)}%`,
        statusLabel,
      ]);
      styleDataRow(r, [1, 3, 4, 5]);
      r.getCell(4).numFmt = '0.00';
      if (idx === 0) {
        r.eachCell((cell) => {
          cell.fill = PASS_FILL;
          cell.font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
        });
      }
    });
  } else {
    wsSum.addRow(['-', 'Belum ada data urutan preferensi pada kolom PREFERENSI.', '', '', '', '']);
  }

  wsSum.addRow([]);

  // Tabel Perbandingan Antar Perlakuan (vs Eksisting / Baseline)
  const compMatrix = buildComparisonMatrix(results);
  wsSum.addRow([
    `Tabel ${tableNum}. Perbandingan Antar Perlakuan${hasBaseline ? ' (vs Baseline)' : ''}`,
  ]).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  tableNum += 1;
  styleHeaderRow(
    wsSum.addRow([
      'Atribut',
      ...roles.map((r) => r.displayName),
      hasBaseline ? 'Pemenang / Terdekat Target' : 'Tertinggi',
    ])
  );
  compMatrix.rows.forEach((rowItem) => {
    const r = wsSum.addRow([rowItem.attrLabel, ...rowItem.cells, rowItem.winnerText]);
    styleDataRow(r, []);
    if (rowItem.isPreferenceRow) {
      r.eachCell((cell) => {
        cell.fill = SUBHEADER_FILL;
        cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
      });
    }
  });
  if (compMatrix.summaryNotes.length > 0) {
    wsSum.addRow(['Keterangan:']).font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    compMatrix.summaryNotes.forEach((line) => {
      const lr = wsSum.addRow([line]);
      lr.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    });
  }

  wsSum.addRow([]);

  // Tindak Lanjut (Generalized, baseline-aware numbered action plan)
  wsSum.addRow(['Tindak Lanjut :']).font = { bold: true, size: 12, color: { argb: 'FF0F172A' } };
  const actionPlan = buildBaselineAwareActionPlan(results);
  actionPlan.forEach((pt, idx) => {
    const r = wsSum.addRow([`${idx + 1}. ${pt}`]);
    r.getCell(1).alignment = { wrapText: true, vertical: 'top' };
  });

  autoFitColumns(wsSum, 14, 46);
  wsSum.getColumn(1).width = Math.max(wsSum.getColumn(1).width || 34, 38);

  // ==================== TAB 2: SPIDER WEB ====================
  const wsSpider = wb.addWorksheet(makeSafeSheetName('Spider Web', usedSheetNames));
  wsSpider.addRow(['SPIDER WEB CHART DATA & ANALISIS']).font = { bold: true, size: 13, color: { argb: 'FF0F172A' } };
  wsSpider.addRow([`${projectName || 'Proyek WebSPSS'} | Tanggal: ${displayDate} | Panelis: ${results.nPanelists}`]).font = {
    italic: true,
    size: 10,
    color: { argb: 'FF475569' },
  };
  wsSpider.addRow([]);

  styleHeaderRow(
    wsSpider.addRow([
      'Atribut',
      ...roles.map((r) => `${r.letter}: ${r.name}`),
      'Rata-rata',
    ])
  );
  results.spiderLabels.forEach((lbl) => {
    const means = roles.map((r) => Number((results.spiderData[lbl]?.[r.idx] ?? 0).toFixed(2)));
    const rowAvg = means.length > 0 ? Number((means.reduce((a, b) => a + b, 0) / means.length).toFixed(3)) : 0;
    const r = wsSpider.addRow([lbl, ...means, rowAvg]);
    styleDataRow(r, Array.from({ length: k + 1 }, (_, i) => i + 2));
    for (let c = 2; c <= k + 1; c++) r.getCell(c).numFmt = '0.00';
    r.getCell(k + 2).numFmt = '0.000';
  });

  const spiderAnchorRow = wsSpider.rowCount + 2;
  embedSpiderChart(wb, wsSpider, results, spiderAnchorRow);
  if (typeof document !== 'undefined') {
    for (let spacer = 0; spacer < 20; spacer++) wsSpider.addRow([]);
  } else {
    wsSpider.addRow([]);
  }

  // Rata-rata Keseluruhan per Sampel
  wsSpider.addRow(['RATA-RATA KESELURUHAN PER SAMPEL']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  styleHeaderRow(
    wsSpider.addRow([
      'Sampel',
      'Rata-rata',
      'Nilai Tertinggi',
      'Atribut Tertinggi',
      'Nilai Terendah',
      'Atribut Terendah',
      'Rentang',
    ])
  );

  const sampleOverallStats = roles.map((role) => {
    const entries = results.spiderLabels.map((lbl) => ({
      lbl,
      val: results.spiderData[lbl]?.[role.idx] ?? 0,
    }));
    const sorted = [...entries].sort((a, b) => b.val - a.val);
    const avg = entries.length > 0 ? entries.reduce((acc, e) => acc + e.val, 0) / entries.length : 0;
    const hi = sorted[0] || { lbl: '-', val: 0 };
    const lo = sorted[sorted.length - 1] || { lbl: '-', val: 0 };
    return {
      role,
      avg,
      hi,
      lo,
      range: hi.val - lo.val,
    };
  });

  sampleOverallStats.forEach((st) => {
    const r = wsSpider.addRow([
      st.role.displayName,
      Number(st.avg.toFixed(3)),
      Number(st.hi.val.toFixed(2)),
      st.hi.lbl,
      Number(st.lo.val.toFixed(2)),
      st.lo.lbl,
      Number(st.range.toFixed(2)),
    ]);
    styleDataRow(r, [2, 3, 5, 7]);
    r.getCell(2).numFmt = '0.000';
    r.getCell(3).numFmt = '0.00';
    r.getCell(5).numFmt = '0.00';
    r.getCell(7).numFmt = '0.00';
  });

  wsSpider.addRow([]);
  wsSpider.addRow(['PEMBAHASAN SPIDER WEB CHART']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  const sortedOverall = [...sampleOverallStats].sort((a, b) => b.avg - a.avg);
  const topSt = sortedOverall[0];
  const lowSt = sortedOverall[sortedOverall.length - 1];
  const spiderNotes = [
    `Spider Web Chart memvisualisasikan profil sensoris dari ${k} sampel berdasarkan ${results.spiderLabels.length} atribut pada skala 1–${results.scale.points}. Semakin luas area poligon, semakin tinggi skor profil rata-rata panelis.`,
    topSt
      ? `SAMPEL TERTINGGI: ${topSt.role.displayName} — Rata-rata keseluruhan ${topSt.avg.toFixed(2)}; kekuatan utama: ${topSt.hi.lbl} (${topSt.hi.val.toFixed(2)}); area terendah: ${topSt.lo.lbl} (${topSt.lo.val.toFixed(2)}).`
      : '',
    lowSt && lowSt !== topSt
      ? `SAMPEL TERENDAH: ${lowSt.role.displayName} — Rata-rata keseluruhan ${lowSt.avg.toFixed(2)}; kekuatan utama: ${lowSt.hi.lbl} (${lowSt.hi.val.toFixed(2)}); area perbaikan utama: ${lowSt.lo.lbl} (${lowSt.lo.val.toFixed(2)}).`
      : '',
    topSt && lowSt && topSt !== lowSt
      ? `Selisih rata-rata keseluruhan antara sampel tertinggi dan terendah sebesar ${(topSt.avg - lowSt.avg).toFixed(2)} poin.`
      : '',
  ].filter(Boolean);
  spiderNotes.forEach((line) => {
    const r = wsSpider.addRow([line]);
    r.getCell(1).alignment = { wrapText: true, vertical: 'top' };
  });

  autoFitColumns(wsSpider, 14, 44);

  // ==================== TAB 3: ANOVA & DUNCAN (FULL STATISTICAL APPENDIX) ====================
  const wsStat = wb.addWorksheet(makeSafeSheetName('ANOVA & Duncan', usedSheetNames));
  wsStat.addRow([`LAMPIRAN STATISTIK — ANOVA & DUNCAN (${results.modelLabel})`]).font = {
    bold: true,
    size: 13,
    color: { argb: 'FF0F172A' },
  };
  wsStat.addRow([`${projectName || 'Proyek WebSPSS'} | Tanggal: ${displayDate} | Panelis: ${results.nPanelists}`]).font = {
    italic: true,
    size: 10,
    color: { argb: 'FF475569' },
  };
  wsStat.addRow([]);

  // 1. Descriptives SPSS with Total row
  wsStat.addRow(['1. Statistik Deskriptif (SPSS)']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  styleHeaderRow(
    wsStat.addRow([
      'Atribut',
      'Sampel',
      'N',
      'Mean',
      'Std. Deviation',
      'Std. Error',
      '95% CI Lower',
      '95% CI Upper',
      'Minimum',
      'Maximum',
    ])
  );

  activeVars.forEach((varKey, varIdx) => {
    const lbl = results.spiderLabels[varIdx] || results.variableDefs[varKey]?.label || varKey;
    const groupRows = results.descriptives.filter((d) => d.attrKey === varKey);
    groupRows.forEach((d) => {
      const r = wsStat.addRow([
        lbl,
        d.sampleName,
        d.n,
        Number(d.mean.toFixed(3)),
        Number(d.stdDev.toFixed(3)),
        Number(d.stdError.toFixed(3)),
        Number(d.ciLower.toFixed(2)),
        Number(d.ciUpper.toFixed(2)),
        d.min ?? '',
        d.max ?? '',
      ]);
      styleDataRow(r, [3, 4, 5, 6, 7, 8, 9, 10]);
      r.getCell(4).numFmt = '0.000';
      r.getCell(5).numFmt = '0.000';
      r.getCell(6).numFmt = '0.000';
      r.getCell(7).numFmt = '0.00';
      r.getCell(8).numFmt = '0.00';
    });

    const allVals: number[] = [];
    for (let si = 0; si < k; si++) {
      (sampleDataBySample[si] || []).forEach((pRow) => {
        const val = pRow[varKey];
        if (typeof val === 'number' && !Number.isNaN(val) && val > 0) allVals.push(val);
      });
    }
    const totN = allVals.length;
    const totMean = totN > 0 ? arithmeticMean(allVals) : 0;
    const totSD = stdDev(allVals);
    const totSE = totN > 0 ? totSD / Math.sqrt(totN) : 0;
    const totT = totN > 1 ? getTCritical(totN - 1, 0.05) : 0;
    const totCI = totT * totSE;

    const totRow = wsStat.addRow([
      lbl,
      'Total',
      totN,
      Number(totMean.toFixed(3)),
      Number(totSD.toFixed(3)),
      Number(totSE.toFixed(3)),
      Number((totMean - totCI).toFixed(2)),
      Number((totMean + totCI).toFixed(2)),
      totN > 0 ? Math.min(...allVals) : '',
      totN > 0 ? Math.max(...allVals) : '',
    ]);
    styleDataRow(totRow, [3, 4, 5, 6, 7, 8, 9, 10]);
    totRow.eachCell((cell) => {
      cell.fill = SUBHEADER_FILL;
      cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
    });
    totRow.getCell(4).numFmt = '0.000';
    totRow.getCell(5).numFmt = '0.000';
    totRow.getCell(6).numFmt = '0.000';
    totRow.getCell(7).numFmt = '0.00';
    totRow.getCell(8).numFmt = '0.00';
  });

  wsStat.addRow([]);

  // 2. ANOVA (3-row IBM SPSS table + Effect Size eta^2 & omega^2)
  wsStat.addRow(['2. Analysis of Variance (ANOVA)']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  styleHeaderRow(
    wsStat.addRow(['Atribut', 'Sumber', 'Sum of Squares', 'df', 'Mean Square', 'F', 'p-value', 'F crit', 'η² / ω²'])
  );

  results.spiderLabels.forEach((lbl) => {
    const a = results.anovaResults[lbl];
    if (!a) return;

    const rBetween = wsStat.addRow([
      lbl,
      'Between Groups',
      Number(a.ssSample.toFixed(3)),
      a.dfBetween,
      Number(a.msSample.toFixed(3)),
      Number.isFinite(a.F) ? Number(a.F.toFixed(3)) : '∞',
      Number(a.pValue.toFixed(4)),
      Number(a.fCrit.toFixed(3)),
      `η²=${a.effectSize.etaSquared.toFixed(3)} (${a.effectSize.interpretation}), ω²=${a.effectSize.omegaSquared.toFixed(3)}`,
    ]);
    styleDataRow(rBetween, [3, 4, 5, 6, 7, 8]);
    rBetween.getCell(3).numFmt = '0.000';
    rBetween.getCell(5).numFmt = '0.000';
    if (Number.isFinite(a.F)) rBetween.getCell(6).numFmt = '0.000';
    rBetween.getCell(7).numFmt = '0.0000';
    rBetween.getCell(8).numFmt = '0.000';
    if (a.sig) {
      rBetween.getCell(7).fill = PASS_FILL;
      rBetween.getCell(7).font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
    }

    if (a.isTwoWay && a.ssPanelis !== undefined && a.dfPanelis !== undefined && a.msPanelis !== undefined) {
      const rBlock = wsStat.addRow([
        lbl,
        'Panelis (Blok)',
        Number(a.ssPanelis.toFixed(3)),
        a.dfPanelis,
        Number(a.msPanelis.toFixed(3)),
        '',
        '',
        '',
        '',
      ]);
      styleDataRow(rBlock, [3, 4, 5]);
      rBlock.getCell(3).numFmt = '0.000';
      rBlock.getCell(5).numFmt = '0.000';
    }

    const rWithin = wsStat.addRow([
      lbl,
      'Within Groups',
      Number(a.ssError.toFixed(3)),
      a.dfError,
      Number(a.msError.toFixed(3)),
      '',
      '',
      '',
      '',
    ]);
    styleDataRow(rWithin, [3, 4, 5]);
    rWithin.getCell(3).numFmt = '0.000';
    rWithin.getCell(5).numFmt = '0.000';

    const rTotal = wsStat.addRow([
      lbl,
      'Total',
      Number(a.ssTotal.toFixed(3)),
      a.dfTotal,
      '',
      '',
      '',
      '',
      '',
    ]);
    styleDataRow(rTotal, [3, 4]);
    rTotal.getCell(3).numFmt = '0.000';
    rTotal.eachCell((cell) => {
      cell.fill = SUBHEADER_FILL;
    });
  });

  wsStat.addRow([]);

  // 3. Full Duncan Multiple Range Test (ALL attributes, descending Subset 1 = highest 'a' -> Subset m = lowest)
  wsStat.addRow(['3. Duncan Multiple Range Test (Post Hoc — Seluruh Atribut)']).font = {
    bold: true,
    size: 11,
    color: { argb: 'FF1E293B' },
  };
  results.spiderLabels.forEach((lbl) => {
    const a = results.anovaResults[lbl];
    if (!a) return;
    const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
    const subHeaders = subsets.map((_, idx) => `Subset ${idx + 1}`);

    wsStat.addRow([`Duncan_a — ${lbl}`]).font = { bold: true, size: 10, color: { argb: 'FF1D4ED8' } };
    styleHeaderRow(wsStat.addRow(['Nama Produk', 'N', 'Huruf Duncan', ...subHeaders, 'Keterangan']));

    const orderedDesc = results.sampleNames
      .map((sn, si) => ({
        name: sn,
        si,
        n: a.sampleNs[si] ?? results.nPanelists,
        mean: a.sampleMeans[si] ?? 0,
        group: a.duncanGroups[si] || 'a',
      }))
      .sort((x, y) => y.mean - x.mean);

    orderedDesc.forEach((item) => {
      const subCells = subsets.map((sub) => {
        const hit = sub.find((it) => it.index === item.si);
        return hit ? Number(item.mean.toFixed(2)) : '';
      });
      const diffNote = getDuncanDiffNote(item.si, item.group, results.sampleNames, a.duncanGroups);
      const r = wsStat.addRow([item.name, item.n, item.group, ...subCells, diffNote]);
      styleDataRow(r, [2, 3, ...subsets.map((_, idx) => idx + 4)]);
      for (let c = 4; c < 4 + subsets.length; c++) {
        if (typeof r.getCell(c).value === 'number') r.getCell(c).numFmt = '0.00';
      }
    });

    const sigCells = subsets.map((sub) => {
      const sigVal = computeDuncanSubsetSig(sub.map((x) => x.mean), a.msError, a.harmonicMeanN, a.dfError);
      return Number(sigVal.toFixed(3));
    });
    const sigRow = wsStat.addRow(['Sig.', '', '', ...sigCells, '']);
    styleDataRow(sigRow, subsets.map((_, idx) => idx + 4));
    sigRow.eachCell((cell, colNum) => {
      cell.fill = SUBHEADER_FILL;
      cell.font = { bold: true, italic: true, size: 9, color: { argb: 'FF334155' } };
      if (colNum >= 4 && colNum < 4 + subsets.length) cell.numFmt = '0.000';
    });
    wsStat.addRow([]);
  });

  autoFitColumns(wsStat, 12, 42);

  // ==================== TAB 4: UJI RANKING & KOMENTAR ====================
  const wsRank = wb.addWorksheet(makeSafeSheetName('Uji Ranking & Komentar', usedSheetNames));
  wsRank.addRow(['UJI RANKING PREFERENSI & KOMENTAR PANELIS']).font = {
    bold: true,
    size: 13,
    color: { argb: 'FF0F172A' },
  };
  wsRank.addRow([`${projectName || 'Proyek WebSPSS'} | Tanggal: ${displayDate} | Panelis Valid: ${results.preference.totalValidPanelists}`]).font = {
    italic: true,
    size: 10,
    color: { argb: 'FF475569' },
  };
  wsRank.addRow([]);

  wsRank.addRow(['1. Rekapitulasi Ranking (Borda Count)']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  const rankCountHeaders = Array.from({ length: k }, (_, i) => `Ranking ${i + 1}`);
  styleHeaderRow(
    wsRank.addRow(['Rank', 'Kode Sampel', ...rankCountHeaders, 'Total Poin', 'Rata-rata Poin', 'Persentase Poin'])
  );

  if (results.preference.hasData && results.preference.ranking.length > 0) {
    results.preference.ranking.forEach((item, idx) => {
      const role = roles[item.idx];
      const r = wsRank.addRow([
        item.rank,
        role ? role.displayName : item.name,
        ...item.rankCounts,
        item.score,
        Number(item.average.toFixed(2)),
        `${item.percentage.toFixed(1)}%`,
      ]);
      styleDataRow(r, [1, ...Array.from({ length: k + 3 }, (_, i) => i + 3)]);
      r.getCell(k + 4).numFmt = '0.00';
      if (idx === 0) {
        r.eachCell((cell) => {
          cell.fill = PASS_FILL;
          cell.font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
        });
      }
    });
  } else {
    wsRank.addRow(['-', 'Belum ada data urutan ranking pada kolom PREFERENSI.']);
  }

  const bordaNote = Array.from({ length: k }, (_, i) => `Ranking ${i + 1} = ${k - i} poin`).join('; ');
  wsRank.addRow([`Catatan bobot Borda: ${bordaNote}.`]).font = { italic: true, size: 9, color: { argb: 'FF475569' } };
  wsRank.addRow([]);

  wsRank.addRow(['2. Data Urutan & Komentar Panelis']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  const urutanHeaders = Array.from({ length: k }, (_, i) => `Urutan ${i + 1}`);
  styleHeaderRow(wsRank.addRow(['No', ...urutanHeaders, 'Komentar Panelis']));

  if (results.preference.panelistRows.length > 0) {
    results.preference.panelistRows.forEach((pr) => {
      const r = wsRank.addRow([pr.no, ...pr.ranks, pr.comment]);
      styleDataRow(r, [1, ...Array.from({ length: k }, (_, i) => i + 2)]);
    });
  } else {
    wsRank.addRow(['-', ...Array.from({ length: k }, () => '-'), 'Belum ada data urutan ranking pada kolom PREFERENSI.']);
  }

  wsRank.addRow([]);
  wsRank.addRow(['3. Kesimpulan Uji Ranking']).font = { bold: true, size: 11, color: { argb: 'FF0F172A' } };
  if (results.preference.hasData) {
    results.preference.ranking.forEach((item, idx) => {
      const role = roles[item.idx];
      const rankLabel = idx === 0 ? 'paling disukai (peringkat #1)' : `berada pada peringkat #${item.rank}`;
      const r = wsRank.addRow([
        `${idx + 1}. ${role ? role.displayName : item.name} ${rankLabel} dengan skor total ${item.score} poin (rata-rata ${item.average.toFixed(2)}; ${item.percentage.toFixed(1)}%, memperoleh ${item.rankCounts[0] ?? 0} pilihan Ranking 1 dari ${results.preference.totalValidPanelists} panelis).`,
      ]);
      r.getCell(1).alignment = { wrapText: true, vertical: 'top' };
    });
  } else {
    wsRank.addRow(['Belum ada data preferensi yang terisi untuk dihitung skor Borda.']);
  }

  autoFitColumns(wsRank, 12, 48);

  // ==================== TAB 5: DATA PANELIS (RAW SCORES + SCALE DICTIONARY + LIVE FORMULAS) ====================
  const wsData = wb.addWorksheet(makeSafeSheetName('Data Panelis', usedSheetNames));
  wsData.addRow([`DATA MENTAH PANELIS & KAMUS SKALA — ${(projectName || 'PROYEK WEBSPSS').toUpperCase()}`]).font = {
    bold: true,
    size: 13,
    color: { argb: 'FF0F172A' },
  };
  wsData.addRow([`Tanggal: ${displayDate} | Jumlah Panelis: ${results.nPanelists} | Mode: ${modeLabel} (Skala 1–${results.scale.points})`]).font = {
    italic: true,
    size: 10,
    color: { argb: 'FF475569' },
  };
  wsData.addRow([]);

  // Kamus Skala Skor Atribut (1-5)
  wsData.addRow(['Kamus Skala Skor Atribut (1–5)']).font = { bold: true, size: 11, color: { argb: 'FF1E293B' } };
  styleHeaderRow(wsData.addRow(['Atribut', '1', '2', '3', '4', '5']));
  const defaultScaleLabels = results.scale.labels.map((lbl) => lbl.replace(/^\d+\s*[-–:]\s*/, '').trim());
  activeVars.forEach((varKey) => {
    const def = results.variableDefs[varKey];
    const labels5 =
      def?.scaleLabels && def.scaleLabels.length >= 5
        ? def.scaleLabels.slice(0, 5)
        : defaultScaleLabels;
    const r = wsData.addRow([def?.label || varKey, ...labels5]);
    styleDataRow(r, []);
  });

  wsData.addRow([]);

  // Stacked per-sample raw panelist tables with live =AVERAGE(...) and live T2B =COUNTIF(...)/COUNT(...)
  const attrLabels = activeVars.map((v) => results.variableDefs[v]?.label || v);
  const centerAllDataCols = Array.from({ length: activeVars.length + 1 }, (_, idx) => idx + 1);

  for (let si = 0; si < k; si++) {
    const role = roles[si];
    const commentColKey = si === 0 ? 'KOMENTAR' : `KOMENTAR${si + 1}`;
    const sampleHeading = wsData.addRow([`${si + 1}. Data Skor Panelis — ${role.displayName}`]);
    sampleHeading.font = { bold: true, size: 11, color: { argb: 'FF1D4ED8' } };
    styleHeaderRow(wsData.addRow(['Panelis', ...attrLabels, 'Komentar']));

    const firstDataRowNum = wsData.rowCount + 1;
    const sRows = sampleDataBySample[si] || [];

    sRows.forEach((pRow, pIdx) => {
      const vals = activeVars.map((v) => {
        const num = pRow[v];
        return typeof num === 'number' && num > 0 ? num : '';
      });
      const commentTxt = String(dataRows[pIdx]?.[commentColKey] ?? '').trim();
      const r = wsData.addRow([pIdx + 1, ...vals, commentTxt]);
      styleDataRow(r, centerAllDataCols);
    });

    const lastDataRowNum = wsData.rowCount;

    // RATA - RATA row with live =AVERAGE(...)
    const avgRowValues: (string | ExcelJS.CellFormulaValue)[] = ['RATA - RATA'];
    const t2bRowValues: (string | ExcelJS.CellFormulaValue)[] = [`T2B (% Skor ≥ ${results.scale.threshold})`];

    activeVars.forEach((v, attrIdx) => {
      const colLetter = colIndexToExcelLetter(attrIdx + 2);
      const lbl = results.variableDefs[v]?.label || v;
      const meanVal = results.spiderData[lbl]?.[si] ?? 0;
      const npctItem = results.hedonikNPct[lbl]?.[si];
      const t2bRatio = npctItem ? npctItem.pct / 100 : 0;

      if (lastDataRowNum >= firstDataRowNum) {
        avgRowValues.push({
          formula: `AVERAGE(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum})`,
          result: Number(meanVal.toFixed(2)),
        });
        t2bRowValues.push({
          formula: `IF(COUNT(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum})>0,COUNTIF(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum},">=${results.scale.threshold}")/COUNT(${colLetter}${firstDataRowNum}:${colLetter}${lastDataRowNum}),0)`,
          result: Number(t2bRatio.toFixed(4)),
        });
      } else {
        avgRowValues.push(Number(meanVal.toFixed(2)) as unknown as string);
        t2bRowValues.push(Number(t2bRatio.toFixed(4)) as unknown as string);
      }
    });

    // Empty trailing cell under Komentar column (outside AVERAGE / COUNTIF range!)
    avgRowValues.push('');
    t2bRowValues.push('');

    const avgRow = wsData.addRow(avgRowValues);
    styleDataRow(avgRow, centerAllDataCols);
    avgRow.eachCell((cell, colNumber) => {
      cell.fill = SUBHEADER_FILL;
      cell.font = { bold: true, size: 10, color: { argb: 'FF0F172A' } };
      if (colNumber >= 2 && colNumber <= activeVars.length + 1) cell.numFmt = '0.00';
    });

    const t2bRow = wsData.addRow(t2bRowValues);
    styleDataRow(t2bRow, centerAllDataCols);
    t2bRow.eachCell((cell, colNumber) => {
      cell.fill = PASS_FILL;
      cell.font = { bold: true, size: 10, color: { argb: 'FF065F46' } };
      if (colNumber >= 2 && colNumber <= activeVars.length + 1) cell.numFmt = '0.0%';
    });

    wsData.addRow([]);
  }

  autoFitColumns(wsData, 12, 34);
  return wb;
}

/**
 * Downloads the default 5-sheet R&D Summary Report Excel workbook (or 2-sheet QC Summary for 1 sample).
 */
export async function downloadSummaryExcel(
  results: AnalysisResults,
  dataRows: DataRow[],
  projectName: string,
  fileName: string,
  panelDate?: string
): Promise<void> {
  const wb = buildSummaryWorkbook(results, dataRows, projectName, panelDate);
  const buffer = await wb.xlsx.writeBuffer();
  triggerBlobDownload(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    sanitizeFilename(fileName, '.xlsx')
  );
}

/**
 * Neutralizes spreadsheet formula injection (CSV injection) while preserving valid signed numbers.
 */
export function sanitizeCsvCell(val: string | number | undefined): string {
  const raw = String(val ?? '');
  if (raw.length === 0) return '';
  const isSignedNumber = /^[+-]\d+(\.\d+)?$/.test(raw.trim());
  const safe = /^[=+\-@\t\r]/.test(raw) && !isSignedNumber ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/**
 * Builds an RFC-4180 CSV string with formula-injection neutralization.
 */
export function buildCsvString(dataRows: DataRow[], dataColumns: string[]): string {
  const lines = [
    dataColumns.map(sanitizeCsvCell).join(','),
    ...dataRows.map((r) => dataColumns.map((c) => sanitizeCsvCell(r[c])).join(',')),
  ];
  return lines.join('\r\n');
}

/**
 * Exports Data Editor table to RFC-4180 CSV.
 */
export function downloadCSV(
  dataRows: DataRow[],
  dataColumns: string[],
  mode: TestMode,
  fileName?: string
): void {
  const csv = buildCsvString(dataRows, dataColumns);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  triggerBlobDownload(blob, sanitizeFilename(fileName || `WebSPSS_Data_${mode}`, '.csv'));
}

/**
 * Exports full project JSON snapshot for Save/Load Project.
 */
export function exportProjectJSON(snapshot: ProjectSnapshot, fileName?: string): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  triggerBlobDownload(blob, sanitizeFilename(fileName || snapshot.projectName || 'WebSPSS_Project', '.json'));
}
