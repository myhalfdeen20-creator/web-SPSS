import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  FileSpreadsheet,
  FolderOpen,
  Minus,
  Plus,
  Redo2,
  Save,
  Trash2,
  Undo2,
} from 'lucide-react';
import type { DataRow, VariableDefs } from '../types';
import {
  SAMPLE_COLORS,
  formatCompactColumnHeader,
  getCellRef,
  getColumnSampleIndex,
  inspectSensoryDataQuality,
  isInvalidSensoryScore,
  isSensoryScoreColumn,
  isTextColumn,
  parseCellValue,
} from '../data/presets';

const SAMPLE_HEADER_TINTS = [
  'bg-blue-50/95 dark:bg-blue-950/45 text-blue-900 dark:text-blue-200',
  'bg-rose-50/95 dark:bg-rose-950/45 text-rose-900 dark:text-rose-200',
  'bg-emerald-50/95 dark:bg-emerald-950/45 text-emerald-900 dark:text-emerald-200',
  'bg-amber-50/95 dark:bg-amber-950/45 text-amber-900 dark:text-amber-200',
  'bg-violet-50/95 dark:bg-violet-950/45 text-violet-900 dark:text-violet-200',
];

interface DataEditorProps {
  projectName?: string;
  isFullWidth?: boolean;
  dataColumns: string[];
  dataRows: DataRow[];
  numSamples: number;
  sampleNames: string[];
  activeVariables: string[];
  variableDefs: VariableDefs;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateRows: (nextRows: DataRow[], saveUndo?: boolean) => void;
  onAddRow: () => void;
  onDeleteRow: (rowIdx: number) => void;
  onClearAll: () => void;
  onOpenImport: () => void;
  onSaveProject: () => void;
  onLoadProject: (file: File) => void;
}

