import React, { useEffect, useState } from 'react';
import {
  BarChart2,
  Check,
  ChevronRight,
  Columns2,
  Crosshair,
  FileBarChart,
  LayoutGrid,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import type { StatisticalMethod, TargetConfig, TestMode } from '../types';
import { SAMPLE_COLORS } from '../data/presets';

export type WorkspaceTab = 'data' | 'output' | 'summary';
export type WorkspaceLayout = 'tabs' | 'split';

const SIDEBAR_KEY = 'webspss_v4_sidebar_collapsed';
const LOGO_SRC = '/assets/aistudio/image_dfeb4132.png';

interface WorkspaceSidebarProps {
  projectName: string;
  onProjectNameChange: (name: string) => void;
  panelDate: string;
  onPanelDateChange: (date: string) => void;
  testMode: TestMode;
  onToggleMode: () => void;
  statisticalMethod: StatisticalMethod;
  onChangeStatisticalMethod: (method: StatisticalMethod) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  numSamples: number;
  onSelectPreset: (k: number) => void;
  sampleNames: string[];
  onApplySampleNames: (names: string[]) => void;
  onResetSampleNames: () => void;
  onRandomBlindCodes: () => void;
  onOpenVariables: () => void;
  onOpenTarget: () => void;
  targetConfig: TargetConfig;
  nPanelists: number;
  activeVarCount: number;
  onRunStandard: () => void;
  onRunPro: () => void;
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  layoutMode: WorkspaceLayout;
  onChangeLayoutMode: (mode: WorkspaceLayout) => void;
  hasResults: boolean;
  hasSummary: boolean;
  isStale: boolean;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  projectName,
  onProjectNameChange,
  panelDate,
  onPanelDateChange,
  testMode,
  onToggleMode,
  statisticalMethod,
  onChangeStatisticalMethod,
  isDark,
  onToggleTheme,
  numSamples,
  onSelectPreset,
  sampleNames,
  onApplySampleNames,
  onResetSampleNames,
  onRandomBlindCodes,
  onOpenVariables,
  onOpenTarget,
  targetConfig,
  nPanelists,
  activeVarCount,
  onRunStandard,
  onRunPro,
  activeTab,
  onSelectTab,
  layoutMode,
  onChangeLayoutMode,
  hasResults,
  hasSummary,
  isStale,
}) => {
  const [draftNames, setDraftNames] = useState<string[]>(sampleNames);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    setDraftNames(sampleNames);
  }, [sampleNames, numSamples]);

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
    } catch {
      // ignore
    }
  }, [collapsed]);

  // Keyboard shortcut Ctrl+B / Cmd+B to toggle sidebar collapse on desktop
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setCollapsed((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hasNameEdits = sampleNames
    .slice(0, numSamples)
    .some((n, i) => (draftNames[i] ?? '').trim() !== n);

  const handleApply = () => {
    const used = new Map<string, number>();
    const cleaned = draftNames.slice(0, numSamples).map((name, i) => {
      const base = name.trim() || `Sampel ${['A', 'B', 'C', 'D', 'E'][i]}`;
      const lower = base.toLowerCase();
      const count = (used.get(lower) ?? 0) + 1;
      used.set(lower, count);
      return count === 1 ? base : `${base} (${count})`;
    });
    onApplySampleNames(cleaned);
  };

  const handleMobileTabSelect = (tab: WorkspaceTab) => {
    if (layoutMode !== 'tabs') {
      onChangeLayoutMode('tabs');
    }
    onSelectTab(tab);
  };

  const configPanelContent = (
    <div className="space-y-3.5">
      {/* Proyek & Tanggal Pengujian */}
      <div className="space-y-2">
        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Nama Proyek / Batch
          </label>
          <input
            type="text"
            aria-label="Nama Proyek"
            value={projectName}
            onChange={(e) => onProjectNameChange(e.target.value)}
            placeholder="Contoh: Uji Rasa Batch #04"
            className="w-full h-8 px-2.5 text-xs font-medium rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-100 placeholder:text-slate-500 focus:outline-none focus:bg-slate-950 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label
              htmlFor="panel-date-input"
              className="block text-[10px] font-bold uppercase tracking-wider text-slate-400"
            >
              Tanggal Pengujian
            </label>
            {panelDate && (
              <button
                type="button"
                onClick={() => onPanelDateChange('')}
                className="text-[10px] text-slate-500 hover:text-slate-300 cursor-pointer"
                title="Kosongkan tanggal pengujian"
              >
                Reset
              </button>
            )}
          </div>
          <input
            id="panel-date-input"
            type="date"
            aria-label="Tanggal Pengujian"
            value={panelDate}
            onChange={(e) => onPanelDateChange(e.target.value)}
            className="w-full h-8 px-2.5 text-xs font-mono rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-100 [color-scheme:dark] focus:outline-none focus:bg-slate-950 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
          />
        </div>
      </div>

      {/* Mode Uji Segmented Control */}
      <div className="space-y-1">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Mode Evaluasi (1–5)
        </span>
        <div className="grid grid-cols-2 p-0.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <button
            type="button"
            onClick={() => {
              if (testMode !== 'hedonik') onToggleMode();
            }}
            className={`h-7 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              testMode === 'hedonik'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Hedonik
          </button>
          <button
            type="button"
            onClick={() => {
              if (testMode !== 'deskriptif') onToggleMode();
            }}
            className={`h-7 rounded-md text-xs font-semibold transition-all cursor-pointer ${
              testMode === 'deskriptif'
                ? 'bg-teal-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Deskriptif
          </button>
        </div>
      </div>

      {/* Metode Uji Statistik */}
      {numSamples > 1 && (
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Metode Statistik
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {statisticalMethod === 'anova_duncan' ? 'IBM SPSS' : 'Asumsi'}
            </span>
          </div>
          <div
            role="group"
            aria-label="Metode Statistik"
            className="grid grid-cols-2 p-0.5 rounded-lg bg-slate-950/80 border border-slate-800"
          >
            <button
              type="button"
              onClick={() => onChangeStatisticalMethod('anova_duncan')}
              title="One-Way ANOVA + Duncan α = 0,05 (selaras output IBM SPSS)"
              className={`h-7 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                statisticalMethod === 'anova_duncan'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ANOVA + Duncan
            </button>
            <button
              type="button"
              onClick={() => onChangeStatisticalMethod('auto_fallback')}
              title="Uji Asumsi Shapiro-Wilk & Levene → Friedman Fallback / Two-Way RCBD"
              className={`h-7 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                statisticalMethod === 'auto_fallback'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Auto-Fallback
            </button>
          </div>
        </div>
      )}

      {/* Jumlah Sampel */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Jumlah Sampel
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            {numSamples === 1 ? 'Mode QC' : `${numSamples} Perlakuan`}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1 p-0.5 rounded-lg bg-slate-950/80 border border-slate-800">
          {[1, 2, 3, 4, 5].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onSelectPreset(k)}
              title={k === 1 ? 'Mode QC 1 Sampel' : `Preset ${k} Sampel`}
              className={`h-7 rounded-md text-[11px] font-mono font-semibold transition-all cursor-pointer ${
                numSamples === k
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
              }`}
            >
              {k === 1 ? '1 QC' : k}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Sampel Aktif */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Kode / Nama Sampel
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onRandomBlindCodes}
              title="Acak Blind Code 3 digit & sinkronkan Preferensi"
              className="h-5 px-1.5 rounded text-[10px] font-medium text-slate-400 hover:bg-white/10 hover:text-white flex items-center gap-1 cursor-pointer transition-colors"
            >
              <Shuffle className="w-3 h-3" />
              <span>Blind</span>
            </button>
            <button
              type="button"
              onClick={onResetSampleNames}
              title="Reset nama sampel default"
              className="h-5 w-5 rounded text-slate-400 hover:bg-white/10 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="space-y-1">
          {Array.from({ length: numSamples }).map((_, idx) => {
            const color = SAMPLE_COLORS[idx % SAMPLE_COLORS.length];
            const letter = ['A', 'B', 'C', 'D', 'E'][idx];
            return (
              <div
                key={idx}
                className="flex items-center gap-2 h-7 px-2 rounded-lg border border-slate-800 bg-slate-900/80 focus-within:bg-slate-950 focus-within:border-blue-500 transition-colors"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: color.hex }}
                />
                <span className="text-[10px] font-mono font-bold text-slate-500 w-3 shrink-0">
                  {letter}
                </span>
                <input
                  type="text"
                  aria-label={`Nama Sampel ${letter}`}
                  value={draftNames[idx] ?? ''}
                  onChange={(e) => {
                    const v = e.target.value;
                    setDraftNames((prev) => {
                      const next = [...prev];
                      next[idx] = v;
                      return next;
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleApply();
                  }}
                  className="flex-1 min-w-0 text-xs font-medium bg-transparent text-slate-100 focus:outline-none"
                />
              </div>
            );
          })}
        </div>

        {hasNameEdits && (
          <button
            type="button"
            onClick={handleApply}
            className="w-full h-7 rounded-md bg-blue-600 text-white text-[11px] font-semibold hover:bg-blue-500 flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Terapkan Perubahan Nama</span>
          </button>
        )}
      </div>

      {/* Parameter Studi */}
      <div className="space-y-1.5">
        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Parameter Studi
        </span>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onOpenVariables();
              setMobileDrawerOpen(false);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/75 hover:border-slate-700 hover:bg-slate-800/80 flex items-center justify-between text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-6 h-6 rounded-md bg-slate-800 text-slate-300 flex items-center justify-center shrink-0 group-hover:bg-blue-600/20 group-hover:text-blue-300 transition-colors">
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 leading-tight">
                  Atribut Sensorik
                </div>
                <div className="text-[10.5px] font-mono text-slate-400">
                  {activeVarCount} variabel aktif
                </div>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenTarget();
              setMobileDrawerOpen(false);
            }}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/75 hover:border-slate-700 hover:bg-slate-800/80 flex items-center justify-between text-left transition-all cursor-pointer group"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${
                  targetConfig.enabled === false
                    ? 'bg-slate-800 text-slate-400'
                    : 'bg-blue-500/15 text-blue-400'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 leading-tight">
                  Target Benchmark
                </div>
                <div
                  className={`text-[10.5px] font-mono truncate ${
                    targetConfig.enabled === false ? 'text-slate-400' : 'text-blue-300'
                  }`}
                >
                  {targetConfig.enabled === false
                    ? 'Tanpa Target'
                    : numSamples === 1
                      ? `QC ≥ ${targetConfig.numericTarget.toFixed(1)}`
                      : targetConfig.rawInput || 'Belum diatur'}
                </div>
              </div>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* ==================== DESKTOP DARK-NAVY COLLAPSIBLE SIDEBAR (lg+) ==================== */}
      <aside
        id="workspaceSidebar"
        className={`hidden lg:flex shrink-0 flex-col bg-[#0f172a] dark:bg-[#090f1d] text-slate-100 border-r border-slate-800/90 h-full overflow-hidden z-20 transition-[width] duration-200 ease-out ${
          collapsed ? 'w-[62px]' : 'w-[272px]'
        }`}
      >
        {collapsed ? (
          /* ---------- COLLAPSED ICON RAIL (62px) ---------- */
          <div className="flex flex-col items-center h-full py-2.5 px-1.5 justify-between">
            {/* Top: Logo + Expand */}
            <div className="flex flex-col items-center gap-2 w-full">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                title="Perbesar Sidebar (Ctrl+B)"
                aria-label="Perbesar Sidebar"
                className="w-9 h-9 rounded-lg bg-white p-0.5 shadow-sm ring-1 ring-white/20 overflow-hidden hover:ring-blue-400 transition-all cursor-pointer"
              >
                <img
                  src={LOGO_SRC}
                  alt="WebSPSS Logo"
                  className="w-full h-full object-contain"
                />
              </button>

              <button
                type="button"
                onClick={() => setCollapsed(false)}
                title="Buka Sidebar (Ctrl+B)"
                aria-label="Buka Sidebar"
                className="w-9 h-8 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>

              <div className="w-7 h-px bg-slate-800 my-1" />

              {/* Collapsed Nav Icons */}
              {layoutMode === 'tabs' && (
                <nav role="tablist" aria-label="Navigasi Ringkas" className="flex flex-col items-center gap-1.5 w-full">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'data'}
                    onClick={() => onSelectTab('data')}
                    title={`Data Editor (n=${nPanelists})`}
                    className={`w-10 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative ${
                      activeTab === 'data'
                        ? 'bg-blue-600/25 text-blue-300 ring-1 ring-blue-500/40'
                        : 'text-slate-400 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <Table2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'output'}
                    onClick={() => onSelectTab('output')}
                    title="Output Statistik"
                    className={`w-10 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative ${
                      activeTab === 'output'
                        ? 'bg-blue-600/25 text-blue-300 ring-1 ring-blue-500/40'
                        : 'text-slate-400 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <BarChart2 className="w-4 h-4" />
                    {hasResults && (
                      <span
                        className={`absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full ${
                          isStale ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'summary'}
                    onClick={() => onSelectTab('summary')}
                    title="Executive Summary"
                    className={`w-10 h-9 rounded-lg flex items-center justify-center transition-all cursor-pointer relative ${
                      activeTab === 'summary'
                        ? 'bg-blue-600/25 text-blue-300 ring-1 ring-blue-500/40'
                        : 'text-slate-400 hover:bg-white/[0.07] hover:text-white'
                    }`}
                  >
                    <FileBarChart className="w-4 h-4" />
                    {hasResults && hasSummary && (
                      <span
                        className={`absolute top-1.5 right-2 w-1.5 h-1.5 rounded-full ${
                          isStale ? 'bg-amber-400' : 'bg-blue-400'
                        }`}
                      />
                    )}
                  </button>
                </nav>
              )}

              <div className="w-7 h-px bg-slate-800 my-1" />

              {/* Quick Parameter Icons */}
              <button
                type="button"
                onClick={onOpenVariables}
                title={`Atribut Sensorik (${activeVarCount} aktif)`}
                className="w-10 h-9 rounded-lg text-slate-400 hover:bg-white/[0.07] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenTarget}
                title="Target Benchmark"
                className="w-10 h-9 rounded-lg text-slate-400 hover:bg-white/[0.07] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                <Crosshair className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeLayoutMode(layoutMode === 'tabs' ? 'split' : 'tabs')}
                title={layoutMode === 'tabs' ? 'Beralih ke Split 3-Panel' : 'Beralih ke Tab Modern'}
                className="w-10 h-9 rounded-lg text-slate-400 hover:bg-white/[0.07] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                {layoutMode === 'tabs' ? (
                  <Columns2 className="w-4 h-4" />
                ) : (
                  <LayoutGrid className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Bottom: Theme + Run CTAs */}
            <div className="flex flex-col items-center gap-1.5 w-full pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
                title={isDark ? 'Mode Terang' : 'Mode Gelap'}
                className="w-10 h-8 rounded-lg text-slate-400 hover:bg-white/[0.08] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
              >
                {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onRunPro}
                title="Jalankan Analisis Profesional"
                aria-label="Analisis Profesional"
                className="w-10 h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white shadow-sm flex items-center justify-center cursor-pointer transition-colors"
              >
                <Sparkles className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onRunStandard}
                title="Jalankan Analisis Lengkap"
                aria-label="Analisis Lengkap"
                className="w-10 h-8 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] text-slate-200 border border-white/10 flex items-center justify-center cursor-pointer transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          /* ---------- EXPANDED DARK-NAVY SIDEBAR (272px) ---------- */
          <>
            {/* Brand Header */}
            <div className="h-13 px-3.5 border-b border-slate-800/90 flex items-center justify-between gap-2 shrink-0 bg-[#0c1324]">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-white p-0.5 shadow-sm ring-1 ring-white/20 overflow-hidden shrink-0">
                  <img
                    src={LOGO_SRC}
                    alt="WebSPSS Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="leading-tight min-w-0">
                  <div className="text-sm font-bold tracking-tight text-white">WebSPSS</div>
                  <div className="text-[10px] font-medium text-slate-400 truncate">
                    Sensory Analytics Suite
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
                  title={isDark ? 'Mode Terang' : 'Mode Gelap'}
                  className="h-7 w-7 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setCollapsed(true)}
                  aria-label="Perkecil Sidebar"
                  title="Perkecil Sidebar (Ctrl+B)"
                  className="h-7 w-7 rounded-md bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <PanelLeftClose className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Scrollable Navigation + Configuration */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5">
              {/* Primary Workspace Navigation */}
              <div className="space-y-1">
                <div className="px-1 pb-0.5 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Ruang Kerja
                  </span>
                  <div className="inline-flex rounded-md bg-slate-950/80 p-0.5 border border-slate-800">
                    <button
                      type="button"
                      onClick={() => onChangeLayoutMode('tabs')}
                      title="Tampilan Tab Modern"
                      className={`h-5 px-1.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        layoutMode === 'tabs'
                          ? 'bg-slate-800 text-blue-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <LayoutGrid className="w-2.5 h-2.5" />
                      <span>Tab</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLayoutMode('split')}
                      title="Tampilan Split 3-Panel"
                      className={`h-5 px-1.5 rounded text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                        layoutMode === 'split'
                          ? 'bg-slate-800 text-blue-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Columns2 className="w-2.5 h-2.5" />
                      <span>Split</span>
                    </button>
                  </div>
                </div>

                {layoutMode === 'tabs' && (
                  <nav role="tablist" aria-label="Navigasi Ruang Kerja" className="space-y-0.5">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'data'}
                      onClick={() => onSelectTab('data')}
                      className={`w-full h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'data'
                          ? 'bg-blue-600/20 text-blue-300 ring-1 ring-blue-500/35'
                          : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Table2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Data Editor</span>
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        n={nPanelists}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'output'}
                      onClick={() => onSelectTab('output')}
                      className={`w-full h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'output'
                          ? 'bg-blue-600/20 text-blue-300 ring-1 ring-blue-500/35'
                          : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <BarChart2 className="w-3.5 h-3.5 shrink-0" />
                        <span>Output Statistik</span>
                      </span>
                      {hasResults && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isStale ? 'bg-amber-400' : 'bg-emerald-400'
                          }`}
                        />
                      )}
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'summary'}
                      onClick={() => onSelectTab('summary')}
                      className={`w-full h-8 px-2.5 rounded-lg text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                        activeTab === 'summary'
                          ? 'bg-blue-600/20 text-blue-300 ring-1 ring-blue-500/35'
                          : 'text-slate-300/85 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <FileBarChart className="w-3.5 h-3.5 shrink-0" />
                        <span>Executive Summary</span>
                      </span>
                      {hasResults && hasSummary && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isStale ? 'bg-amber-400' : 'bg-blue-400'
                          }`}
                        />
                      )}
                    </button>
                  </nav>
                )}
              </div>

              <div className="h-px bg-slate-800/90" />

              {/* Study Config Panel */}
              {configPanelContent}
            </div>

            {/* Pinned Analysis Execution Footer */}
            <div className="p-3 border-t border-slate-800/90 bg-[#0b1120] space-y-1.5 shrink-0">
              <button
                type="button"
                onClick={onRunPro}
                className="w-full h-9 px-3 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisis Profesional</span>
              </button>
              <button
                type="button"
                onClick={onRunStandard}
                className="w-full h-8 px-3 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-slate-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Analisis Lengkap</span>
              </button>
            </div>
          </>
        )}
      </aside>

      {/* ==================== MOBILE / TABLET HEADER + TAB BAR (< lg) ==================== */}
      <header
        id="mobileHeader"
        className="lg:hidden shrink-0 z-30 border-b border-slate-200 dark:border-slate-800"
      >
        {/* Row 1: Dark Navy Brand Header */}
        <div className="px-3 h-12 bg-[#0f172a] text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Buka Pengaturan Studi"
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-md bg-white p-0.5 ring-1 ring-white/20 overflow-hidden shrink-0">
                <img
                  src={LOGO_SRC}
                  alt="WebSPSS Logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="text-sm font-bold tracking-tight text-white truncate">
                WebSPSS
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRunPro}
              className="h-8 px-2.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Profesional</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Row 2: Clean 3-Tab Mobile Navigation */}
        <nav
          role="tablist"
          aria-label="Navigasi Mobile"
          className="grid grid-cols-3 bg-white dark:bg-[#0d1320] px-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'data'}
            onClick={() => handleMobileTabSelect('data')}
            className={`h-10 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'data'
                ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            <span>Data</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'output'}
            onClick={() => handleMobileTabSelect('output')}
            className={`h-10 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'output'
                ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            <span>Output</span>
            {hasResults && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${isStale ? 'bg-amber-500' : 'bg-emerald-500'}`}
              />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'summary'}
            onClick={() => handleMobileTabSelect('summary')}
            className={`h-10 text-xs font-semibold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
              activeTab === 'summary'
                ? 'border-blue-600 text-blue-700 dark:text-blue-400'
                : 'border-transparent text-slate-500 dark:text-slate-400'
            }`}
          >
            <FileBarChart className="w-3.5 h-3.5" />
            <span>Summary</span>
            {hasResults && hasSummary && (
              <span
                className={`w-1.5 h-1.5 rounded-full ${isStale ? 'bg-amber-500' : 'bg-blue-500'}`}
              />
            )}
          </button>
        </nav>
      </header>

      {/* Mobile Slide-Over Dark-Navy Config Drawer */}
      {mobileDrawerOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div
            className="w-[300px] max-w-[85vw] h-full bg-[#0f172a] text-slate-100 shadow-2xl flex flex-col overflow-hidden border-r border-slate-800"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-12 px-4 border-b border-slate-800 flex items-center justify-between shrink-0 bg-[#0c1324]">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-white p-0.5 overflow-hidden shrink-0">
                  <img
                    src={LOGO_SRC}
                    alt="WebSPSS Logo"
                    className="w-full h-full object-contain"
                  />
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Konfigurasi Studi
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Tutup Menu"
                className="p-1 rounded-md text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{configPanelContent}</div>
            <div className="p-3.5 border-t border-slate-800 bg-[#0b1120] space-y-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onRunPro();
                  setMobileDrawerOpen(false);
                }}
                className="w-full h-9 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Analisis Profesional</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRunStandard();
                  setMobileDrawerOpen(false);
                }}
                className="w-full h-8 rounded-lg bg-white/[0.06] border border-white/10 text-xs font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Analisis Lengkap</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
