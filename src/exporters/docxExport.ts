import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeightRule,
  ImageRun,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
  type ITableCellBorders,
} from 'docx';
import type { AnalysisResults, DataRow } from '../types';
import { convertDuncanToSubset } from '../stats/statistics';
import {
  analyzeQualitativeComments,
  buildPlainActionPlan,
  buildPlainAnovaSummary,
  buildPlainConclusionPoints,
  buildPlainDuncanSummary,
  buildPlainQcSummary,
  buildPlainRankingNarrative,
  buildPlainSpiderSampleBlocks,
  buildSampleStatusSummaryRows,
  extractUniqueDepartments,
  fmtId,
  fmtPctId,
  formatDuncanKeteranganWithT2B,
  getAnovaSignificantAttributes,
  getPrimarySigInfo,
  getSampleRoles,
} from '../reports/narrativeEngine';
import { renderSpiderChartToDataUrl } from '../utils/spiderChart';
import { buildHedonikPanelReport, SOMERS_STRENGTH_LEGEND } from '../reports/hedonikPanelReport';

const FONT_FAMILY = 'Calibri';

const COLOR_NAVY = '2C3E50';
const COLOR_BORDER_GRAY = '94A3B8';
const COLOR_BORDER_BLACK = '000000';
const COLOR_ZEBRA = 'F8FAFC';
const COLOR_PASS_BG = 'D4EDDA';
const COLOR_PASS_TEXT = '155724';
const COLOR_WARN_BG = 'FFF3CD';
const COLOR_WARN_TEXT = '856404';
const COLOR_FAIL_BG = 'F8D7DA';
const COLOR_FAIL_TEXT = '842029';
const COLOR_SUB_LABEL_BG = 'F1F5F9';
const COLOR_SUB_LABEL_TEXT = '1B365D';
const COLOR_RED = 'CC0000';

const PAGE_CONTENT_W = 9638; // A4 (11906) - left (1134) - right (1134) twips

const BLACK_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_BLACK },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_BLACK },
  left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_BLACK },
  right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER_BLACK },
};

const DATA_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_GRAY },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_GRAY },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_GRAY },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_GRAY },
};

const NO_BORDERS: ITableCellBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const BOTTOM_LINE_BORDERS: ITableCellBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER_BLACK },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const TABLE_NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGINS_STD = { top: 65, bottom: 65, left: 100, right: 100 };
const CELL_MARGINS_TIGHT = { top: 38, bottom: 38, left: 75, right: 75 };
const CELL_MARGINS_FORM = { top: 30, bottom: 30, left: 0, right: 40 };

function formatDateId(rawDate?: string): string {
  if (!rawDate || !rawDate.trim()) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate.trim())) {
    const [y, m, d] = rawDate.trim().split('-').map(Number);
    const months = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    return `${String(d).padStart(2, '0')} ${months[(m - 1) % 12]} ${y}`;
  }
  return rawDate.trim();
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return null;
  const b64 = dataUrl.slice(idx + 1);
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function fetchLogoBytes(): Promise<Uint8Array | null> {
  if (typeof fetch === 'undefined' || typeof window === 'undefined') return null;
  try {
    const resp = await fetch('/assets/aistudio/logo_b6273e21.jpg');
    if (!resp.ok) return null;
    const buf = await resp.arrayBuffer();
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

function run(
  text: string,
  opts: { bold?: boolean; italics?: boolean; size?: number; color?: string } = {}
): TextRun {
  return new TextRun({
    text,
    font: FONT_FAMILY,
    size: opts.size ?? 19, // 9.5pt default
    bold: opts.bold,
    italics: opts.italics,
    color: opts.color ?? '1E293B',
  });
}

function p(
  children: (TextRun | PageBreak | ImageRun)[],
  opts: {
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
    line?: number;
    keepNext?: boolean;
    indentLeft?: number;
  } = {}
): Paragraph {
  return new Paragraph({
    children,
    alignment: opts.align ?? AlignmentType.LEFT,
    spacing: {
      before: opts.spaceBefore ?? 0,
      after: opts.spaceAfter ?? 80,
      line: opts.line ?? 255,
    },
    keepNext: opts.keepNext,
    indent: opts.indentLeft ? { left: opts.indentLeft } : undefined,
  });
}

function sectionHeading(text: string): Paragraph {
  return p([run(text, { bold: true, size: 22, color: '0F172A' })], {
    spaceBefore: 160,
    spaceAfter: 100,
    keepNext: true,
  });
}

function subHeading(text: string): Paragraph {
  return p([run(text, { bold: true, size: 20, color: '0F172A' })], {
    spaceBefore: 140,
    spaceAfter: 80,
    keepNext: true,
  });
}

function tableTitle(text: string): Paragraph {
  return p([run(text, { bold: true, size: 19, color: '0F172A' })], {
    spaceBefore: 110,
    spaceAfter: 60,
    keepNext: true,
  });
}

function headerCell(text: string, widthPct: number): TableCell {
  const lines = text.split('\n');
  return new TableCell({
    width: { size: widthPct, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: COLOR_NAVY },
    verticalAlign: VerticalAlign.CENTER,
    borders: DATA_BORDERS,
    margins: CELL_MARGINS_STD,
    children: lines.map((line) =>
      p([run(line, { bold: true, size: 18, color: 'FFFFFF' })], {
        align: AlignmentType.CENTER,
        spaceBefore: 0,
        spaceAfter: 0,
        line: 220,
      })
    ),
  });
}

function dataCell(
  content: string | Paragraph[],
  opts: {
    widthPct?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    bold?: boolean;
    fill?: string;
    color?: string;
    size?: number;
    borders?: ITableCellBorders;
    margins?: typeof CELL_MARGINS_STD;
    rowSpan?: number;
    columnSpan?: number;
  } = {}
): TableCell {
  const paragraphs =
    typeof content === 'string'
      ? content.split('\n').map((line) =>
          p([run(line, { bold: opts.bold, size: opts.size ?? 18, color: opts.color ?? '1E293B' })], {
            align: opts.align ?? AlignmentType.LEFT,
            spaceBefore: 0,
            spaceAfter: 20,
            line: 230,
          })
        )
      : content;

  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts.fill ? { type: ShadingType.CLEAR, fill: opts.fill } : undefined,
    verticalAlign: VerticalAlign.CENTER,
    borders: opts.borders ?? DATA_BORDERS,
    margins: opts.margins ?? CELL_MARGINS_STD,
    rowSpan: opts.rowSpan,
    columnSpan: opts.columnSpan,
    children: paragraphs,
  });
}

function buildKopSuratHeader(logoBytes: Uint8Array | null): Header {
  const logoChildren: Paragraph[] = logoBytes
    ? [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 0, after: 0 },
          children: [
            new ImageRun({
              data: logoBytes,
              transformation: { width: 64, height: 64 },
              type: 'jpg',
            }),
          ],
        }),
      ]
    : [
        p([run('HokBen', { bold: true, size: 20, color: COLOR_NAVY })], {
          align: AlignmentType.CENTER,
          spaceAfter: 0,
        }),
      ];

  const colW = [1420, 4598, 1480, 240, 1900]; // sum = 9638 DXA

  const metaCell = (txt: string, widthDxa: number, bold = false) =>
    new TableCell({
      width: { size: widthDxa, type: WidthType.DXA },
      borders: BLACK_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      margins: CELL_MARGINS_TIGHT,
      children: [
        p([run(txt, { bold, size: 17, color: '000000' })], {
          spaceBefore: 0,
          spaceAfter: 0,
          line: 210,
        }),
      ],
    });

  const pageNumCell = new TableCell({
    width: { size: colW[4], type: WidthType.DXA },
    borders: BLACK_BORDERS,
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS_TIGHT,
    children: [
      new Paragraph({
        spacing: { before: 0, after: 0 },
        children: [
          new TextRun({ children: [PageNumber.CURRENT], font: FONT_FAMILY, size: 17, color: '000000' }),
          new TextRun({ text: ' / ', font: FONT_FAMILY, size: 17, color: '000000' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT_FAMILY, size: 17, color: '000000' }),
        ],
      }),
    ],
  });

  const kopTable = new Table({
    width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colW,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: colW[0], type: WidthType.DXA },
            rowSpan: 4,
            borders: BLACK_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS_TIGHT,
            children: logoChildren,
          }),
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            rowSpan: 2,
            borders: BLACK_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS_TIGHT,
            children: [
              p([run('PT EKA BOGAINTI', { bold: true, size: 24, color: '000000' })], {
                align: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
          metaCell('No. Dokumen', colW[2]),
          metaCell(':', colW[3]),
          metaCell('EBI/FRM/3.10.05/04/EO.R2', colW[4]),
        ],
      }),
      new TableRow({
        children: [metaCell('Revisi ke-', colW[2]), metaCell(':', colW[3]), metaCell('2', colW[4])],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: colW[1], type: WidthType.DXA },
            rowSpan: 2,
            borders: BLACK_BORDERS,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS_TIGHT,
            children: [
              p([run('FORMULIR', { bold: true, size: 21, color: '000000' })], {
                align: AlignmentType.CENTER,
                spaceAfter: 20,
              }),
              p([run('LAPORAN HASIL PENGUJIAN', { bold: true, size: 21, color: '000000' })], {
                align: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
          metaCell('Tanggal Berlaku', colW[2]),
          metaCell(':', colW[3]),
          metaCell('18-05-2026', colW[4]),
        ],
      }),
      new TableRow({
        children: [metaCell('Halaman', colW[2]), metaCell(':', colW[3]), pageNumCell],
      }),
    ],
  });

  return new Header({
    children: [kopTable, p([], { spaceAfter: 60 })],
  });
}

function buildConfidentialFooter(): Footer {
  return new Footer({
    children: [
      p(
        [
          run('NOTE : ', { bold: true, italics: true, size: 17, color: COLOR_RED }),
          run(
            'This document is strictly confidential and for internal use only - not for external distribution',
            { bold: true, italics: true, size: 17, color: COLOR_RED }
          ),
        ],
        { align: AlignmentType.LEFT, spaceBefore: 20, spaceAfter: 0 }
      ),
    ],
  });
}

function checkboxRun(checked: boolean): TextRun {
  return new TextRun({
    text: checked ? '☑' : '☐',
    font: 'Segoe UI Symbol',
    bold: checked,
    size: 22,
    color: '000000',
  });
}

