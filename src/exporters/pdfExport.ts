import type { AnalysisResults } from '../types';
import { buildStructuredConclusion, formatPValue, formatStat, getPrimarySigInfo } from '../reports/narrativeEngine';
import { renderSpiderChartToDataUrl } from '../utils/spiderChart';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Prints a clean clinical PDF report using a hidden iframe (never window.open / popup blocked!).
 */
function printHtmlInHiddenIframe(htmlDoc: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(htmlDoc);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 1500);
  }, 350);
}

const PRINT_STYLES = `
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.5; margin: 0; }
    h1 { font-size: 16px; margin: 0 0 4px 0; color: #0f172a; }
    h2 { font-size: 12px; margin: 16px 0 6px 0; padding-bottom: 4px; border-bottom: 1px solid #cbd5e1; color: #1e293b; page-break-after: avoid; }
    .meta { font-size: 10px; color: #475569; margin-bottom: 12px; }
    .headline { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 10px 12px; font-weight: 600; margin-bottom: 12px; }
    table { width: 100%; border-collapse: collapse; margin: 8px 0 12px 0; font-size: 9.5px; font-variant-numeric: tabular-nums; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 6px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; color: #0f172a; }
    .num { text-align: right; font-family: 'JetBrains Mono', monospace; }
    .center { text-align: center; }
    .pass { color: #065f46; font-weight: 700; }
    .fail { color: #991b1b; font-weight: 700; }
    .chart-box { text-align: center; margin: 12px 0; page-break-inside: avoid; }
    .chart-box img { max-width: 100%; max-height: 310px; border: 1px solid #e2e8f0; border-radius: 6px; }
    ul, ol { margin: 4px 0 10px 18px; padding: 0; }
    li { margin-bottom: 4px; }
    .avoid-break { page-break-inside: avoid; }
  </style>
`;

