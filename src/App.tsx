import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AnalysisResults,
  ChatAction,
  DataRow,
  ProjectSnapshot,
  StatisticalMethod,
  TargetConfig,
  TestMode,
  ToastItem,
  VariableDefs,
} from './types';
import {
  DEFAULT_DESKRIPTIF_VARS,
  DEFAULT_HEDONIK_VARS,
  HEDONIC_ONLY_VARS,
  buildPresetData,
  generateColumns,
  getCellRef,
  getDefaultTargetForSampleCount,
  getDefaultVarDefsForMode,
  inspectSensoryDataQuality,
  remapPreferencesOnRename,
} from './data/presets';
import { parseTargetString, runFullAnalysis } from './stats/statistics';
import type { ImportedDataset } from './importers/excelImport';
import {
  downloadCSV,
  downloadFullExcel,
  downloadSummaryExcel,
  exportProjectJSON,
} from './exporters/excelExport';
import { downloadLhpDocx } from './exporters/docxExport';
import { exportReportPDF } from './exporters/pdfExport';
import {
  WorkspaceSidebar,
  type WorkspaceLayout,
  type WorkspaceTab,
} from './components/WorkspaceSidebar';
import { DataEditor } from './components/DataEditor';
import { OutputViewer } from './components/OutputViewer';
import { SummaryViewer } from './components/SummaryViewer';
import {
  CustomDialogModal,
  ExportModal,
  ImportExcelModal,
  TargetModal,
  ToastContainer,
  VariableManagerModal,
  type DialogState,
} from './components/Modals';
import { ChatbotWidget } from './components/ChatbotWidget';

const STORAGE_KEY = 'webspss_v4_state';
const THEME_KEY = 'webspss_v4_theme';
const LAYOUT_KEY = 'webspss_v4_layout';
const MAX_UNDO = 50;

interface UndoEntry {
  dataRows: DataRow[];
  sampleNames: string[];
  numSamples: number;
  activeVariables: string[];
  variableDefs: VariableDefs;
  testMode: TestMode;
  targetConfig: TargetConfig;
  panelDate: string;
}

function createInitialState(): ProjectSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ProjectSnapshot>;
      if (
        parsed &&
        Array.isArray(parsed.dataRows) &&
        parsed.dataRows.length > 0 &&
        Array.isArray(parsed.activeVariables) &&
        parsed.activeVariables.length > 0 &&
        parsed.variableDefs
      ) {
        const k = Math.min(5, Math.max(1, Number(parsed.numSamples) || 4));
        const mode: TestMode = parsed.testMode === 'deskriptif' ? 'deskriptif' : 'hedonik';
        const cols = generateColumns(k, parsed.activeVariables, parsed.variableDefs);
        return {
          projectName: typeof parsed.projectName === 'string' ? parsed.projectName : 'Evaluasi Sensorik R&D',
          panelDate: typeof parsed.panelDate === 'string' ? parsed.panelDate : undefined,
          numSamples: k,
          sampleNames:
            Array.isArray(parsed.sampleNames) && parsed.sampleNames.length >= k
              ? parsed.sampleNames.slice(0, k)
              : ['A', 'B', 'C', 'D', 'E'].slice(0, k).map((l) => `Sampel ${l}`),
          dataColumns: cols,
          dataRows: parsed.dataRows,
          variableDefs: parsed.variableDefs,
          activeVariables: parsed.activeVariables,
          testMode: mode,
          statisticalMethod:
            parsed.statisticalMethod === 'auto_fallback' ? 'auto_fallback' : 'anova_duncan',
          targetConfig: parsed.targetConfig || getDefaultTargetForSampleCount(k),
        };
      }
    }
  } catch {
    // Fallback to clean default preset
  }

  const varDefs = getDefaultVarDefsForMode('hedonik');
  const activeVars = [...DEFAULT_HEDONIK_VARS];
  const preset = buildPresetData(4, 'hedonik', activeVars, varDefs);
  return {
    projectName: 'Evaluasi Sensorik R&D',
    numSamples: 4,
    sampleNames: preset.sampleNames,
    dataColumns: generateColumns(4, activeVars, varDefs),
    dataRows: preset.dataRows,
    variableDefs: varDefs,
    activeVariables: activeVars,
    testMode: 'hedonik',
    statisticalMethod: 'anova_duncan',
    targetConfig: preset.targetConfig,
  };
}

