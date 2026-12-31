import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileBarChart,
  FileDown,
  FileSpreadsheet,
  FileText,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { AnalysisResults, DataRow, HedonikReportFormat } from '../types';
import { SAMPLE_COLORS } from '../data/presets';
import {
  buildBaselineAwareActionPlan,
  buildBtRthDuncanNarrative,
  buildStructuredConclusion,
  formatPValue,
  getAnovaSignificantAttributes,
  getBorderlineInfo,
  getDuncanRowKeterangan,
  getPrimarySigInfo,
  getSampleRoles,
} from '../reports/narrativeEngine';
import { convertDuncanToSubset } from '../stats/statistics';
import { SpiderChartCanvas } from './SpiderChartCanvas';
import { ConclusionBlock, StatusBadge } from './OutputViewer';
import { PanelKomersialSummaryView } from './PanelKomersialSummaryView';

interface SummaryViewerProps {
  projectName?: string;
  results: AnalysisResults | null;
  dataRows?: DataRow[];
  summaryGenerated: boolean;
  isStale: boolean;
  isDark: boolean;
  isFullWidth?: boolean;
  onChangeHedonikReportFormat?: (fmt: HedonikReportFormat) => void;
  onGenerateSummary: () => void;
  onExportSummaryExcel: () => void;
  onExportLhpDocx: () => void;
  onExportSummaryPDF: () => void;
  onRefreshAnalysis: () => void;
}