export const DataEditor: React.FC<DataEditorProps> = ({
  projectName,
  isFullWidth = false,
  dataColumns,
  dataRows,
  numSamples,
  sampleNames,
  activeVariables,
  variableDefs,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdateRows,
  onAddRow,
  onDeleteRow,
  onClearAll,
  onOpenImport,
  onSaveProject,
  onLoadProject,
}) => {
  const [selected, setSelected] = useState<{ r: number; c: number }>({ r: 0, c: 0 });
  const [editing, setEditing] = useState<{ r: number; c: number; value: string } | null>(null);
  const loadInputRef = useRef<HTMLInputElement | null>(null);
  const editInputRef = useRef<HTMLInputElement | null>(null);
  const tableContainerRef = useRef<HTMLDivElement | null>(null);
  const theadRef = useRef<HTMLTableSectionElement | null>(null);
  const stickyNameHeaderRef = useRef<HTMLTableCellElement | null>(null);

  const activeVariablesLength = activeVariables.length;
  const dataQuality = useMemo(
    () => inspectSensoryDataQuality(dataRows, dataColumns, numSamples, activeVariablesLength),
    [dataRows, dataColumns, numSamples, activeVariablesLength]
  );

  useEffect(() => {
    setSelected((prev) => ({
      r: Math.max(0, Math.min(prev.r, Math.max(0, dataRows.length - 1))),
      c: Math.max(0, Math.min(prev.c, Math.max(0, dataColumns.length - 1))),
    }));
  }, [dataRows.length, dataColumns.length]);

  useEffect(() => {
    if (editing && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editing?.r, editing?.c]);

  // Smart Auto-Scroll: keeps active cell visible when navigating with keyboard arrows / Tab / Enter,
  // accurately accounting for sticky left columns (# + Nama Panelis) and sticky thead height.
  useEffect(() => {
    const container = tableContainerRef.current;
    if (!container) return;
    const cell = container.querySelector(
      `td[data-cell="${selected.r}-${selected.c}"]`
    ) as HTMLElement | null;
    if (!cell) return;

    const containerRect = container.getBoundingClientRect();
    const cellRect = cell.getBoundingClientRect();

    // Horizontal scroll adjustment (skip left-clip check for sticky col 0)
    if (selected.c > 0) {
      const stickyNameRect = stickyNameHeaderRef.current?.getBoundingClientRect();
      const stickyLeftEdge = stickyNameRect
        ? stickyNameRect.right + 6
        : containerRect.left + 146;
      const rightEdge = containerRect.right - 16;

      if (cellRect.right > rightEdge) {
        container.scrollLeft += Math.ceil(cellRect.right - rightEdge) + 28;
      } else if (cellRect.left < stickyLeftEdge) {
        container.scrollLeft = Math.max(
          0,
          container.scrollLeft - (Math.ceil(stickyLeftEdge - cellRect.left) + 20)
        );
      }
    } else if (container.scrollLeft > 0) {
      container.scrollLeft = 0;
    }

    // Vertical scroll adjustment accounting for sticky thead
    const theadHeight = theadRef.current?.getBoundingClientRect().height ?? 68;
    const topEdge = containerRect.top + theadHeight + 4;
    const bottomEdge = containerRect.bottom - 12;

    if (cellRect.bottom > bottomEdge) {
      container.scrollTop += Math.ceil(cellRect.bottom - bottomEdge) + 12;
    } else if (cellRect.top < topEdge) {
      container.scrollTop = Math.max(
        0,
        container.scrollTop - (Math.ceil(topEdge - cellRect.top) + 12)
      );
    }
  }, [selected.r, selected.c]);

  const commitEdit = useCallback(
    (targetRow: number, targetCol: number, rawValue: string) => {
      const colName = dataColumns[targetCol];
      if (!colName || !dataRows[targetRow]) {
        setEditing(null);
        return;
      }
      const parsed = parseCellValue(rawValue, colName);
      const currentVal = dataRows[targetRow][colName] ?? '';
      if (String(currentVal) !== String(parsed)) {
        const nextRows = dataRows.map((row, idx) =>
          idx === targetRow ? { ...row, [colName]: parsed } : row
        );
        onUpdateRows(nextRows, true);
      }
      setEditing(null);
    },
    [dataColumns, dataRows, onUpdateRows]
  );

  const startEditing = useCallback(
    (r: number, c: number, initialChar?: string) => {
      const colName = dataColumns[c];
      if (!colName || !dataRows[r]) return;
      const existing = String(dataRows[r][colName] ?? '');
      setSelected({ r, c });
      setEditing({ r, c, value: initialChar !== undefined ? initialChar : existing });
    },
    [dataColumns, dataRows]
  );

  const handlePasteText = useCallback(
    (text: string) => {
      if (!text) return;
      const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
      if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
      if (lines.length === 0) return;

      const nextRows = [...dataRows.map((row) => ({ ...row }))];
      const neededRows = selected.r + lines.length;
      while (nextRows.length < neededRows) {
        const blank: DataRow = { 'Nama Panelis': `P${String(nextRows.length + 1).padStart(2, '0')}` };
        dataColumns.forEach((col) => {
          if (blank[col] === undefined) blank[col] = '';
        });
        nextRows.push(blank);
      }

      lines.forEach((line, rOff) => {
        const cells = line.split('\t');
        cells.forEach((rawCell, cOff) => {
          const targetColIdx = selected.c + cOff;
          const colName = dataColumns[targetColIdx];
          if (!colName) return;
          nextRows[selected.r + rOff][colName] = parseCellValue(rawCell, colName);
        });
      });

      onUpdateRows(nextRows, true);
    },
    [dataColumns, dataRows, onUpdateRows, selected.c, selected.r]
  );

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (editing) return;

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) onRedo();
      else onUndo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      onRedo();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const colName = dataColumns[selected.c];
      const val = colName ? String(dataRows[selected.r]?.[colName] ?? '') : '';
      navigator.clipboard?.writeText(val).catch(() => {});
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelected((p) => ({ ...p, r: Math.min(dataRows.length - 1, p.r + 1) }));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelected((p) => ({ ...p, r: Math.max(0, p.r - 1) }));
    } else if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) {
      e.preventDefault();
      setSelected((p) => ({ ...p, c: Math.min(dataColumns.length - 1, p.c + 1) }));
    } else if (e.key === 'ArrowLeft' || (e.key === 'Tab' && e.shiftKey)) {
      e.preventDefault();
      setSelected((p) => ({ ...p, c: Math.max(0, p.c - 1) }));
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      startEditing(selected.r, selected.c);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      commitEdit(selected.r, selected.c, '');
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      startEditing(selected.r, selected.c, e.key);
    }
  };

  const activeColName = dataColumns[selected.c] || '';
  const activeColSampleIdx = getColumnSampleIndex(selected.c, numSamples, activeVariablesLength);
  const activeColSampleLabel =
    activeColSampleIdx >= 0
      ? sampleNames[activeColSampleIdx] || `Sampel ${['A', 'B', 'C', 'D', 'E'][activeColSampleIdx]}`
      : null;
  const activeVal = dataRows[selected.r]?.[activeColName] ?? '';

  return (
    <section
      id="dataEditorPane"
      className={
        isFullWidth
          ? 'h-full flex flex-col p-2.5 sm:p-4 bg-[#eef2f7] dark:bg-[#080c14] min-w-0 overflow-hidden'
          : 'h-full flex flex-col bg-white dark:bg-[#0d1320] border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 min-w-0 overflow-hidden'
      }
    >
      <div
        className={
          isFullWidth
            ? 'flex-1 flex flex-col min-h-0 rounded-xl bg-white dark:bg-[#0f1625] border border-slate-200/90 dark:border-slate-800/90 surface-card overflow-hidden'
            : 'flex-1 flex flex-col min-h-0 overflow-hidden'
        }
      >
        {/* Top Editor Header Toolbar — Refined Dark Slate Accent Strip */}
        <div className="px-3.5 py-2.5 border-b border-slate-800/80 bg-gradient-to-r from-[#131e33] via-[#172540] to-[#131e33] text-white flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2 className="text-sm font-bold tracking-tight text-white truncate">
              {isFullWidth && projectName ? projectName : 'Data Editor'}
            </h2>
            <span className="hidden sm:inline-block h-3.5 w-px bg-white/15" />
            <span className="text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap">
              {dataRows.length} panelis &times; {dataColumns.length} kolom
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={onOpenImport}
              className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-500 shadow-2xs transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Import Excel</span>
            </button>

            <button
              type="button"
              onClick={() => loadInputRef.current?.click()}
              title="Muat file proyek (.json)"
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-white/[0.15] cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
            >
              <FolderOpen className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Load</span>
            </button>
            <input
              ref={loadInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onLoadProject(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={onSaveProject}
              title="Simpan proyek (.json)"
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-white/[0.15] cursor-pointer whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors"
            >
              <Save className="w-3.5 h-3.5 text-slate-300" />
              <span className="hidden sm:inline">Save</span>
            </button>

            <span className="h-4 w-px bg-white/15 mx-0.5 hidden sm:inline-block" />

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                title="Undo (Ctrl+Z)"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border border-white/10 bg-white/[0.08] text-slate-200 hover:bg-white/[0.15] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={!canRedo}
                title="Redo (Ctrl+Y)"
                className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border border-white/10 bg-white/[0.08] text-slate-200 hover:bg-white/[0.15] disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer transition-colors"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <span className="h-4 w-px bg-white/15 mx-0.5 hidden sm:inline-block" />

            <button
              type="button"
              onClick={onAddRow}
              title="Tambah baris panelis"
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-white/[0.15] cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5 text-blue-300" />
              <span className="hidden sm:inline">Baris</span>
            </button>
            <button
              type="button"
              onClick={() => onDeleteRow(selected.r)}
              disabled={dataRows.length <= 1}
              title="Hapus baris aktif"
              className="h-7 w-7 sm:h-8 sm:w-auto sm:px-2.5 rounded-lg text-xs font-medium bg-white/[0.08] border border-white/10 text-slate-100 hover:bg-rose-500/20 hover:text-rose-200 hover:border-rose-400/30 disabled:opacity-30 cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 transition-colors"
            >
              <Minus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hapus</span>
            </button>
            <button
              type="button"
              onClick={onClearAll}
              title="Bersihkan seluruh nilai data"
              className="h-7 w-7 sm:h-8 sm:w-8 rounded-lg border border-white/10 bg-white/[0.08] text-slate-300 hover:text-rose-200 hover:bg-rose-500/20 hover:border-rose-400/30 flex items-center justify-center cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Formula / Active Cell Bar (shows full original variable name + sample context) */}
        <div className="px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800/90 bg-slate-50/90 dark:bg-slate-900/70 flex items-center gap-2 shrink-0 text-xs">
          <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 border border-slate-200/90 dark:border-slate-700 shrink-0 shadow-2xs">
            {getCellRef(selected.r, selected.c)}
          </span>
          {activeColSampleLabel && (
            <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10.5px] font-semibold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
              {activeColSampleLabel}
            </span>
          )}
          <span
            title={activeColName}
            className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate max-w-[180px] sm:max-w-[240px] shrink-0"
          >
            {activeColName}
          </span>
          <input
            type="text"
            aria-label="Edit nilai sel aktif"
            value={
              editing && editing.r === selected.r && editing.c === selected.c
                ? editing.value
                : String(activeVal)
            }
            onFocus={() => {
              if (!editing) startEditing(selected.r, selected.c);
            }}
            onChange={(e) => setEditing({ r: selected.r, c: selected.c, value: e.target.value })}
            onBlur={() => {
              if (editing) commitEdit(editing.r, editing.c, editing.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && editing) {
                e.preventDefault();
                commitEdit(editing.r, editing.c, editing.value);
                setSelected((p) => ({ ...p, r: Math.min(dataRows.length - 1, p.r + 1) }));
                requestAnimationFrame(() =>
                  tableContainerRef.current?.focus({ preventScroll: true })
                );
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setEditing(null);
                requestAnimationFrame(() =>
                  tableContainerRef.current?.focus({ preventScroll: true })
                );
              }
            }}
            className="flex-1 min-w-0 h-7 px-2.5 text-xs font-mono bg-white dark:bg-slate-950 border border-slate-200/90 dark:border-slate-700/80 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 transition-all"
          />
        </div>

        {/* Interactive Spreadsheet Grid */}
        <div
          ref={tableContainerRef}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
          onPaste={(e) => {
            if (editing) return;
            const text = e.clipboardData?.getData('text/plain');
            if (text) {
              e.preventDefault();
              handlePasteText(text);
            }
          }}
          className="flex-1 overflow-auto focus:outline-none select-none bg-white dark:bg-[#0f1625]"
        >
          <table className="w-max min-w-full border-collapse text-xs">
            <thead ref={theadRef} className="sticky top-0 z-20">
              {/* Soft-Tinted Sample Group Header Banner */}
              <tr className="bg-slate-100/95 dark:bg-slate-900 border-b border-slate-200/90 dark:border-slate-800">
                <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-100 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 px-1 py-1.5 text-[10px] font-mono text-slate-400">
                  #
                </th>
                <th
                  colSpan={4}
                  className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-r border-slate-200/90 dark:border-slate-800 text-left bg-slate-100 dark:bg-slate-900"
                >
                  Demografi Panelis
                </th>
                {Array.from({ length: numSamples }).map((_, sIdx) => {
                  const color = SAMPLE_COLORS[sIdx % SAMPLE_COLORS.length];
                  const tint = SAMPLE_HEADER_TINTS[sIdx % SAMPLE_HEADER_TINTS.length];
                  return (
                    <th
                      key={sIdx}
                      colSpan={activeVariablesLength + 1}
                      style={{ borderTop: `2.5px solid ${color.hex}` }}
                      className={`px-2.5 py-1.5 text-[11px] font-bold tracking-tight border-r border-slate-200/90 dark:border-slate-800 text-left whitespace-nowrap ${tint}`}
                    >
                      <span className="sticky left-[148px] inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span>{sampleNames[sIdx] || `Sampel ${['A', 'B', 'C', 'D', 'E'][sIdx]}`}</span>
                      </span>
                    </th>
                  );
                })}
                <th
                  colSpan={2}
                  className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-left bg-slate-100 dark:bg-slate-900"
                >
                  Preferensi
                </th>
              </tr>

              {/* Compact, Readable Column Name Headers (Full Name on Hover + Formula Bar) */}
              <tr className="bg-slate-50 dark:bg-[#11192a] border-b border-slate-200 dark:border-slate-800">
                <th className="sticky left-0 z-30 w-9 min-w-[36px] max-w-[36px] bg-slate-50 dark:bg-[#11192a] border-r border-slate-200 dark:border-slate-800 px-1 py-2 text-[10px] font-mono text-slate-400">
                  No
                </th>
                {dataColumns.map((col, ci) => {
                  const isPanelisCol = ci === 0;
                  const sIdx = getColumnSampleIndex(ci, numSamples, activeVariablesLength);
                  const sampleTint =
                    sIdx >= 0 ? SAMPLE_COLORS[sIdx % SAMPLE_COLORS.length].hex : undefined;
                  const compactLabel = formatCompactColumnHeader(
                    col,
                    ci,
                    numSamples,
                    activeVariables,
                    variableDefs
                  );
                  const sampleTooltip =
                    sIdx >= 0
                      ? `${sampleNames[sIdx] || `Sampel ${['A', 'B', 'C', 'D', 'E'][sIdx]}`} — ${col}`
                      : col;

                  return (
                    <th
                      key={col}
                      ref={isPanelisCol ? stickyNameHeaderRef : undefined}
                      title={sampleTooltip}
                      style={sampleTint ? { borderBottom: `1.5px solid ${sampleTint}40` } : undefined}
                      className={`px-2 py-1.5 text-[10.5px] font-semibold text-slate-700 dark:text-slate-300 border-r border-slate-200/80 dark:border-slate-800 text-left align-middle ${
                        isPanelisCol
                          ? 'sticky left-9 z-30 bg-slate-50 dark:bg-[#11192a] min-w-[104px] whitespace-nowrap border-r-slate-300 dark:border-r-slate-700 shadow-[3px_0_8px_-4px_rgba(15,23,42,0.18)]'
                          : isTextColumn(col)
                            ? 'min-w-[84px] max-w-[140px] whitespace-nowrap'
                            : 'min-w-[66px] max-w-[98px]'
                      }`}
                    >
                      <span className="block leading-tight line-clamp-2 break-words">
                        {compactLabel}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {dataRows.map((row, ri) => (
                <tr
                  key={ri}
                  className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-blue-50/35 dark:hover:bg-blue-950/20 transition-colors"
                >
                  <td className="sticky left-0 z-20 w-9 min-w-[36px] max-w-[36px] bg-slate-50 dark:bg-[#11192a] border-r border-slate-200/80 dark:border-slate-800 px-1 py-1.5 text-center font-mono text-[10px] text-slate-400">
                    {ri + 1}
                  </td>
                  {dataColumns.map((col, ci) => {
                    const isSel = selected.r === ri && selected.c === ci;
                    const isEd = editing && editing.r === ri && editing.c === ci;
                    const isPanelisCol = ci === 0;
                    const val = row[col] ?? '';
                    const isNumeric = !isTextColumn(col);
                    const isInvalidScore =
                      isSensoryScoreColumn(col, ci, numSamples, activeVariablesLength) &&
                      isInvalidSensoryScore(val);

                    return (
                      <td
                        key={col}
                        data-cell={`${ri}-${ci}`}
                        data-invalid={isInvalidScore ? 'true' : undefined}
                        title={
                          isInvalidScore
                            ? `Skor "${String(val)}" di luar skala 1–5. Masukkan angka 1 sampai 5.`
                            : undefined
                        }
                        onClick={() => {
                          if (editing && (editing.r !== ri || editing.c !== ci)) {
                            commitEdit(editing.r, editing.c, editing.value);
                          }
                          setSelected({ r: ri, c: ci });
                          if (!editing || editing.r !== ri || editing.c !== ci) {
                            tableContainerRef.current?.focus({ preventScroll: true });
                          }
                        }}
                        onDoubleClick={() => startEditing(ri, ci)}
                        className={`p-0 border-r border-slate-200/60 dark:border-slate-800/70 cursor-cell ${
                          isPanelisCol
                            ? 'sticky left-9 z-20 bg-white dark:bg-[#0f1625] border-r-slate-300 dark:border-r-slate-700 shadow-[3px_0_8px_-4px_rgba(15,23,42,0.16)] font-medium'
                            : 'relative'
                        } ${
                          isSel
                            ? 'ring-2 ring-inset ring-blue-600 dark:ring-blue-400 bg-blue-50 dark:bg-blue-950/60 z-10'
                            : isInvalidScore
                              ? 'bg-rose-50 dark:bg-rose-950/55 ring-1 ring-inset ring-rose-400 dark:ring-rose-500/80'
                              : ''
                        }`}
                      >
                        {isEd ? (
                          <input
                            ref={editInputRef}
                            type="text"
                            value={editing.value}
                            onChange={(e) => setEditing({ r: ri, c: ci, value: e.target.value })}
                            onBlur={() => commitEdit(ri, ci, editing.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                e.preventDefault();
                                commitEdit(ri, ci, editing.value);
                                setSelected({ r: Math.min(dataRows.length - 1, ri + 1), c: ci });
                                requestAnimationFrame(() =>
                                  tableContainerRef.current?.focus({ preventScroll: true })
                                );
                              } else if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                commitEdit(ri, ci, editing.value);
                                setSelected({ r: Math.max(0, ri - 1), c: ci });
                                requestAnimationFrame(() =>
                                  tableContainerRef.current?.focus({ preventScroll: true })
                                );
                              } else if (e.key === 'Tab') {
                                e.preventDefault();
                                commitEdit(ri, ci, editing.value);
                                setSelected({
                                  r: ri,
                                  c: e.shiftKey
                                    ? Math.max(0, ci - 1)
                                    : Math.min(dataColumns.length - 1, ci + 1),
                                });
                                requestAnimationFrame(() =>
                                  tableContainerRef.current?.focus({ preventScroll: true })
                                );
                              } else if (e.key === 'Escape') {
                                e.preventDefault();
                                setEditing(null);
                                requestAnimationFrame(() =>
                                  tableContainerRef.current?.focus({ preventScroll: true })
                                );
                              }
                            }}
                            className={`w-full h-8 px-2 text-xs bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none ${
                              isNumeric ? 'font-mono tabular-nums text-right' : 'text-left'
                            }`}
                          />
                        ) : (
                          <div
                            className={`px-2 py-2 min-h-[32px] truncate max-w-[160px] ${
                              isInvalidScore
                                ? 'text-rose-700 dark:text-rose-300 font-bold'
                                : 'text-slate-800 dark:text-slate-200'
                            } ${
                              isNumeric ? 'font-mono tabular-nums text-right' : 'text-left'
                            }`}
                          >
                            {String(val)}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Purposeful Quick-Add Panelist Strip directly beneath rows */}
          <div className="sticky left-0 px-3.5 py-2.5 border-b border-dashed border-slate-200/90 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/20 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onAddRow}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Baris Panelis Baru (P{String(dataRows.length + 1).padStart(2, '0')})</span>
            </button>
            <span className="hidden md:inline text-[11px] text-slate-400 dark:text-slate-500">
              Tips: Navigasi panah keyboard otomatis menggulir tabel · Ctrl+B tutup/buka sidebar
            </span>
          </div>
        </div>

        {/* Clean Status Bar Footer */}
        <div className="px-3.5 pr-28 py-1.5 border-t border-slate-200/80 dark:border-slate-800/90 bg-slate-50/80 dark:bg-[#0d1320] text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2 shrink-0">
          <span className="truncate">
            Klik 2x / ketik langsung untuk edit &middot; Ctrl+V tempel dari Excel &middot; Auto-saved lokal
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            {dataQuality.invalidCells.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const first = dataQuality.invalidCells[0];
                  setSelected({ r: first.row, c: first.col });
                  tableContainerRef.current?.focus({ preventScroll: true });
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-semibold text-[10.5px] border border-rose-200 dark:border-rose-800/80 hover:bg-rose-200/80 dark:hover:bg-rose-900/80 transition-colors cursor-pointer"
                title="Klik untuk melompat ke sel pertama yang tidak valid"
              >
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span>
                  {dataQuality.invalidCells.length} skor di luar 1–5 ({getCellRef(dataQuality.invalidCells[0].row, dataQuality.invalidCells[0].col)})
                </span>
              </button>
            )}
            <span className="font-mono text-[10.5px] font-medium text-slate-600 dark:text-slate-300 hidden sm:inline">
              Skala 1–5
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
