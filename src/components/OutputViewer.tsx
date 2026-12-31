import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart2,
  ChevronDown,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
  Trash2,
} from 'lucide-react';
import type { AnalysisResults } from '../types';
import {
  buildStructuredConclusion,
  formatPValue,
  formatStat,
  getPrimarySigInfo,
} from '../reports/narrativeEngine';
import { computeDuncanSubsetSig, convertDuncanToSubset } from '../stats/statistics';
import { SpiderChartCanvas } from './SpiderChartCanvas';

interface OutputViewerProps {
  projectName?: string;
  results: AnalysisResults | null;
  isDark: boolean;
  isFullWidth?: boolean;
  onGoToSummary?: () => void;
  onPrint: () => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onExportExcel: () => void;
  onClearOutput: () => void;
}

export const StatusBadge: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  label: string;
}> = ({ tone, label }) => {
  const styles =
    tone === 'success'
      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
      : tone === 'warning'
        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
        : tone === 'danger'
          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200/80 dark:border-rose-800/60'
          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 border-slate-200/80 dark:border-slate-700/70';

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border whitespace-nowrap ${styles}`}
    >
      {label}
    </span>
  );
};

const CollapsibleCard: React.FC<{
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 bg-white dark:bg-[#0f1625] hover:bg-slate-50/80 dark:hover:bg-slate-800/40 text-left cursor-pointer border-b border-slate-100 dark:border-slate-800/90 transition-colors"
      >
        <div className="min-w-0">
          <div className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {subtitle}
            </div>
          )}
        </div>
        <div className="w-6 h-6 rounded-md bg-slate-100/80 dark:bg-slate-800/80 flex items-center justify-center shrink-0">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
          )}
        </div>
      </button>
      {open && <div className="p-4">{children}</div>}
    </div>
  );
};

export const OutputViewer: React.FC<OutputViewerProps> = ({
  projectName,
  results,
  isDark,
  isFullWidth = false,
  onGoToSummary,
  onPrint,
  onExportCSV,
  onExportPDF,
  onExportExcel,
  onClearOutput,
}) => {
  const conclusion = results ? buildStructuredConclusion(results) : null;
  const displayTitle = projectName?.trim() || 'Evaluasi Sensorik R&D';

  return (
    <section className="flex flex-col bg-[#f3f5f9] dark:bg-[#080c14] h-full min-h-0 overflow-hidden">
      {/* Clean Contextual Action Bar — Refined Dark Slate Strip */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-gradient-to-r from-[#131e33] via-[#172540] to-[#131e33] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm font-bold tracking-tight text-white whitespace-nowrap">
            Output Statistik
          </h2>
          {results && (
            <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-white/10 text-blue-200 border border-white/10">
              {results.isQC
                ? 'QC 1-Sampel'
                : results.useFriedmanFallback
                  ? 'Friedman Fallback'
                  : results.isGold
                    ? 'IBM SPSS Profesional'
                    : 'Analisis Lengkap'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isFullWidth && results && onGoToSummary && (
            <button
              type="button"
              onClick={onGoToSummary}
              className="h-8 px-3 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 shadow-2xs cursor-pointer flex items-center gap-1.5 whitespace-nowrap mr-0.5 transition-colors"
            >
              <span>Executive Summary</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onPrint}
            disabled={!results}
            title="Cetak laporan"
            className="h-8 px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-white/[0.15] disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden sm:inline">Print</span>
          </button>
          <button
            type="button"
            onClick={onExportCSV}
            title="Export Data Editor ke CSV"
            className="h-8 px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-white/[0.15] cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-300" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={onExportPDF}
            disabled={!results}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-white/[0.08] border border-white/10 text-rose-200 hover:bg-rose-500/20 hover:border-rose-400/30 disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            disabled={!results}
            className="h-8 px-3 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 shadow-2xs disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={onClearOutput}
            disabled={!results}
            title="Bersihkan Output"
            className="h-8 w-8 rounded-lg border border-white/10 bg-white/[0.08] text-slate-300 hover:text-rose-200 hover:bg-rose-500/20 disabled:opacity-35 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Output Content */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 pb-16">
        <div className={isFullWidth ? 'max-w-6xl mx-auto w-full space-y-4' : 'space-y-3.5'}>
          {!results ? (
            <div className="min-h-[300px] flex flex-col items-center justify-center text-center p-8 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                <BarChart2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Belum Ada Output Statistik
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
                Klik <strong className="text-blue-600 dark:text-blue-400">Analisis Profesional</strong> atau{' '}
                <strong className="text-slate-700 dark:text-slate-200">Analisis Lengkap</strong> pada panel kiri untuk menjalankan uji statistik selaras IBM SPSS.
              </p>
            </div>
          ) : results.isQC && results.qcResults ? (
            /* ========== 1-SAMPLE REPORT (QC WITH TARGET OR PURE DESCRIPTIVE) ========== */
            <>
              {/* Executive Dark Slate Header Card */}
              <div className="rounded-xl bg-gradient-to-br from-slate-900 via-[#132038] to-slate-900 text-white p-5 shadow-md border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-blue-300/90">
                      {results.targetEnabled
                        ? 'Laporan Quality Control 1-Sampel · One-Sample t-Test'
                        : 'Laporan Profil Sensori 1-Sampel · Statistik Deskriptif'}
                    </div>
                    <h3 className="text-lg font-bold tracking-tight text-white truncate">
                      {displayTitle} — {results.sampleNames[0]}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-300">
                    {results.targetEnabled && results.qcTargetVal !== undefined ? (
                      <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                        Target ≥ {results.qcTargetVal.toFixed(2)}
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                        Tanpa Target
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                      n = {results.nPanelists} Panelis
                    </span>
                  </div>
                </div>
                {conclusion && (
                  <div className="rounded-lg bg-white/[0.07] border border-white/10 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed">
                    {conclusion.headline}
                  </div>
                )}
              </div>

              <CollapsibleCard
                title={
                  results.targetEnabled
                    ? '1. Evaluasi Atribut & One-Sample t-Test vs Target QC'
                    : '1. Statistik Deskriptif & Top-2-Box (T2B) per Atribut'
                }
                subtitle={`Skala 1–${results.scale.points} (${results.scale.label})${results.targetEnabled ? ' · α = 0,05' : ''}`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-sans">
                        <th className="py-2.5 px-3 text-left">Atribut</th>
                        <th className="py-2.5 px-3 text-right">N</th>
                        <th className="py-2.5 px-3 text-right">Mean ± SD</th>
                        <th className="py-2.5 px-3 text-right">95% CI</th>
                        {results.targetEnabled && (
                          <>
                            <th className="py-2.5 px-3 text-right">Deviasi</th>
                            <th className="py-2.5 px-3 text-right">t-Stat</th>
                            <th className="py-2.5 px-3 text-right">p-Value</th>
                          </>
                        )}
                        <th className="py-2.5 px-3 text-right">T2B (≥4)</th>
                        {results.targetEnabled && <th className="py-2.5 px-3 text-center">Status</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {results.qcResults.map((row) => (
                        <tr key={row.attrKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
                          <td className="py-2.5 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {row.attrLabel}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap text-slate-600 dark:text-slate-300">
                            {row.n}
                          </td>
                          <td className="py-2.5 px-3 text-right whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                            {row.mean.toFixed(2)} ± {row.stdDev.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            [{row.ciLower.toFixed(2)}, {row.ciUpper.toFixed(2)}]
                          </td>
                          {results.targetEnabled && (
                            <>
                              <td
                                className={`py-2.5 px-3 text-right font-semibold whitespace-nowrap ${
                                  row.deviation >= 0
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {row.deviation >= 0 ? '+' : ''}
                                {row.deviation.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {formatStat(row.tStat, 2)}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {formatPValue(row.pValue)}
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">{row.t2bPct.toFixed(1)}%</td>
                          {results.targetEnabled && (
                            <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                              <StatusBadge
                                tone={row.passedTarget ? 'success' : 'danger'}
                                label={row.passedTarget ? 'Lolos' : 'Di Bawah'}
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleCard>

              <CollapsibleCard
                title={
                  results.targetEnabled
                    ? '2. Profil Sensorik Aktual vs Target QC'
                    : '2. Profil Sensorik (Spider Plot)'
                }
              >
                <SpiderChartCanvas results={results} isDark={isDark} />
              </CollapsibleCard>

              {conclusion && (
                <CollapsibleCard
                  title={
                    results.targetEnabled
                      ? '3. Kesimpulan & Rekomendasi CAPA'
                      : '3. Kesimpulan & Rekomendasi Profil Sensori'
                  }
                >
                  <ConclusionBlock conclusion={conclusion} />
                </CollapsibleCard>
              )}
            </>
          ) : (
            /* ========== MULTI-SAMPLE (2-5) REPORT ========== */
            <>
              {/* Executive Dark Slate Header Card */}
              <div className="rounded-xl bg-gradient-to-br from-slate-900 via-[#132038] to-slate-900 text-white p-5 shadow-md border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-blue-300/90">
                      {results.isGold
                        ? 'Analisis Statistik Profesional · IBM SPSS Aligned'
                        : 'Analisis Statistik Lengkap'}
                    </div>
                    <h3 className="text-lg font-bold tracking-tight text-white truncate">
                      {displayTitle}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-300">
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                      n = {results.nPanelists}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                      k = {results.numSamples} Sampel
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10 hidden sm:inline">
                      {results.timestamp}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
                  <span>Acuan Signifikansi Utama:</span>
                  <span className="font-semibold text-white">
                    {results.useFriedmanFallback
                      ? 'Friedman Test (Global Auto-Fallback Non-Parametrik)'
                      : results.modelLabel}
                  </span>
                  {!results.isBalanced && (
                    <span className="text-amber-300">
                      ({results.incompletePanelists} panelis tidak lengkap → One-Way ANOVA)
                    </span>
                  )}
                </div>

                {conclusion && (
                  <div className="rounded-lg bg-white/[0.07] border border-white/10 px-3.5 py-2.5 text-xs text-slate-100 leading-relaxed">
                    {conclusion.headline}
                  </div>
                )}
              </div>

              {/* 1. Uji Asumsi (Gold) */}
              {results.isGold && Object.keys(results.normalityResults).length > 0 && (() => {
                const allAssumptionsPassed = results.spiderLabels.every((lbl) => {
                  const swList = results.normalityResults[lbl] || [];
                  const lev = results.leveneResults[lbl];
                  return swList.every((s) => s.isNormal) && (lev?.isHomogeneous ?? true);
                });
                return (
                <CollapsibleCard
                  title="1. Uji Asumsi Parametrik (Shapiro-Wilk Royston AS R94 & Levene)"
                  subtitle={
                    results.useFriedmanFallback
                      ? 'Asumsi tidak terpenuhi secara global — sistem beralih ke Friedman sebagai acuan utama'
                      : !allAssumptionsPassed
                        ? 'Sebagian/seluruh atribut tidak memenuhi asumsi normalitas atau homogenitas (p ≤ 0,05) — ANOVA + Duncan tetap digunakan sesuai metode terpilih (lihat Friedman sebagai pembanding)'
                        : 'Seluruh atribut memenuhi asumsi normalitas & homogenitas (p > 0,05)'
                  }
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-sans">
                          <th className="py-2.5 px-3 text-left">Atribut</th>
                          {results.sampleNames.map((sn, idx) => (
                            <th key={`${sn}-${idx}`} className="py-2.5 px-3 text-right whitespace-nowrap">
                              SW {sn} (p)
                            </th>
                          ))}
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Levene F</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">Levene p</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {results.spiderLabels.map((lbl) => {
                          const swList = results.normalityResults[lbl] || [];
                          const lev = results.leveneResults[lbl];
                          const ok = swList.every((s) => s.isNormal) && (lev?.isHomogeneous ?? true);
                          return (
                            <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
                              <td className="py-2.5 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {lbl}
                              </td>
                              {swList.map((sw, swIdx) => (
                                <td
                                  key={`${sw.sample}-${swIdx}`}
                                  className={`py-2.5 px-3 text-right whitespace-nowrap ${
                                    sw.isNormal
                                      ? 'text-slate-700 dark:text-slate-300'
                                      : 'text-amber-700 dark:text-amber-400 font-semibold'
                                  }`}
                                  title={`W = ${sw.W}, n = ${sw.n}`}
                                >
                                  {formatPValue(sw.pValue)}
                                </td>
                              ))}
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {lev ? formatStat(lev.F, 2) : '-'}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right whitespace-nowrap ${
                                  lev?.isHomogeneous
                                    ? 'text-slate-700 dark:text-slate-300'
                                    : 'text-amber-700 dark:text-amber-400 font-semibold'
                                }`}
                              >
                                {lev ? formatPValue(lev.pValue) : '-'}
                              </td>
                              <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                                <StatusBadge
                                  tone={ok ? 'success' : 'warning'}
                                  label={ok ? 'Parametrik' : 'Non-Parametrik'}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CollapsibleCard>
                );
              })()}

              {/* 2. Ringkasan Mean, Signifikansi & Duncan */}
              <CollapsibleCard
                title="2. Ringkasan Mean, Uji Signifikansi & Notasi Duncan (α = 0,05)"
                subtitle={
                  results.useFriedmanFallback
                    ? 'Signifikansi utama menggunakan Friedman Exact p-Value (ANOVA & Duncan ditampilkan sebagai referensi komparatif)'
                    : 'Huruf superskrip yang berbeda menunjukkan perbedaan signifikan berdasarkan Duncan MRT'
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-sans">
                        <th className="py-2.5 px-3 text-left">Atribut</th>
                        {results.sampleNames.map((sn, idx) => (
                          <th key={`${sn}-${idx}`} className="py-2.5 px-3 text-right whitespace-nowrap">
                            {sn}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-right whitespace-nowrap normal-case">
                          {results.useFriedmanFallback ? 'χ² (FRIEDMAN)' : 'F (ANOVA)'}
                        </th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">p-Value</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap normal-case">η²</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {results.spiderLabels.map((lbl) => {
                        const anova = results.anovaResults[lbl];
                        const sigInfo = getPrimarySigInfo(results, lbl);
                        return (
                          <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35 transition-colors">
                            <td className="py-2.5 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {lbl}
                            </td>
                            {results.sampleNames.map((_, si) => (
                              <td key={si} className="py-2.5 px-3 text-right whitespace-nowrap text-slate-800 dark:text-slate-200">
                                {(results.spiderData[lbl]?.[si] ?? 0).toFixed(2)}
                                {anova && !results.useFriedmanFallback && (
                                  <sup className="ml-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                    {anova.duncanGroups[si]}
                                  </sup>
                                )}
                              </td>
                            ))}
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">{sigInfo.statVal}</td>
                            <td className="py-2.5 px-3 text-right font-semibold whitespace-nowrap text-slate-900 dark:text-slate-100">
                              {formatPValue(sigInfo.pValue)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {anova ? anova.effectSize.etaSquared.toFixed(3) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                              <StatusBadge
                                tone={sigInfo.isSig ? 'success' : 'neutral'}
                                label={sigInfo.isSig ? 'Signifikan' : 'Tdk Sig.'}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CollapsibleCard>

              {/* 3. Spider Web Chart */}
              <CollapsibleCard
                title="3. Profil Sensorik (Spider Web Chart)"
                subtitle={`Rata-rata skor pada skala 1–${results.scale.points}`}
              >
                <SpiderChartCanvas results={results} isDark={isDark} />
              </CollapsibleCard>

              {/* 4. Paired t-Test & Wilcoxon (khusus 2 Sampel) */}
              {results.numSamples === 2 && (
                <CollapsibleCard
                  title="4. Uji Berpasangan 2 Sampel (Paired t-Test & Wilcoxon Signed-Rank)"
                  subtitle={`${results.sampleNames[0]} vs ${results.sampleNames[1]}`}
                >
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 font-sans">
                          <th className="py-2.5 px-3 text-left">Atribut</th>
                          <th className="py-2.5 px-3 text-right">Pairs</th>
                          <th className="py-2.5 px-3 text-right">Mean Diff</th>
                          <th className="py-2.5 px-3 text-right">Paired t</th>
                          <th className="py-2.5 px-3 text-right">t p-Val</th>
                          {results.isGold && (
                            <>
                              <th className="py-2.5 px-3 text-right">Wilcoxon W</th>
                              <th className="py-2.5 px-3 text-right">Z</th>
                              <th className="py-2.5 px-3 text-right">Wilcoxon p</th>
                            </>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {results.spiderLabels.map((lbl) => {
                          const pt = results.pairedTTestResults[lbl];
                          const wx = results.wilcoxonResults[lbl];
                          return (
                            <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                              <td className="py-2.5 px-3 font-sans font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                                {lbl}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">{pt?.nPairs ?? 0}</td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {pt
                                  ? pt.meanDiff >= 0
                                    ? `+${pt.meanDiff.toFixed(3)}`
                                    : pt.meanDiff.toFixed(3)
                                  : '-'}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                {pt ? formatStat(pt.tStat, 3) : '-'}
                              </td>
                              <td
                                className={`py-2.5 px-3 text-right font-semibold whitespace-nowrap ${
                                  pt?.isSig ? 'text-emerald-700 dark:text-emerald-400' : ''
                                }`}
                              >
                                {pt ? formatPValue(pt.pValue) : '-'}
                              </td>
                              {results.isGold && (
                                <>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {wx ? wx.W.toFixed(1) : '-'}
                                  </td>
                                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                    {wx ? wx.z.toFixed(3) : '-'}
                                  </td>
                                  <td
                                    className={`py-2.5 px-3 text-right font-semibold whitespace-nowrap ${
                                      wx?.isSig ? 'text-emerald-700 dark:text-emerald-400' : ''
                                    }`}
                                  >
                                    {wx ? formatPValue(wx.pValue) : '-'}
                                  </td>
                                </>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CollapsibleCard>
              )}

              {/* 5. Detail ANOVA & Friedman */}
              <CollapsibleCard
                title="Detail Tabel ANOVA & Uji Non-Parametrik Friedman"
                defaultOpen={false}
              >
                <div className="space-y-5">
                  <div className="overflow-x-auto">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                      ANOVA ({results.modelLabel})
                    </div>
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                          <th className="py-2 px-3 text-left">Atribut</th>
                          <th className="py-2 px-3 text-right">SS Sampel</th>
                          <th className="py-2 px-3 text-right">df</th>
                          <th className="py-2 px-3 text-right">MS Sampel</th>
                          <th className="py-2 px-3 text-right">MS Error</th>
                          <th className="py-2 px-3 text-right">F</th>
                          <th className="py-2 px-3 text-right">p-Val</th>
                          <th className="py-2 px-3 text-right normal-case">ω²</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {results.spiderLabels.map((lbl) => {
                          const a = results.anovaResults[lbl];
                          if (!a) return null;
                          return (
                            <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                              <td className="py-2 px-3 font-sans font-semibold whitespace-nowrap">{lbl}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{a.ssSample.toFixed(3)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                {a.dfBetween}, {a.dfError}
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{a.msSample.toFixed(3)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{a.msError.toFixed(3)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{formatStat(a.F, 3)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap font-semibold">
                                {formatPValue(a.pValue)}
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                {a.effectSize.omegaSquared.toFixed(3)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="overflow-x-auto">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                      Friedman Test (Tie-Corrected &amp; Exact Chi-Square p-Value)
                    </div>
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                          <th className="py-2 px-3 text-left">Atribut</th>
                          <th className="py-2 px-3 text-right">N</th>
                          <th className="py-2 px-3 text-right normal-case">χ²</th>
                          <th className="py-2 px-3 text-right">df</th>
                          <th className="py-2 px-3 text-right">p-Value</th>
                          {results.sampleNames.map((sn, idx) => (
                            <th key={`${sn}-${idx}`} className="py-2 px-3 text-right whitespace-nowrap">
                              Rank {sn}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {results.spiderLabels.map((lbl) => {
                          const f = results.friedmanResults[lbl];
                          if (!f) return null;
                          return (
                            <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                              <td className="py-2 px-3 font-sans font-semibold whitespace-nowrap">{lbl}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{f.nv}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{f.chi2.toFixed(3)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{f.df}</td>
                              <td className="py-2 px-3 text-right font-semibold whitespace-nowrap">
                                {formatPValue(f.pValue)}
                              </td>
                              {f.meanRanks.map((mr, i) => (
                                <td key={i} className="py-2 px-3 text-right whitespace-nowrap">
                                  {mr.toFixed(2)}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </CollapsibleCard>

              {/* 6. Duncan Homogeneous Subsets (SPSS Style — Ascending by Mean) */}
              <CollapsibleCard
                title="Duncan MRT Homogeneous Subsets (Format IBM SPSS)"
                defaultOpen={false}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {results.spiderLabels.map((lbl) => {
                    const a = results.anovaResults[lbl];
                    if (!a) return null;
                    const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
                    const ordered = results.sampleNames
                      .map((sn, idx) => ({
                        sn,
                        idx,
                        n: a.sampleNs[idx],
                        mean: a.sampleMeans[idx] ?? 0,
                        group: a.duncanGroups[idx] || 'a',
                      }))
                      .sort((x, y) => y.mean - x.mean);
                    return (
                      <div
                        key={lbl}
                        className="overflow-x-auto border border-slate-200/80 dark:border-slate-800 rounded-lg p-3 bg-slate-50/40 dark:bg-slate-900/40"
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                            {lbl}
                          </span>
                          {subsets.length >= 2 && (
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/80 dark:border-blue-800">
                              {subsets.length} Subset
                            </span>
                          )}
                        </div>
                        <table className="w-full text-xs border-collapse font-mono tabular-nums">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-500 font-sans">
                              <th className="py-1.5 px-2 text-left">Sampel</th>
                              <th className="py-1.5 px-2 text-right">N</th>
                              <th className="py-1.5 px-2 text-center">Huruf</th>
                              {subsets.map((_, si) => (
                                <th key={si} className="py-1.5 px-2 text-right">
                                  Subset {si + 1}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {ordered.map((item) => (
                              <tr key={item.sn}>
                                <td className="py-1.5 px-2 font-sans font-medium">{item.sn}</td>
                                <td className="py-1.5 px-2 text-right">{item.n}</td>
                                <td className="py-1.5 px-2 text-center font-bold text-blue-600 dark:text-blue-400">
                                  {item.group}
                                </td>
                                {subsets.map((sub, si) => {
                                  const hit = sub.find((it) => it.index === item.idx);
                                  return (
                                    <td key={si} className="py-1.5 px-2 text-right">
                                      {hit ? hit.mean.toFixed(2) : ''}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                            <tr className="bg-slate-100/70 dark:bg-slate-800/60 font-semibold">
                              <td colSpan={3} className="py-1.5 px-2 font-sans text-slate-600 dark:text-slate-300">
                                Sig.
                              </td>
                              {subsets.map((sub, si) => {
                                const sigVal = computeDuncanSubsetSig(
                                  sub.map((x) => x.mean),
                                  a.msError,
                                  a.harmonicMeanN,
                                  a.dfError
                                );
                                return (
                                  <td key={si} className="py-1.5 px-2 text-right">
                                    {sigVal.toFixed(3)}
                                  </td>
                                );
                              })}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </CollapsibleCard>

              {/* 7. Hedonik / Intensitas N% */}
              <CollapsibleCard
                title={`Distribusi ${results.scale.prefix} (Skor ≥ ${results.scale.threshold} — ${results.scale.thresholdLabel})`}
                defaultOpen={false}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                        <th className="py-2.5 px-3 text-left">Atribut</th>
                        {results.sampleNames.map((sn) => (
                          <th key={sn} className="py-2.5 px-3 text-right whitespace-nowrap">
                            {sn} (N / %)
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {results.spiderLabels.map((lbl) => (
                        <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                          <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{lbl}</td>
                          {(results.hedonikNPct[lbl] || []).map((item) => (
                            <td key={item.sampleIdx} className="py-2.5 px-3 text-right whitespace-nowrap">
                              {item.count}/{item.n} ({item.pct.toFixed(1)}%)
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleCard>

              {/* 8. Somers' d & Crosstab SPSS (Hedonik) */}
              {results.analysisMode === 'hedonik' && results.somersOverall && (
                <CollapsibleCard
                  title="Driver of Liking — Somers' d (Overall & Crosstab SPSS)"
                  subtitle="X = Atribut Sensorik (Independen), Y = Target Liking/Recommended/Purchase Intent (Dependen)"
                >
                  <div className="space-y-4">
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                            <th className="py-2.5 px-3 text-left">Atribut (X)</th>
                            {results.somersOverall.targetAttrs.map((t) => (
                              <th key={t.key} className="py-2.5 px-3 text-right whitespace-nowrap">
                                → {t.label} (d / p)
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {results.somersOverall.rowAttrs.map((ra) => (
                            <tr key={ra.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                              <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{ra.label}</td>
                              {results.somersOverall!.targetAttrs.map((t) => {
                                const st = results.somersOverall!.cells[ra.key]?.[t.key];
                                if (!st) {
                                  return (
                                    <td key={t.key} className="py-2.5 px-3 text-right text-slate-400">
                                      —
                                    </td>
                                  );
                                }
                                const sig = st.yDependent.p < 0.05;
                                return (
                                  <td
                                    key={t.key}
                                    className={`py-2.5 px-3 text-right whitespace-nowrap ${
                                      sig ? 'font-semibold text-blue-700 dark:text-blue-400' : ''
                                    }`}
                                  >
                                    {st.yDependent.value.toFixed(3)}{' '}
                                    <span className="text-[10.5px] text-slate-500">
                                      ({formatPValue(st.yDependent.p).startsWith('<') ? `p ${formatPValue(st.yDependent.p)}` : `p = ${formatPValue(st.yDependent.p)}`})
                                    </span>
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {results.somersPerSample.length > 0 && (
                      <details className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3">
                        <summary className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                          Lihat Rincian Crosstab &amp; Somers&apos; d Per Sampel (X = Sensorik, Y = Target)
                        </summary>
                        <div className="mt-3 overflow-x-auto">
                          <table className="w-full text-[11px] border-collapse font-mono tabular-nums">
                            <thead>
                              <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-500 font-sans">
                                <th className="py-1.5 px-2 text-left">Sampel</th>
                                <th className="py-1.5 px-2 text-left">Atribut (X)</th>
                                <th className="py-1.5 px-2 text-left">Target (Y)</th>
                                <th className="py-1.5 px-2 text-right">N</th>
                                <th className="py-1.5 px-2 text-right">d (Y-Dep)</th>
                                <th className="py-1.5 px-2 text-right">Approx. T</th>
                                <th className="py-1.5 px-2 text-right">Approx. Sig</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                              {results.somersPerSample.flatMap((sp) =>
                                sp.crosstabs.map((ct, idx) => (
                                  <tr key={`${sp.sampleIdx}-${idx}`}>
                                    <td className="py-1.5 px-2 font-sans whitespace-nowrap">{sp.sampleName}</td>
                                    <td className="py-1.5 px-2 font-sans whitespace-nowrap">{ct.sensoryLabel}</td>
                                    <td className="py-1.5 px-2 font-sans whitespace-nowrap">{ct.targetLabel}</td>
                                    <td className="py-1.5 px-2 text-right whitespace-nowrap">{ct.stats.nValid}</td>
                                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                      {ct.stats.yDependent.value.toFixed(3)}
                                    </td>
                                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                      {ct.stats.yDependent.t.toFixed(3)}
                                    </td>
                                    <td className="py-1.5 px-2 text-right whitespace-nowrap">
                                      {formatPValue(ct.stats.yDependent.p)}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    )}
                  </div>
                </CollapsibleCard>
              )}

              {/* 9. Joint T2B (Hedonik) */}
              {results.analysisMode === 'hedonik' && results.t2bTables.length > 0 && (
                <CollapsibleCard
                  title="Analisis Joint Top-2-Box (Joint T2B)"
                  subtitle="Joint T2B = Proporsi panelis dengan skor Atribut ≥ 4 DAN Target ≥ 4 bersamaan; Marginal T2B = Atribut ≥ 4 mandiri"
                >
                  <div className="space-y-5">
                    {results.t2bTables.map((tbl) => (
                      <div key={tbl.sampleIdx} className="overflow-x-auto">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                          {tbl.sampleName}{' '}
                          <span className="font-mono font-normal text-[11px] text-slate-500">
                            (N = {tbl.totalResponden})
                          </span>
                        </div>
                        <table className="w-full text-xs border-collapse font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                              <th className="py-2 px-3 text-left">Atribut</th>
                              {tbl.targetAttrs.map((t) => (
                                <th key={t.key} className="py-2 px-3 text-right whitespace-nowrap">
                                  Joint {t.label}
                                </th>
                              ))}
                              <th className="py-2 px-3 text-right whitespace-nowrap">Marginal T2B (≥4)</th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">Dislike (≤2)</th>
                              <th className="py-2 px-3 text-right whitespace-nowrap">Mean</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {tbl.rows.map((row) => (
                              <tr key={row.sensoryKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                                <td className="py-2 px-3 font-sans font-semibold whitespace-nowrap">
                                  {row.sensoryLabel}
                                </td>
                                {tbl.targetAttrs.map((t) => {
                                  const cell = row.jointByTarget[t.key];
                                  return (
                                    <td key={t.key} className="py-2 px-3 text-right whitespace-nowrap">
                                      {cell ? `${cell.pct.toFixed(1)}% (${cell.count}/${cell.validN})` : '—'}
                                    </td>
                                  );
                                })}
                                <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                  {row.marginalPct.toFixed(1)}% ({row.marginalCount}/{row.marginalValidN})
                                </td>
                                <td className="py-2 px-3 text-right text-rose-600 dark:text-rose-400 whitespace-nowrap">
                                  {row.dislikePct.toFixed(1)}%
                                </td>
                                <td className="py-2 px-3 text-right font-semibold whitespace-nowrap">
                                  {row.mean.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </CollapsibleCard>
              )}

              {/* 10. Preferensi, Cronbach's Alpha & Spearman */}
              {(results.preference.hasData ||
                results.cronbachResults.length > 0 ||
                results.spearmanResults.length > 0) && (
                <CollapsibleCard
                  title="Preferensi Panelis, Reliabilitas Cronbach's Alpha & Korelasi Spearman"
                  defaultOpen={true}
                >
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {results.preference.hasData && (
                      <div className="overflow-x-auto">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                          Ranking Preferensi Borda Count (n = {results.preference.totalValidPanelists})
                        </div>
                        <table className="w-full text-xs border-collapse font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                              <th className="py-2 px-2.5 text-left">Rank</th>
                              <th className="py-2 px-2.5 text-left">Sampel</th>
                              {Array.from({ length: results.numSamples }, (_, rk) => (
                                <th key={rk} className="py-2 px-2 text-right">
                                  R{rk + 1}
                                </th>
                              ))}
                              <th className="py-2 px-2.5 text-right">Skor</th>
                              <th className="py-2 px-2.5 text-right">%</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {results.preference.ranking.map((r) => (
                              <tr key={r.idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                                <td className="py-2 px-2.5 font-bold text-blue-600 dark:text-blue-400">#{r.rank}</td>
                                <td className="py-2 px-2.5 font-sans font-semibold whitespace-nowrap">{r.name}</td>
                                {(r.rankCounts || []).map((cnt, rk) => (
                                  <td key={rk} className="py-2 px-2 text-right text-slate-600 dark:text-slate-300">
                                    {cnt}
                                  </td>
                                ))}
                                <td className="py-2 px-2.5 text-right font-semibold">{r.score}</td>
                                <td className="py-2 px-2.5 text-right font-semibold">{r.percentage.toFixed(1)}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {results.cronbachResults.length > 0 && (
                      <div>
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                          Reliabilitas Internal Lintas Atribut (Cronbach&apos;s Alpha)
                        </div>
                        <table className="w-full text-xs border-collapse font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                              <th className="py-2 px-3 text-left">Sampel</th>
                              <th className="py-2 px-3 text-right">α</th>
                              <th className="py-2 px-3 text-right">Item</th>
                              <th className="py-2 px-3 text-left">Kategori</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {results.cronbachResults.map((c) => (
                              <tr key={c.sampleName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                                <td className="py-2 px-3 font-sans font-semibold">{c.sampleName}</td>
                                <td className="py-2 px-3 text-right font-semibold">{c.alpha.toFixed(3)}</td>
                                <td className="py-2 px-3 text-right">{c.nItems}</td>
                                <td className="py-2 px-3 font-sans">{c.level}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {results.spearmanResults.length > 0 && (
                    <div className="mt-5 overflow-x-auto">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                        Korelasi Spearman (ρ) terhadap {results.overallLabel}
                      </div>
                      <table className="w-full text-xs border-collapse font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                            <th className="py-2 px-3 text-left">Atribut</th>
                            <th className="py-2 px-3 text-right">Spearman ρ</th>
                            <th className="py-2 px-3 text-right">p-Value</th>
                            <th className="py-2 px-3 text-right">N</th>
                            <th className="py-2 px-3 text-left">Kekuatan</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {results.spearmanResults.map((sp) => (
                            <tr key={sp.attrKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                              <td className="py-2 px-3 font-sans font-semibold whitespace-nowrap">{sp.attrLabel}</td>
                              <td className="py-2 px-3 text-right font-semibold whitespace-nowrap">
                                {sp.rho.toFixed(3)}
                              </td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{formatPValue(sp.pValue)}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">{sp.n}</td>
                              <td className="py-2 px-3 font-sans whitespace-nowrap">{sp.strength}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </CollapsibleCard>
              )}

              {/* 11. Kesimpulan & Rekomendasi */}
              {conclusion && (
                <CollapsibleCard title="Kesimpulan & Rekomendasi Strategis">
                  <ConclusionBlock conclusion={conclusion} />
                </CollapsibleCard>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};

export const ConclusionBlock: React.FC<{
  conclusion: ReturnType<typeof buildStructuredConclusion>;
  hideHeadline?: boolean;
}> = ({ conclusion, hideHeadline = false }) => (
  <div className="space-y-4 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
    {!hideHeadline && (
      <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 font-semibold text-slate-900 dark:text-slate-100">
        {conclusion.headline}
      </div>
    )}
    {conclusion.paragraphs.map((p, idx) => (
      <p key={idx} className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
        {p}
      </p>
    ))}
    {conclusion.sections.map((sec, idx) => (
      <div key={idx} className="space-y-1.5">
        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">{sec.heading}</div>
        <ul className="space-y-1.5">
          {sec.items.map((item, i) => (
            <li key={i} className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>
    ))}
    {conclusion.recommendations.length > 0 && (
      <div className="space-y-2 pt-3 border-t border-slate-200/80 dark:border-slate-800">
        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
          Rekomendasi Tindakan Prioritas
        </div>
        <div className="space-y-2">
          {conclusion.recommendations.map((rec, i) => (
            <div
              key={i}
              className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800"
            >
              <span className="w-5 h-5 rounded-md bg-blue-600/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                {i + 1}
              </span>
              <span className="text-slate-700 dark:text-slate-300 leading-relaxed">{rec}</span>
            </div>
          ))}
        </div>
      </div>
    )}
  </div>
);