function buildCheckboxGrid(
  items: { label: string; checked: boolean; italic?: boolean }[],
  colsPerRow = 3
): Table {
  const rows: TableRow[] = [];
  // Exact 9638 DXA grid: 3 wide label columns (~4.95 cm each) so labels never wrap awkwardly in Word
  const boxW = 420;
  const labelW = Math.floor((PAGE_CONTENT_W - colsPerRow * boxW) / colsPerRow);
  const lastLabelW = PAGE_CONTENT_W - colsPerRow * boxW - labelW * (colsPerRow - 1);
  const colWidths: number[] = [];
  for (let c = 0; c < colsPerRow; c++) {
    colWidths.push(boxW, c === colsPerRow - 1 ? lastLabelW : labelW);
  }

  for (let i = 0; i < items.length; i += colsPerRow) {
    const slice = items.slice(i, i + colsPerRow);
    const cells: TableCell[] = [];
    slice.forEach((it, idxInRow) => {
      const thisLabelW = idxInRow === colsPerRow - 1 ? lastLabelW : labelW;
      cells.push(
        new TableCell({
          width: { size: boxW, type: WidthType.DXA },
          borders: NO_BORDERS,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 24, bottom: 24, left: 60, right: 20 },
          children: [
            p([checkboxRun(it.checked)], {
              align: AlignmentType.CENTER,
              spaceAfter: 0,
              line: 220,
            }),
          ],
        })
      );
      cells.push(
        new TableCell({
          width: { size: thisLabelW, type: WidthType.DXA },
          borders: NO_BORDERS,
          verticalAlign: VerticalAlign.CENTER,
          margins: { top: 24, bottom: 24, left: 40, right: 60 },
          children: [
            p([run(it.label, { italics: it.italic ?? true, size: 18, color: '000000' })], {
              spaceAfter: 0,
              line: 220,
            }),
          ],
        })
      );
    });
    rows.push(
      new TableRow({
        height: { value: 330, rule: HeightRule.ATLEAST },
        children: cells,
      })
    );
  }

  return new Table({
    width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: colWidths,
    borders: TABLE_NO_BORDERS,
    rows,
  });
}

const KV_COL_WIDTHS = [3700, 260, 5678]; // sum = 9638 DXA

function buildKeyValueRow(
  label: string,
  value: string,
  italicSuffix?: string,
  underlineValue = false
): TableRow {
  const labelRuns: TextRun[] = [run(label, { size: 19, color: '000000' })];
  if (italicSuffix) {
    labelRuns.push(run(` ${italicSuffix}`, { italics: true, size: 18, color: '000000' }));
  }
  return new TableRow({
    height: { value: 310, rule: HeightRule.ATLEAST },
    children: [
      new TableCell({
        width: { size: KV_COL_WIDTHS[0], type: WidthType.DXA },
        borders: NO_BORDERS,
        verticalAlign: VerticalAlign.CENTER,
        margins: CELL_MARGINS_FORM,
        children: [p(labelRuns, { spaceAfter: 0, line: 220 })],
      }),
      new TableCell({
        width: { size: KV_COL_WIDTHS[1], type: WidthType.DXA },
        borders: NO_BORDERS,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 30, bottom: 30, left: 20, right: 20 },
        children: [p([run(':', { size: 19, color: '000000' })], { align: AlignmentType.CENTER, spaceAfter: 0, line: 220 })],
      }),
      new TableCell({
        width: { size: KV_COL_WIDTHS[2], type: WidthType.DXA },
        borders: underlineValue ? BOTTOM_LINE_BORDERS : NO_BORDERS,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 30, bottom: 30, left: 40, right: 20 },
        children: [p([run(value, { size: 19, color: '000000' })], { spaceAfter: 0, line: 220 })],
      }),
    ],
  });
}

