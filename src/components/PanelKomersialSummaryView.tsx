import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Coins, Layers, TrendingUp } from 'lucide-react';
import type { AnalysisResults, DataRow } from '../types';
import { SAMPLE_COLORS } from '../data/presets';
import { fmtPctId } from '../reports/narrativeEngine';
import { buildHedonikPanelReport, SOMERS_STRENGTH_LEGEND } from '../reports/hedonikPanelReport';
import { SpiderChartCanvas } from './SpiderChartCanvas';

interface PanelKomersialSummaryViewProps {
  displayTitle: string;
  results: AnalysisResults;
  dataRows: DataRow[];
  isDark: boolean;
  isFullWidth: boolean;
}

export const PanelKomersialSummaryView: React.FC<PanelKomersialSummaryViewProps> = ({
  displayTitle,
  results,
  dataRows,
  isDark,
  isFullWidth,
}) => {
  const report = useMemo(() => buildHedonikPanelReport(results, dataRows), [results, dataRows]);
  const [selectedKetSampleIdx, setSelectedKetSampleIdx] = useState<number>(0);
  const [activeT2bTab, setActiveT2bTab] = useState<'keterangan' | 'kesimpulan'>('kesimpulan');

  const threshold = report.acceptanceThreshold;
  const k = results.numSamples;
  const passingCount = report.acceptanceSummaryRows.filter((r) => r.allTargetsPass).length;
  const topRank =
    results.preference.hasData && !results.preference.isTie ? results.preference.ranking[0] : null;

  // Summarize top Somers' d drivers across all samples
  const allDriverLabels = Array.from(
    new Set(report.somersTables.flatMap((st) => st.mainDriverLabels))
  );
  const topPriceSample = results.pricePerception.hasData
    ? [...results.pricePerception.samples].sort((a, b) => b.favorablePct - a.favorablePct)[0]
    : null;

  const safeKetIdx = Math.min(selectedKetSampleIdx, Math.max(0, report.keteranganBySample.length - 1));
  const activeKet = report.keteranganBySample[safeKetIdx];

  return (
    <>
      {/* Hero Banner */}
      <div className="rounded-xl bg-gradient-to-br from-slate-900 via-[#132038] to-slate-900 text-white p-5 shadow-md border border-slate-800 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-emerald-300/90">
              Panel Komersial Hedonik &middot; Acceptance Level T2B ≥ {threshold}%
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
              {k} Sampel
            </span>
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-emerald-200">
              T2B ≥ {threshold}% &middot; Somers&apos; d
            </span>
          </div>
        </div>
        <p className="text-sm font-medium text-slate-100 leading-relaxed bg-white/[0.07] border border-white/10 rounded-lg px-4 py-3">
          {report.executiveSummary.point1Overall}
        </p>
      </div>

      {/* 4 Hero KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Peringkat #1 */}
        <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Peringkat #1 (Borda)
            </span>
            <Award className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-center gap-2 min-w-0">
            {topRank && (
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: SAMPLE_COLORS[topRank.idx % SAMPLE_COLORS.length].hex }}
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
            {topRank
              ? `${topRank.score} poin (${topRank.percentage.toFixed(1)}%)`
              : results.preference.isTie
                ? 'Skor tertinggi sama'
                : 'Data ranking belum diisi'}
          </div>
        </div>

        {/* KPI 2: Lolos Acceptance Level */}
        <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Lolos Acceptance ≥{threshold}%
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {passingCount}/{k}
            </span>
            <span className="text-xs font-mono font-semibold text-slate-500">
              {k > 0 ? Math.round((passingCount / k) * 100) : 0}% Sampel
            </span>
          </div>
          <div className="space-y-1">
            <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${k > 0 ? Math.round((passingCount / k) * 100) : 0}%` }}
              />
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
              Lolos semua target (Overall, Recom, PI)
            </div>
          </div>
        </div>

        {/* KPI 3: Driver Utama Somers' d */}
        <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Driver Utama (Somers&apos; d)
            </span>
            <TrendingUp className="w-4 h-4 text-blue-500" />
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 capitalize">
            {allDriverLabels.length > 0 ? allDriverLabels.slice(0, 3).join(', ') : 'Profil menyeluruh'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            Korelasi signifikan (p &lt; 0,05)
          </div>
        </div>

        {/* KPI 4: Persepsi Harga (jika ada) atau Ringkasan Atribut */}
        {results.pricePerception.hasData && topPriceSample ? (
          <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Persepsi Harga
              </span>
              <Coins className="w-4 h-4 text-emerald-500" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                {Math.round(topPriceSample.favorablePct)}%
              </span>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
                {topPriceSample.sampleName}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {results.pricePerception.priceRangeLabel
                ? `Cukup murah–murah (${results.pricePerception.priceRangeLabel})`
                : 'Dinilai sesuai hingga murah'}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Cakupan Atribut
              </span>
              <Layers className="w-4 h-4 text-indigo-500" />
            </div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {results.spiderLabels.length}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Atribut hedonik · Skala 1–{results.scale.points}
            </div>
          </div>
        )}
      </div>

      {/* BAGIAN A — TABEL 1: JOINT T2B >= 75% */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Bagian A &middot; Uji Hedonik
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tabel 1. Tabel Silang Joint T2B (Atribut &times; Overall Liking, Recommend, Purchase Intent)
            </h4>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold">
              ≥ {threshold}% Lolos
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 font-semibold">
              &lt; {threshold}% Di Bawah Target
            </span>
          </div>
        </div>

        <div className={isFullWidth ? 'grid grid-cols-1 lg:grid-cols-2 gap-4' : 'space-y-4'}>
          {report.t2bTables.map((tbl, si) => {
            const color = SAMPLE_COLORS[si % SAMPLE_COLORS.length];
            return (
              <div
                key={tbl.sampleIdx}
                className="rounded-lg border border-slate-200/90 dark:border-slate-800 overflow-hidden"
              >
                <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color.hex }} />
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tbl.sampleName}
                    </span>
                  </div>
                  <span className="text-[10.5px] font-mono text-slate-500">n = {tbl.totalResponden}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-100/70 dark:bg-slate-800/40 text-[10.5px] font-sans font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200/80 dark:border-slate-800">
                        <th className="py-2 px-3 text-left">Atribut</th>
                        {tbl.targetAttrs.map((t) => (
                          <th key={t.key} className="py-2 px-2.5 text-center whitespace-nowrap">
                            {t.key === 'overall'
                              ? 'Overall'
                              : t.key === 'recommended'
                                ? 'Recommend'
                                : t.key === 'purchase_intent'
                                  ? 'Purchase Intent'
                                  : t.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {tbl.rows.map((row) => {
                        const isOv = row.sensoryKey === 'overall';
                        return (
                          <tr
                            key={row.sensoryKey}
                            className={isOv ? 'bg-slate-50/80 dark:bg-slate-800/30 font-bold' : ''}
                          >
                            <td className="py-2 px-3 font-sans text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {isOv ? 'Overall liking' : row.sensoryLabel}
                            </td>
                            {tbl.targetAttrs.map((t) => {
                              const pct = row.jointByTarget[t.key]?.pct ?? 0;
                              const pass = pct >= threshold - 1e-9;
                              return (
                                <td key={t.key} className="py-1.5 px-2 text-center whitespace-nowrap">
                                  <span
                                    className={`inline-block min-w-[54px] px-2 py-0.5 rounded font-semibold ${
                                      pass
                                        ? 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                        : 'bg-rose-100/90 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                                    }`}
                                  >
                                    {fmtPctId(pct, 1)}
                                  </span>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>

        {/* Interactive Keterangan Tabel 1 / Kesimpulan T2B */}
        <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800/80 p-0.5 border border-slate-200/80 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => setActiveT2bTab('kesimpulan')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeT2bTab === 'kesimpulan'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Kesimpulan T2B per Atribut
              </button>
              <button
                type="button"
                onClick={() => setActiveT2bTab('keterangan')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  activeT2bTab === 'keterangan'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Keterangan Tabel 1 (Detail Komentar)
              </button>
            </div>

            {activeT2bTab === 'keterangan' && (
              <div className="flex flex-wrap items-center gap-1">
                {report.keteranganBySample.map((ket, idx) => (
                  <button
                    key={ket.sampleIdx}
                    type="button"
                    onClick={() => setSelectedKetSampleIdx(idx)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer border ${
                      safeKetIdx === idx
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {ket.sampleName}
                  </button>
                ))}
              </div>
            )}
          </div>

          {activeT2bTab === 'kesimpulan' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {report.kesimpulanT2B.map((sec, idx) => (
                <div
                  key={sec.attrKey}
                  className="p-3.5 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-2"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {idx + 1}. {sec.attrLabel}
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {sec.items.map((it) => (
                      <p key={it.sampleIdx}>
                        <span className="font-bold text-slate-900 dark:text-white">{it.letter})</span>{' '}
                        {it.text}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            activeKet && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {activeKet.attributes.map((attr) => (
                    <div
                      key={attr.attrKey}
                      className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{attr.attrLabel}</span>
                        <span className="font-mono text-[11px]">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            Suka {attr.likePct}%
                          </span>
                          {' · '}
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            Tidak Suka {attr.dislikePct}%
                          </span>
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        <strong className="text-emerald-700 dark:text-emerald-400">Menyukai (4–5):</strong>{' '}
                        {attr.likeBullets.length > 0
                          ? attr.likeBullets.join(' ')
                          : 'Mayoritas panelis menyukai atribut ini.'}
                      </p>
                      <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                        <strong className="text-rose-700 dark:text-rose-400">Tidak Menyukai (1–2):</strong>{' '}
                        {attr.dislikeCount === 0
                          ? '0% (tidak ada panelis yang menyatakan ketidaksukaan).'
                          : attr.dislikeBullets.length > 0
                            ? attr.dislikeBullets.join(' ')
                            : `${attr.dislikePct}% panelis memberikan skor 1–2.`}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60">
                    <div className="font-bold text-emerald-900 dark:text-emerald-300 mb-1">
                      Overall yang Paling Disukai — {activeKet.sampleName}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeKet.overallMostLiked.length > 0
                        ? activeKet.overallMostLiked.join(' ')
                        : 'Tidak ada catatan spesifik.'}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60">
                    <div className="font-bold text-rose-900 dark:text-rose-300 mb-1">
                      Overall yang Tidak Disukai — {activeKet.sampleName}
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                      {activeKet.overallDisliked.length > 0
                        ? activeKet.overallDisliked.join(' ')
                        : 'Tidak ada catatan ketidaksukaan spesifik.'}
                    </p>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {/* BAGIAN A — TABEL 2: CORRELATION WITH SOMERS' D (SYMMETRIC) */}
      {report.somersTables.length > 0 && (
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Tabel 2. Correlation with Somers&apos; d (Symmetric — Ordinal by Ordinal)
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                * Signifikan (p &lt; 0,05) &middot; ns = tidak signifikan (p ≥ 0,05) &middot; – = diagonal / identik
              </p>
            </div>
          </div>

          <div className="space-y-4">
            {report.somersTables.map((st, si) => {
              const color = SAMPLE_COLORS[si % SAMPLE_COLORS.length];
              return (
                <div
                  key={st.sampleIdx}
                  className="rounded-lg border border-slate-200/90 dark:border-slate-800 overflow-hidden"
                >
                  <div className="px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color.hex }} />
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {st.sampleName}
                      </span>
                    </div>
                    {st.mainDriverLabels.length > 0 && (
                      <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 capitalize">
                        Driver utama: {st.mainDriverLabels.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100/70 dark:bg-slate-800/40 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 border-b border-slate-200/80 dark:border-slate-800">
                          <th className="py-2 px-3 text-left whitespace-nowrap">Atribut</th>
                          {st.targetAttrs.map((t) => (
                            <th key={t.key} className="py-2 px-2.5 text-center whitespace-nowrap">
                              {t.label}
                            </th>
                          ))}
                          <th className="py-2 px-3 text-left">Kesimpulan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                        {st.rows.map((row) => (
                          <tr key={row.attrKey}>
                            <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {row.attrKey === 'overall' ? 'Overall liking' : row.attrLabel}
                            </td>
                            {st.targetAttrs.map((t) => {
                              const c = row.cells[t.key];
                              return (
                                <td
                                  key={t.key}
                                  className="py-1.5 px-2 text-center font-mono tabular-nums whitespace-nowrap"
                                >
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded ${
                                      c?.isSig
                                        ? 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  >
                                    {c?.text ?? '–'}
                                  </span>
                                </td>
                              );
                            })}
                            <td className="py-2 px-3 text-slate-700 dark:text-slate-300 leading-relaxed min-w-[260px]">
                              {row.conclusion}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Kategori Hubungan Legend */}
          <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Kategori Hubungan Somers&apos; d
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {SOMERS_STRENGTH_LEGEND.slice(0, 5).map((leg) => (
                <div
                  key={leg.range}
                  className="px-2.5 py-1 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                >
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">{leg.range}</span>
                  <span className="text-slate-500 dark:text-slate-400"> · {leg.category}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EXECUTIVE SUMMARY (5 POIN) */}
      <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-3">
        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Executive Summary (5 Poin Utama)
        </h4>
        <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          <div className="p-3 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/60">
            <span className="font-bold text-blue-900 dark:text-blue-300">1. Pencapaian Overall Liking (T2B): </span>
            {report.executiveSummary.point1Overall}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                2. Atribut Penerimaan Tertinggi &amp; Terendah (T2B)
              </div>
              {report.executiveSummary.point2T2BHighlights.map((it) => (
                <p key={it.sampleName}>
                  <strong className="text-slate-900 dark:text-white">{it.letter}) {it.sampleName}:</strong> {it.text}
                </p>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                3. Faktor Utama (Driver) Berdasarkan Somers&apos; d
              </div>
              {report.executiveSummary.point3SomersDrivers.map((it) => (
                <p key={it.sampleName}>
                  <strong className="text-slate-900 dark:text-white">{it.letter}) {it.sampleName}:</strong> {it.text}
                </p>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                4. Ringkasan Alasan Nilai 1–3
              </div>
              {report.executiveSummary.point4LowScoreReasons.map((it) => (
                <p key={it.sampleName}>
                  <strong className="text-slate-900 dark:text-white">{it.letter}) {it.sampleName}:</strong> {it.text}
                </p>
              ))}
            </div>

            <div className="p-3 rounded-lg bg-slate-50/80 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="font-bold text-slate-900 dark:text-slate-100">
                5. Ringkasan Saran Perbaikan Panelis
              </div>
              {report.executiveSummary.point5Improvements.map((it) => (
                <p key={it.sampleName}>
                  <strong className="text-slate-900 dark:text-white">{it.letter}) {it.sampleName}:</strong> {it.text}
                </p>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* BAGIAN B — UJI RANKING PRODUK & PERSEPSI HARGA (OPSIONAL) */}
      <div className={results.pricePerception.hasData && isFullWidth ? 'grid grid-cols-1 xl:grid-cols-2 gap-4' : 'space-y-4'}>
        {/* Uji Ranking Produk */}
        <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-3">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              Bagian B &middot; Uji Ranking
            </div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tabel 1. Uji Ranking Produk (Pembobotan Borda)
            </h4>
          </div>

          {results.preference.hasData ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-sans font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-2 px-3 text-left">Sampel</th>
                      {Array.from({ length: k }, (_, i) => (
                        <th key={i} className="py-2 px-2 text-center whitespace-nowrap">
                          Rank {i + 1}
                        </th>
                      ))}
                      <th className="py-2 px-3 text-center">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {results.sampleNames.map((sName, si) => {
                      const item = results.preference.ranking.find((r) => r.idx === si);
                      const counts = item?.rankCounts || Array(k).fill(0);
                      const total = item?.score ?? 0;
                      const isTop = results.preference.ranking[0]?.idx === si;
                      return (
                        <tr
                          key={si}
                          className={
                            isTop ? 'bg-emerald-50/80 dark:bg-emerald-950/30 font-bold' : ''
                          }
                        >
                          <td className="py-2 px-3 font-sans text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {sName}
                          </td>
                          {counts.map((c, ci) => (
                            <td key={ci} className="py-2 px-2 text-center">
                              {c}
                            </td>
                          ))}
                          <td className="py-2 px-3 text-center font-bold text-emerald-700 dark:text-emerald-400">
                            {total}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                {report.rankingConclusions.map((rc, idx) => (
                  <p key={rc.sampleIdx}>
                    <strong className="text-slate-900 dark:text-white">{idx + 1}.</strong> {rc.text}
                  </p>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs italic text-slate-500">Belum ada data urutan ranking pada kolom PREFERENSI.</p>
          )}
        </div>

        {/* Optional Persepsi Harga Jual Menu */}
        {results.pricePerception.hasData && (
          <div className="rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-3">
            <div>
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                Bagian B &middot; Persepsi Harga (Opsional)
              </div>
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Tabel 2. Persepsi Harga Jual Menu
                {results.pricePerception.priceRangeLabel ? ` (${results.pricePerception.priceRangeLabel})` : ''}
              </h4>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-sans font-semibold text-slate-600 dark:text-slate-300">
                    <th className="py-2 px-3 text-left">Parameter</th>
                    {results.pricePerception.samples.map((s) => (
                      <th key={s.sampleIdx} className="py-2 px-2.5 text-center whitespace-nowrap">
                        {s.sampleName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {results.pricePerception.categories.map((cat, ci) => (
                    <tr key={cat}>
                      <td className="py-2 px-3 font-sans text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {cat}
                      </td>
                      {results.pricePerception.samples.map((s) => (
                        <td key={s.sampleIdx} className="py-2 px-2.5 text-center whitespace-nowrap">
                          {s.total > 0 ? `${s.counts[ci] ?? 0} (${Math.round(s.pcts[ci] ?? 0)}%)` : '–'}
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-slate-50/90 dark:bg-slate-800/40 font-bold">
                    <td className="py-2 px-3 font-sans">Total</td>
                    {results.pricePerception.samples.map((s) => (
                      <td key={s.sampleIdx} className="py-2 px-2.5 text-center">
                        {s.total > 0 ? `${s.total} (100%)` : '–'}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
              {report.priceConclusions.map((pc) => (
                <p key={pc.sampleIdx}>
                  <strong className="text-slate-900 dark:text-white">{pc.letter}) {pc.sampleName}:</strong> {pc.text}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Complementary Spider Web + Status Penerimaan Summary Table */}
      <div className={isFullWidth ? 'grid grid-cols-1 xl:grid-cols-12 gap-4' : 'space-y-4'}>
        <div className={isFullWidth ? 'xl:col-span-5 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4' : 'rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4'}>
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-2">
            Profil Sensori Komparatif (Spider Web)
          </div>
          <div className="flex items-center justify-center">
            <SpiderChartCanvas results={results} isDark={isDark} width={440} height={300} />
          </div>
        </div>

        <div className={isFullWidth ? 'xl:col-span-7 rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-3' : 'rounded-xl border border-slate-200/90 dark:border-slate-800/90 bg-white dark:bg-[#0f1625] surface-card p-4 space-y-3'}>
          <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Ringkasan Status Penerimaan &amp; Tindak Lanjut (vs Acceptance Level ≥ {threshold}%)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/50 border-y border-slate-200/80 dark:border-slate-800 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300">
                  <th className="py-2 px-2.5 text-left">Sampel</th>
                  <th className="py-2 px-2.5 text-center">Overall T2B</th>
                  <th className="py-2 px-2.5 text-center">Status</th>
                  <th className="py-2 px-2.5 text-left">Prioritas Perbaikan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {report.acceptanceSummaryRows.map((ar) => (
                  <tr key={ar.sampleIdx}>
                    <td className="py-2 px-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {ar.sampleName}
                    </td>
                    <td className="py-2 px-2.5 text-center font-mono font-bold">
                      {fmtPctId(ar.overallT2B, 1)}
                    </td>
                    <td className="py-2 px-2.5 text-center">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                          ar.statusTone === 'pass'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : ar.statusTone === 'fail'
                              ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {ar.statusLabel}
                      </span>
                    </td>
                    <td className="py-2 px-2.5 text-slate-600 dark:text-slate-300">{ar.priorityImprovement}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 pt-1">
            {report.actionPlan.map((act, idx) => (
              <p key={idx}>
                <strong className="text-slate-900 dark:text-white">{idx + 1}. {act.label}:</strong> {act.text}
              </p>
            ))}
          </div>
        </div>
      </div>
    </>
  );
};
