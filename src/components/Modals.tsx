import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { TestMode, ToastItem, VariableDefs } from '../types';
import {
  buildDatasetFromSheet,
  readSpreadsheetFile,
  type ImportLayout,
  type ImportedDataset,
  type ParsedSheet,
} from '../importers/excelImport';
import { validateTargetString } from '../stats/statistics';
import { SCALES } from '../data/presets';

/* ==================== SHARED MODAL SHELL ==================== */

const ModalShell: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidthClass?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
}> = ({ open, title, subtitle, onClose, maxWidthClass = 'max-w-xl', footer, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-[calc(100vw-24px)] ${maxWidthClass} max-h-[86vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">{title}</h3>
            {subtitle && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-4 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== VARIABLE MANAGER MODAL ==================== */

interface VariableManagerModalProps {
  open: boolean;
  onClose: () => void;
  testMode: TestMode;
  activeVariables: string[];
  variableDefs: VariableDefs;
  onSave: (nextActive: string[], nextDefs: VariableDefs) => void;
}

export const VariableManagerModal: React.FC<VariableManagerModalProps> = ({
  open,
  onClose,
  testMode,
  activeVariables,
  variableDefs,
  onSave,
}) => {
  const [draftActive, setDraftActive] = useState<string[]>(activeVariables);
  const [draftDefs, setDraftDefs] = useState<VariableDefs>(variableDefs);
  const [newLabel, setNewLabel] = useState('');

  useEffect(() => {
    if (open) {
      setDraftActive([...activeVariables]);
      setDraftDefs(JSON.parse(JSON.stringify(variableDefs)));
      setNewLabel('');
    }
  }, [open, activeVariables, variableDefs]);

  const handleAdd = () => {
    const label = newLabel.trim();
    if (!label) return;
    const baseKey = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'atribut';
    let key = baseKey;
    let suffix = 2;
    while (draftActive.includes(key)) {
      key = `${baseKey}_${suffix++}`;
    }
    const prefix = SCALES[testMode].prefix;
    const existingCols = new Set(
      draftActive.map((k) => (draftDefs[k]?.hedonik || k).trim().toUpperCase())
    );
    let colName = `${prefix} ${label.toUpperCase()}`;
    let colSuffix = 2;
    while (existingCols.has(colName.toUpperCase())) {
      colName = `${prefix} ${label.toUpperCase()} ${colSuffix++}`;
    }
    setDraftDefs((prev) => ({
      ...prev,
      [key]: { label, hedonik: colName },
    }));
    setDraftActive((prev) => [...prev, key]);
    setNewLabel('');
  };

  const handleRemove = (key: string) => {
    if (draftActive.length <= 1) return;
    setDraftActive((prev) => prev.filter((k) => k !== key));
  };

  return (
    <ModalShell
      open={open}
      title="Kelola Variabel / Atribut Sensorik"
      subtitle={`Mode aktif: ${testMode === 'hedonik' ? 'Uji Hedonik (1-5)' : 'Uji Deskriptif (1-5)'}`}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-3">
        <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
          {draftActive.map((key) => {
            const def = draftDefs[key] || { label: key, hedonik: key };
            return (
              <div key={key} className="p-2 flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs">
                <span className="font-mono text-[11px] text-slate-500 w-24 truncate shrink-0">
                  {key}
                </span>
                <input
                  type="text"
                  value={def.label}
                  onChange={(e) =>
                    setDraftDefs((prev) => ({
                      ...prev,
                      [key]: { ...prev[key], label: e.target.value },
                    }))
                  }
                  placeholder="Label tampilan"
                  className="flex-1 min-w-[120px] h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={def.hedonik}
                  onChange={(e) =>
                    setDraftDefs((prev) => ({
                      ...prev,
                      [key]: { ...prev[key], hedonik: e.target.value },
                    }))
                  }
                  placeholder="Nama kolom tabel"
                  className="w-full sm:w-44 h-7 px-2 font-mono text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={draftActive.length <= 1}
                  onClick={() => handleRemove(key)}
                  className="h-7 w-7 rounded border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAdd();
            }}
            placeholder="Tambah atribut baru (mis. Kerenyahan, Manis)..."
            className="flex-1 h-8 px-2.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
          <button
            type="button"
            onClick={handleAdd}
            className="h-8 px-3 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => {
              const cleanedDefs: VariableDefs = {};
              const usedCols = new Set<string>();
              draftActive.forEach((k) => {
                const raw = draftDefs[k] || { label: k, hedonik: k };
                const cleanLabel = raw.label.trim() || k;
                const baseCol = raw.hedonik.trim() || cleanLabel.toUpperCase();
                let uniqueCol = baseCol;
                let dup = 2;
                while (usedCols.has(uniqueCol.toUpperCase())) {
                  uniqueCol = `${baseCol}_${dup++}`;
                }
                usedCols.add(uniqueCol.toUpperCase());
                cleanedDefs[k] = { label: cleanLabel, hedonik: uniqueCol };
              });
              onSave(draftActive, cleanedDefs);
              onClose();
            }}
            className="h-8 px-4 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer"
          >
            Simpan Variabel
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ==================== TARGET MODAL ==================== */

interface TargetModalProps {
  open: boolean;
  onClose: () => void;
  numSamples: number;
  sampleNames: string[];
  currentEnabled: boolean;
  currentRawInput: string;
  currentNumericTarget: number;
  onSave: (rawInput: string, numericTarget: number, enabled: boolean) => void;
}

export const TargetModal: React.FC<TargetModalProps> = ({
  open,
  onClose,
  numSamples,
  sampleNames,
  currentEnabled,
  currentRawInput,
  currentNumericTarget,
  onSave,
}) => {
  const [enabled, setEnabled] = useState(currentEnabled);
  const [inputVal, setInputVal] = useState(
    numSamples === 1 ? String(currentNumericTarget) : currentRawInput
  );

  useEffect(() => {
    if (open) {
      setEnabled(currentEnabled);
      setInputVal(numSamples === 1 ? String(currentNumericTarget) : currentRawInput);
    }
  }, [open, numSamples, currentEnabled, currentNumericTarget, currentRawInput]);

  const check = validateTargetString(inputVal, numSamples, sampleNames, 5);
  const canSave = !enabled || check.valid;

  return (
    <ModalShell
      open={open}
      title={numSamples === 1 ? 'Atur Target 1 Sampel' : 'Atur Target Perbandingan Sampel'}
      subtitle={
        numSamples === 1
          ? 'Aktifkan untuk uji QC (One-Sample t-test), atau nonaktifkan untuk profil deskriptif murni'
          : `Sampel aktif: ${sampleNames.slice(0, numSamples).join(', ')}`
      }
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3 text-xs">
        {/* Enable / Disable Target Switch */}
        <div className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70">
          <div className="min-w-0">
            <div className="font-semibold text-slate-800 dark:text-slate-100">
              {numSamples === 1 ? 'Gunakan Target QC' : 'Gunakan Target Benchmark'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {enabled
                ? numSamples === 1
                  ? 'Aktif — Bandingkan skor sampel terhadap standar minimum QC.'
                  : 'Aktif — Tandai sampel Baseline/Eksisting vs Perlakuan.'
                : numSamples === 1
                  ? 'Nonaktif — Pengolahan sebagai profil deskriptif murni tanpa uji t-test.'
                  : 'Nonaktif — Uji komparatif murni (ANOVA, Duncan, Ranking tetap 100% akurat).'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label="Aktifkan Target Benchmark"
            onClick={() => setEnabled((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {enabled ? (
          <>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {numSamples === 1
                  ? 'Skor Target Minimum (1.0 – 5.0)'
                  : 'Formula Target (Perlakuan >= Baseline)'}
              </label>
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder={numSamples === 1 ? '4.0' : 'B, C >= A'}
                className="w-full h-9 px-3 font-mono text-sm rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
              />
            </div>

            <div
              className={`p-2.5 rounded-md border text-xs flex items-center gap-2 ${
                check.valid
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              }`}
            >
              {check.valid ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{check.message}</span>
            </div>

            <div className="p-2.5 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
              <div className="font-semibold text-slate-700 dark:text-slate-300">Contoh Format Valid:</div>
              {numSamples === 1 ? (
                <div>
                  Ketik angka desimal antara 1 sampai 5, misalnya <code className="font-mono">4.0</code> atau{' '}
                  <code className="font-mono">3.8</code>.
                </div>
              ) : (
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>
                    <code className="font-mono">B &gt;= A</code> — Sampel B harus lebih tinggi atau sama dengan A
                  </li>
                  <li>
                    <code className="font-mono">B, C &gt;= A</code> — Sampel B dan C dibandingkan melawan kontrol A
                  </li>
                  <li>
                    <code className="font-mono">C, D &gt;= A, B</code> — Mendukung banyak baseline sekaligus
                  </li>
                </ul>
              )}
            </div>
          </>
        ) : (
          <div className="p-3 rounded-md bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-[11.5px] text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-semibold">
              Mode {numSamples === 1 ? 'Profil Deskriptif 1-Sampel' : 'Komparatif Murni (Tanpa Target)'}
            </div>
            <p className="leading-relaxed">
              {numSamples === 1
                ? 'Laporan akan menampilkan Mean, SD, 95% CI, T2B, Spider Plot, dan Ringkasan Komentar tanpa status Lolos/Belum Lolos QC. Baris Target pada Excel & LHP (.docx) akan dikosongkan.'
                : 'Seluruh perhitungan ANOVA, Duncan, Friedman, Driver of Liking, Spider Plot, dan Uji Ranking tetap berjalan penuh. Label (Eksisting)/(P1) tidak ditampilkan, dan baris Target pada Excel & LHP (.docx) akan dikosongkan.'}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => {
              onSave(
                enabled ? inputVal.trim() : currentRawInput,
                enabled ? (check.numericValue ?? currentNumericTarget) : currentNumericTarget,
                enabled
              );
              onClose();
            }}
            className="h-8 px-4 rounded-md bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
          >
            Simpan Pengaturan
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ==================== SMART EXCEL / CSV IMPORT MODAL ==================== */

const SUPPORTED_SPREADSHEET_EXT_RE = /\.(xlsx|xls|xlsb|ods|csv|tsv|txt)$/i;

export function isSupportedSpreadsheetFile(fileName: string): boolean {
  return SUPPORTED_SPREADSHEET_EXT_RE.test(fileName.trim());
}

interface ImportExcelModalProps {
  open: boolean;
  onClose: () => void;
  currentMode: TestMode;
  onImportDataset: (dataset: ImportedDataset) => void;
  initialFile?: File | null;
  onInitialFileConsumed?: () => void;
}

export const ImportExcelModal: React.FC<ImportExcelModalProps> = ({
  open,
  onClose,
  currentMode,
  onImportDataset,
  initialFile,
  onInitialFileConsumed,
}) => {
  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState(0);
  const [layoutChoice, setLayoutChoice] = useState<ImportLayout>('auto');
  const [modeChoice, setModeChoice] = useState<'auto' | TestMode>('auto');
  const [manualSampleEdit, setManualSampleEdit] = useState(false);
  const [preview, setPreview] = useState<ImportedDataset | null>(null);
  const [draftSampleNames, setDraftSampleNames] = useState<string[]>([]);
  const [draftPanelDate, setDraftPanelDate] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (!open) {
      setFileName('');
      setSheets([]);
      setSelectedSheetIdx(0);
      setLayoutChoice('auto');
      setModeChoice('auto');
      setManualSampleEdit(false);
      setPreview(null);
      setDraftSampleNames([]);
      setDraftPanelDate('');
      setErrorMsg('');
      setIsDragging(false);
      dragDepthRef.current = 0;
    }
  }, [open]);

  useEffect(() => {
    const sheet = sheets[selectedSheetIdx];
    if (!sheet) {
      setPreview(null);
      setDraftSampleNames([]);
      setDraftPanelDate('');
      return;
    }
    try {
      const ds = buildDatasetFromSheet(sheet, layoutChoice, currentMode, {
        fileName,
        modeOverride: modeChoice === 'auto' ? undefined : modeChoice,
      });
      setPreview(ds);
      setDraftSampleNames([...ds.sampleNames]);
      setDraftPanelDate(ds.panelDate || '');
      setManualSampleEdit(false);
      setErrorMsg('');
    } catch (err) {
      setPreview(null);
      setDraftSampleNames([]);
      setDraftPanelDate('');
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memetakan kolom sheet ini.');
    }
  }, [sheets, selectedSheetIdx, layoutChoice, modeChoice, currentMode, fileName]);

  const handleFileChange = useCallback(async (file: File) => {
    if (!isSupportedSpreadsheetFile(file.name)) {
      setFileName(file.name);
      setSheets([]);
      setErrorMsg('Format file tidak didukung. Gunakan file Excel (.xlsx, .xls, .xlsb, .ods) atau CSV (.csv, .tsv).');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    setFileName(file.name);
    try {
      const parsed = await readSpreadsheetFile(file);
      if (parsed.length === 0) {
        setErrorMsg('File tidak memiliki data yang dapat dibaca.');
        setSheets([]);
      } else {
        setSheets(parsed);
        setSelectedSheetIdx(0);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file Excel/CSV.');
      setSheets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && initialFile) {
      void handleFileChange(initialFile);
      onInitialFileConsumed?.();
    }
  }, [open, initialFile, handleFileChange, onInitialFileConsumed]);

  const handleDragEnter = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    if (!isDragging && e.dataTransfer?.types?.includes('Files')) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      void handleFileChange(droppedFile);
    }
  };

  return (
    <ModalShell
      open={open}
      title="Import Langsung Excel (.xlsx / .xls) / CSV"
      subtitle="Mendukung ekspor mentah Microsoft Forms, Excel 97–2003 (.xls), format Horizontal, & Vertikal"
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!preview}
            onClick={() => {
              if (preview) {
                const finalNames = draftSampleNames.map((n, i) =>
                  n.trim() || preview.sampleNames[i] || `Sampel ${['A', 'B', 'C', 'D', 'E'][i]}`
                );
                onImportDataset({
                  ...preview,
                  sampleNames: finalNames,
                  panelDate: draftPanelDate.trim() || undefined,
                });
                onClose();
              }
            }}
            className="h-8 px-4 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Terapkan ke Editor</span>
          </button>
        </div>
      }
    >
      <div className="space-y-3.5 text-xs">
        {/* Upload dropzone (click or drag-and-drop) */}
        <label
          onDragEnter={handleDragEnter}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col items-center justify-center p-5 rounded-lg border-2 border-dashed transition-colors cursor-pointer text-center ${
            isDragging
              ? 'border-blue-500 bg-blue-50/90 dark:bg-blue-950/50 ring-2 ring-blue-500/20'
              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/50 hover:border-blue-500'
          }`}
        >
          <Upload
            className={`w-6 h-6 mb-1.5 transition-transform ${
              isDragging
                ? 'text-blue-600 dark:text-blue-300 scale-110'
                : 'text-blue-600 dark:text-blue-400'
            }`}
          />
          <div className="font-semibold text-slate-800 dark:text-slate-100">
            {isDragging
              ? 'Lepaskan file di sini untuk memproses...'
              : fileName
                ? `File dipilih: ${fileName} (klik atau seret file lain untuk mengganti)`
                : 'Seret & lepas file Excel (.xlsx / .xls) / CSV di sini, atau klik untuk memilih'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Otomatis membaca MS Forms, mengabaikan kolom metadata kiri, mengambil Tanggal Panel, &amp; memetakan blok sampel + komentar
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.xlsb,.ods,.csv,.tsv,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileChange(f);
              e.target.value = '';
            }}
          />
        </label>

        {loading && <div className="text-center text-slate-500 py-2">Membaca file...</div>}

        {sheets.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {sheets.length > 1 && (
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Sheet:</span>
                <select
                  value={selectedSheetIdx}
                  onChange={(e) => setSelectedSheetIdx(Number(e.target.value))}
                  className="h-7 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  {sheets.map((s, idx) => (
                    <option key={s.name} value={idx}>
                      {s.name} ({s.rows.length} baris)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Struktur Tabel:</span>
              <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                {(['auto', 'horizontal', 'vertical'] as ImportLayout[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLayoutChoice(mode)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                      layoutChoice === mode
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {mode === 'auto' ? 'Otomatis' : mode === 'horizontal' ? 'Horizontal' : 'Vertikal'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Mode Uji:</span>
              <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-950">
                {(['auto', 'hedonik', 'deskriptif'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setModeChoice(m)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer ${
                      modeChoice === m
                        ? m === 'deskriptif'
                          ? 'bg-teal-600 text-white'
                          : 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m === 'auto' ? 'Otomatis' : m === 'hedonik' ? 'Hedonik' : 'Deskriptif'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-2.5 rounded-md bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {preview && (
          <div className="space-y-3">
            {(preview.isMsForms ||
              preview.recommendedHedonikFormat === 'panel_komersial' ||
              preview.hasPriceData ||
              (preview.structuredCommentCount ?? 0) > 0 ||
              (preview.reconstructedRankingCols ?? 0) > 0) && (
              <div className="p-2.5 rounded-md bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-blue-800 dark:text-blue-200 text-[11px] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5" />
                <div className="space-y-1">
                  <div>
                    {preview.isMsForms ? (
                      <>
                        Format <strong>Microsoft Forms</strong> terdeteksi — skala 1–5, atribut, dan blok sampel dipetakan otomatis.
                      </>
                    ) : (
                      <>
                        Struktur <strong>Hedonik Panel Komersial (T2B)</strong> terdeteksi — skor atribut dan kolom ulasan per variabel dipetakan otomatis.
                      </>
                    )}
                  </div>
                  {(preview.recommendedHedonikFormat === 'panel_komersial' ||
                    preview.hasPriceData ||
                    (preview.structuredCommentCount ?? 0) > 0 ||
                    (preview.reconstructedRankingCols ?? 0) > 0) && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {preview.recommendedHedonikFormat === 'panel_komersial' && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 font-semibold text-[10px]">
                          Format Otomatis: Panel Komersial (T2B ≥75% &amp; Somers&apos; d)
                        </span>
                      )}
                      {preview.hasPriceData && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-semibold text-[10px]">
                          Persepsi Harga{preview.priceRangeLabel ? ` (${preview.priceRangeLabel})` : ''}
                        </span>
                      )}
                      {(preview.structuredCommentCount ?? 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-[10px]">
                          {preview.structuredCommentCount} Kolom Ulasan/Komentar Terstruktur
                        </span>
                      )}
                      {(preview.reconstructedRankingCols ?? 0) > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-900/60 text-sky-800 dark:text-sky-200 font-semibold text-[10px]">
                          Peringkat 1–{preview.reconstructedRankingCols} Tergabung Otomatis
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500">Layout / Mode</div>
                <div className="font-bold capitalize">
                  {preview.isMsForms ? 'MS Forms' : preview.detectedLayout} · {preview.detectedMode}
                </div>
              </div>
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500">Sampel Terdeteksi</div>
                <div className="font-bold font-mono">{preview.numSamples} Sampel</div>
              </div>
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500">Atribut Terdeteksi</div>
                <div className="font-bold font-mono">{preview.activeVariables.length} Variabel</div>
              </div>
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500">Panelis Valid</div>
                <div className="font-bold font-mono">{preview.dataRows.length} Baris</div>
              </div>
            </div>

            {/* Editable sample codes & panel date */}
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Pemetaan Kode / Nama Sampel &amp; Tanggal Panel
                  </span>
                  {preview.sampleMappingEstimated && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      Estimasi otomatis ({preview.sampleMappingConfidence || 'sedang'}) — silakan cek
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <label htmlFor="import-panel-date" className="text-[11px] text-slate-500">
                    Tanggal Panel:
                  </label>
                  <input
                    id="import-panel-date"
                    type="text"
                    value={draftPanelDate}
                    onChange={(e) => setDraftPanelDate(e.target.value)}
                    placeholder="YYYY-MM-DD"
                    className="h-7 w-28 px-2 font-mono text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              {preview.extractedPrefCodes &&
              preview.extractedPrefCodes.length === preview.numSamples &&
              draftSampleNames.length === preview.numSamples &&
              draftSampleNames.every((n) => preview.extractedPrefCodes!.includes(n)) &&
              !manualSampleEdit ? (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {draftSampleNames.map((name, idx) => {
                      const letter = ['A', 'B', 'C', 'D', 'E'][idx] || String(idx + 1);
                      return (
                        <div key={idx} className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-1.5 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                            Blok {idx + 1} ({letter})
                          </span>
                          <select
                            aria-label={`Nama Sampel Blok ${idx + 1} (${letter})`}
                            value={name}
                            onChange={(e) => {
                              const picked = e.target.value;
                              setDraftSampleNames((prev) => {
                                const next = [...prev];
                                const existingIdx = next.indexOf(picked);
                                if (existingIdx !== -1 && existingIdx !== idx) {
                                  // Auto-swap so duplicate sample codes cannot occur accidentally
                                  next[existingIdx] = next[idx];
                                }
                                next[idx] = picked;
                                return next;
                              });
                            }}
                            className="flex-1 min-w-0 h-7 px-2 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                          >
                            {preview.extractedPrefCodes!.map((code) => (
                              <option key={code} value={code}>
                                {code}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                    <span>Memilih kode di satu blok otomatis menukar posisi blok lainnya agar tidak duplikat.</span>
                    <button
                      type="button"
                      onClick={() => setManualSampleEdit(true)}
                      className="text-blue-600 dark:text-blue-400 hover:underline font-medium shrink-0 ml-2 cursor-pointer"
                    >
                      Ketik manual
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {draftSampleNames.map((name, idx) => {
                    const letter = ['A', 'B', 'C', 'D', 'E'][idx] || String(idx + 1);
                    return (
                      <div key={idx} className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-1.5 py-1 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                          Blok {idx + 1} ({letter})
                        </span>
                        <input
                          type="text"
                          aria-label={`Nama Sampel Blok ${idx + 1} (${letter})`}
                          value={name}
                          onChange={(e) =>
                            setDraftSampleNames((prev) =>
                              prev.map((v, i) => (i === idx ? e.target.value : v))
                            )
                          }
                          placeholder={`Kode Sampel ${letter}`}
                          className="flex-1 min-w-0 h-7 px-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong>Variabel otomatis:</strong>{' '}
              {preview.activeVariables
                .map((k) => {
                  const baseLabel = preview.variableDefs[k]?.label || k;
                  const hasPaired = preview.pairedCommentAttributes?.includes(k);
                  return hasPaired ? `${baseLabel} (+ Ulasan)` : baseLabel;
                })
                .join(', ')}
            </div>

            {preview.warnings.length > 0 && (
              <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] space-y-1">
                {preview.warnings.map((w, wi) => (
                  <div key={wi}>{w}</div>
                ))}
              </div>
            )}

            {/* 5-row data preview */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
              <table className="w-full text-[11px] border-collapse font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-sans">
                    <th className="py-1 px-2 text-left">Panelis</th>
                    {preview.activeVariables.slice(0, 5).map((k) => (
                      <th key={k} className="py-1 px-2 text-right">
                        {preview.variableDefs[k]?.label} (S1)
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {preview.dataRows.slice(0, 5).map((r, i) => (
                    <tr key={i}>
                      <td className="py-1 px-2 font-sans">{String(r['Nama Panelis'] ?? '')}</td>
                      {preview.activeVariables.slice(0, 5).map((k) => {
                        const col = preview.variableDefs[k]?.hedonik || k;
                        return (
                          <td key={k} className="py-1 px-2 text-right">
                            {String(r[col] ?? '')}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};

/* ==================== EXPORT FILENAME MODAL ==================== */

interface ExportModalProps {
  open: boolean;
  title: string;
  defaultFileName: string;
  onClose: () => void;
  onConfirm: (fileName: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  title,
  defaultFileName,
  onClose,
  onConfirm,
}) => {
  const [name, setName] = useState(defaultFileName);

  useEffect(() => {
    if (open) setName(defaultFileName);
  }, [open, defaultFileName]);

  return (
    <ModalShell open={open} title={title} onClose={onClose} maxWidthClass="max-w-md">
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
            Nama File Export
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && name.trim()) {
                onConfirm(name.trim());
                onClose();
              }
            }}
            className="w-full h-9 px-3 font-mono text-xs rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              onConfirm(name.trim());
              onClose();
            }}
            className="h-8 px-4 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            Download
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ==================== CUSTOM CONFIRM / ALERT DIALOG ==================== */

export interface DialogState {
  open: boolean;
  title: string;
  message: string;
  isConfirm?: boolean;
  onConfirm?: () => void;
}

export const CustomDialogModal: React.FC<{
  dialog: DialogState;
  onClose: () => void;
}> = ({ dialog, onClose }) => (
  <ModalShell open={dialog.open} title={dialog.title} onClose={onClose} maxWidthClass="max-w-sm">
    <div className="space-y-4 text-xs">
      <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{dialog.message}</p>
      <div className="flex justify-end gap-2">
        {dialog.isConfirm && (
          <button
            type="button"
            onClick={onClose}
            className="h-8 px-3 rounded-md border border-slate-200 dark:border-slate-700 font-medium cursor-pointer"
          >
            Batal
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            dialog.onConfirm?.();
            onClose();
          }}
          className="h-8 px-4 rounded-md bg-blue-600 text-white font-semibold hover:bg-blue-700 cursor-pointer"
        >
          {dialog.isConfirm ? 'Ya, Lanjutkan' : 'OK'}
        </button>
      </div>
    </div>
  </ModalShell>
);

/* ==================== TOAST CONTAINER ==================== */

export const ToastContainer: React.FC<{ toasts: ToastItem[]; onDismiss: (id: number) => void }> = ({
  toasts,
  onDismiss,
}) => (
  <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2 max-w-[calc(100vw-32px)] sm:max-w-sm pointer-events-none">
    {toasts.map((t) => (
      <div
        key={t.id}
        className={`pointer-events-auto px-3 py-2 rounded-lg shadow-lg border text-xs font-medium flex items-center gap-2 bg-white dark:bg-slate-900 ${
          t.type === 'success'
            ? 'border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
            : t.type === 'error'
              ? 'border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300'
              : t.type === 'warning'
                ? 'border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
        }`}
      >
        {t.type === 'success' ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
        ) : t.type === 'error' ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
        ) : t.type === 'warning' ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
        ) : (
          <Info className="w-4 h-4 shrink-0 text-blue-600" />
        )}
        <span className="flex-1">{t.message}</span>
        <button
          type="button"
          onClick={() => onDismiss(t.id)}
          className="text-slate-400 hover:text-slate-600 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    ))}
  </div>
);