function buildKeyValueTable(rows: TableRow[]): Table {
  return new Table({
    width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
    indent: { size: 0, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: KV_COL_WIDTHS,
    borders: TABLE_NO_BORDERS,
    rows,
  });
}

export interface LhpDocxOptions {
  results: AnalysisResults;
  dataRows: DataRow[];
  projectName: string;
  panelDate?: string;
  logoBytes?: Uint8Array | null;
  spiderChartBytes?: Uint8Array | null;
}

/**
 * Pure builder for the executive Laporan Hasil Pengujian (LHP) DOCX Document.
 * Works identically in browser and Node.js unit tests.
 */
export function buildLhpDocument(options: LhpDocxOptions): Document {
  const { results, dataRows, projectName, panelDate, logoBytes = null, spiderChartBytes = null } = options;

  const modeShort = results.analysisMode === 'hedonik' ? 'Hedonik' : 'Deskriptif';
  const modeFull = results.analysisMode === 'hedonik' ? 'Uji Hedonik (Kesukaan)' : 'Uji Deskriptif (Intensitas)';
  const displayTitle = projectName?.trim() || 'Evaluasi Sensorik Produk';
  const displayDate = formatDateId(panelDate);
  const depts = extractUniqueDepartments(dataRows);
  const roles = getSampleRoles(results);
  const k = results.numSamples;
  const nAttrs = results.spiderLabels.length;

  const methodLong = results.isQC
    ? results.targetEnabled
      ? 'One-Sample t-Test / Wilcoxon Signed-Rank (QC)'
      : 'Statistik Deskriptif & Top-2-Box (1-Sampel)'
    : results.useFriedmanFallback
      ? 'Friedman Non-Parametrik & Dunn-Bonferroni'
      : 'One-Way ANOVA & Duncan Post Hoc';
  const methodShort = results.isQC
    ? results.targetEnabled
      ? 'One-Sample t-Test (QC)'
      : 'Statistik Deskriptif (1-Sampel)'
    : results.useFriedmanFallback
      ? 'Friedman Non-Parametrik'
      : 'One-Way ANOVA';

  const isPanelKomersial =
    results.analysisMode === 'hedonik' &&
    !results.isQC &&
    results.hedonikReportFormat === 'panel_komersial' &&
    results.t2bTables.length > 0;
  const panelThreshold = results.t2bAcceptanceThreshold || 75;

  const hasValidTarget =
    results.targetEnabled &&
    (results.isQC || (!results.targetEvaluation.error && results.targetEvaluation.total > 0));
  const bodyChildren: (Paragraph | Table)[] = [];

  // =========================================================================
  // HALAMAN 1: FORMULIR IDENTITAS PENGUJIAN (FIXED 9638 DXA GRID — SESUAI PDF PT EKA BOGAINTI)
  // =========================================================================
  bodyChildren.push(
    buildKeyValueTable([
      buildKeyValueRow('TANGGAL PERMINTAAN PENGUJIAN', ''),
      buildKeyValueRow('YANG MENGAJUKAN PENGUJIAN', ''),
      buildKeyValueRow('NAMA PRODUK', displayTitle),
      buildKeyValueRow('JENIS PRODUK', ''),
    ])
  );

  bodyChildren.push(
    buildCheckboxGrid(
      [
        { label: 'Raw Material', checked: false },
        { label: 'Intermediate Product', checked: false },
        { label: 'Finished Product', checked: false },
        { label: 'Packaging', checked: false },
        { label: 'Handling Tools', checked: false },
        { label: 'Process', checked: false },
      ],
      3
    )
  );

  bodyChildren.push(p([], { spaceAfter: 40 }));
  bodyChildren.push(buildKeyValueTable([buildKeyValueRow('SUMBER PRODUK', '')]));

  const sumberCols = [420, 3280, 420, 1780, 260, 3478]; // sum = 9638 DXA (cols 0+1 = 3700 DXA!)
  const sumberCell = (
    content: string | TextRun[],
    widthDxa: number,
    opts: { align?: (typeof AlignmentType)[keyof typeof AlignmentType]; borders?: ITableCellBorders } = {}
  ) =>
    new TableCell({
      width: { size: widthDxa, type: WidthType.DXA },
      borders: opts.borders ?? NO_BORDERS,
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 24, bottom: 24, left: 40, right: 40 },
      children: [
        p(
          typeof content === 'string'
            ? [run(content, { size: 18, color: '000000' })]
            : content,
          { align: opts.align ?? AlignmentType.LEFT, spaceAfter: 0, line: 220 }
        ),
      ],
    });

  bodyChildren.push(
    new Table({
      width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
      indent: { size: 0, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: sumberCols,
      borders: TABLE_NO_BORDERS,
      rows: [
        new TableRow({
          height: { value: 320, rule: HeightRule.ATLEAST },
          children: [
            sumberCell([checkboxRun(false)], sumberCols[0], { align: AlignmentType.CENTER }),
            sumberCell('PRODUKSI INTERNAL', sumberCols[1]),
            sumberCell([checkboxRun(false)], sumberCols[2], { align: AlignmentType.CENTER }),
            sumberCell('SUPPLIER', sumberCols[3]),
            sumberCell('', sumberCols[4]),
            sumberCell('', sumberCols[5]),
          ],
        }),
        new TableRow({
          height: { value: 310, rule: HeightRule.ATLEAST },
          children: [
            sumberCell('', sumberCols[0]),
            sumberCell('', sumberCols[1]),
            sumberCell('', sumberCols[2]),
            sumberCell('NAMA SUPPLIER', sumberCols[3]),
            sumberCell(':', sumberCols[4], { align: AlignmentType.CENTER }),
            sumberCell('', sumberCols[5], { borders: BOTTOM_LINE_BORDERS }),
          ],
        }),
        new TableRow({
          height: { value: 310, rule: HeightRule.ATLEAST },
          children: [
            sumberCell('', sumberCols[0]),
            sumberCell('', sumberCols[1]),
            sumberCell('', sumberCols[2]),
            sumberCell('CONTACT PERSON', sumberCols[3]),
            sumberCell(':', sumberCols[4], { align: AlignmentType.CENTER }),
            sumberCell('', sumberCols[5], { borders: BOTTOM_LINE_BORDERS }),
          ],
        }),
      ],
    })
  );

  bodyChildren.push(p([], { spaceAfter: 40 }));
  bodyChildren.push(buildKeyValueTable([buildKeyValueRow('LATAR BELAKANG & TUJUAN PENGUJIAN', '')]));

  bodyChildren.push(
    buildCheckboxGrid(
      [
        { label: 'Seleksi Supplier', checked: false },
        { label: 'Evaluasi Supplier', checked: false },
        { label: 'Penentuan Spesifikasi', checked: false },
      ],
      3
    )
  );

  // Blank bordered box for Latar Belakang & Tujuan (not available in WebSPSS)
  bodyChildren.push(
    new Table({
      width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
      indent: { size: 0, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [PAGE_CONTENT_W],
      rows: [
        new TableRow({
          height: { value: 1500, rule: HeightRule.ATLEAST },
          children: [
            new TableCell({
              width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
              borders: BLACK_BORDERS,
              margins: CELL_MARGINS_STD,
              children: [
                p([run('Keterangan:', { italics: true, size: 18, color: '000000' })], { spaceAfter: 40 }),
                p([run('LATAR BELAKANG', { bold: true, size: 18, color: '000000' })], { spaceAfter: 240 }),
                p([run('TUJUAN', { bold: true, size: 18, color: '000000' })], { spaceAfter: 160 }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  bodyChildren.push(p([], { spaceAfter: 40 }));
  bodyChildren.push(buildKeyValueTable([buildKeyValueRow('METODE PENGUJIAN', '', undefined, true)]));

  // Auto-check checkboxes backed by WebSPSS data (Option 6 + Target toggle)
  bodyChildren.push(
    buildCheckboxGrid(
      [
        { label: 'Verifikasi Dokumen', checked: false },
        { label: 'Uji Kesesuaian Standar', checked: hasValidTarget },
        { label: 'Uji Panelis Internal', checked: true },
        { label: 'Uji Laboratorium', checked: false },
        { label: 'Uji Kesesuaian Proses', checked: false },
        { label: 'Uji Panelis Eksternal/Fgd', checked: false },
      ],
      3
    )
  );

  const metodeBullets: Paragraph[] = [
    p([run('Keterangan:', { italics: true, size: 18, color: '000000' })], { spaceAfter: 30 }),
    p(
      [
        run(
          isPanelKomersial
            ? `• Uji Organoleptik — Uji Hedonik (Joint T2B ≥ ${panelThreshold}%, Korelasi Somers' d, ${methodLong})`
            : `• Uji Organoleptik — ${modeFull} (${methodLong})`,
          { size: 18, color: '000000' }
        ),
      ],
      {
        spaceAfter: 25,
        indentLeft: 200,
      }
    ),
  ];
  if (!results.isQC && results.preference.hasData) {
    metodeBullets.push(
      p([run('• Uji Ranking (Preferensi Panelis & Catatan Kualitatif)', { size: 18, color: '000000' })], {
        spaceAfter: 20,
        indentLeft: 200,
      })
    );
  }
  if (isPanelKomersial && results.pricePerception.hasData) {
    const rangeTxt = results.pricePerception.priceRangeLabel
      ? ` (${results.pricePerception.priceRangeLabel})`
      : '';
    metodeBullets.push(
      p([run(`• Evaluasi Persepsi Harga Jual Menu${rangeTxt}`, { size: 18, color: '000000' })], {
        spaceAfter: 20,
        indentLeft: 200,
      })
    );
  }

  bodyChildren.push(
    new Table({
      width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
      indent: { size: 0, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [PAGE_CONTENT_W],
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: PAGE_CONTENT_W, type: WidthType.DXA },
              borders: BLACK_BORDERS,
              margins: CELL_MARGINS_STD,
              children: metodeBullets,
            }),
          ],
        }),
      ],
    })
  );

  bodyChildren.push(p([], { spaceAfter: 40 }));
  bodyChildren.push(
    buildKeyValueTable([
      buildKeyValueRow('TANGGAL PENERIMAAN SAMPEL', '', '(jika ada)'),
      buildKeyValueRow('JUMLAH SAMPEL', '', '(jika ada)'),
      buildKeyValueRow('TANGGAL PELAKSANAAN PENGUJIAN', displayDate),
      buildKeyValueRow('HASIL ANALISA PENGUJIAN', ''),
    ])
  );

  // Page Break -> Bagian A on Page 2
  bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));

  // =========================================================================
  // BAGIAN A: METODOLOGI PENGUJIAN & DOKUMENTASI (OPSI 2A: TABEL 1 + FOTO PRODUK)
  // =========================================================================
  bodyChildren.push(sectionHeading('A. METODOLOGI PENGUJIAN & DOKUMENTASI'));
  bodyChildren.push(tableTitle('Tabel 1. Metodologi Pengujian'));

  const perlakuanParagraphs: Paragraph[] = results.isQC
    ? [
        p(
          [
            run(`${results.sampleNames[0] || 'Sampel QC'} (Batch Uji QC): `, { bold: true, size: 18 }),
            run('', { size: 18 }),
          ],
          { spaceAfter: 20 }
        ),
      ]
    : roles.map((r) =>
        p(
          [
            run(`${r.shortRole ? `${r.shortRole} (${r.name})` : r.name}: `, { bold: true, size: 18 }),
            run('', { size: 18 }),
          ],
          { spaceAfter: 30 }
        )
      );

  const metodeDescParagraphs: Paragraph[] = [
    p(
      [
        run(
          isPanelKomersial
            ? `Uji Hedonik Panel Komersial (Joint T2B ≥ ${panelThreshold}%, Somers' d & ${methodShort}): `
            : `${modeFull} (${methodLong}): `,
          { bold: true, size: 18 }
        ),
        run(
          isPanelKomersial
            ? `Mengukur tingkat penerimaan panelis (T2B skor ${results.scale.threshold}–${results.scale.points} vs acceptance level ≥ ${panelThreshold}%), korelasi driver of liking (Somers' d), serta profil sensori ${nAttrs} atribut pada skala ${results.scale.points} poin (α = 0,05).`
            : `Mengukur profil sensori ${nAttrs} atribut pada skala ${results.scale.points} poin (α = 0,05).`,
          { size: 18 }
        ),
      ],
      { spaceAfter: 30 }
    ),
  ];
  if (!results.isQC && results.preference.hasData) {
    metodeDescParagraphs.push(
      p(
        [
          run('Uji Ranking (Preferensi Panelis): ', { bold: true, size: 18 }),
          run('Mengurutkan sampel berdasarkan tingkat preferensi panelis (pembobotan Borda) disertai catatan kualitatif.', {
            size: 18,
          }),
        ],
        { spaceAfter: 20 }
      )
    );
  }
  if (isPanelKomersial && results.pricePerception.hasData) {
    const rangeTxt = results.pricePerception.priceRangeLabel
      ? ` pada rentang ${results.pricePerception.priceRangeLabel}`
      : '';
    metodeDescParagraphs.push(
      p(
        [
          run('Persepsi Harga Jual Menu: ', { bold: true, size: 18 }),
          run(`Mengukur persepsi kesesuaian harga jual menu oleh panelis${rangeTxt} pada skala 1 (Sangat Mahal) hingga 5 (Sangat Murah).`, {
            size: 18,
          }),
        ],
        { spaceAfter: 20 }
      )
    );
  }

  const panelisDesc =
    depts.length > 0
      ? `${results.nPanelists} Panelis Internal (${depts.join(', ')})`
      : `${results.nPanelists} Panelis Internal`;

  const kodeSampelLines = results.isQC
    ? `${results.sampleNames[0] || 'Sampel'} : ${results.targetEnabled ? 'Sampel Uji Kualitas (QC)' : 'Sampel Uji Sensori'}`
    : isPanelKomersial
      ? results.sampleNames.map((n, idx) => `${n} : Sampel ${idx + 1}`).join('\n')
      : roles.map((r) => `${r.name} : ${r.shortRole ? `${r.shortRole} — ${r.roleLabel}` : r.roleLabel}`).join('\n');

  const targetDesc = !results.targetEnabled
    ? isPanelKomersial
      ? `Acceptance Level T2B ≥ ${panelThreshold}% (Overall Liking, Recommendation, Purchase Intent)`
      : ''
    : results.isQC
      ? `Rata-rata skor sensori ≥ ${(results.qcTargetVal ?? 4.0).toFixed(2)} pada skala 1–${results.scale.points}`
      : !results.targetEvaluation.error && results.targetEvaluation.total > 0
        ? (() => {
            const treats = results.targetEvaluation.treatIndices
              .map((i) => roles[i]?.displayName || results.sampleNames[i])
              .join(' dan ');
            const bases = results.targetEvaluation.baseIndices
              .map((i) => roles[i]?.displayName || results.sampleNames[i])
              .join(', ');
            return `${treats} ≥ ${bases} (${results.targetRawInput}) dalam kualitas sensori`;
          })()
        : results.targetRawInput || '';

  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [headerCell('Parameter', 22), headerCell('Deskripsi', 78)],
        }),
        new TableRow({
          children: [dataCell('Produk', { widthPct: 22, bold: true }), dataCell(displayTitle, { widthPct: 78 })],
        }),
        new TableRow({
          children: [
            dataCell('Tahap Pengujian', { widthPct: 22, bold: true, fill: COLOR_ZEBRA }),
            dataCell('', { widthPct: 78, fill: COLOR_ZEBRA }),
          ],
        }),
        new TableRow({
          children: [
            dataCell('Perlakuan', { widthPct: 22, bold: true }),
            dataCell(perlakuanParagraphs, { widthPct: 78 }),
          ],
        }),
        new TableRow({
          children: [
            dataCell('Metode Uji', { widthPct: 22, bold: true, fill: COLOR_ZEBRA }),
            dataCell(metodeDescParagraphs, { widthPct: 78, fill: COLOR_ZEBRA }),
          ],
        }),
        new TableRow({
          children: [
            dataCell('Jumlah Panelis', { widthPct: 22, bold: true }),
            dataCell(panelisDesc, { widthPct: 78 }),
          ],
        }),
        new TableRow({
          children: [
            dataCell('Kode Sampel', { widthPct: 22, bold: true, fill: COLOR_ZEBRA }),
            dataCell(kodeSampelLines, { widthPct: 78, fill: COLOR_ZEBRA }),
          ],
        }),
        new TableRow({
          children: [
            dataCell('Target', { widthPct: 22, bold: true }),
            dataCell(targetDesc, { widthPct: 78 }),
          ],
        }),
      ],
    })
  );

  // Tabel 2. Dokumentasi Finish Product (dinamis per kode sampel, slot foto kosong siap tempel di Word)
  bodyChildren.push(tableTitle('Tabel 2. Dokumentasi Finish Product'));
  const photoLabelW = 16;
  const photoColW = Math.floor((100 - photoLabelW) / Math.max(1, k));
  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            headerCell('Kode Sampel', photoLabelW),
            ...Array.from({ length: k }, (_, si) => {
              const label = results.isQC
                ? results.targetEnabled
                  ? `${results.sampleNames[si] || 'Sampel QC'}\n(Sampel QC)`
                  : results.sampleNames[si] || 'Sampel'
                : roles[si].shortRole
                  ? `${roles[si].name}\n(${roles[si].shortRole})`
                  : roles[si].name;
              return headerCell(label, photoColW);
            }),
          ],
        }),
        new TableRow({
          height: { value: 2600, rule: HeightRule.ATLEAST },
          children: [
            dataCell('Hasil Produk', {
              widthPct: photoLabelW,
              bold: true,
              align: AlignmentType.CENTER,
              fill: COLOR_SUB_LABEL_BG,
              color: COLOR_SUB_LABEL_TEXT,
            }),
            ...Array.from({ length: k }, () =>
              dataCell('', {
                widthPct: photoColW,
                align: AlignmentType.CENTER,
              })
            ),
          ],
        }),
      ],
    })
  );

  let nextTableNo = 3;

  // =========================================================================
  // BAGIAN B: ANALISA HASIL PENGUJIAN
  // =========================================================================
  bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
  bodyChildren.push(sectionHeading('B. ANALISA HASIL PENGUJIAN'));

  const qualAnalysis = analyzeQualitativeComments(results, dataRows);

  if (results.isQC) {
    // ---------------------- MODE 1 SAMPEL (QC WITH TARGET OR PURE DESCRIPTIVE) ----------------------
    const qcRows = results.qcResults || [];
    const targetVal = results.qcTargetVal ?? 4.0;
    const passCount = qcRows.filter((r) => r.passedTarget).length;
    const plainQc = buildPlainQcSummary(results);

    if (results.targetEnabled) {
      bodyChildren.push(subHeading(`1. Hasil Uji Kualitas QC (${modeFull})`));
      bodyChildren.push(
        tableTitle(`Tabel ${nextTableNo++}. Hasil Evaluasi Kualitas QC (${results.sampleNames[0]} vs Target ≥ ${fmtId(targetVal)})`)
      );

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Atribut Sensori', 28),
                headerCell('Mean', 10),
                headerCell('SD', 9),
                headerCell('Target', 10),
                headerCell('Selisih', 10),
                headerCell('p-value', 11),
                headerCell(`T2B (≥${results.scale.threshold})`, 10),
                headerCell('Status', 12),
              ],
            }),
            ...qcRows.map((r, idx) => {
              const zFill = idx % 2 === 1 ? COLOR_ZEBRA : undefined;
              return new TableRow({
                children: [
                  dataCell(r.attrLabel, { widthPct: 28, fill: zFill }),
                  dataCell(r.mean.toFixed(3), { widthPct: 10, align: AlignmentType.CENTER, bold: true, fill: zFill }),
                  dataCell(r.stdDev.toFixed(2), { widthPct: 9, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(r.target.toFixed(2), { widthPct: 10, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(`${r.deviation >= 0 ? '+' : ''}${r.deviation.toFixed(2)}`, {
                    widthPct: 10,
                    align: AlignmentType.CENTER,
                    fill: zFill,
                  }),
                  dataCell(r.pValue.toFixed(4), { widthPct: 11, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(`${r.t2bPct.toFixed(0)}%`, { widthPct: 10, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(r.passedTarget ? 'Lolos' : 'Belum Lolos', {
                    widthPct: 12,
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: r.passedTarget ? COLOR_PASS_BG : COLOR_FAIL_BG,
                    color: r.passedTarget ? COLOR_PASS_TEXT : COLOR_FAIL_TEXT,
                  }),
                ],
              });
            }),
          ],
        })
      );

      bodyChildren.push(
        p([run(plainQc.introParagraph, { size: 19 })], { spaceBefore: 100, spaceAfter: 120 })
      );
    } else {
      bodyChildren.push(subHeading(`1. Hasil Statistik Deskriptif 1 Sampel (${modeFull})`));
      bodyChildren.push(
        tableTitle(`Tabel ${nextTableNo++}. Profil Deskriptif Sensori (${results.sampleNames[0]}, n = ${results.nPanelists})`)
      );

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Atribut Sensori', 34),
                headerCell('N', 10),
                headerCell('Mean', 14),
                headerCell('SD', 12),
                headerCell('95% CI', 16),
                headerCell(`T2B (≥${results.scale.threshold})`, 14),
              ],
            }),
            ...qcRows.map((r, idx) => {
              const zFill = idx % 2 === 1 ? COLOR_ZEBRA : undefined;
              return new TableRow({
                children: [
                  dataCell(r.attrLabel, { widthPct: 34, fill: zFill }),
                  dataCell(String(r.n), { widthPct: 10, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(r.mean.toFixed(3), { widthPct: 14, align: AlignmentType.CENTER, bold: true, fill: zFill }),
                  dataCell(r.stdDev.toFixed(2), { widthPct: 12, align: AlignmentType.CENTER, fill: zFill }),
                  dataCell(`[${fmtId(r.ciLower)}, ${fmtId(r.ciUpper)}]`, {
                    widthPct: 16,
                    align: AlignmentType.CENTER,
                    fill: zFill,
                  }),
                  dataCell(`${r.t2bPct.toFixed(0)}%`, { widthPct: 14, align: AlignmentType.CENTER, bold: true, fill: zFill }),
                ],
              });
            }),
          ],
        })
      );

      bodyChildren.push(
        p([run(plainQc.introParagraph, { size: 19 })], { spaceBefore: 100, spaceAfter: 120 })
      );
    }

    // 2. Profil Sensori (Spider Plot)
    bodyChildren.push(
      subHeading(
        `2. Profil Sensori${results.targetEnabled ? ' QC' : ''} (Diagram Spider Plot — ${nAttrs} Atribut)`
      )
    );
    appendSpiderSection(bodyChildren, results, spiderChartBytes, modeShort);

    // 3. Ringkasan Komentar Kualitatif Panelis
    bodyChildren.push(subHeading('3. Ringkasan Komentar Kualitatif Panelis'));
    appendQualitativeCommentTable(bodyChildren, qualAnalysis, nextTableNo++);

    // Bagian C: Kesimpulan 1-Sampel
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(sectionHeading('C. KESIMPULAN'));
    bodyChildren.push(
      tableTitle(
        results.targetEnabled
          ? `Tabel ${nextTableNo++}. Ringkasan Status Pencapaian Target QC`
          : `Tabel ${nextTableNo++}. Ringkasan Profil Kualitas Sensori`
      )
    );

    const allQcPass = passCount === qcRows.length;
    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              headerCell('Produk / Sampel', 20),
              headerCell(results.targetEnabled ? 'Status vs Target' : 'Profil Keseluruhan', 24),
              headerCell('Keunggulan Utama', 28),
              headerCell(results.targetEnabled ? 'Kelemahan / Perlu Perbaikan' : 'Catatan / Area Perbaikan', 28),
            ],
          }),
          new TableRow({
            children: [
              dataCell(results.sampleNames[0] || 'Sampel', { widthPct: 20, bold: true }),
              dataCell(plainQc.statusText, {
                widthPct: 24,
                align: AlignmentType.CENTER,
                bold: true,
                fill: results.targetEnabled
                  ? allQcPass
                    ? COLOR_PASS_BG
                    : COLOR_FAIL_BG
                  : COLOR_SUB_LABEL_BG,
                color: results.targetEnabled
                  ? allQcPass
                    ? COLOR_PASS_TEXT
                    : COLOR_FAIL_TEXT
                  : COLOR_SUB_LABEL_TEXT,
              }),
              dataCell(plainQc.strengthText, { widthPct: 28 }),
              dataCell(plainQc.weaknessText, { widthPct: 28 }),
            ],
          }),
        ],
      })
    );

    plainQc.conclusionPoints.forEach((pt, idx) => {
      bodyChildren.push(
        p(
          [
            run(`${idx + 1}. `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(`${pt.label}: `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(pt.text, { size: 19 }),
          ],
          {
            spaceBefore: idx === 0 ? 100 : 20,
            spaceAfter: 50,
            indentLeft: 240,
          }
        )
      );
    });

    // Bagian D: Tindak Lanjut 1-Sampel
    bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
    plainQc.actionPoints.forEach((act, idx) => {
      bodyChildren.push(
        p(
          [
            run(`${idx + 1}. `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(`${act.label}: `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(act.text, { size: 19 }),
          ],
          { spaceAfter: 60, indentLeft: 240 }
        )
      );
    });
  } else if (isPanelKomersial) {
    // ---------------------- MODE HEDONIK PANEL KOMERSIAL (COMPREHENSIVE T2B + SOMERS' D + ANOVA + RANKING + HARGA) ----------------------
    const panelReport = buildHedonikPanelReport(results, dataRows);
    const threshold = panelReport.acceptanceThreshold;

    // 1. Uji Hedonik — Joint T2B >= 75%
    bodyChildren.push(subHeading(`1. Uji Hedonik — Tabel Silang Joint T2B (Acceptance Level ≥ ${threshold}%)`));
    bodyChildren.push(
      p(
        [
          run(
            `Evaluasi penerimaan panelis menggunakan persentase Top 2 Box (T2B, skor ${results.scale.threshold}–${results.scale.points}) silang antara masing-masing atribut sensori dengan parameter utama (Overall Liking, Recommendation, dan Purchase Intent). Nilai hijau menunjukkan pencapaian Acceptance Level ≥ ${threshold}%, sedangkan merah berada di bawah ${threshold}%.`,
            { size: 19 }
          ),
        ],
        { spaceAfter: 80 }
      )
    );

    panelReport.t2bTables.forEach((tbl) => {
      const nTargets = Math.max(1, tbl.targetAttrs.length);
      const attrW = 34;
      const tW = Math.floor((100 - attrW) / nTargets);
      const lastTW = 100 - attrW - tW * (nTargets - 1);

      bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Tabel Silang Joint T2B — ${tbl.sampleName}`));
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell(tbl.sampleName, attrW),
                ...tbl.targetAttrs.map((t, ti) =>
                  headerCell(
                    t.key === 'overall'
                      ? 'Overall Liking'
                      : t.key === 'recommended'
                        ? 'Recommend'
                        : t.key === 'purchase_intent'
                          ? 'Purchase Intent'
                          : t.label,
                    ti === nTargets - 1 ? lastTW : tW
                  )
                ),
              ],
            }),
            ...tbl.rows.map((row) => {
              const isOverall = row.sensoryKey === 'overall';
              return new TableRow({
                children: [
                  dataCell(isOverall ? 'Overall liking' : row.sensoryLabel, {
                    widthPct: attrW,
                    bold: isOverall,
                  }),
                  ...tbl.targetAttrs.map((t, ti) => {
                    const pct = row.jointByTarget[t.key]?.pct ?? 0;
                    const pass = pct >= threshold - 1e-9;
                    return dataCell(fmtPctId(pct, 1), {
                      widthPct: ti === nTargets - 1 ? lastTW : tW,
                      align: AlignmentType.CENTER,
                      bold: true,
                      fill: pass ? COLOR_PASS_BG : COLOR_FAIL_BG,
                      color: pass ? COLOR_PASS_TEXT : COLOR_FAIL_TEXT,
                    });
                  }),
                ],
              });
            }),
          ],
        })
      );
    });

    // Keterangan Tabel Joint T2B
    bodyChildren.push(
      p([run('Keterangan Tabel Joint T2B:', { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT })], {
        spaceBefore: 120,
        spaceAfter: 50,
        keepNext: true,
      })
    );
    panelReport.keteranganBySample.forEach((ket) => {
      bodyChildren.push(
        p([run(ket.sampleName, { bold: true, size: 19, color: COLOR_NAVY })], {
          spaceBefore: 80,
          spaceAfter: 30,
          keepNext: true,
        })
      );
      ket.attributes.forEach((attr) => {
        const likeSummary =
          attr.likeBullets.length > 0
            ? `${attr.likePct}% menyukai (skor ${results.scale.threshold}–${results.scale.points}): ${attr.likeBullets.join(' ')}`
            : `${attr.likePct}% panelis menyukai atribut ini (skor ${results.scale.threshold}–${results.scale.points}).`;
        const dislikeSummary =
          attr.dislikeCount === 0
            ? '0% tidak menyukai (tidak ada skor 1–2).'
            : attr.dislikeBullets.length > 0
              ? `${attr.dislikePct}% tidak menyukai (skor 1–2): ${attr.dislikeBullets.join(' ')}`
              : `${attr.dislikePct}% panelis tidak menyukai atribut ini (skor 1–2).`;
        bodyChildren.push(
          p(
            [
              run(`• ${attr.attrLabel}: `, { bold: true, size: 18 }),
              run(`${likeSummary} ${dislikeSummary}`, { size: 18 }),
            ],
            { spaceAfter: 30, indentLeft: 200 }
          )
        );
      });
      bodyChildren.push(
        p(
          [
            run('• Overall yang Paling Disukai: ', { bold: true, size: 18 }),
            run(
              ket.overallMostLiked.length > 0
                ? ket.overallMostLiked.join(' ')
                : 'Tidak ada catatan spesifik.',
              { size: 18 }
            ),
          ],
          { spaceAfter: 25, indentLeft: 200 }
        )
      );
      bodyChildren.push(
        p(
          [
            run('• Overall yang Tidak Disukai: ', { bold: true, size: 18 }),
            run(
              ket.overallDisliked.length > 0
                ? ket.overallDisliked.join(' ')
                : 'Tidak ada catatan ketidaksukaan spesifik.',
              { size: 18 }
            ),
          ],
          { spaceAfter: 50, indentLeft: 200 }
        )
      );
    });

    // Kesimpulan T2B
    bodyChildren.push(
      p([run('Kesimpulan T2B per Atribut:', { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT })], {
        spaceBefore: 100,
        spaceAfter: 50,
        keepNext: true,
      })
    );
    panelReport.kesimpulanT2B.forEach((sec, sIdx) => {
      bodyChildren.push(
        p([run(`${sIdx + 1}. ${sec.attrLabel}`, { bold: true, size: 18, color: '0F172A' })], {
          spaceBefore: 50,
          spaceAfter: 25,
          keepNext: true,
        })
      );
      sec.items.forEach((item) => {
        bodyChildren.push(
          p(
            [
              run(`${item.letter}) `, { bold: true, size: 18 }),
              run(item.text, { size: 18 }),
            ],
            { spaceAfter: 25, indentLeft: 240 }
          )
        );
      });
    });

    // 2. Korelasi Somers' d (Symmetric)
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(subHeading("2. Korelasi Somers' d (Symmetric — Ordinal by Ordinal)"));
    panelReport.somersTables.forEach((st) => {
      const nT = Math.max(1, st.targetAttrs.length);
      const aW = 18;
      const tW = 11;
      const cW = 100 - aW - tW * nT;

      bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Korelasi Somers' d (Symmetric) — ${st.sampleName}`));
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell(st.sampleName, aW),
                ...st.targetAttrs.map((t) => headerCell(t.label, tW)),
                headerCell('Kesimpulan', cW),
              ],
            }),
            ...st.rows.map((row, rIdx) => {
              const zFill = rIdx % 2 === 1 ? COLOR_ZEBRA : undefined;
              const isOverall = row.attrKey === 'overall';
              return new TableRow({
                children: [
                  dataCell(isOverall ? 'Overall liking' : row.attrLabel, {
                    widthPct: aW,
                    bold: isOverall,
                    fill: zFill,
                    size: 17,
                  }),
                  ...st.targetAttrs.map((t) => {
                    const cell = row.cells[t.key];
                    return dataCell(cell?.text ?? '–', {
                      widthPct: tW,
                      align: AlignmentType.CENTER,
                      bold: Boolean(cell?.isSig),
                      fill: cell?.isSig ? COLOR_PASS_BG : zFill,
                      color: cell?.isSig ? COLOR_PASS_TEXT : '1E293B',
                      size: 17,
                    });
                  }),
                  dataCell(row.conclusion, { widthPct: cW, fill: zFill, size: 17 }),
                ],
              });
            }),
          ],
        })
      );
    });

    bodyChildren.push(
      p(
        [
          run(
            '* Signifikan pada α = 0,05 (p < 0,05); ns = tidak signifikan (p ≥ 0,05); – = diagonal / tidak terdefinisi.',
            { italics: true, size: 17, color: '475569' }
          ),
        ],
        { spaceBefore: 40, spaceAfter: 60 }
      )
    );

    bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Kategori Hubungan Korelasi Somers' d`));
    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [headerCell('Rentang Nilai |d| / Arah', 30), headerCell('Kategori Hubungan', 70)],
          }),
          ...SOMERS_STRENGTH_LEGEND.map((leg, idx) => {
            const zFill = idx % 2 === 1 ? COLOR_ZEBRA : undefined;
            return new TableRow({
              children: [
                dataCell(leg.range, { widthPct: 30, align: AlignmentType.CENTER, bold: true, fill: zFill, size: 17 }),
                dataCell(leg.category, { widthPct: 70, fill: zFill, size: 17 }),
              ],
            });
          }),
        ],
      })
    );

    // 3. Ringkasan Uji Beda (ANOVA/Duncan) & Diagram Spider Plot
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(
      subHeading(`3. Ringkasan Uji Beda Statistik (${methodShort}) & Diagram Spider Plot`)
    );
    bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Ringkasan Uji Beda Statistik (${methodShort})`));

    const attrColW = k <= 3 ? 28 : k === 4 ? 24 : 22;
    const sampleColW = k <= 3 ? 11 : k === 4 ? 9 : 8;
    const pValW = 10;
    const sigW = 12;
    const concW = 100 - attrColW - sampleColW * k - pValW - sigW;

    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              headerCell('Atribut Sensori', attrColW),
              ...results.sampleNames.map((n) => headerCell(n, sampleColW)),
              headerCell('p-value', pValW),
              headerCell('Sig vs α=0,05', sigW),
              headerCell('Kesimpulan', concW),
            ],
          }),
          ...results.spiderLabels.map((lbl, rowIdx) => {
            const zFill = rowIdx % 2 === 1 ? COLOR_ZEBRA : undefined;
            const sigInfo = getPrimarySigInfo(results, lbl);
            const means = results.sampleNames.map((_, si) => results.spiderData[lbl]?.[si] ?? 0);
            const maxMean = Math.max(...means);

            return new TableRow({
              children: [
                dataCell(lbl, { widthPct: attrColW, fill: zFill, size: 17 }),
                ...means.map((m) =>
                  dataCell(m.toFixed(2), {
                    widthPct: sampleColW,
                    align: AlignmentType.CENTER,
                    bold: Math.abs(m - maxMean) < 0.0005,
                    fill: zFill,
                    size: 17,
                  })
                ),
                dataCell(sigInfo.pValue.toFixed(4), {
                  widthPct: pValW,
                  align: AlignmentType.CENTER,
                  fill: zFill,
                  size: 17,
                }),
                dataCell(sigInfo.isSig ? 'p < 0,05' : 'p ≥ 0,05', {
                  widthPct: sigW,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: sigInfo.isSig ? COLOR_PASS_BG : COLOR_WARN_BG,
                  color: sigInfo.isSig ? COLOR_PASS_TEXT : COLOR_WARN_TEXT,
                  size: 17,
                }),
                dataCell(sigInfo.isSig ? 'Berbeda Signifikan' : 'Tidak Berbeda Signifikan', {
                  widthPct: concW,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: sigInfo.isSig ? COLOR_PASS_BG : COLOR_WARN_BG,
                  color: sigInfo.isSig ? COLOR_PASS_TEXT : COLOR_WARN_TEXT,
                  size: 17,
                }),
              ],
            });
          }),
        ],
      })
    );

    const plainAnovaParas = buildPlainAnovaSummary(results);
    plainAnovaParas.forEach((para, idx) => {
      bodyChildren.push(
        p([run(para, { size: 18 })], {
          spaceBefore: idx === 0 ? 80 : 20,
          spaceAfter: idx === plainAnovaParas.length - 1 ? 100 : 40,
        })
      );
    });

    appendSpiderSection(bodyChildren, results, spiderChartBytes, modeShort);

    // 4. Uji Ranking Preferensi Panelis (+ Optional Persepsi Harga Jual Menu) & Komentar Kualitatif
    bodyChildren.push(
      subHeading(
        `4. Uji Ranking Preferensi Panelis${results.pricePerception.hasData ? ', Persepsi Harga Jual' : ''} & Ringkasan Komentar Kualitatif`
      )
    );
    bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Hasil Uji Ranking Produk (Pembobotan Borda)`));

    if (results.preference.hasData && results.preference.ranking.length > 0) {
      const paramW = 28;
      const totW = 14;
      const rColW = Math.floor((100 - paramW - totW) / Math.max(1, k));
      const lastRColW = 100 - paramW - totW - rColW * (k - 1);

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Parameter', paramW),
                ...Array.from({ length: k }, (_, i) =>
                  headerCell(`Ranking ${i + 1}`, i === k - 1 ? lastRColW : rColW)
                ),
                headerCell('Total', totW),
              ],
            }),
            ...results.sampleNames.map((sName, si) => {
              const prefItem = results.preference.ranking.find((it) => it.idx === si);
              const counts = prefItem?.rankCounts || Array(k).fill(0);
              const total = prefItem?.score ?? 0;
              const isTop = results.preference.ranking[0]?.idx === si;
              return new TableRow({
                children: [
                  dataCell(sName, {
                    widthPct: paramW,
                    bold: isTop,
                    fill: isTop ? COLOR_PASS_BG : undefined,
                    color: isTop ? COLOR_PASS_TEXT : '1E293B',
                  }),
                  ...counts.map((cnt, ci) =>
                    dataCell(String(cnt), {
                      widthPct: ci === k - 1 ? lastRColW : rColW,
                      align: AlignmentType.CENTER,
                      bold: isTop,
                      fill: isTop ? COLOR_PASS_BG : undefined,
                      color: isTop ? COLOR_PASS_TEXT : '1E293B',
                    })
                  ),
                  dataCell(String(total), {
                    widthPct: totW,
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: isTop ? COLOR_PASS_BG : undefined,
                    color: isTop ? COLOR_PASS_TEXT : '1E293B',
                  }),
                ],
              });
            }),
          ],
        })
      );

      const bordaFoot = Array.from({ length: k }, (_, i) => `Ranking ${i + 1} = ${k - i}`).join(', ');
      bodyChildren.push(
        p([run(`* Skor Total menggunakan pembobotan Borda (${bordaFoot}).`, { italics: true, size: 17, color: '475569' })], {
          spaceBefore: 30,
          spaceAfter: 60,
        })
      );

      panelReport.rankingConclusions.forEach((rc, idx) => {
        bodyChildren.push(
          p([run(`${idx + 1}. ${rc.text}`, { size: 18 })], { spaceAfter: 35, indentLeft: 200 })
        );
      });
    } else {
      bodyChildren.push(
        p([run('Belum ada data urutan ranking pada kolom PREFERENSI.', { italics: true, size: 18 })], {
          spaceAfter: 80,
        })
      );
    }

    // Optional Persepsi Harga Jual Menu
    if (results.pricePerception.hasData) {
      const rangeSuffix = results.pricePerception.priceRangeLabel
        ? ` (${results.pricePerception.priceRangeLabel})`
        : '';
      const pCount = results.pricePerception.samples.length;
      const pParamW = 28;
      const pSampleW = Math.floor((100 - pParamW) / Math.max(1, pCount));
      const pLastW = 100 - pParamW - pSampleW * (pCount - 1);

      bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Persepsi Harga Jual Menu${rangeSuffix}`));
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Parameter', pParamW),
                ...results.pricePerception.samples.map((s, si) =>
                  headerCell(s.sampleName, si === pCount - 1 ? pLastW : pSampleW)
                ),
              ],
            }),
            ...results.pricePerception.categories.map((cat, ci) => {
              const zFill = ci % 2 === 1 ? COLOR_ZEBRA : undefined;
              return new TableRow({
                children: [
                  dataCell(cat, { widthPct: pParamW, fill: zFill, size: 18 }),
                  ...results.pricePerception.samples.map((s, si) =>
                    dataCell(
                      s.total > 0 ? `${s.counts[ci] ?? 0} (${Math.round(s.pcts[ci] ?? 0)}%)` : '–',
                      {
                        widthPct: si === pCount - 1 ? pLastW : pSampleW,
                        align: AlignmentType.CENTER,
                        fill: zFill,
                        size: 18,
                      }
                    )
                  ),
                ],
              });
            }),
            new TableRow({
              children: [
                dataCell('Total', { widthPct: pParamW, bold: true, fill: COLOR_SUB_LABEL_BG, size: 18 }),
                ...results.pricePerception.samples.map((s, si) =>
                  dataCell(s.total > 0 ? `${s.total} (100%)` : '–', {
                    widthPct: si === pCount - 1 ? pLastW : pSampleW,
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: COLOR_SUB_LABEL_BG,
                    size: 18,
                  })
                ),
              ],
            }),
          ],
        })
      );

      panelReport.priceConclusions.forEach((pc) => {
        bodyChildren.push(
          p(
            [
              run(`${pc.letter}) ${pc.sampleName}: `, { bold: true, size: 18 }),
              run(pc.text, { size: 18 }),
            ],
            { spaceBefore: 30, spaceAfter: 30, indentLeft: 200 }
          )
        );
      });
    }

    appendQualitativeCommentTable(bodyChildren, qualAnalysis, nextTableNo++);

    // =========================================================================
    // BAGIAN C: EXECUTIVE SUMMARY & KESIMPULAN (PANEL KOMERSIAL)
    // =========================================================================
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(sectionHeading('C. EXECUTIVE SUMMARY & KESIMPULAN'));

    const es = panelReport.executiveSummary;
    bodyChildren.push(p([run(`1. ${es.point1Overall}`, { size: 19 })], { spaceAfter: 70 }));

    bodyChildren.push(
      p(
        [
          run(
            '2. Tingkat penerimaan tertinggi dan terendah masing-masing sampel berdasarkan T2B:',
            { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }
          ),
        ],
        { spaceAfter: 30, keepNext: true }
      )
    );
    es.point2T2BHighlights.forEach((it) => {
      bodyChildren.push(
        p(
          [run(`${it.letter}) ${it.sampleName}: `, { bold: true, size: 18 }), run(it.text, { size: 18 })],
          { spaceAfter: 30, indentLeft: 240 }
        )
      );
    });

    bodyChildren.push(
      p(
        [
          run(
            "3. Faktor utama (driver) yang memengaruhi penerimaan produk berdasarkan korelasi Somers' d:",
            { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }
          ),
        ],
        { spaceBefore: 50, spaceAfter: 30, keepNext: true }
      )
    );
    es.point3SomersDrivers.forEach((it) => {
      bodyChildren.push(
        p(
          [run(`${it.letter}) ${it.sampleName}: `, { bold: true, size: 18 }), run(it.text, { size: 18 })],
          { spaceAfter: 30, indentLeft: 240 }
        )
      );
    });

    bodyChildren.push(
      p(
        [
          run('4. Ringkasan alasan panelis yang memberikan nilai 1–3:', {
            bold: true,
            size: 19,
            color: COLOR_SUB_LABEL_TEXT,
          }),
        ],
        { spaceBefore: 50, spaceAfter: 30, keepNext: true }
      )
    );
    es.point4LowScoreReasons.forEach((it) => {
      bodyChildren.push(
        p(
          [run(`${it.letter}) ${it.sampleName}: `, { bold: true, size: 18 }), run(it.text, { size: 18 })],
          { spaceAfter: 30, indentLeft: 240 }
        )
      );
    });

    bodyChildren.push(
      p(
        [
          run('5. Ringkasan saran perbaikan dari panelis:', {
            bold: true,
            size: 19,
            color: COLOR_SUB_LABEL_TEXT,
          }),
        ],
        { spaceBefore: 50, spaceAfter: 30, keepNext: true }
      )
    );
    es.point5Improvements.forEach((it) => {
      bodyChildren.push(
        p(
          [run(`${it.letter}) ${it.sampleName}: `, { bold: true, size: 18 }), run(it.text, { size: 18 })],
          { spaceAfter: 40, indentLeft: 240 }
        )
      );
    });

    bodyChildren.push(
      tableTitle(
        `Tabel ${nextTableNo++}. Ringkasan Status Penerimaan per Sampel (vs Acceptance Level ≥ ${threshold}%)`
      )
    );
    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              headerCell('Sampel', 15),
              headerCell('Overall / Rec / PI (T2B)', 21),
              headerCell('Status Penerimaan', 20),
              headerCell("Driver Utama (Somers' d)", 20),
              headerCell('Prioritas Perbaikan & Ranking', 24),
            ],
          }),
          ...panelReport.acceptanceSummaryRows.map((ar) => {
            const fill =
              ar.statusTone === 'pass'
                ? COLOR_PASS_BG
                : ar.statusTone === 'fail'
                  ? COLOR_FAIL_BG
                  : COLOR_WARN_BG;
            const color =
              ar.statusTone === 'pass'
                ? COLOR_PASS_TEXT
                : ar.statusTone === 'fail'
                  ? COLOR_FAIL_TEXT
                  : COLOR_WARN_TEXT;
            const t2bLines = [
              `Overall: ${fmtPctId(ar.overallT2B, 1)}`,
              ...(ar.recommendT2B !== null ? [`Recommend: ${fmtPctId(ar.recommendT2B, 1)}`] : []),
              ...(ar.purchaseT2B !== null ? [`Purchase Intent: ${fmtPctId(ar.purchaseT2B, 1)}`] : []),
            ].join('\n');
            return new TableRow({
              children: [
                dataCell(ar.sampleName, { widthPct: 15, bold: true, size: 17 }),
                dataCell(t2bLines, { widthPct: 21, size: 17 }),
                dataCell(ar.statusLabel, {
                  widthPct: 20,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill,
                  color,
                  size: 17,
                }),
                dataCell(ar.mainDrivers, { widthPct: 20, size: 17 }),
                dataCell(`${ar.priorityImprovement}\n${ar.rankLabel}`, { widthPct: 24, size: 17 }),
              ],
            });
          }),
        ],
      })
    );

    // =========================================================================
    // BAGIAN D: TINDAK LANJUT (PANEL KOMERSIAL)
    // =========================================================================
    bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
    panelReport.actionPlan.forEach((act, idx) => {
      bodyChildren.push(
        p(
          [
            run(`${idx + 1}. `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(`${act.label}: `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(act.text, { size: 19 }),
          ],
          { spaceAfter: 60, indentLeft: 240 }
        )
      );
    });
  } else {
    // ---------------------- MODE MULTI-SAMPEL (2–5 SAMPEL) ----------------------
    bodyChildren.push(subHeading(`1. Uji ${modeShort} (${methodShort})`));
    bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Hasil Uji ${modeShort} (${methodShort})`));

    const attrColW = k <= 3 ? 28 : k === 4 ? 24 : 22;
    const sampleColW = k <= 3 ? 11 : k === 4 ? 9 : 8;
    const pValW = 10;
    const sigW = 12;
    const concW = 100 - attrColW - sampleColW * k - pValW - sigW;

    const sigAttrs = results.useFriedmanFallback
      ? results.spiderLabels.filter((lbl) => getPrimarySigInfo(results, lbl).isSig)
      : getAnovaSignificantAttributes(results);

    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              headerCell('Atribut Sensori', attrColW),
              ...roles.map((r) =>
                headerCell(r.shortRole ? `${r.name}\n(${r.shortRole})` : r.name, sampleColW)
              ),
              headerCell('p-value', pValW),
              headerCell('Sig vs α=0,05', sigW),
              headerCell('Kesimpulan', concW),
            ],
          }),
          ...results.spiderLabels.map((lbl, rowIdx) => {
            const zFill = rowIdx % 2 === 1 ? COLOR_ZEBRA : undefined;
            const sigInfo = getPrimarySigInfo(results, lbl);
            const means = roles.map((r) => results.spiderData[lbl]?.[r.idx] ?? 0);
            const maxMean = Math.max(...means);

            return new TableRow({
              children: [
                dataCell(lbl, { widthPct: attrColW, fill: zFill }),
                ...means.map((m) =>
                  dataCell(m.toFixed(3), {
                    widthPct: sampleColW,
                    align: AlignmentType.CENTER,
                    bold: Math.abs(m - maxMean) < 0.0005,
                    fill: zFill,
                  })
                ),
                dataCell(sigInfo.pValue.toFixed(4), {
                  widthPct: pValW,
                  align: AlignmentType.CENTER,
                  fill: zFill,
                }),
                dataCell(sigInfo.isSig ? 'p < 0,05' : 'p ≥ 0,05', {
                  widthPct: sigW,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: sigInfo.isSig ? COLOR_PASS_BG : COLOR_WARN_BG,
                  color: sigInfo.isSig ? COLOR_PASS_TEXT : COLOR_WARN_TEXT,
                }),
                dataCell(sigInfo.isSig ? 'Berbeda Signifikan' : 'Tidak Berbeda Signifikan', {
                  widthPct: concW,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: sigInfo.isSig ? COLOR_PASS_BG : COLOR_WARN_BG,
                  color: sigInfo.isSig ? COLOR_PASS_TEXT : COLOR_WARN_TEXT,
                }),
              ],
            });
          }),
        ],
      })
    );

    // Summary paragraphs under Table 3 (Signifikansi) — bahasa lugas tanpa jargon p-value/η²/subset
    const plainAnovaParas = buildPlainAnovaSummary(results);
    plainAnovaParas.forEach((para, idx) => {
      bodyChildren.push(
        p([run(para, { size: 19 })], {
          spaceBefore: idx === 0 ? 100 : 20,
          spaceAfter: idx === plainAnovaParas.length - 1 ? 120 : 60,
        })
      );
    });

    // 2. Uji Lanjutan Duncan (Post Hoc — HANYA atribut berbeda signifikan, urutan menurun)
    if (!results.useFriedmanFallback) {
      bodyChildren.push(subHeading('2. Uji Lanjutan Duncan (Post Hoc — Atribut Berbeda Signifikan)'));
      const baseSet = new Set(results.targetEvaluation.baseIndices || []);

      if (sigAttrs.length === 0) {
        bodyChildren.push(
          p(
            [
              run(
                'Tidak terdapat atribut yang berbeda nyata antar sampel — seluruh atribut berada pada kelompok yang setara secara statistik.',
                { italics: true, size: 19 }
              ),
            ],
            { spaceAfter: 100 }
          )
        );
      } else {
        sigAttrs.forEach((lbl) => {
          const a = results.anovaResults[lbl];
          if (!a) return;
          const subsets = convertDuncanToSubset(a.sampleMeans, results.sampleNames, a.duncanGroups);
          const numSub = Math.max(1, subsets.length);
          const npctArr = results.hedonikNPct[lbl] || [];

          const orderedDesc = roles
            .map((role) => ({
              role,
              si: role.idx,
              n: a.sampleNs[role.idx] ?? results.nPanelists,
              mean: a.sampleMeans[role.idx] ?? 0,
              group: a.duncanGroups[role.idx] || 'a',
              npct: npctArr[role.idx],
            }))
            .sort((x, y) => y.mean - x.mean);

          const prodW = 24;
          const nW = 6;
          const letterW = 11;
          const subW = numSub === 1 ? 18 : numSub === 2 ? 12 : Math.max(9, Math.floor(33 / numSub));
          const ketW = 100 - prodW - nW - letterW - subW * numSub;

          bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Uji Lanjutan Duncan — ${lbl}`));

          bodyChildren.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    headerCell('Nama Produk', prodW),
                    headerCell('N', nW),
                    headerCell('Huruf Duncan', letterW),
                    ...Array.from({ length: numSub }, (_, sIdx) => headerCell(`Subset ${sIdx + 1}`, subW)),
                    headerCell('Keterangan', ketW),
                  ],
                }),
                ...orderedDesc.map((item, rankPos) => {
                  const ketLabel = formatDuncanKeteranganWithT2B(
                    item.si,
                    item.group,
                    orderedDesc,
                    numSub,
                    baseSet,
                    item.npct?.pct,
                    results.scale.threshold
                  );
                  const isTop = item.group.includes('a') && rankPos === 0;
                  const isLowestDistinct =
                    numSub >= 3 && rankPos === orderedDesc.length - 1 && !item.group.includes('a');
                  const ketFill = isTop
                    ? COLOR_PASS_BG
                    : isLowestDistinct
                      ? COLOR_FAIL_BG
                      : item.group.includes('a')
                        ? COLOR_PASS_BG
                        : COLOR_WARN_BG;
                  const ketColor = isTop
                    ? COLOR_PASS_TEXT
                    : isLowestDistinct
                      ? COLOR_FAIL_TEXT
                      : item.group.includes('a')
                        ? COLOR_PASS_TEXT
                        : COLOR_WARN_TEXT;

                  return new TableRow({
                    children: [
                      dataCell(item.role.displayName, { widthPct: prodW, bold: item.role.isBaseline || isTop }),
                      dataCell(String(item.n), { widthPct: nW, align: AlignmentType.CENTER }),
                      dataCell(item.group, { widthPct: letterW, align: AlignmentType.CENTER, bold: true }),
                      ...subsets.map((sub) => {
                        const hit = sub.find((s) => s.index === item.si);
                        return dataCell(hit ? item.mean.toFixed(2) : '', {
                          widthPct: subW,
                          align: AlignmentType.CENTER,
                        });
                      }),
                      dataCell(ketLabel, {
                        widthPct: ketW,
                        align: AlignmentType.CENTER,
                        bold: true,
                        fill: ketFill,
                        color: ketColor,
                      }),
                    ],
                  });
                }),
              ],
            })
          );

          const plainDuncan = buildPlainDuncanSummary(results, lbl);
          if (plainDuncan) {
            bodyChildren.push(
              p(
                [
                  run('Pembahasan: ', { bold: true, size: 19 }),
                  run(plainDuncan, { size: 19 }),
                ],
                { spaceBefore: 60, spaceAfter: 110 }
              )
            );
          }
        });
      }
    }

    // 3. Profil Sensori (Diagram Spider Plot)
    const spiderSectionNum = results.useFriedmanFallback ? 2 : 3;
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(subHeading(`${spiderSectionNum}. Profil Sensori (Diagram Spider Plot — ${nAttrs} Atribut)`));
    appendSpiderSection(bodyChildren, results, spiderChartBytes, modeShort);

    // 4. Uji Ranking (Preferensi Panelis) & Ringkasan Komentar Kualitatif
    const rankSectionNum = spiderSectionNum + 1;
    bodyChildren.push(subHeading(`${rankSectionNum}. Uji Ranking (Preferensi Panelis) & Ringkasan Komentar Kualitatif`));
    bodyChildren.push(tableTitle(`Tabel ${nextTableNo++}. Hasil Uji Ranking Preferensi Panelis`));

    if (results.preference.hasData) {
      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Ranking', 10),
                headerCell('Sampel', 28),
                headerCell('Total Poin', 13),
                headerCell('Rata-rata', 13),
                headerCell('Persentase', 14),
                headerCell('Status', 22),
              ],
            }),
            ...results.preference.ranking.map((item, idx) => {
              const role = roles[item.idx];
              const isFirst = idx === 0;
              return new TableRow({
                children: [
                  dataCell(String(item.rank), { widthPct: 10, align: AlignmentType.CENTER, bold: isFirst }),
                  dataCell(role ? role.displayName : item.name, { widthPct: 28, bold: isFirst }),
                  dataCell(String(item.score), { widthPct: 13, align: AlignmentType.CENTER, bold: isFirst }),
                  dataCell(item.average.toFixed(2), { widthPct: 13, align: AlignmentType.CENTER }),
                  dataCell(fmtPctId(item.percentage, 1), { widthPct: 14, align: AlignmentType.CENTER, bold: isFirst }),
                  dataCell(`Peringkat ${item.rank}`, { widthPct: 22, bold: isFirst }),
                ],
              });
            }),
          ],
        })
      );

      const plainRank = buildPlainRankingNarrative(results);
      bodyChildren.push(
        p([run(plainRank.intro, { size: 19 })], { spaceBefore: 80, spaceAfter: 40 })
      );

      plainRank.bullets.forEach((b) => {
        bodyChildren.push(
          p(
            [
              run(`• ${b.title} `, { bold: true, size: 19 }),
              run(b.detail, { size: 19 }),
            ],
            { spaceAfter: 35, indentLeft: 240 }
          )
        );
      });
    } else {
      bodyChildren.push(
        p(
          [run('Belum ada data urutan ranking pada kolom PREFERENSI.', { italics: true, size: 19 })],
          { spaceAfter: 80 }
        )
      );
    }

    // Tabel Ringkasan Komentar Kualitatif Panelis (Tabel 12)
    appendQualitativeCommentTable(bodyChildren, qualAnalysis, nextTableNo++);

    // =========================================================================
    // BAGIAN C: KESIMPULAN
    // =========================================================================
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(sectionHeading('C. KESIMPULAN'));
    const baseIndices = results.targetEvaluation.baseIndices || [];
    const hasBaseline = results.targetEnabled && baseIndices.length > 0 && !results.targetEvaluation.error;

    bodyChildren.push(
      tableTitle(
        hasBaseline
          ? `Tabel ${nextTableNo++}. Ringkasan Status Pencapaian Target Kualitas Sensori per Sampel`
          : `Tabel ${nextTableNo++}. Ringkasan Profil & Peringkat Kualitas Sensori per Sampel`
      )
    );

    const statusRows = buildSampleStatusSummaryRows(results);
    bodyChildren.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              headerCell('Produk / Sampel', 19),
              headerCell(hasBaseline ? 'Status vs Target' : 'Peringkat / Status', 23),
              headerCell('Keunggulan Utama', 29),
              headerCell(hasBaseline ? 'Kelemahan (Signifikan)' : 'Catatan Evaluasi', 29),
            ],
          }),
          ...statusRows.map((stRow) => {
            const statusFill =
              stRow.statusTone === 'pass'
                ? COLOR_PASS_BG
                : stRow.statusTone === 'fail'
                  ? COLOR_FAIL_BG
                  : COLOR_WARN_BG;
            const statusColor =
              stRow.statusTone === 'pass'
                ? COLOR_PASS_TEXT
                : stRow.statusTone === 'fail'
                  ? COLOR_FAIL_TEXT
                  : COLOR_WARN_TEXT;

            return new TableRow({
              children: [
                dataCell(
                  stRow.role.shortRole
                    ? `${stRow.role.name}\n(${stRow.role.shortRole})`
                    : stRow.role.name,
                  { widthPct: 19, bold: true }
                ),
                dataCell(stRow.statusLines.join('\n'), {
                  widthPct: 23,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: statusFill,
                  color: statusColor,
                }),
                dataCell(stRow.strengthBullets.map((b) => `• ${b}`).join('\n'), { widthPct: 29 }),
                dataCell(stRow.weaknessBullets.map((b) => `• ${b}`).join('\n'), { widthPct: 29 }),
              ],
            });
          }),
        ],
      })
    );

    // Poin Kesimpulan bernomor dengan bahasa lugas (tanpa jargon statistik)
    const plainConcPoints = buildPlainConclusionPoints(results);
    plainConcPoints.forEach((pt, idx) => {
      bodyChildren.push(
        p(
          [
            run(`${idx + 1}. `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(`${pt.label}: `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(pt.text, { size: 19 }),
          ],
          {
            spaceBefore: idx === 0 ? 100 : 20,
            spaceAfter: 50,
            indentLeft: 240,
          }
        )
      );
    });

    // =========================================================================
    // BAGIAN D: TINDAK LANJUT
    // =========================================================================
    bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
    const plainActionPoints = buildPlainActionPlan(results);
    plainActionPoints.forEach((act, idx) => {
      bodyChildren.push(
        p(
          [
            run(`${idx + 1}. `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(`${act.label}: `, { bold: true, size: 19, color: COLOR_SUB_LABEL_TEXT }),
            run(act.text, { size: 19 }),
          ],
          { spaceAfter: 60, indentLeft: 240 }
        )
      );
    });
  }

  // Blank DISUSUN OLEH & TANGGAL (Option 4B — aligned on exact same 9638 DXA KV grid)
  bodyChildren.push(p([], { spaceAfter: 120 }));
  bodyChildren.push(
    buildKeyValueTable([
      buildKeyValueRow('DISUSUN OLEH', ''),
      buildKeyValueRow('TANGGAL', ''),
    ])
  );

  // =========================================================================
  // HALAMAN TERAKHIR: BLOK TANDA TANGAN (OPSI 4B — DEPARTEMEN DEFAULT, NAMA & TTD KOSONG)
  // =========================================================================
  bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            dataCell('', { widthPct: 16, borders: BLACK_BORDERS }),
            dataCell('Disusun oleh,', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('Diperiksa oleh,', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('Disetujui oleh,', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
          ],
        }),
        new TableRow({
          height: { value: 460, rule: HeightRule.ATLEAST },
          children: [
            dataCell('Nama', { widthPct: 16, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
          ],
        }),
        new TableRow({
          height: { value: 460, rule: HeightRule.ATLEAST },
          children: [
            dataCell('Departemen', { widthPct: 16, borders: BLACK_BORDERS }),
            dataCell('Product Research', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('Sec. Head Product Research', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('Manager Product Research', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
          ],
        }),
        new TableRow({
          height: { value: 1550, rule: HeightRule.ATLEAST },
          children: [
            dataCell('Tanda Tangan', { widthPct: 16, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
            dataCell('', { widthPct: 28, align: AlignmentType.CENTER, borders: BLACK_BORDERS }),
          ],
        }),
      ],
    })
  );

  return new Document({
    creator: 'WebSPSS Sensory Analytics Suite',
    title: `Laporan Hasil Pengujian - ${displayTitle}`,
    description: `Laporan Hasil Pengujian Sensori (${modeFull})`,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906, // A4 width in twips
              height: 16838, // A4 height in twips
            },
            margin: {
              top: 1900,
              bottom: 1050,
              left: 1134,
              right: 1134,
              header: 450,
              footer: 450,
            },
          },
        },
        headers: {
          default: buildKopSuratHeader(logoBytes),
        },
        footers: {
          default: buildConfidentialFooter(),
        },
        children: bodyChildren,
      },
    ],
  });
}

function appendSpiderSection(
  bodyChildren: (Paragraph | Table)[],
  results: AnalysisResults,
  spiderChartBytes: Uint8Array | null,
  modeShort: string
): void {
  const nAttrs = results.spiderLabels.length;

  if (spiderChartBytes) {
    bodyChildren.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 80, after: 40 },
        children: [
          new ImageRun({
            data: spiderChartBytes,
            transformation: { width: 510, height: 390 },
            type: 'png',
          }),
        ],
      })
    );
  }

  bodyChildren.push(
    p(
      [
        run(
          `Gambar 1. Diagram Spider Plot Uji ${modeShort} (${nAttrs} Atribut Sensori, Skala 1–${results.scale.points})`,
          { italics: true, size: 18 }
        ),
      ],
      { align: AlignmentType.CENTER, spaceAfter: 120 }
    )
  );

  bodyChildren.push(
    p(
      [
        run(
          `Berdasarkan hasil Uji ${modeShort} pada ${nAttrs} atribut (Gambar 1), profil sensori masing-masing sampel tergambar sebagai berikut:`,
          { size: 19 }
        ),
      ],
      { spaceAfter: 80 }
    )
  );

  const spiderBlocks = buildPlainSpiderSampleBlocks(results);
  spiderBlocks.forEach((blk) => {
    bodyChildren.push(
      p([run(`${blk.header}:`, { bold: true, size: 19 })], {
        spaceBefore: 60,
        spaceAfter: 30,
        keepNext: true,
      })
    );

    bodyChildren.push(
      p(
        [
          run('• Secara Keseluruhan: ', { bold: true, size: 18 }),
          run(blk.overall, { size: 18 }),
        ],
        { spaceAfter: 30, indentLeft: 240 }
      )
    );

    bodyChildren.push(
      p(
        [
          run('• Keunggulan: ', { bold: true, size: 18 }),
          run(blk.strength, { size: 18 }),
        ],
        { spaceAfter: 30, indentLeft: 240 }
      )
    );

    bodyChildren.push(
      p(
        [
          run('• Perlu Perbaikan / Catatan: ', { bold: true, size: 18 }),
          run(blk.improvement, { size: 18 }),
        ],
        { spaceAfter: 60, indentLeft: 240 }
      )
    );
  });
}

function appendQualitativeCommentTable(
  bodyChildren: (Paragraph | Table)[],
  qual: ReturnType<typeof analyzeQualitativeComments>,
  tableNo: number
): void {
  bodyChildren.push(
    tableTitle(`Tabel ${tableNo}. Ringkasan Komentar Kualitatif Panelis (n = ${qual.totalPanelists})`)
  );

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: [
        headerCell('Tema Komentar Panelis', 22),
        headerCell('Frekuensi Sebutan', 14),
        headerCell('Temuan Positif', 32),
        headerCell('Catatan Perbaikan / Kritik Panelis', 32),
      ],
    }),
  ];

  if (qual.hasComments && qual.themes.length > 0) {
    qual.themes.forEach((th, idx) => {
      const zFill = idx % 2 === 1 ? COLOR_ZEBRA : undefined;
      rows.push(
        new TableRow({
          children: [
            dataCell(th.theme, { widthPct: 22, bold: true, fill: zFill }),
            dataCell(`${th.panelistCount} / ${th.totalPanelists} panelis\n(${th.pct.toFixed(0)}%)`, {
              widthPct: 14,
              align: AlignmentType.CENTER,
              bold: true,
              fill: zFill,
            }),
            dataCell(th.positiveSummary, { widthPct: 32, fill: zFill }),
            dataCell(th.criticismSummary, { widthPct: 32, fill: zFill }),
          ],
        })
      );
    });
  } else {
    // Clean empty template rows when no comments were entered in KOMENTAR* / ALASAN
    for (let i = 0; i < 3; i++) {
      const zFill = i % 2 === 1 ? COLOR_ZEBRA : undefined;
      rows.push(
        new TableRow({
          height: { value: 440, rule: HeightRule.ATLEAST },
          children: [
            dataCell('', { widthPct: 22, fill: zFill }),
            dataCell('', { widthPct: 14, align: AlignmentType.CENTER, fill: zFill }),
            dataCell('', { widthPct: 32, fill: zFill }),
            dataCell('', { widthPct: 32, fill: zFill }),
          ],
        })
      );
    }
  }

  bodyChildren.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows,
    })
  );
}

/**
 * Generates a raw Uint8Array DOCX buffer (used by both browser downloads and Node unit tests).
 */
export async function buildLhpDocxBuffer(options: LhpDocxOptions): Promise<Uint8Array> {
  const doc = buildLhpDocument(options);
  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * Generates and triggers browser download of the dynamic Laporan Hasil Pengujian (LHP) .docx file.
 */
export async function downloadLhpDocx(
  results: AnalysisResults,
  dataRows: DataRow[],
  projectName: string,
  fileName: string,
  panelDate?: string
): Promise<void> {
  const roles = getSampleRoles(results);
  const seriesNames = results.isQC ? results.sampleNames : roles.map((r) => r.displayName);
  const dateTag = formatDateId(panelDate);
  const chartTitle = `Profil Sensori ${results.spiderLabels.length} Atribut — ${projectName || 'Evaluasi Sensorik'}${dateTag ? ` (${dateTag})` : ''} (n = ${results.nPanelists})`;

  const [logoBytes, spiderUrl] = await Promise.all([
    fetchLogoBytes(),
    Promise.resolve(
      renderSpiderChartToDataUrl(results, 920, 700, {
        title: chartTitle,
        seriesNames,
        showDataLabels: true,
        legendPosition: 'bottom',
      })
    ),
  ]);

  const spiderChartBytes = spiderUrl ? dataUrlToUint8Array(spiderUrl) : null;
  const uint8 = await buildLhpDocxBuffer({
    results,
    dataRows,
    projectName,
    panelDate,
    logoBytes,
    spiderChartBytes,
  });

  const arrayBuffer = uint8.buffer.slice(
    uint8.byteOffset,
    uint8.byteOffset + uint8.byteLength
  ) as ArrayBuffer;
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeBase = (fileName || 'LHP_WebSPSS').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'LHP_WebSPSS';
  a.download = safeBase.toLowerCase().endsWith('.docx') ? safeBase : `${safeBase}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