export function exportReportPDF(
  results: AnalysisResults,
  projectName: string,
  variant: 'full' | 'summary'
): void {
  const conc = buildStructuredConclusion(results);
  const chartUrl = renderSpiderChartToDataUrl(results, 720, 420);
  const title =
    variant === 'summary'
      ? `Executive Summary — ${projectName || 'WebSPSS'}`
      : `Laporan Analisis Statistik — ${projectName || 'WebSPSS'}`;

  let tablesHtml = '';

  if (results.isQC && results.qcResults) {
    const qcTargetOn = results.targetEnabled;
    tablesHtml += qcTargetOn
      ? `
      <h2>Evaluasi Quality Control 1 Sampel (${escapeHtml(results.sampleNames[0] || 'Sampel A')} vs Target ${(results.qcTargetVal ?? 4).toFixed(2)})</h2>
      <table>
        <thead>
          <tr>
            <th>Atribut</th>
            <th class="center">N</th>
            <th class="num">Mean ± SD</th>
            <th class="num">95% CI</th>
            <th class="num">Deviasi</th>
            <th class="num">t-Stat</th>
            <th class="num">p-Value</th>
            <th class="num">T2B (≥4)</th>
            <th class="center">Status</th>
          </tr>
        </thead>
        <tbody>
          ${results.qcResults
            .map(
              (r) => `
            <tr>
              <td>${escapeHtml(r.attrLabel)}</td>
              <td class="center">${r.n}</td>
              <td class="num">${r.mean.toFixed(2)} ± ${r.stdDev.toFixed(2)}</td>
              <td class="num">[${r.ciLower.toFixed(2)}, ${r.ciUpper.toFixed(2)}]</td>
              <td class="num">${r.deviation >= 0 ? '+' : ''}${r.deviation.toFixed(2)}</td>
              <td class="num">${formatStat(r.tStat, 2)}</td>
              <td class="num">${formatPValue(r.pValue)}</td>
              <td class="num">${r.t2bPct.toFixed(1)}%</td>
              <td class="center ${r.passedTarget ? 'pass' : 'fail'}">${r.passedTarget ? 'LOLOS' : 'DI BAWAH'}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `
      : `
      <h2>Profil Sensori 1 Sampel — ${escapeHtml(results.sampleNames[0] || 'Sampel A')} (Tanpa Target)</h2>
      <table>
        <thead>
          <tr>
            <th>Atribut</th>
            <th class="center">N</th>
            <th class="num">Mean ± SD</th>
            <th class="num">95% CI</th>
            <th class="num">T2B (≥4)</th>
          </tr>
        </thead>
        <tbody>
          ${results.qcResults
            .map(
              (r) => `
            <tr>
              <td>${escapeHtml(r.attrLabel)}</td>
              <td class="center">${r.n}</td>
              <td class="num">${r.mean.toFixed(2)} ± ${r.stdDev.toFixed(2)}</td>
              <td class="num">[${r.ciLower.toFixed(2)}, ${r.ciUpper.toFixed(2)}]</td>
              <td class="num">${r.t2bPct.toFixed(1)}%</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    `;
  } else {
    // Significance & Means table (always synced with Friedman fallback!)
    tablesHtml += `
      <h2>Ringkasan Mean & Signifikansi (${results.useFriedmanFallback ? 'Friedman Fallback' : escapeHtml(results.modelLabel)})</h2>
      <table>
        <thead>
          <tr>
            <th>Atribut</th>
            ${results.sampleNames.map((sn) => `<th class="num">${escapeHtml(sn)}</th>`).join('')}
            <th class="center">Uji</th>
            <th class="num">Stat</th>
            <th class="num">p-Value</th>
            <th class="center">Status</th>
          </tr>
        </thead>
        <tbody>
          ${results.spiderLabels
            .map((lbl) => {
              const info = getPrimarySigInfo(results, lbl);
              const anova = results.anovaResults[lbl];
              return `
              <tr>
                <td>${escapeHtml(lbl)}</td>
                ${results.sampleNames
                  .map((_, si) => {
                    const m = results.spiderData[lbl]?.[si] ?? 0;
                    const grp = !results.useFriedmanFallback && anova ? `<sup>${escapeHtml(anova.duncanGroups[si] ?? '')}</sup>` : '';
                    return `<td class="num">${m.toFixed(2)}${grp}</td>`;
                  })
                  .join('')}
                <td class="center">${escapeHtml(info.method)}</td>
                <td class="num">${escapeHtml(info.statLabel)}=${escapeHtml(info.statVal)}</td>
                <td class="num">${escapeHtml(formatPValue(info.pValue))}</td>
                <td class="center ${info.isSig ? 'pass' : ''}">${info.isSig ? 'Signifikan' : 'Tdk Sig.'}</td>
              </tr>
            `;
            })
            .join('')}
        </tbody>
      </table>
    `;

    // Target Evaluation Table (multi-baseline safe)
    if (!results.targetEvaluation.error && results.targetEvaluation.details.length > 0) {
      tablesHtml += `
        <h2>Evaluasi Target (${escapeHtml(results.targetRawInput)}) — ${results.targetEvaluation.passCount}/${results.targetEvaluation.total} Lolos</h2>
        <table>
          <thead>
            <tr>
              <th>Atribut</th>
              ${results.targetEvaluation.baseIndices.map((i) => `<th class="num">Base: ${escapeHtml(results.sampleNames[i])}</th>`).join('')}
              <th class="num">Mean Base</th>
              ${results.targetEvaluation.treatIndices.map((i) => `<th class="num">Treat: ${escapeHtml(results.sampleNames[i])}</th>`).join('')}
              <th class="center">Status</th>
            </tr>
          </thead>
          <tbody>
            ${results.targetEvaluation.details
              .map(
                (d) => `
              <tr>
                <td>${escapeHtml(d.attrLabel)}</td>
                ${d.baseMeans.map((b) => `<td class="num">${b.mean.toFixed(2)}</td>`).join('')}
                <td class="num"><strong>${d.avgBaseMean.toFixed(2)}</strong></td>
                ${d.treatMeans.map((t) => `<td class="num ${t.pass ? 'pass' : 'fail'}">${t.mean.toFixed(2)}</td>`).join('')}
                <td class="center ${d.pass ? 'pass' : 'fail'}">${d.pass ? 'MEMENUHI' : 'BELUM'}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    // Preference & Drivers
    if (results.preference.hasData) {
      tablesHtml += `
        <div class="avoid-break">
          <h2>Ranking Preferensi Panelis (Borda Count, n = ${results.preference.totalValidPanelists})</h2>
          <table>
            <thead><tr><th class="center">Rank</th><th>Sampel</th><th class="num">Skor</th><th class="num">Rata-rata</th><th class="num">Persentase</th></tr></thead>
            <tbody>
              ${results.preference.ranking
                .map(
                  (r) => `
                <tr>
                  <td class="center">#${r.rank}</td>
                  <td>${escapeHtml(r.name)}</td>
                  <td class="num">${r.score}</td>
                  <td class="num">${r.average.toFixed(2)}</td>
                  <td class="num">${r.percentage.toFixed(1)}%</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    if (variant === 'full' && results.analysisMode === 'hedonik' && results.driversOfLiking.length > 0) {
      tablesHtml += `
        <div class="avoid-break">
          <h2>Driver of Liking (Somers' d terhadap ${escapeHtml(results.overallLabel)})</h2>
          <table>
            <thead><tr><th class="center">Rank</th><th>Atribut</th><th class="num">Somers' d</th><th class="num">Approx. Sig (p)</th></tr></thead>
            <tbody>
              ${results.driversOfLiking
                .map(
                  (d, i) => `
                <tr>
                  <td class="center">#${i + 1}</td>
                  <td>${escapeHtml(d.attrLabel)}</td>
                  <td class="num">${d.val.toFixed(3)}</td>
                  <td class="num">${formatPValue(d.pValue)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
    }
  }

  const safeChartUrl = chartUrl && chartUrl.startsWith('data:image/png;base64,') ? chartUrl : '';
  const htmlDoc = `<!DOCTYPE html>
  <html lang="id">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
    ${PRINT_STYLES}
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <div class="meta">Waktu: ${escapeHtml(results.timestamp)} &bull; Panelis: ${results.nPanelists} &bull; Mode: ${results.analysisMode === 'hedonik' ? 'Uji Hedonik (1-5)' : 'Uji Deskriptif (1-5)'}</div>
    <div class="headline">${escapeHtml(conc.headline)}</div>
    ${safeChartUrl ? `<div class="chart-box"><img src="${safeChartUrl}" alt="Profil Sensorik" /></div>` : ''}
    ${tablesHtml}
    <div class="avoid-break">
      <h2>Kesimpulan & Rekomendasi</h2>
      ${conc.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
      ${conc.sections
        .map(
          (sec) => `
        <p><strong>${escapeHtml(sec.heading)}</strong></p>
        <ul>${sec.items.map((it) => `<li>${escapeHtml(it)}</li>`).join('')}</ul>
      `
        )
        .join('')}
      <p><strong>Rekomendasi Tindakan</strong></p>
      <ol>${conc.recommendations.map((rec) => `<li>${escapeHtml(rec)}</li>`).join('')}</ol>
    </div>
  </body>
  </html>`;

  printHtmlInHiddenIframe(htmlDoc);
}