export function App() {
  const initial = useMemo(() => createInitialState(), []);

  const [projectName, setProjectName] = useState<string>(initial.projectName);
  const [panelDate, setPanelDate] = useState<string>(initial.panelDate || '');
  const [numSamples, setNumSamples] = useState<number>(initial.numSamples);
  const [sampleNames, setSampleNames] = useState<string[]>(initial.sampleNames);
  const [testMode, setTestMode] = useState<TestMode>(initial.testMode);
  const [statisticalMethod, setStatisticalMethod] = useState<StatisticalMethod>(
    initial.statisticalMethod || 'anova_duncan'
  );
  const [variableDefs, setVariableDefs] = useState<VariableDefs>(initial.variableDefs);
  const [activeVariables, setActiveVariables] = useState<string[]>(initial.activeVariables);
  const [dataRows, setDataRows] = useState<DataRow[]>(initial.dataRows);
  const [targetConfig, setTargetConfig] = useState<TargetConfig>(initial.targetConfig);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);

  // Analysis & Summary state
  const [analysisResults, setAnalysisResults] = useState<AnalysisResults | null>(null);
  const [lastIsGold, setLastIsGold] = useState<boolean>(true);
  const [summaryGenerated, setSummaryGenerated] = useState<boolean>(false);
  const [isAnalysisStale, setIsAnalysisStale] = useState<boolean>(false);

  // Modern Tabbed Workspace (default) + optional Desktop Split View
  const [layoutMode, setLayoutMode] = useState<WorkspaceLayout>(() => {
    try {
      return localStorage.getItem(LAYOUT_KEY) === 'split' ? 'split' : 'tabs';
    } catch {
      return 'tabs';
    }
  });
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('data');

  useEffect(() => {
    try {
      localStorage.setItem(LAYOUT_KEY, layoutMode);
    } catch {
      // ignore
    }
  }, [layoutMode]);

  // Desktop vertical split ratio on right panel (Output top % vs Summary bottom %)
  const [outputSplitPct, setOutputSplitPct] = useState<number>(56);
  const rightPaneRef = useRef<HTMLDivElement | null>(null);
  const isResizingRef = useRef<boolean>(false);

  // Modals & Toasts
  const [varModalOpen, setVarModalOpen] = useState(false);
  const [targetModalOpen, setTargetModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [exportModal, setExportModal] = useState<{
    open: boolean;
    kind: 'full_excel' | 'summary_excel' | 'lhp_docx' | 'csv' | 'json';
    title: string;
    defaultName: string;
  }>({ open: false, kind: 'full_excel', title: '', defaultName: '' });
  const [dialog, setDialog] = useState<DialogState>({ open: false, title: '', message: '' });
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dataColumns = useMemo(
    () => generateColumns(numSamples, activeVariables, variableDefs),
    [numSamples, activeVariables, variableDefs]
  );

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Auto-save project snapshot to localStorage (debounced)
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const snapshot: ProjectSnapshot = {
          projectName,
          panelDate: panelDate || undefined,
          numSamples,
          sampleNames,
          dataColumns,
          dataRows,
          variableDefs,
          activeVariables,
          testMode,
          statisticalMethod,
          targetConfig,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
      } catch {
        // ignore storage quota errors
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [
    projectName,
    panelDate,
    numSamples,
    sampleNames,
    dataColumns,
    dataRows,
    variableDefs,
    activeVariables,
    testMode,
    statisticalMethod,
    targetConfig,
  ]);

  const addToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const pushUndoSnapshot = useCallback(() => {
    const entry: UndoEntry = {
      dataRows: dataRows.map((r) => ({ ...r })),
      sampleNames: [...sampleNames],
      numSamples,
      activeVariables: [...activeVariables],
      variableDefs: JSON.parse(JSON.stringify(variableDefs)),
      testMode,
      targetConfig: {
        ...targetConfig,
        treatments: [...targetConfig.treatments],
        baselines: [...targetConfig.baselines],
      },
      panelDate,
    };
    setUndoStack((prev) => [...prev.slice(-(MAX_UNDO - 1)), entry]);
    setRedoStack([]);
  }, [dataRows, sampleNames, numSamples, activeVariables, variableDefs, testMode, targetConfig, panelDate]);

  const markStale = useCallback(() => {
    if (analysisResults) setIsAnalysisStale(true);
  }, [analysisResults]);

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevEntry = undoStack[undoStack.length - 1];
    const currentEntry: UndoEntry = {
      dataRows: dataRows.map((r) => ({ ...r })),
      sampleNames: [...sampleNames],
      numSamples,
      activeVariables: [...activeVariables],
      variableDefs: JSON.parse(JSON.stringify(variableDefs)),
      testMode,
      targetConfig: {
        ...targetConfig,
        treatments: [...targetConfig.treatments],
        baselines: [...targetConfig.baselines],
      },
      panelDate,
    };
    setRedoStack((r) => [...r, currentEntry]);
    setUndoStack((u) => u.slice(0, -1));
    setDataRows(prevEntry.dataRows);
    setSampleNames(prevEntry.sampleNames);
    setNumSamples(prevEntry.numSamples);
    setActiveVariables(prevEntry.activeVariables);
    setVariableDefs(prevEntry.variableDefs);
    setTestMode(prevEntry.testMode);
    setTargetConfig(prevEntry.targetConfig);
    setPanelDate(prevEntry.panelDate);
    markStale();
  }, [undoStack, dataRows, sampleNames, numSamples, activeVariables, variableDefs, testMode, targetConfig, panelDate, markStale]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextEntry = redoStack[redoStack.length - 1];
    const currentEntry: UndoEntry = {
      dataRows: dataRows.map((r) => ({ ...r })),
      sampleNames: [...sampleNames],
      numSamples,
      activeVariables: [...activeVariables],
      variableDefs: JSON.parse(JSON.stringify(variableDefs)),
      testMode,
      targetConfig: {
        ...targetConfig,
        treatments: [...targetConfig.treatments],
        baselines: [...targetConfig.baselines],
      },
      panelDate,
    };
    setUndoStack((u) => [...u, currentEntry]);
    setRedoStack((r) => r.slice(0, -1));
    setDataRows(nextEntry.dataRows);
    setSampleNames(nextEntry.sampleNames);
    setNumSamples(nextEntry.numSamples);
    setActiveVariables(nextEntry.activeVariables);
    setVariableDefs(nextEntry.variableDefs);
    setTestMode(nextEntry.testMode);
    setTargetConfig(nextEntry.targetConfig);
    setPanelDate(nextEntry.panelDate);
    markStale();
  }, [redoStack, dataRows, sampleNames, numSamples, activeVariables, variableDefs, testMode, targetConfig, panelDate, markStale]);

  // Drag resizer for Desktop right panel (Output top / Summary bottom)
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizingRef.current || !rightPaneRef.current) return;
      const rect = rightPaneRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const pct = ((e.clientY - rect.top) / rect.height) * 100;
      setOutputSplitPct(Math.max(25, Math.min(78, pct)));
    };
    const onUp = () => {
      isResizingRef.current = false;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  // ==================== WORKSPACE ACTIONS ====================

  const handleUpdateRows = useCallback(
    (nextRows: DataRow[], saveUndo = true) => {
      if (saveUndo) pushUndoSnapshot();
      setDataRows(nextRows);
      markStale();
    },
    [pushUndoSnapshot, markStale]
  );

  const handleAddRow = useCallback(() => {
    pushUndoSnapshot();
    const blank: DataRow = {
      'Nama Panelis': `P${String(dataRows.length + 1).padStart(2, '0')}`,
      'Jenis Kelamin': '',
      Usia: '',
      Departement: '',
      PREFERENSI: '',
      ALASAN: '',
    };
    dataColumns.forEach((c) => {
      if (blank[c] === undefined) blank[c] = '';
    });
    setDataRows((prev) => [...prev, blank]);
    markStale();
  }, [pushUndoSnapshot, dataRows.length, dataColumns, markStale]);

  const handleDeleteRow = useCallback(
    (rowIdx: number) => {
      if (dataRows.length <= 1) return;
      pushUndoSnapshot();
      setDataRows((prev) => prev.filter((_, i) => i !== rowIdx));
      markStale();
    },
    [dataRows.length, pushUndoSnapshot, markStale]
  );

  const handleClearData = useCallback(() => {
    setDialog({
      open: true,
      title: 'Bersihkan Data Editor?',
      message: 'Seluruh skor dan teks pada tabel data akan dikosongkan. Anda tetap dapat mengembalikan lewat tombol Undo.',
      isConfirm: true,
      onConfirm: () => {
        pushUndoSnapshot();
        const emptyRows: DataRow[] = Array.from({ length: 5 }, (_, i) => {
          const row: DataRow = { 'Nama Panelis': `P${String(i + 1).padStart(2, '0')}` };
          dataColumns.forEach((c) => {
            if (row[c] === undefined) row[c] = '';
          });
          return row;
        });
        setDataRows(emptyRows);
        markStale();
        addToast('Data editor dibersihkan.', 'info');
      },
    });
  }, [pushUndoSnapshot, dataColumns, markStale, addToast]);

  const handleSelectPreset = useCallback(
    (k: number) => {
      pushUndoSnapshot();
      const preset = buildPresetData(k, testMode, activeVariables, variableDefs);
      setNumSamples(k);
      setSampleNames(preset.sampleNames);
      setDataRows(preset.dataRows);
      setTargetConfig(preset.targetConfig);
      setAnalysisResults(null);
      setSummaryGenerated(false);
      setIsAnalysisStale(false);
      setActiveTab('data');
      addToast(
        k === 1 ? 'Preset Mode QC 1 Sampel dimuat.' : `Preset ${k} Sampel berhasil dimuat.`,
        'success'
      );
    },
    [pushUndoSnapshot, testMode, activeVariables, variableDefs, addToast]
  );

  const handleToggleMode = useCallback(() => {
    pushUndoSnapshot();
    const nextMode: TestMode = testMode === 'hedonik' ? 'deskriptif' : 'hedonik';
    const nextDefs = getDefaultVarDefsForMode(nextMode);
    const nextActive =
      nextMode === 'deskriptif'
        ? activeVariables.filter((v) => !HEDONIC_ONLY_VARS.includes(v))
        : [...new Set([...activeVariables, ...DEFAULT_HEDONIK_VARS.filter((v) => HEDONIC_ONLY_VARS.includes(v))])];

    const finalActive = nextActive.length > 0 ? nextActive : nextMode === 'hedonik' ? [...DEFAULT_HEDONIK_VARS] : [...DEFAULT_DESKRIPTIF_VARS];

    // Preserve custom variables
    finalActive.forEach((key) => {
      if (!nextDefs[key] && variableDefs[key]) {
        nextDefs[key] = { ...variableDefs[key] };
      }
    });

    // Remap column keys cleanly from old variableDefs to nextDefs
    const remappedRows = dataRows.map((row) => {
      const nextRow: DataRow = {
        'Nama Panelis': row['Nama Panelis'] ?? '',
        'Jenis Kelamin': row['Jenis Kelamin'] ?? '',
        Usia: row['Usia'] ?? '',
        Departement: row['Departement'] ?? '',
        PREFERENSI: row['PREFERENSI'] ?? '',
        ALASAN: row['ALASAN'] ?? '',
      };
      for (let s = 1; s <= numSamples; s++) {
        const sf = s === 1 ? '' : String(s);
        finalActive.forEach((key) => {
          const oldCol = (variableDefs[key]?.hedonik || key) + sf;
          const newCol = (nextDefs[key]?.hedonik || key) + sf;
          nextRow[newCol] = row[oldCol] !== undefined ? row[oldCol] : '';
        });
        const commentCol = s === 1 ? 'KOMENTAR' : `KOMENTAR${s}`;
        nextRow[commentCol] = row[commentCol] ?? '';
      }
      return nextRow;
    });

    setTestMode(nextMode);
    setVariableDefs(nextDefs);
    setActiveVariables(finalActive);
    setDataRows(remappedRows);
    markStale();
    addToast(
      nextMode === 'hedonik' ? 'Mode diubah ke Uji Hedonik (1–5).' : 'Mode diubah ke Uji Deskriptif (1–5).',
      'info'
    );
  }, [pushUndoSnapshot, testMode, activeVariables, variableDefs, dataRows, numSamples, markStale, addToast]);

  const handleApplySampleNames = useCallback(
    (newNames: string[]) => {
      pushUndoSnapshot();
      const remapped = remapPreferencesOnRename(dataRows, sampleNames, newNames);
      setSampleNames(newNames);
      setDataRows(remapped);
      markStale();
      addToast('Nama sampel diperbarui & kolom PREFERENSI disinkronkan.', 'success');
    },
    [pushUndoSnapshot, dataRows, sampleNames, markStale, addToast]
  );

  const handleResetSampleNames = useCallback(() => {
    const defaultNames = ['A', 'B', 'C', 'D', 'E'].slice(0, numSamples).map((l) => `Sampel ${l}`);
    handleApplySampleNames(defaultNames);
  }, [numSamples, handleApplySampleNames]);

  const handleRandomBlindCodes = useCallback(() => {
    const used = new Set<number>();
    const codes: string[] = [];
    while (codes.length < numSamples) {
      const code = Math.floor(100 + Math.random() * 899);
      if (!used.has(code)) {
        used.add(code);
        codes.push(String(code));
      }
    }
    handleApplySampleNames(codes);
  }, [numSamples, handleApplySampleNames]);

  const handleSaveVariables = useCallback(
    (nextActive: string[], nextDefs: VariableDefs) => {
      pushUndoSnapshot();
      const remappedRows = dataRows.map((row) => {
        const nextRow: DataRow = {
          'Nama Panelis': row['Nama Panelis'] ?? '',
          'Jenis Kelamin': row['Jenis Kelamin'] ?? '',
          Usia: row['Usia'] ?? '',
          Departement: row['Departement'] ?? '',
          PREFERENSI: row['PREFERENSI'] ?? '',
          ALASAN: row['ALASAN'] ?? '',
        };
        for (let s = 1; s <= numSamples; s++) {
          const sf = s === 1 ? '' : String(s);
          nextActive.forEach((key) => {
            const oldCol = (variableDefs[key]?.hedonik || key) + sf;
            const newCol = (nextDefs[key]?.hedonik || key) + sf;
            nextRow[newCol] = row[oldCol] !== undefined ? row[oldCol] : '';
          });
          const commentCol = s === 1 ? 'KOMENTAR' : `KOMENTAR${s}`;
          nextRow[commentCol] = row[commentCol] ?? '';
        }
        return nextRow;
      });
      setActiveVariables(nextActive);
      setVariableDefs(nextDefs);
      setDataRows(remappedRows);
      markStale();
      addToast(`${nextActive.length} variabel aktif berhasil disimpan.`, 'success');
    },
    [pushUndoSnapshot, dataRows, numSamples, variableDefs, markStale, addToast]
  );

  const handleSaveTarget = useCallback(
    (rawInput: string, numericTarget: number, enabled: boolean) => {
      pushUndoSnapshot();
      if (!enabled) {
        setTargetConfig((prev) => ({
          ...prev,
          enabled: false,
          numericTarget,
          isValid: true,
        }));
        markStale();
        addToast(
          numSamples === 1
            ? 'Target QC dinonaktifkan (mode Profil Deskriptif 1-Sampel).'
            : 'Target Benchmark dinonaktifkan (mode Komparatif Murni).',
          'info'
        );
        return;
      }

      if (numSamples === 1) {
        setTargetConfig({
          enabled: true,
          rawInput: String(numericTarget),
          treatments: [],
          baselines: [],
          numericTarget,
          isValid: true,
        });
      } else {
        const parsed = parseTargetString(rawInput);
        setTargetConfig({
          enabled: true,
          rawInput,
          treatments: parsed?.treatments || [],
          baselines: parsed?.baselines || [],
          numericTarget,
          isValid: Boolean(parsed),
        });
      }
      markStale();
      addToast('Target evaluasi berhasil disimpan.', 'success');
    },
    [pushUndoSnapshot, numSamples, markStale, addToast]
  );

  const handleImportDataset = useCallback(
    (dataset: ImportedDataset) => {
      pushUndoSnapshot();
      setTestMode(dataset.detectedMode);
      setNumSamples(dataset.numSamples);
      setSampleNames(dataset.sampleNames);
      setActiveVariables(dataset.activeVariables);
      setVariableDefs(dataset.variableDefs);
      setDataRows(dataset.dataRows);
      if (dataset.panelDate) setPanelDate(dataset.panelDate);
      setTargetConfig(getDefaultTargetForSampleCount(dataset.numSamples));
      setAnalysisResults(null);
      setSummaryGenerated(false);
      setIsAnalysisStale(false);
      setActiveTab('data');
      addToast(
        `Berhasil impor ${dataset.dataRows.length} panelis, ${dataset.numSamples} sampel, dan ${dataset.activeVariables.length} variabel (${dataset.isMsForms ? 'MS Forms' : dataset.detectedLayout}).`,
        'success'
      );
    },
    [pushUndoSnapshot, addToast]
  );

  const handleLoadProjectFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Partial<ProjectSnapshot>;
        if (!Array.isArray(parsed.dataRows) || !Array.isArray(parsed.activeVariables) || !parsed.variableDefs) {
          throw new Error('Format file JSON WebSPSS tidak valid.');
        }
        pushUndoSnapshot();
        const k = Math.min(5, Math.max(1, Number(parsed.numSamples) || 4));
        setProjectName(parsed.projectName || file.name.replace(/\.json$/i, ''));
        setPanelDate(typeof parsed.panelDate === 'string' ? parsed.panelDate : '');
        setNumSamples(k);
        setSampleNames(parsed.sampleNames?.slice(0, k) || ['A', 'B', 'C', 'D', 'E'].slice(0, k).map((l) => `Sampel ${l}`));
        setTestMode(parsed.testMode === 'deskriptif' ? 'deskriptif' : 'hedonik');
        setStatisticalMethod(parsed.statisticalMethod === 'auto_fallback' ? 'auto_fallback' : 'anova_duncan');
        setVariableDefs(parsed.variableDefs);
        setActiveVariables(parsed.activeVariables);
        setDataRows(parsed.dataRows);
        setTargetConfig(parsed.targetConfig || getDefaultTargetForSampleCount(k));
        setAnalysisResults(null);
        setSummaryGenerated(false);
        setIsAnalysisStale(false);
        addToast(`Proyek "${parsed.projectName || file.name}" dimuat.`, 'success');
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Gagal memuat proyek.', 'error');
      }
    },
    [pushUndoSnapshot, addToast]
  );

  const handleChangeStatisticalMethod = useCallback(
    (nextMethod: StatisticalMethod) => {
      setStatisticalMethod(nextMethod);
      markStale();
      addToast(
        nextMethod === 'anova_duncan'
          ? 'Metode statistik diatur ke One-Way ANOVA + Duncan (IBM SPSS).'
          : 'Metode statistik diatur ke Auto-Fallback (Uji Asumsi → Friedman / RCBD).',
        'info'
      );
    },
    [markStale, addToast]
  );

  // ==================== STATISTICAL ANALYSIS ====================

  const runAnalysis = useCallback(
    (isGold: boolean, autoGenerateSummary = false) => {
      if (dataRows.length < 2) {
        addToast('Minimal diperlukan 2 baris panelis untuk menjalankan analisis statistik.', 'warning');
        return;
      }
      const quality = inspectSensoryDataQuality(dataRows, dataColumns, numSamples, activeVariables.length);
      if (quality.invalidCells.length > 0) {
        const first = quality.invalidCells[0];
        const cellRef = getCellRef(first.row, first.col);
        addToast(
          `Ditemukan ${quality.invalidCells.length} skor di luar skala 1–5 (contoh sel ${cellRef} = "${first.value}"). Perbaiki sel yang ditandai merah terlebih dahulu.`,
          'warning'
        );
        return;
      }
      if (quality.validPanelistRows < 2) {
        addToast(
          'Data skor sensori masih kosong — isi minimal 2 baris panelis dengan skor valid (1–5) sebelum menjalankan analisis.',
          'warning'
        );
        return;
      }
      const results = runFullAnalysis({
        dataRows,
        numSamples,
        sampleNames,
        activeVariables,
        variableDefs,
        testMode,
        targetConfig,
        isGold,
        statisticalMethod,
        panelDate: panelDate || undefined,
      });
      setAnalysisResults(results);
      setLastIsGold(isGold);
      setIsAnalysisStale(false);
      if (autoGenerateSummary) {
        setSummaryGenerated(true);
        setActiveTab('summary');
      } else {
        setActiveTab('output');
      }
      addToast(
        results.isQC
          ? results.targetEnabled
            ? 'Evaluasi QC 1-Sampel (One-Sample t-test) selesai.'
            : 'Evaluasi Profil Deskriptif 1-Sampel selesai.'
          : statisticalMethod === 'anova_duncan'
            ? `Analisis ${isGold ? 'Profesional' : 'Lengkap'} selesai (One-Way ANOVA + Duncan IBM SPSS).`
            : isGold
              ? results.useFriedmanFallback
                ? 'Analisis Profesional selesai (Global Auto-Fallback: Friedman Test).'
                : 'Analisis Profesional (Two-Way RCBD) selesai.'
              : 'Analisis Lengkap selesai.',
        'success'
      );
    },
    [
      dataRows,
      dataColumns,
      numSamples,
      sampleNames,
      activeVariables,
      variableDefs,
      testMode,
      targetConfig,
      statisticalMethod,
      panelDate,
      addToast,
    ]
  );

  const handleGenerateSummary = useCallback(() => {
    if (!analysisResults || isAnalysisStale) {
      runAnalysis(lastIsGold, true);
    } else {
      setSummaryGenerated(true);
      setActiveTab('summary');
      addToast('Ringkasan Eksekutif berhasil dibuat.', 'success');
    }
  }, [analysisResults, isAnalysisStale, lastIsGold, runAnalysis, addToast]);

  const handleTabSelect = useCallback(
    (tab: WorkspaceTab) => {
      setActiveTab(tab);
      if (tab === 'summary' && analysisResults && !summaryGenerated && !isAnalysisStale) {
        setSummaryGenerated(true);
      }
    },
    [analysisResults, summaryGenerated, isAnalysisStale]
  );

  // ==================== EXPORTS ====================

  const defaultBaseFile = useMemo(
    () =>
      (projectName.trim() || 'WebSPSS_Report')
        .replace(/[\\/:*?"<>|]+/g, '_')
        .replace(/\s+/g, '_')
        .replace(/_+/g, '_')
        .replace(/^_|_$/g, '') || 'WebSPSS_Report',
    [projectName]
  );

  const handleOpenLhpExportModal = useCallback(() => {
    if (!analysisResults) return;
    setExportModal({
      open: true,
      kind: 'lhp_docx',
      title: 'Export Laporan Hasil Pengujian (LHP .docx)',
      defaultName: `LHP_${defaultBaseFile}`,
    });
  }, [analysisResults, defaultBaseFile]);

  const handleConfirmExport = useCallback(
    async (fileName: string) => {
      try {
        if (exportModal.kind === 'full_excel' && analysisResults) {
          await downloadFullExcel(analysisResults, dataRows, dataColumns, projectName, fileName);
          addToast(
            analysisResults.isQC
              ? 'Laporan Excel 1-Sampel berhasil diunduh.'
              : 'Laporan Excel teknis lengkap (11 sheet) berhasil diunduh.',
            'success'
          );
        } else if (exportModal.kind === 'summary_excel' && analysisResults) {
          await downloadSummaryExcel(analysisResults, dataRows, projectName, fileName, panelDate || undefined);
          addToast('Summary Report Excel berhasil diunduh.', 'success');
        } else if (exportModal.kind === 'lhp_docx' && analysisResults) {
          await downloadLhpDocx(analysisResults, dataRows, projectName, fileName, panelDate || undefined);
          addToast('Laporan Hasil Pengujian (LHP .docx) berhasil diunduh.', 'success');
        } else if (exportModal.kind === 'csv') {
          downloadCSV(dataRows, dataColumns, testMode, fileName);
          addToast('File CSV berhasil diunduh.', 'success');
        } else if (exportModal.kind === 'json') {
          exportProjectJSON(
            {
              projectName,
              panelDate: panelDate || undefined,
              numSamples,
              sampleNames,
              dataColumns,
              dataRows,
              variableDefs,
              activeVariables,
              testMode,
              statisticalMethod,
              targetConfig,
            },
            fileName
          );
          addToast('Proyek JSON berhasil disimpan.', 'success');
        }
      } catch (err) {
        addToast(err instanceof Error ? err.message : 'Gagal mengekspor file.', 'error');
      }
    },
    [
      exportModal.kind,
      analysisResults,
      dataRows,
      dataColumns,
      projectName,
      panelDate,
      testMode,
      statisticalMethod,
      numSamples,
      sampleNames,
      variableDefs,
      activeVariables,
      targetConfig,
      addToast,
    ]
  );

  const handleChatbotAction = useCallback(
    (act: ChatAction) => {
      switch (act.action) {
        case 'run_standard':
          runAnalysis(false);
          break;
        case 'run_pro':
          runAnalysis(true);
          break;
        case 'export_excel':
          if (analysisResults) {
            setExportModal({
              open: true,
              kind: 'full_excel',
              title: 'Export Laporan Excel Lengkap (.xlsx)',
              defaultName: `${defaultBaseFile}_Lengkap`,
            });
          } else {
            addToast('Jalankan analisis terlebih dahulu sebelum export Excel.', 'warning');
          }
          break;
        case 'export_summary_pdf':
          if (analysisResults) {
            exportReportPDF(analysisResults, projectName, 'summary');
          } else {
            addToast('Jalankan analisis terlebih dahulu sebelum cetak PDF.', 'warning');
          }
          break;
        case 'open_variables':
          setVarModalOpen(true);
          break;
        case 'open_target':
          setTargetModalOpen(true);
          break;
        case 'open_import':
          setImportModalOpen(true);
          break;
        case 'toggle_mode':
          handleToggleMode();
          break;
        case 'add_row':
          handleAddRow();
          break;
        case 'load_sample_1':
          handleSelectPreset(1);
          break;
        case 'load_sample_2':
          handleSelectPreset(2);
          break;
        case 'load_sample_4':
          handleSelectPreset(4);
          break;
        case 'load_sample_5':
          handleSelectPreset(5);
          break;
        default:
          break;
      }
    },
    [
      runAnalysis,
      analysisResults,
      defaultBaseFile,
      addToast,
      projectName,
      handleToggleMode,
      handleAddRow,
      handleSelectPreset,
    ]
  );

  return (
    <div
      className={
        layoutMode === 'tabs'
          ? 'h-dvh flex flex-col lg:flex-row bg-[#f3f5f9] dark:bg-[#080c14] text-slate-900 dark:text-slate-100 overflow-hidden'
          : 'min-h-screen lg:h-screen flex flex-col lg:flex-row bg-[#f3f5f9] dark:bg-[#080c14] text-slate-900 dark:text-slate-100 lg:overflow-hidden'
      }
    >
      <WorkspaceSidebar
        projectName={projectName}
        onProjectNameChange={setProjectName}
        panelDate={panelDate}
        onPanelDateChange={(val) => {
          setPanelDate(val);
          markStale();
        }}
        testMode={testMode}
        onToggleMode={handleToggleMode}
        statisticalMethod={statisticalMethod}
        onChangeStatisticalMethod={handleChangeStatisticalMethod}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
        numSamples={numSamples}
        onSelectPreset={handleSelectPreset}
        sampleNames={sampleNames}
        onApplySampleNames={handleApplySampleNames}
        onResetSampleNames={handleResetSampleNames}
        onRandomBlindCodes={handleRandomBlindCodes}
        onOpenVariables={() => setVarModalOpen(true)}
        onOpenTarget={() => setTargetModalOpen(true)}
        targetConfig={targetConfig}
        nPanelists={dataRows.length}
        activeVarCount={activeVariables.length}
        onRunStandard={() => runAnalysis(false)}
        onRunPro={() => runAnalysis(true)}
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        layoutMode={layoutMode}
        onChangeLayoutMode={setLayoutMode}
        hasResults={Boolean(analysisResults)}
        hasSummary={summaryGenerated}
        isStale={isAnalysisStale}
      />

      {/* Main Workspace Canvas */}
      {layoutMode === 'tabs' ? (
        /* ========== MODERN TABBED WORKSPACE (100% FULL CANVAS PER TAB) ========== */
        <main className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {activeTab === 'data' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <DataEditor
                projectName={projectName}
                isFullWidth={true}
                dataColumns={dataColumns}
                dataRows={dataRows}
                numSamples={numSamples}
                sampleNames={sampleNames}
                activeVariables={activeVariables}
                variableDefs={variableDefs}
                canUndo={undoStack.length > 0}
                canRedo={redoStack.length > 0}
                onUndo={handleUndo}
                onRedo={handleRedo}
                onUpdateRows={handleUpdateRows}
                onAddRow={handleAddRow}
                onDeleteRow={handleDeleteRow}
                onClearAll={handleClearData}
                onOpenImport={() => setImportModalOpen(true)}
                onSaveProject={() =>
                  setExportModal({
                    open: true,
                    kind: 'json',
                    title: 'Simpan Proyek WebSPSS (.json)',
                    defaultName: defaultBaseFile,
                  })
                }
                onLoadProject={(file) => void handleLoadProjectFile(file)}
              />
            </div>
          )}

          {activeTab === 'output' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <OutputViewer
                projectName={projectName}
                results={analysisResults}
                isDark={isDark}
                isFullWidth={true}
                onGoToSummary={handleGenerateSummary}
                onPrint={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'full');
                }}
                onExportCSV={() =>
                  setExportModal({
                    open: true,
                    kind: 'csv',
                    title: 'Export Data Editor ke CSV (.csv)',
                    defaultName: `${defaultBaseFile}_Data`,
                  })
                }
                onExportPDF={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'full');
                }}
                onExportExcel={() => {
                  if (analysisResults) {
                    setExportModal({
                      open: true,
                      kind: 'full_excel',
                      title: 'Export Laporan Excel Lengkap (.xlsx)',
                      defaultName: `${defaultBaseFile}_Lengkap`,
                    });
                  }
                }}
                onClearOutput={() => {
                  setAnalysisResults(null);
                  setSummaryGenerated(false);
                  setIsAnalysisStale(false);
                }}
              />
            </div>
          )}

          {activeTab === 'summary' && (
            <div className="flex-1 min-h-0 overflow-hidden">
              <SummaryViewer
                projectName={projectName}
                results={analysisResults}
                summaryGenerated={summaryGenerated}
                isStale={isAnalysisStale}
                isDark={isDark}
                isFullWidth={true}
                onGenerateSummary={handleGenerateSummary}
                onExportSummaryExcel={() => {
                  if (analysisResults) {
                    setExportModal({
                      open: true,
                      kind: 'summary_excel',
                      title: 'Export Summary Report Excel (.xlsx)',
                      defaultName: `${defaultBaseFile}_Summary_Report`,
                    });
                  }
                }}
                onExportLhpDocx={handleOpenLhpExportModal}
                onExportSummaryPDF={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'summary');
                }}
                onRefreshAnalysis={() => runAnalysis(lastIsGold, true)}
              />
            </div>
          )}
        </main>
      ) : (
        /* ========== OPTIONAL DESKTOP SPLIT 3-PANE WORKSPACE ========== */
        <main className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 lg:overflow-hidden">
          <div className="w-full lg:w-[52%] xl:w-[54%] max-h-[340px] lg:max-h-none lg:h-full min-w-0 shrink-0">
            <DataEditor
              projectName={projectName}
              isFullWidth={false}
              dataColumns={dataColumns}
              dataRows={dataRows}
              numSamples={numSamples}
              sampleNames={sampleNames}
              activeVariables={activeVariables}
              variableDefs={variableDefs}
              canUndo={undoStack.length > 0}
              canRedo={redoStack.length > 0}
              onUndo={handleUndo}
              onRedo={handleRedo}
              onUpdateRows={handleUpdateRows}
              onAddRow={handleAddRow}
              onDeleteRow={handleDeleteRow}
              onClearAll={handleClearData}
              onOpenImport={() => setImportModalOpen(true)}
              onSaveProject={() =>
                setExportModal({
                  open: true,
                  kind: 'json',
                  title: 'Simpan Proyek WebSPSS (.json)',
                  defaultName: defaultBaseFile,
                })
              }
              onLoadProject={(file) => void handleLoadProjectFile(file)}
            />
          </div>

          <div
            ref={rightPaneRef}
            className="flex-1 flex flex-col min-w-0 min-h-0 lg:h-full lg:overflow-hidden"
          >
            <div
              style={{ ['--split-h' as string]: `${outputSplitPct}%` }}
              className="min-h-[380px] lg:min-h-0 lg:h-[var(--split-h)] flex flex-col overflow-hidden"
            >
              <OutputViewer
                projectName={projectName}
                results={analysisResults}
                isDark={isDark}
                onPrint={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'full');
                }}
                onExportCSV={() =>
                  setExportModal({
                    open: true,
                    kind: 'csv',
                    title: 'Export Data Editor ke CSV (.csv)',
                    defaultName: `${defaultBaseFile}_Data`,
                  })
                }
                onExportPDF={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'full');
                }}
                onExportExcel={() => {
                  if (analysisResults) {
                    setExportModal({
                      open: true,
                      kind: 'full_excel',
                      title: 'Export Laporan Excel Lengkap (.xlsx)',
                      defaultName: `${defaultBaseFile}_Lengkap`,
                    });
                  }
                }}
                onClearOutput={() => {
                  setAnalysisResults(null);
                  setSummaryGenerated(false);
                  setIsAnalysisStale(false);
                }}
              />
            </div>

            <div
              id="panelResizer"
              onMouseDown={() => {
                isResizingRef.current = true;
                document.body.style.cursor = 'row-resize';
              }}
              title="Seret untuk mengubah tinggi Output & Summary"
              className="hidden lg:flex h-2 bg-slate-200 dark:bg-slate-800 hover:bg-blue-400/50 dark:hover:bg-blue-600/50 cursor-row-resize items-center justify-center shrink-0 transition-colors"
            >
              <span className="w-10 h-0.5 rounded-full bg-slate-400 dark:bg-slate-600" />
            </div>

            <div className="min-h-[340px] lg:min-h-0 flex-1 flex flex-col overflow-hidden border-t lg:border-t-0 border-slate-200 dark:border-slate-800">
              <SummaryViewer
                projectName={projectName}
                results={analysisResults}
                summaryGenerated={summaryGenerated}
                isStale={isAnalysisStale}
                isDark={isDark}
                onGenerateSummary={handleGenerateSummary}
                onExportSummaryExcel={() => {
                  if (analysisResults) {
                    setExportModal({
                      open: true,
                      kind: 'summary_excel',
                      title: 'Export Summary Report Excel (.xlsx)',
                      defaultName: `${defaultBaseFile}_Summary_Report`,
                    });
                  }
                }}
                onExportLhpDocx={handleOpenLhpExportModal}
                onExportSummaryPDF={() => {
                  if (analysisResults) exportReportPDF(analysisResults, projectName, 'summary');
                }}
                onRefreshAnalysis={() => runAnalysis(lastIsGold, true)}
              />
            </div>
          </div>
        </main>
      )}

      {/* Modals & Local Chatbot */}
      <VariableManagerModal
        open={varModalOpen}
        onClose={() => setVarModalOpen(false)}
        testMode={testMode}
        activeVariables={activeVariables}
        variableDefs={variableDefs}
        onSave={handleSaveVariables}
      />

      <TargetModal
        open={targetModalOpen}
        onClose={() => setTargetModalOpen(false)}
        numSamples={numSamples}
        sampleNames={sampleNames}
        currentEnabled={targetConfig.enabled !== false}
        currentRawInput={targetConfig.rawInput}
        currentNumericTarget={targetConfig.numericTarget}
        onSave={handleSaveTarget}
      />

      <ImportExcelModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        currentMode={testMode}
        onImportDataset={handleImportDataset}
      />

      <ExportModal
        open={exportModal.open}
        title={exportModal.title}
        defaultFileName={exportModal.defaultName}
        onClose={() => setExportModal((p) => ({ ...p, open: false }))}
        onConfirm={(name) => void handleConfirmExport(name)}
      />

      <CustomDialogModal
        dialog={dialog}
        onClose={() => setDialog((p) => ({ ...p, open: false }))}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <ChatbotWidget
        lastResults={analysisResults}
        onExecuteAction={handleChatbotAction}
      />
    </div>
  );
}

export default App;