export const SummaryViewer: React.FC<SummaryViewerProps> = ({
  projectName,
  results,
  dataRows = [],
  summaryGenerated,
  isStale,
  isDark,
  isFullWidth = false,
  onChangeHedonikReportFormat,
  onGenerateSummary,
  onExportSummaryExcel,
  onExportLhpDocx,
  onExportSummaryPDF,
  onRefreshAnalysis,
}) => {
  const showBody = Boolean(results && summaryGenerated);
  const isPanelKomersial = Boolean(
    showBody &&
      results &&
      !results.isQC &&
      results.analysisMode === 'hedonik' &&
      results.hedonikReportFormat === 'panel_komersial' &&
      results.t2bTables.length > 0
  );
  const conclusion = showBody && results ? buildStructuredConclusion(results) : null;
  const displayTitle = projectName?.trim() || 'Evaluasi Sensorik R&D';

  // Compute Top Drivers (Somers' d toward Overall/Liking, or Spearman rho fallback)
  const topDrivers: Array<{ label: string; score: number; pVal: number; metric: string }> = [];
  if (showBody && results && !results.isQC) {
    if (results.analysisMode === 'hedonik' && results.somersOverall) {
      const target =
        results.somersOverall.targetAttrs.find((t) => t.key === 'overall') ||
        results.somersOverall.targetAttrs[0];
      if (target) {
        for (const ra of results.somersOverall.rowAttrs) {
          const st = results.somersOverall.cells[ra.key]?.[target.key];
          if (st && Number.isFinite(st.yDependent.value)) {
            topDrivers.push({
              label: ra.label,
              score: st.yDependent.value,
              pVal: st.yDependent.p,
              metric: "Somers' d",
            });
          }
        }
      }
    } else if (results.spearmanResults.length > 0) {
      for (const sp of results.spearmanResults) {
        topDrivers.push({
          label: sp.attrLabel,
          score: sp.rho,
          pVal: sp.pValue,
          metric: 'Spearman ρ',
        });
      }
    }
    topDrivers.sort((a, b) => Math.abs(b.score) - Math.abs(a.score));
  }

  const sigCount =
    showBody && results && !results.isQC
      ? results.spiderLabels.filter((l) => getPrimarySigInfo(results, l).isSig).length
      : 0;
  const totalAttrs = showBody && results ? results.spiderLabels.length : 0;
  const sigPct = totalAttrs > 0 ? Math.round((sigCount / totalAttrs) * 100) : 0;

  const targetPass =
    showBody && results && !results.isQC && !results.targetEvaluation.error
      ? results.targetEvaluation.passCount
      : 0;
  const targetTotal =
    showBody && results && !results.isQC && !results.targetEvaluation.error
      ? results.targetEvaluation.total
      : 0;
  const targetPct = targetTotal > 0 ? Math.round((targetPass / targetTotal) * 100) : 0;

  const winnerPref =
    showBody && results && results.preference.hasData && !results.preference.isTie
      ? results.preference.ranking[0]
      : null;

  return (
    <section className="flex flex-col bg-[#f3f5f9] dark:bg-[#080c14] h-full min-h-0 overflow-hidden">
      {/* Contextual Top Bar — Refined Dark Slate Strip */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 bg-gradient-to-r from-[#131e33] via-[#172540] to-[#131e33] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className="text-sm font-bold tracking-tight text-white whitespace-nowrap">
            Executive Summary
          </h2>
          {showBody &&
            results &&
            !(
              !results.isQC &&
              results.analysisMode === 'hedonik' &&
              results.t2bTables.length > 0 &&
              onChangeHedonikReportFormat
            ) && (
              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-medium bg-white/10 text-blue-200 border border-white/10">
                {results.isQC
                  ? results.targetEnabled
                    ? 'Quality Control 1-Sampel'
                    : 'Profil Deskriptif 1-Sampel'
                  : results.targetEnabled
                    ? 'Dashboard Keputusan'
                    : 'Komparatif Murni'}
              </span>
            )}
          {showBody &&
            results &&
            !results.isQC &&
            results.analysisMode === 'hedonik' &&
            results.t2bTables.length > 0 &&
            onChangeHedonikReportFormat && (
              <div
                className="inline-flex items-center rounded-lg bg-white/[0.08] p-0.5 border border-white/15"
                role="group"
                aria-label="Format Laporan Hedonik"
              >
                <button
                  type="button"
                  onClick={() => onChangeHedonikReportFormat('panel_komersial')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    results.hedonikReportFormat === 'panel_komersial'
                      ? 'bg-emerald-500 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Panel Komersial (T2B)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeHedonikReportFormat('standard')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    results.hedonikReportFormat !== 'panel_komersial'
                      ? 'bg-blue-500 text-white shadow-2xs'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Standar (ANOVA)
                </button>
              </div>
            )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onGenerateSummary}
            className="h-8 px-3 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 shadow-2xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Generate</span>
          </button>
          <button
            type="button"
            onClick={onExportSummaryExcel}
            disabled={!showBody}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 shadow-2xs disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={onExportLhpDocx}
            disabled={!showBody}
            title="Unduh Laporan Hasil Pengujian resmi PT Eka Bogainti (.docx)"
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-500 shadow-2xs disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>LHP (.docx)</span>
          </button>
          <button
            type="button"
            onClick={onExportSummaryPDF}
            disabled={!showBody}
            className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-white/[0.08] border border-white/10 text-rose-200 hover:bg-rose-500/20 hover:border-rose-400/30 disabled:opacity-35 cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Stale Analysis Banner */}
      {isStale && results && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span className="truncate font-medium">
              Data editor telah berubah sejak analisis terakhir.
            </span>
          </div>
          <button
            type="button"
            onClick={onRefreshAnalysis}
            className="px-2.5 py-1 rounded-md bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700 flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Hitung Ulang</span>
          </button>
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5 pb-16">
        <div className={isFullWidth ? 'max-w-6xl mx-auto w-full space-y-5' : 'space-y-4'}>
          {!showBody || !results ? (
            <div className="min-h-[300px] flex flex-col items-center justify-center text-center p-8 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card">
              <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
                <FileBarChart className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Ringkasan Eksekutif Siap Disusun
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
                Klik <strong className="text-blue-600 dark:text-blue-400">Generate</strong> untuk menyusun dashboard keputusan manajemen, skor target, profil komparatif, Driver of Liking, dan rekomendasi R&amp;D.
              </p>
            </div>
          ) : results.isQC && results.qcResults ? (
            /* ========== 1-SAMPLE EXECUTIVE SUMMARY (QC OR DESCRIPTIVE) ========== */
            <>
              {/* Authoritative 1-Sample Banner */}
              <div className="rounded-xl bg-gradient-to-br from-slate-900 via-[#132038] to-slate-900 text-white p-5 shadow-md border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-blue-300/90">
                      {results.targetEnabled ? 'Executive QC Summary' : 'Executive Sensory Profile'} &middot;{' '}
                      {results.analysisMode === 'hedonik' ? 'Uji Hedonik' : 'Uji Deskriptif'} (1–5)
                    </div>
                    <h3 className="text-lg font-bold tracking-tight text-white truncate">
                      {displayTitle} — {results.sampleNames[0]}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10 text-[11px] font-mono text-slate-200">
                    n = {results.nPanelists} Panelis &middot;{' '}
                    {results.targetEnabled && results.qcTargetVal !== undefined
                      ? `Target ≥ ${results.qcTargetVal.toFixed(2)}`
                      : 'Tanpa Target'}
                  </span>
                </div>
                {conclusion && (
                  <p className="text-sm font-medium text-slate-100 leading-relaxed bg-white/[0.07] border border-white/10 rounded-lg px-3.5 py-2.5">
                    {conclusion.headline}
                  </p>
                )}
              </div>

              {/* 3 Hero KPI Cards for 1-Sample */}
              {(() => {
                const passed = results.qcResults.filter((r) => r.passedTarget).length;
                const total = results.qcResults.length;
                const passPct = total > 0 ? Math.round((passed / total) * 100) : 0;
                const avgScore =
                  total > 0
                    ? results.qcResults.reduce((acc, r) => acc + r.mean, 0) / total
                    : 0;
                const avgT2b =
                  total > 0
                    ? results.qcResults.reduce((acc, r) => acc + r.t2bPct, 0) / total
                    : 0;
                const bestAttr = [...results.qcResults].sort((a, b) => b.mean - a.mean)[0];

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    {results.targetEnabled ? (
                      <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Kepatuhan Target QC
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {passed}/{total}
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            {passPct}% Lolos
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${passPct}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Rata-Rata T2B (≥ {results.scale.threshold})
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                            {avgT2b.toFixed(1)}%
                          </span>
                          <span className="text-xs font-mono font-semibold text-slate-500">
                            {total} Atribut
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${Math.min(100, avgT2b)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Rata-Rata Skor Aktual
                      </div>
                      <div className="flex items-baseline justify-between">
                        <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                          {avgScore.toFixed(2)}
                        </span>
                        <span className="text-xs font-mono text-slate-500">dari 5.00</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${Math.min(100, (avgScore / 5) * 100)}%` }}
                        />
                      </div>
                    </div>

                    {results.targetEnabled ? (
                      <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Ambang Standar QC
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                            ≥ {(results.qcTargetVal ?? 4.0).toFixed(2)}
                          </span>
                          <span className="text-xs text-slate-500 truncate max-w-[110px]">
                            {results.sampleNames[0]}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          One-Sample t-Test (α = 0,05)
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Atribut Tertinggi
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-lg font-bold text-blue-600 dark:text-blue-400 truncate">
                            {bestAttr?.attrLabel || '—'}
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-700 dark:text-slate-200 shrink-0">
                            {bestAttr ? bestAttr.mean.toFixed(2) : '—'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          T2B {bestAttr ? `${bestAttr.t2bPct.toFixed(0)}%` : '—'} · Profil Deskriptif
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 2-Column Visual Split: Spider Chart + Attribute Score Bars */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                <div className="xl:col-span-7 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-3">
                    {results.targetEnabled ? 'Profil Aktual vs Target QC' : 'Profil Sensori 1-Sampel (Spider Plot)'}
                  </div>
                  <SpiderChartCanvas results={results} isDark={isDark} width={560} height={340} />
                </div>

                <div className="xl:col-span-5 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {results.targetEnabled ? 'Pencapaian Skor per Atribut' : 'Skor Rata-Rata per Atribut'}
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">
                      {results.targetEnabled && results.qcTargetVal !== undefined
                        ? `Target ${results.qcTargetVal.toFixed(1)}`
                        : `Skala 1–${results.scale.points}`}
                    </span>
                  </div>
                  <div className="space-y-3 flex-1">
                    {results.qcResults.map((r) => (
                      <div key={r.attrKey} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700 dark:text-slate-200 truncate pr-2">
                            {r.attrLabel}
                          </span>
                          <span className="font-mono tabular-nums font-semibold shrink-0 text-slate-900 dark:text-slate-100">
                            {r.mean.toFixed(2)}{' '}
                            {results.targetEnabled ? (
                              <span
                                className={`text-[10.5px] ${
                                  r.passedTarget
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                ({r.deviation >= 0 ? '+' : ''}
                                {r.deviation.toFixed(2)})
                              </span>
                            ) : (
                              <span className="text-[10.5px] text-slate-500">
                                (T2B {r.t2bPct.toFixed(0)}%)
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              results.targetEnabled
                                ? r.passedTarget
                                  ? 'bg-emerald-500'
                                  : 'bg-rose-500'
                                : 'bg-blue-600'
                            }`}
                            style={{ width: `${Math.min(100, (r.mean / 5) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Detailed 1-Sample Table */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-3">
                  {results.targetEnabled
                    ? 'Ringkasan Uji Target QC per Atribut'
                    : 'Ringkasan Statistik Deskriptif per Atribut'}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                        <th className="py-2.5 px-3 text-left">Atribut</th>
                        <th className="py-2.5 px-3 text-right">Mean</th>
                        {results.targetEnabled ? (
                          <>
                            <th className="py-2.5 px-3 text-right">Target</th>
                            <th className="py-2.5 px-3 text-right">p-Value</th>
                          </>
                        ) : (
                          <>
                            <th className="py-2.5 px-3 text-right">SD</th>
                            <th className="py-2.5 px-3 text-right">95% CI</th>
                          </>
                        )}
                        <th className="py-2.5 px-3 text-right">T2B</th>
                        {results.targetEnabled && <th className="py-2.5 px-3 text-center">Status</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {results.qcResults.map((r) => (
                        <tr key={r.attrKey} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                          <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{r.attrLabel}</td>
                          <td className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                            {r.mean.toFixed(2)}
                          </td>
                          {results.targetEnabled ? (
                            <>
                              <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                                {r.target.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right whitespace-nowrap">{formatPValue(r.pValue)}</td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                                {r.stdDev.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                                [{r.ciLower.toFixed(2)}, {r.ciUpper.toFixed(2)}]
                              </td>
                            </>
                          )}
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">{r.t2bPct.toFixed(1)}%</td>
                          {results.targetEnabled && (
                            <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                              <StatusBadge
                                tone={r.passedTarget ? 'success' : 'danger'}
                                label={r.passedTarget ? 'Lolos' : 'Belum'}
                              />
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {conclusion && (
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-5">
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-3">
                    {results.targetEnabled
                      ? 'Keputusan QC & Rekomendasi CAPA'
                      : 'Kesimpulan & Rekomendasi Profil Sensori'}
                  </div>
                  <ConclusionBlock conclusion={conclusion} hideHeadline />
                </div>
              )}
            </>
          ) : isPanelKomersial ? (
            <PanelKomersialSummaryView
              displayTitle={displayTitle}
              results={results}
              dataRows={dataRows}
              isDark={isDark}
              isFullWidth={isFullWidth}
            />
          ) : (
            /* ========== MULTI-SAMPLE (2-5) EXECUTIVE SUMMARY ========== */
            <>
              {/* Authoritative Executive Verdict Banner */}
              <div className="rounded-xl bg-gradient-to-br from-slate-900 via-[#132038] to-slate-900 text-white p-5 shadow-md border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-blue-300/90">
                      Executive Sensory Report &middot;{' '}
                      {results.analysisMode === 'hedonik' ? 'Uji Hedonik' : 'Uji Deskriptif'} (1–5)
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                      {displayTitle}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-slate-200">
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                      n = {results.nPanelists} Panelis
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-white/10 border border-white/10">
                      {results.numSamples} Sampel
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-blue-500/20 border border-blue-400/30 text-blue-200">
                      {results.useFriedmanFallback ? 'Friedman Fallback' : 'ANOVA + Duncan'}
                    </span>
                  </div>
                </div>

                {conclusion && (
                  <p className="text-sm font-medium text-slate-100 leading-relaxed bg-white/[0.07] border border-white/10 rounded-lg px-4 py-3">
                    {conclusion.headline}
                  </p>
                )}
              </div>

              {/* 4 Hero KPI Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                {/* KPI 1: Peringkat #1 */}
                <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Peringkat #1
                    </span>
                    <Award className="w-4 h-4 text-amber-500" />
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    {winnerPref && (
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor: SAMPLE_COLORS[winnerPref.idx % SAMPLE_COLORS.length].hex,
                        }}
                      />
                    )}
                    <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                      {results.preference.hasData
                        ? results.preference.isTie
                          ? 'Seri (Tie)'
                          : results.preference.ranking[0].name
                        : '—'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                    {winnerPref
                      ? `Borda ${winnerPref.percentage.toFixed(1)}% (${winnerPref.score} poin)`
                      : results.preference.isTie
                        ? 'Skor preferensi tertinggi sama'
                        : 'Data preferensi belum diisi'}
                  </div>
                </div>

                {/* KPI 2: Target Lolos (atau Rata-Rata Profil Tertinggi bila Tanpa Target) */}
                {results.targetEnabled ? (
                  <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Target Lolos
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                        {results.targetEvaluation.error ? '—' : `${targetPass}/${targetTotal}`}
                      </span>
                      {!results.targetEvaluation.error && (
                        <span className="text-xs font-mono font-semibold text-slate-500">
                          {targetPct}%
                        </span>
                      )}
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-500 transition-all"
                        style={{ width: `${results.targetEvaluation.error ? 0 : targetPct}%` }}
                      />
                    </div>
                  </div>
                ) : (
                  (() => {
                    const sampleAvgs = results.sampleNames.map((name, idx) => ({
                      idx,
                      name,
                      avg:
                        results.spiderLabels.reduce(
                          (acc, lbl) => acc + (results.spiderData[lbl]?.[idx] ?? 0),
                          0
                        ) / Math.max(1, results.spiderLabels.length),
                    }));
                    const topProf = [...sampleAvgs].sort((a, b) => b.avg - a.avg)[0];
                    return (
                      <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Profil Tertinggi
                          </span>
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          {topProf && (
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  SAMPLE_COLORS[topProf.idx % SAMPLE_COLORS.length].hex,
                              }}
                            />
                          )}
                          <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white truncate">
                            {topProf?.name || '—'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          Mean {topProf ? topProf.avg.toFixed(2) : '—'} / {results.scale.points} · Tanpa Target
                        </div>
                      </div>
                    );
                  })()
                )}

                {/* KPI 3: Signifikansi */}
                <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Atribut Signifikan
                    </span>
                    <TrendingUp className="w-4 h-4 text-blue-500" />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
                      {sigCount}/{totalAttrs}
                    </span>
                    <span className="text-xs font-mono font-semibold text-slate-500">{sigPct}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all"
                      style={{ width: `${sigPct}%` }}
                    />
                  </div>
                </div>

                {/* KPI 4: Acuan Uji */}
                <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Metode Acuan
                  </div>
                  <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white truncate">
                    {results.useFriedmanFallback ? 'Friedman Test' : 'ANOVA + Duncan'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {results.useFriedmanFallback
                      ? 'Non-Parametrik · Global Fallback'
                      : 'Parametrik · IBM SPSS α = 0,05'}
                  </div>
                </div>
              </div>

              {/* 2-Column Executive Visual Split: Spider Chart + Borda / Driver of Liking */}
              <div
                className={
                  isFullWidth
                    ? 'grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch'
                    : 'space-y-4'
                }
              >
                {/* Spider Chart */}
                <div
                  className={
                    isFullWidth
                      ? 'xl:col-span-7 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 flex flex-col'
                      : 'rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4'
                  }
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Profil Sensorik Komparatif (Spider Web)
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Perbandingan rata-rata skor antar sampel pada skala 1–{results.scale.points}
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 flex items-center justify-center">
                    <SpiderChartCanvas
                      results={results}
                      isDark={isDark}
                      width={isFullWidth ? 600 : 540}
                      height={isFullWidth ? 360 : 320}
                    />
                  </div>
                </div>

                {/* Right Executive Visual Column: Preference Ranking + Driver of Liking */}
                <div className={isFullWidth ? 'xl:col-span-5 flex flex-col gap-4' : 'space-y-4'}>
                  {/* Preferensi Borda Count Bars */}
                  {results.preference.hasData && (
                    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Ranking Preferensi Panelis (Borda)
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          n = {results.preference.totalValidPanelists}
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {results.preference.ranking.map((r) => {
                          const color = SAMPLE_COLORS[r.idx % SAMPLE_COLORS.length];
                          return (
                            <div key={r.idx} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono text-[11px] font-bold text-slate-400 w-5">
                                    #{r.rank}
                                  </span>
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: color.hex }}
                                  />
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {r.name}
                                  </span>
                                </div>
                                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                                  {r.percentage.toFixed(1)}%{' '}
                                  <span className="text-[10.5px] font-normal text-slate-400">
                                    ({r.score})
                                  </span>
                                </span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(100, Math.max(4, r.percentage))}%`,
                                    backgroundColor: color.hex,
                                  }}
                                />
                              </div>
                              {r.rankCounts && r.rankCounts.length > 0 && (
                                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                  {r.rankCounts.map((cnt, rkIdx) => (
                                    <span key={rkIdx}>
                                      R{rkIdx + 1}: <strong className="text-slate-700 dark:text-slate-300">{cnt}</strong>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Top Driver of Liking Bars */}
                  {topDrivers.length > 0 && (
                    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 flex-1">
                      <div className="flex items-center justify-between mb-3">
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Top Driver of Liking ({topDrivers[0].metric})
                        </div>
                        <span className="text-[10.5px] text-slate-500">Pengaruh ke Overall</span>
                      </div>
                      <div className="space-y-2.5">
                        {topDrivers.slice(0, 5).map((drv) => {
                          const mag = Math.min(100, Math.round(Math.abs(drv.score) * 100));
                          const isSig = drv.pVal < 0.05;
                          return (
                            <div key={drv.label} className="space-y-1">
                              <div className="flex items-center justify-between text-xs gap-2">
                                <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                                  {drv.label}
                                </span>
                                <span
                                  className={`font-mono tabular-nums shrink-0 ${
                                    isSig
                                      ? 'font-bold text-blue-700 dark:text-blue-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {drv.score.toFixed(3)}{' '}
                                  <span className="text-[10px] font-normal text-slate-400">
                                    ({formatPValue(drv.pVal).startsWith('<') ? `p ${formatPValue(drv.pVal)}` : `p = ${formatPValue(drv.pVal)}`})
                                  </span>
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    drv.score < 0
                                      ? 'bg-rose-500'
                                      : isSig
                                        ? 'bg-blue-600 dark:bg-blue-500'
                                        : 'bg-slate-400 dark:bg-slate-600'
                                  }`}
                                  style={{ width: `${Math.max(5, mag)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Refined Sample Deep-Dive Cards */}
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  Profil Per Sampel
                </div>
                <div
                  className={
                    isFullWidth
                      ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5'
                      : 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                  }
                >
                  {results.sampleNames.map((sn, si) => {
                    const color = SAMPLE_COLORS[si % SAMPLE_COLORS.length];
                    const scores = results.spiderLabels.map((lbl) => ({
                      lbl,
                      val: results.spiderData[lbl]?.[si] ?? 0,
                    }));
                    const sorted = [...scores].sort((a, b) => b.val - a.val);
                    const best = sorted[0];
                    const worst = sorted[sorted.length - 1];
                    const ov = results.spiderData[results.overallLabel]?.[si] ?? 0;
                    const prefItem = results.preference.ranking.find((r) => r.idx === si);
                    return (
                      <div
                        key={si}
                        className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card overflow-hidden flex flex-col"
                      >
                        <div className="h-1 w-full" style={{ backgroundColor: color.hex }} />
                        <div className="p-4 space-y-3 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{ backgroundColor: color.hex }}
                                />
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {sn}
                                </span>
                              </div>
                              {prefItem && results.preference.hasData && (
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                                  Rank #{prefItem.rank} &middot; {prefItem.percentage.toFixed(1)}%
                                </div>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
                                {ov.toFixed(2)}
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                                {results.overallLabel}
                              </div>
                            </div>
                          </div>

                          <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, (ov / 5) * 100)}%`,
                                backgroundColor: color.hex,
                              }}
                            />
                          </div>

                          <div className="pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 dark:text-slate-400">Unggul</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {best?.lbl}{' '}
                                <span className="font-mono text-emerald-600 dark:text-emerald-400">
                                  {best?.val.toFixed(2)}
                                </span>
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-500 dark:text-slate-400">Terendah</span>
                              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {worst?.lbl}{' '}
                                <span className="font-mono text-rose-600 dark:text-rose-400">
                                  {worst?.val.toFixed(2)}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Baseline Safe Target Evaluation Table */}
              {!results.targetEvaluation.error && results.targetEvaluation.details.length > 0 && (
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        Evaluasi Target Benchmark ({results.targetRawInput})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Perbandingan skor perlakuan terhadap rata-rata baseline
                      </div>
                    </div>
                    <StatusBadge
                      tone={targetPass === targetTotal ? 'success' : targetPass > 0 ? 'warning' : 'danger'}
                      label={`${targetPass}/${targetTotal} Lolos`}
                    />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse font-mono tabular-nums">
                      <thead>
                        <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                          <th className="py-2.5 px-3 text-left">Atribut</th>
                          {results.targetEvaluation.baseIndices.map((bi) => (
                            <th key={`b-${bi}`} className="py-2.5 px-3 text-right whitespace-nowrap">
                              Base: {results.sampleNames[bi]}
                            </th>
                          ))}
                          {results.targetEvaluation.baseIndices.length > 1 && (
                            <th className="py-2.5 px-3 text-right whitespace-nowrap">Avg Base</th>
                          )}
                          {results.targetEvaluation.treatIndices.map((ti) => (
                            <th key={`t-${ti}`} className="py-2.5 px-3 text-right whitespace-nowrap">
                              Treat: {results.sampleNames[ti]}
                            </th>
                          ))}
                          <th className="py-2.5 px-3 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {results.targetEvaluation.details.map((row) => (
                          <tr key={row.attrLabel} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                            <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">
                              {row.attrLabel}
                            </td>
                            {row.baseMeans.map((b) => (
                              <td key={b.idx} className="py-2.5 px-3 text-right text-slate-500 whitespace-nowrap">
                                {b.mean.toFixed(2)}
                              </td>
                            ))}
                            {row.baseMeans.length > 1 && (
                              <td className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                                {row.avgBaseMean.toFixed(2)}
                              </td>
                            )}
                            {row.treatMeans.map((t) => (
                              <td
                                key={t.idx}
                                className={`py-2.5 px-3 text-right font-semibold whitespace-nowrap ${
                                  t.pass
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                {t.mean.toFixed(2)}
                              </td>
                            ))}
                            <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                              <StatusBadge
                                tone={row.pass ? 'success' : 'danger'}
                                label={row.pass ? 'Memenuhi' : 'Belum'}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Synced Significance Table */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Ringkasan Signifikansi ({results.useFriedmanFallback ? 'Friedman Exact p' : 'ANOVA + Duncan'})
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Tersinkron penuh dengan metode statistik aktif pada Output Statistik
                    </div>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50/90 dark:bg-slate-800/45 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 font-sans">
                        <th className="py-2.5 px-3 text-left">Atribut</th>
                        {results.sampleNames.map((sn) => (
                          <th key={sn} className="py-2.5 px-3 text-right whitespace-nowrap">
                            {sn}
                          </th>
                        ))}
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">p-Value</th>
                        <th className="py-2.5 px-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {results.spiderLabels.map((lbl) => {
                        const info = getPrimarySigInfo(results, lbl);
                        const anova = results.anovaResults[lbl];
                        return (
                          <tr key={lbl} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/35">
                            <td className="py-2.5 px-3 font-sans font-semibold whitespace-nowrap">{lbl}</td>
                            {results.sampleNames.map((_, si) => (
                              <td key={si} className="py-2.5 px-3 text-right whitespace-nowrap">
                                {(results.spiderData[lbl]?.[si] ?? 0).toFixed(2)}
                                {!results.useFriedmanFallback && anova && (
                                  <sup className="ml-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
                                    {anova.duncanGroups[si]}
                                  </sup>
                                )}
                              </td>
                            ))}
                            <td className="py-2.5 px-3 text-right font-semibold whitespace-nowrap">
                              {formatPValue(info.pValue)}
                            </td>
                            <td className="py-2.5 px-3 text-center font-sans whitespace-nowrap">
                              <StatusBadge
                                tone={info.isSig ? 'success' : 'neutral'}
                                label={info.isSig ? 'Signifikan' : 'Tdk Sig.'}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Post Hoc Duncan Cards — ANOVA p < 0.05 only, BT RTH descending order (Subset 1 = highest 'a') */}
              {!results.useFriedmanFallback && (() => {
                const sigAttrs = getAnovaSignificantAttributes(results);
                const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));
                const borderlineAttrs = nonSigAttrs
                  .map((lbl) => ({ lbl, info: getBorderlineInfo(results, lbl) }))
                  .filter((x) => x.info.isBorderline);
                const roles = getSampleRoles(results);
                const baseSet = new Set(results.targetEvaluation.baseIndices || []);

                if (sigAttrs.length === 0 && borderlineAttrs.length === 0) return null;

                return (
                  <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          Hasil Uji Lanjutan Duncan (α = 0,05)
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Menampilkan {sigAttrs.length} atribut dengan ANOVA signifikan (p &lt; 0,05) · Subset 1 = tertinggi (a)
                        </div>
                      </div>
                      <StatusBadge tone="neutral" label={`${sigAttrs.length} Atribut Signifikan`} />
                    </div>

                    {sigAttrs.length > 0 && (
                      <div className={`grid grid-cols-1 ${sigAttrs.length > 1 ? 'xl:grid-cols-2' : ''} gap-4`}>
                        {sigAttrs.map((lbl) => {
                          const a = results.anovaResults[lbl];
                          if (!a) return null;
                          const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
                          const orderedDesc = roles
                            .map((role) => ({
                              role,
                              si: role.idx,
                              n: a.sampleNs[role.idx] ?? results.nPanelists,
                              mean: a.sampleMeans[role.idx] ?? 0,
                              group: a.duncanGroups[role.idx] || 'a',
                            }))
                            .sort((x, y) => y.mean - x.mean);
                          const notes = buildBtRthDuncanNarrative(results, lbl);

                          return (
                            <div
                              key={lbl}
                              className="rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-3.5 space-y-2.5 flex flex-col"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                                  Duncan_a — {lbl}
                                </span>
                                <span className="text-[10.5px] font-mono text-slate-500">
                                  {(() => {
                                    const pv = formatPValue(a.pValue);
                                    return pv.startsWith('<') ? `p ${pv}` : `p = ${pv}`;
                                  })()}
                                </span>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-xs border-collapse font-mono tabular-nums">
                                  <thead>
                                    <tr className="border-y border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 text-[10px] uppercase text-slate-500 font-sans">
                                      <th className="py-1.5 px-2 text-left">Nama Produk</th>
                                      <th className="py-1.5 px-2 text-right">N</th>
                                      <th className="py-1.5 px-2 text-center">Huruf</th>
                                      {subsets.map((_, si) => (
                                        <th key={si} className="py-1.5 px-2 text-right whitespace-nowrap">
                                          Subset {si + 1}
                                        </th>
                                      ))}
                                      <th className="py-1.5 px-2 text-left">Keterangan</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {orderedDesc.map((item) => {
                                      const ket = getDuncanRowKeterangan(
                                        item.si,
                                        item.group,
                                        orderedDesc,
                                        subsets.length,
                                        baseSet
                                      );
                                      return (
                                        <tr key={item.si}>
                                          <td className="py-1.5 px-2 font-sans font-medium text-slate-800 dark:text-slate-200">
                                            {item.role.displayName}
                                          </td>
                                          <td className="py-1.5 px-2 text-right text-slate-500">{item.n}</td>
                                          <td className="py-1.5 px-2 text-center font-bold text-blue-600 dark:text-blue-400">
                                            {item.group}
                                          </td>
                                          {subsets.map((sub, si) => {
                                            const hit = sub.find((it) => it.index === item.si);
                                            return (
                                              <td key={si} className="py-1.5 px-2 text-right font-semibold">
                                                {hit ? item.mean.toFixed(2) : ''}
                                              </td>
                                            );
                                          })}
                                          <td className="py-1.5 px-2 font-sans text-[11px] text-slate-600 dark:text-slate-300">
                                            {ket}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              </div>

                              {notes.length > 0 && (
                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                                  <div className="font-bold text-[10px] uppercase tracking-wider text-slate-500">
                                    Keterangan
                                  </div>
                                  {notes.map((pt, i) => (
                                    <p key={i}>{pt}</p>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {borderlineAttrs.length > 0 && (
                      <div className="rounded-lg border border-amber-200/90 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-1 text-[11px] text-amber-900 dark:text-amber-200">
                        <div className="font-bold text-[10.5px] uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Catatan Borderline — Atribut Tidak Beda Signifikan (p ≥ 0,05)
                        </div>
                        {borderlineAttrs.map(({ lbl, info }) => (
                          <p key={lbl}>• {info.detailNote}</p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Conclusions & Baseline-Aware Tindak Lanjut */}
              {conclusion && (
                <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-5 space-y-4">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100 mb-2.5">
                      Tindak Lanjut &amp; Rekomendasi R&amp;D
                    </div>
                    <ol className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-decimal pl-4">
                      {buildBaselineAwareActionPlan(results).map((pt, idx) => (
                        <li key={idx}>{pt}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                      Ringkasan Profil &amp; Temuan Statistik
                    </div>
                    <ConclusionBlock conclusion={conclusion} hideHeadline />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};
