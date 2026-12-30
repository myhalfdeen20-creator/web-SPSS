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
  buildBaselineAwareActionPlan,
  buildBtRthDuncanNarrative,
  extractUniqueDepartments,
  getAnovaSignificantAttributes,
  getBorderlineInfo,
  getDuncanRowKeterangan,
  getPrimarySigInfo,
  getSampleRoles,
} from '../reports/narrativeEngine';
import { renderSpiderChartToDataUrl } from '../utils/spiderChart';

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
    p([run(`• Uji Organoleptik — ${modeFull} (${methodLong})`, { size: 18, color: '000000' })], {
      spaceAfter: 25,
      indentLeft: 200,
    }),
  ];
  if (!results.isQC && results.preference.hasData) {
    metodeBullets.push(
      p([run('• Uji Ranking (Preferensi Panelis & Catatan Kualitatif)', { size: 18, color: '000000' })], {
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
        run(`${modeFull} (${methodLong}): `, { bold: true, size: 18 }),
        run(
          `Mengukur profil sensori ${nAttrs} atribut pada skala ${results.scale.points} poin (α = 0,05).`,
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
          run('Mengurutkan sampel berdasarkan tingkat preferensi panelis disertai catatan kualitatif.', {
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
    : roles.map((r) => `${r.name} : ${r.shortRole ? `${r.shortRole} — ${r.roleLabel}` : r.roleLabel}`).join('\n');

  const targetDesc = !results.targetEnabled
    ? ''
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
    const failRows = qcRows.filter((r) => !r.passedTarget);
    const sortedQc = [...qcRows].sort((a, b) => b.mean - a.mean);

    if (results.targetEnabled) {
      bodyChildren.push(subHeading(`1. Hasil Uji Kualitas QC (${modeFull})`));
      bodyChildren.push(
        tableTitle(`Tabel ${nextTableNo++}. Hasil Evaluasi Kualitas QC (${results.sampleNames[0]} vs Target ≥ ${targetVal.toFixed(2)})`)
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
        p(
          [
            run(
              `Berdasarkan pengujian QC terhadap ${results.nPanelists} panelis pada ${results.sampleNames[0]}, sebanyak `,
              { size: 19 }
            ),
            run(`${passCount} dari ${qcRows.length} atribut lolos standar target (≥ ${targetVal.toFixed(2)})`, {
              bold: true,
              size: 19,
            }),
            run(
              failRows.length > 0
                ? `. Atribut yang belum mencapai target yaitu: ${failRows.map((f) => `${f.attrLabel} (${f.mean.toFixed(2)})`).join(', ')}.`
                : '. Seluruh atribut memenuhi spesifikasi standar QC yang ditetapkan.',
              { size: 19 }
            ),
          ],
          { spaceBefore: 100, spaceAfter: 120 }
        )
      );
    } else {
      const avgAll = qcRows.reduce((acc, r) => acc + r.mean, 0) / Math.max(1, qcRows.length);
      const avgT2b = qcRows.reduce((acc, r) => acc + r.t2bPct, 0) / Math.max(1, qcRows.length);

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
                  dataCell(`[${r.ciLower.toFixed(2)}, ${r.ciUpper.toFixed(2)}]`, {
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
        p(
          [
            run(
              `Berdasarkan evaluasi profil deskriptif terhadap ${results.nPanelists} panelis pada ${results.sampleNames[0]}, rata-rata skor keseluruhan (${qcRows.length} atribut) adalah `,
              { size: 19 }
            ),
            run(`${avgAll.toFixed(2)} dari skala ${results.scale.points} (rata-rata T2B ${avgT2b.toFixed(1)}%)`, {
              bold: true,
              size: 19,
            }),
            run(
              sortedQc.length > 1
                ? `. Skor tertinggi dicapai pada ${sortedQc[0].attrLabel} (${sortedQc[0].mean.toFixed(2)}), sedangkan skor relatif terendah pada ${sortedQc[sortedQc.length - 1].attrLabel} (${sortedQc[sortedQc.length - 1].mean.toFixed(2)}).`
                : '.',
              { size: 19 }
            ),
          ],
          { spaceBefore: 100, spaceAfter: 120 }
        )
      );
    }

    // 2. Profil Sensori (Spider Plot)
    bodyChildren.push(
      subHeading(
        `2. Profil Sensori${results.targetEnabled ? ' QC' : ''} (Diagram Spider Plot — ${nAttrs} Atribut)`
      )
    );
    appendSpiderSection(bodyChildren, results, spiderChartBytes, modeShort, roles);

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

    const topQc = sortedQc.slice(0, 2).map((x) => `${x.attrLabel} (${x.mean.toFixed(2)})`).join(', ');
    const avgAll = qcRows.reduce((acc, r) => acc + r.mean, 0) / Math.max(1, qcRows.length);
    const avgT2b = qcRows.reduce((acc, r) => acc + r.t2bPct, 0) / Math.max(1, qcRows.length);

    if (results.targetEnabled) {
      const weakQc =
        failRows.length > 0
          ? failRows.map((x) => `${x.attrLabel} (${x.mean.toFixed(2)}, p = ${x.pValue.toFixed(4)})`).join(', ')
          : 'Tidak ada atribut di bawah target standar QC.';

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Produk / Sampel', 20),
                headerCell('Status vs Target', 24),
                headerCell('Keunggulan Utama', 28),
                headerCell('Kelemahan / Perlu Perbaikan', 28),
              ],
            }),
            new TableRow({
              children: [
                dataCell(results.sampleNames[0] || 'Sampel QC', { widthPct: 20, bold: true }),
                dataCell(
                  `${passCount === qcRows.length ? 'Memenuhi Target' : 'Belum Memenuhi Target'}\n(${passCount}/${qcRows.length} atribut ≥ ${targetVal.toFixed(2)})`,
                  {
                    widthPct: 24,
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: passCount === qcRows.length ? COLOR_PASS_BG : COLOR_FAIL_BG,
                    color: passCount === qcRows.length ? COLOR_PASS_TEXT : COLOR_FAIL_TEXT,
                  }
                ),
                dataCell(`Skor tertinggi pada: ${topQc || '-'}.`, { widthPct: 28 }),
                dataCell(weakQc, { widthPct: 28 }),
              ],
            }),
          ],
        })
      );

      const qcConcBullets = [
        `Sampel ${results.sampleNames[0]} mencapai ${passCount} dari ${qcRows.length} atribut pada standar target ≥ ${targetVal.toFixed(2)} (${passCount === qcRows.length ? 'LOLOS QC' : 'PERLU PERBAIKAN / CAPA'}).`,
        sortedQc.length > 0
          ? `Atribut dengan performa tertinggi adalah ${sortedQc[0].attrLabel} (mean ${sortedQc[0].mean.toFixed(2)}, T2B ${sortedQc[0].t2bPct.toFixed(0)}%), sedangkan yang terendah adalah ${sortedQc[sortedQc.length - 1].attrLabel} (mean ${sortedQc[sortedQc.length - 1].mean.toFixed(2)}).`
          : '',
      ].filter(Boolean);

      qcConcBullets.forEach((pt, idx) => {
        bodyChildren.push(
          p([run(`${idx + 1}. `, { bold: true, size: 19 }), run(pt, { size: 19 })], {
            spaceBefore: idx === 0 ? 100 : 20,
            spaceAfter: 50,
            indentLeft: 240,
          })
        );
      });

      // Bagian D: Tindak Lanjut QC
      bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
      const qcActions =
        failRows.length > 0
          ? [
              `Investigasi & Perbaikan Atribut di Bawah Target: Fokuskan evaluasi pada ${failRows.map((f) => `${f.attrLabel} (${f.mean.toFixed(2)})`).join(', ')} hingga mencapai minimal ${targetVal.toFixed(2)}.`,
              `Pertahankan Stabilitas Atribut Lolos: Jaga konsistensi pada ${passCount} atribut yang telah memenuhi standar target.`,
              `Uji Ulang Panel QC: Lakukan verifikasi panel ulang setelah penyesuaian dilakukan sebelum rilis batch produksi.`,
            ]
          : [
              `Pertahankan Standar Produksi: Seluruh ${qcRows.length} atribut memenuhi target ≥ ${targetVal.toFixed(2)}; pertahankan parameter produksi batch ini sebagai acuan QC.`,
              `Monitoring Berkala: Lanjutkan pemantauan panel sensori rutin pada batch produksi berikutnya untuk menjaga konsistensi kualitas.`,
            ];

      qcActions.forEach((act, idx) => {
        const colonIdx = act.indexOf(':');
        const runs =
          colonIdx > 0
            ? [
                run(`${idx + 1}. `, { bold: true, size: 19 }),
                run(act.slice(0, colonIdx + 1), { bold: true, size: 19 }),
                run(act.slice(colonIdx + 1), { size: 19 }),
              ]
            : [run(`${idx + 1}. ${act}`, { size: 19 })];
        bodyChildren.push(p(runs, { spaceAfter: 60, indentLeft: 240 }));
      });
    } else {
      const lowQc = [...sortedQc]
        .reverse()
        .slice(0, 2)
        .map((x) => `${x.attrLabel} (${x.mean.toFixed(2)}, T2B ${x.t2bPct.toFixed(0)}%)`)
        .join(', ');

      bodyChildren.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                headerCell('Produk / Sampel', 20),
                headerCell('Profil Keseluruhan', 24),
                headerCell('Keunggulan Utama', 28),
                headerCell('Catatan / Area Perbaikan', 28),
              ],
            }),
            new TableRow({
              children: [
                dataCell(results.sampleNames[0] || 'Sampel', { widthPct: 20, bold: true }),
                dataCell(
                  `Rata-rata ${avgAll.toFixed(2)} / ${results.scale.points}\n(Rata-rata T2B ${avgT2b.toFixed(1)}%)`,
                  {
                    widthPct: 24,
                    align: AlignmentType.CENTER,
                    bold: true,
                    fill: COLOR_SUB_LABEL_BG,
                    color: COLOR_SUB_LABEL_TEXT,
                  }
                ),
                dataCell(`Skor tertinggi pada: ${topQc || '-'}.`, { widthPct: 28 }),
                dataCell(`Skor relatif terendah pada: ${lowQc || '-'}.`, { widthPct: 28 }),
              ],
            }),
          ],
        })
      );

      const descConcBullets = [
        `Sampel ${results.sampleNames[0]} memperoleh rata-rata profil sensori keseluruhan sebesar ${avgAll.toFixed(2)} dari skala ${results.scale.points} dengan rata-rata T2B sebesar ${avgT2b.toFixed(1)}% dari ${results.nPanelists} panelis.`,
        sortedQc.length > 0
          ? `Atribut dengan penilaian tertinggi adalah ${sortedQc[0].attrLabel} (mean ${sortedQc[0].mean.toFixed(2)}, T2B ${sortedQc[0].t2bPct.toFixed(0)}%), sedangkan atribut dengan skor relatif terendah adalah ${sortedQc[sortedQc.length - 1].attrLabel} (mean ${sortedQc[sortedQc.length - 1].mean.toFixed(2)}).`
          : '',
      ].filter(Boolean);

      descConcBullets.forEach((pt, idx) => {
        bodyChildren.push(
          p([run(`${idx + 1}. `, { bold: true, size: 19 }), run(pt, { size: 19 })], {
            spaceBefore: idx === 0 ? 100 : 20,
            spaceAfter: 50,
            indentLeft: 240,
          })
        );
      });

      // Bagian D: Tindak Lanjut Deskriptif 1-Sampel
      bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
      const descActions = [
        sortedQc.length > 0
          ? `Fokus Evaluasi Area Terendah: Pertimbangkan optimasi pada atribut ${sortedQc[sortedQc.length - 1].attrLabel} (mean ${sortedQc[sortedQc.length - 1].mean.toFixed(2)}) apabila diperlukan peningkatan profil sensori.`
          : 'Dokumentasikan Profil Sensori: Simpan hasil profil ini sebagai data acuan dasar untuk tahap pengembangan berikutnya.',
        sortedQc.length > 0
          ? `Pertahankan Atribut Unggulan: Jaga kestabilan parameter produk yang mendukung skor tinggi pada ${sortedQc[0].attrLabel} (mean ${sortedQc[0].mean.toFixed(2)}).`
          : '',
      ].filter(Boolean);

      descActions.forEach((act, idx) => {
        const colonIdx = act.indexOf(':');
        const runs =
          colonIdx > 0
            ? [
                run(`${idx + 1}. `, { bold: true, size: 19 }),
                run(act.slice(0, colonIdx + 1), { bold: true, size: 19 }),
                run(act.slice(colonIdx + 1), { size: 19 }),
              ]
            : [run(`${idx + 1}. ${act}`, { size: 19 })];
        bodyChildren.push(p(runs, { spaceAfter: 60, indentLeft: 240 }));
      });
    }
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
    const nonSigAttrs = results.spiderLabels.filter((lbl) => !sigAttrs.includes(lbl));
    const borderlineInfos = nonSigAttrs
      .map((lbl) => ({ lbl, info: getBorderlineInfo(results, lbl) }))
      .filter((x) => x.info.isBorderline);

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

    // Summary paragraphs under Table 3 (Signifikansi)
    bodyChildren.push(
      p(
        [
          run(
            `Berdasarkan analisis ${methodShort} terhadap ${results.nPanelists} panelis, dari total ${nAttrs} atribut yang diuji terdapat `,
            { size: 19 }
          ),
          run(
            sigAttrs.length > 0
              ? `${sigAttrs.length} atribut yang menunjukkan perbedaan signifikan antar sampel (p < 0,05), yaitu ${sigAttrs.join(', ')}.`
              : 'tidak ada atribut yang berbeda signifikan secara statistik antar sampel (seluruh p ≥ 0,05).',
            { bold: true, size: 19 }
          ),
        ],
        { spaceBefore: 100, spaceAfter: 60 }
      )
    );

    const passedTargetAttrs =
      !results.targetEvaluation.error && results.targetEvaluation.details.length > 0
        ? results.targetEvaluation.details.filter((d) => d.pass).map((d) => d.attrLabel)
        : [];
    const targetSentence =
      !results.targetEvaluation.error && results.targetEvaluation.total > 0
        ? ` Berdasarkan kriteria target (${results.targetRawInput}), sebanyak ${results.targetEvaluation.passCount} dari ${results.targetEvaluation.total} atribut memenuhi target${passedTargetAttrs.length > 0 ? ` (${passedTargetAttrs.join(', ')})` : ''}.`
        : '';

    const borderlineSentence =
      borderlineInfos.length > 0
        ? ` Perlu perhatian khusus pada atribut borderline (p ≥ 0,05): ${borderlineInfos.map((b) => b.info.detailNote).join(' ')}`
        : '';

    bodyChildren.push(
      p(
        [
          run(
            nonSigAttrs.length > 0
              ? `Sebanyak ${nonSigAttrs.length} atribut lainnya tidak menunjukkan perbedaan signifikan (p ≥ 0,05), yaitu ${nonSigAttrs.join(', ')}.${targetSentence}${borderlineSentence}`
              : `Seluruh ${nAttrs} atribut menunjukkan perbedaan signifikan (p < 0,05).${targetSentence}`,
            { size: 19 }
          ),
        ],
        { spaceAfter: 120 }
      )
    );

    // 2. Uji Lanjutan Duncan (Post Hoc — HANYA ANOVA p < 0,05, urutan menurun BT RTH)
    if (!results.useFriedmanFallback) {
      bodyChildren.push(subHeading('2. Uji Lanjutan Duncan (Post Hoc — Atribut Berbeda Signifikan)'));
      const baseSet = new Set(results.targetEvaluation.baseIndices || []);

      if (sigAttrs.length === 0) {
        bodyChildren.push(
          p(
            [
              run(
                'Tidak terdapat atribut dengan nilai ANOVA p < 0,05 sehingga tabel uji lanjutan Duncan tidak ditampilkan. Seluruh atribut berada pada kelompok yang setara secara statistik.',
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
                  const baseKet = getDuncanRowKeterangan(
                    item.si,
                    item.group,
                    orderedDesc,
                    numSub,
                    baseSet
                  );
                  const t2bTag = item.npct
                    ? ` (${item.npct.pct.toFixed(0)}% skor ≥ ${results.scale.threshold})`
                    : '';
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
                      dataCell(`${baseKet}${t2bTag}`, {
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

          const narrativeLines = buildBtRthDuncanNarrative(results, lbl);
          bodyChildren.push(
            p(
              [
                run('Pembahasan: ', { bold: true, size: 19 }),
                run(
                  `Atribut ${lbl} (ANOVA p = ${a.pValue.toFixed(4)}, η² = ${(a.effectSize?.etaSquared ?? 0).toFixed(3)}) terpisah menjadi ${numSub} subset Duncan. ${narrativeLines.join(' ')}`,
                  { size: 19 }
                ),
              ],
              { spaceBefore: 60, spaceAfter: 110 }
            )
          );
        });
      }
    }

    // 3. Profil Sensori (Diagram Spider Plot)
    const spiderSectionNum = results.useFriedmanFallback ? 2 : 3;
    bodyChildren.push(p([new PageBreak()], { spaceAfter: 0 }));
    bodyChildren.push(subHeading(`${spiderSectionNum}. Profil Sensori (Diagram Spider Plot — ${nAttrs} Atribut)`));
    appendSpiderSection(bodyChildren, results, spiderChartBytes, modeShort, roles);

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
                  dataCell(`${item.percentage.toFixed(1)}%`, { widthPct: 14, align: AlignmentType.CENTER, bold: isFirst }),
                  dataCell(`Peringkat ${item.rank}`, { widthPct: 22, bold: isFirst }),
                ],
              });
            }),
          ],
        })
      );

      const topPref = results.preference.ranking[0];
      const topPrefRole = roles[topPref.idx];
      bodyChildren.push(
        p(
          [
            run(
              `Berdasarkan hasil Uji Ranking terhadap ${results.preference.totalValidPanelists} panelis, ${topPrefRole ? topPrefRole.displayName : topPref.name} menempati pilihan utama:`,
              { size: 19 }
            ),
          ],
          { spaceBefore: 80, spaceAfter: 40 }
        )
      );

      results.preference.ranking.forEach((item) => {
        const role = roles[item.idx];
        bodyChildren.push(
          p(
            [
              run(`• ${role ? role.displayName : item.name}`, { bold: true, size: 19 }),
              run(
                ` menempati peringkat ${item.rank} dengan total ${item.score} poin (${item.percentage.toFixed(1)}%; rata-rata ${item.average.toFixed(2)}; dipilih sebagai Ranking #1 oleh ${item.rankCounts[0] ?? 0} panelis).`,
                { size: 19 }
              ),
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

    // Sort table rows: Baseline first, then Treatments by preference/overall score
    const orderedSummaryRoles = [...roles].sort((a, b) => {
      if (a.isBaseline !== b.isBaseline) return a.isBaseline ? -1 : 1;
      const avgA =
        results.spiderLabels.reduce((acc, lbl) => acc + (results.spiderData[lbl]?.[a.idx] ?? 0), 0) /
        Math.max(1, nAttrs);
      const avgB =
        results.spiderLabels.reduce((acc, lbl) => acc + (results.spiderData[lbl]?.[b.idx] ?? 0), 0) /
        Math.max(1, nAttrs);
      return avgB - avgA;
    });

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
              headerCell(hasBaseline ? 'Kelemahan Kritis (Signifikan)' : 'Catatan Evaluasi', 29),
            ],
          }),
          ...orderedSummaryRoles.map((role) => {
            const prefEntry = results.preference.ranking.find((r) => r.idx === role.idx);
            const prefStr = prefEntry && results.preference.hasData ? `(${prefEntry.percentage.toFixed(1)}% preferensi)` : '';

            // Compute per-sample attribute scores & target attainment against baseline
            const attrStats = results.spiderLabels.map((lbl) => {
              const mean = results.spiderData[lbl]?.[role.idx] ?? 0;
              const baseMean = hasBaseline
                ? baseIndices.reduce((acc, bi) => acc + (results.spiderData[lbl]?.[bi] ?? 0), 0) /
                  baseIndices.length
                : mean;
              const anova = results.anovaResults[lbl];
              const sigInfo = getPrimarySigInfo(results, lbl);
              const duncanGroup = anova?.duncanGroups[role.idx] || 'a';
              const baseGroup = hasBaseline ? anova?.duncanGroups[baseIndices[0]] || 'a' : 'a';
              const sigBelowBase =
                !role.isBaseline &&
                hasBaseline &&
                sigInfo.isSig &&
                mean < baseMean &&
                (!anova || !duncanGroup.split('').some((ch) => baseGroup.includes(ch)));
              return { lbl, mean, baseMean, passVsBase: mean >= baseMean - 1e-6, sigBelowBase };
            });

            const sortedBest = [...attrStats].sort((a, b) => b.mean - a.mean);
            const top2 = sortedBest.slice(0, 2).map((x) => `${x.lbl} (${x.mean.toFixed(2)})`).join(', ');

            let statusText: string;
            let statusFill: string;
            let statusColor: string;
            let weaknessText: string;

            if (role.isBaseline) {
              statusText = `Standar / Baseline\n${prefStr}`.trim();
              statusFill = COLOR_PASS_BG;
              statusColor = COLOR_PASS_TEXT;
              weaknessText = 'Menjadi acuan standar target perbandingan perlakuan.';
            } else if (hasBaseline) {
              const passCnt = attrStats.filter((x) => x.passVsBase).length;
              const allPass = passCnt === attrStats.length;
              statusText = `${allPass ? 'Memenuhi Target' : 'Belum Memenuhi Target'}\n(${passCnt}/${attrStats.length} atribut ≥ Baseline)\n${prefStr}`.trim();
              statusFill = allPass ? COLOR_PASS_BG : COLOR_FAIL_BG;
              statusColor = allPass ? COLOR_PASS_TEXT : COLOR_FAIL_TEXT;

              const critList = attrStats.filter((x) => x.sigBelowBase);
              const borderList = borderlineInfos.map((b) => {
                const bp = results.anovaResults[b.lbl]?.pValue ?? 1;
                return `${b.lbl} (p = ${bp.toFixed(4)})`;
              });
              if (critList.length > 0) {
                weaknessText = `Signifikan di bawah baseline pada: ${critList.map((c) => `${c.lbl} (${c.mean.toFixed(2)})`).join(', ')}.${borderList.length > 0 ? ` Borderline: ${borderList.join(', ')}.` : ''}`;
              } else if (passCnt < attrStats.length) {
                const lower = attrStats.filter((x) => !x.passVsBase).slice(0, 3);
                weaknessText = `Secara numerik masih di bawah baseline pada: ${lower.map((c) => `${c.lbl} (${c.mean.toFixed(2)})`).join(', ')} (tidak berbeda signifikan secara statistik).`;
              } else {
                weaknessText = 'Tidak ada kelemahan kritis signifikan dibanding baseline.';
              }
            } else {
              statusText = prefEntry ? `Peringkat #${prefEntry.rank}\n${prefStr}` : 'Sampel Uji';
              statusFill = prefEntry?.rank === 1 ? COLOR_PASS_BG : COLOR_WARN_BG;
              statusColor = prefEntry?.rank === 1 ? COLOR_PASS_TEXT : COLOR_WARN_TEXT;
              const lowest = sortedBest[sortedBest.length - 1];
              weaknessText = lowest
                ? `Skor terendah pada ${lowest.lbl} (${lowest.mean.toFixed(2)}).`
                : '-';
            }

            const overallMean =
              attrStats.reduce((acc, x) => acc + x.mean, 0) / Math.max(1, attrStats.length);
            const strengthText = `Rata-rata profil ${overallMean.toFixed(2)}; unggul pada ${top2}${prefEntry && results.preference.hasData ? `; Preferensi #${prefEntry.rank} (${prefEntry.percentage.toFixed(1)}%)` : ''}.`;

            return new TableRow({
              children: [
                dataCell(role.shortRole ? `${role.name}\n(${role.shortRole})` : role.name, {
                  widthPct: 19,
                  bold: true,
                }),
                dataCell(statusText, {
                  widthPct: 23,
                  align: AlignmentType.CENTER,
                  bold: true,
                  fill: statusFill,
                  color: statusColor,
                }),
                dataCell(strengthText, { widthPct: 29 }),
                dataCell(weaknessText, { widthPct: 29 }),
              ],
            });
          }),
        ],
      })
    );

    // Numbered conclusion points (strictly from statistical data)
    const treatRoles = roles.filter((r) => !r.isBaseline);
    const bestTreat =
      treatRoles.length > 0
        ? [...treatRoles].sort((a, b) => {
            const avgA =
              results.spiderLabels.reduce((acc, l) => acc + (results.spiderData[l]?.[a.idx] ?? 0), 0) /
              Math.max(1, nAttrs);
            const avgB =
              results.spiderLabels.reduce((acc, l) => acc + (results.spiderData[l]?.[b.idx] ?? 0), 0) /
              Math.max(1, nAttrs);
            return avgB - avgA;
          })[0]
        : roles[0];

    const concPoints: string[] = [];
    if (!results.targetEvaluation.error && results.targetEvaluation.total > 0) {
      const passedAll = results.targetEvaluation.passCount === results.targetEvaluation.total;
      concPoints.push(
        `Evaluasi target benchmark (${results.targetRawInput}) menunjukkan pencapaian ${results.targetEvaluation.passCount} dari ${results.targetEvaluation.total} atribut (${passedAll ? 'MEMENUHI TARGET PENUH' : 'BELUM MEMENUHI TARGET PENUH'}).`
      );
    }
    concPoints.push(
      `Dari ${nAttrs} atribut sensori yang diuji pada ${results.nPanelists} panelis (${methodShort}), sebanyak ${sigAttrs.length} atribut berbeda signifikan (p < 0,05)${sigAttrs.length > 0 ? ` (${sigAttrs.join(', ')})` : ''} dan ${nonSigAttrs.length} atribut tidak berbeda signifikan (p ≥ 0,05)${borderlineInfos.length > 0 ? `, dengan ${borderlineInfos.length} atribut borderline (${borderlineInfos.map((b) => b.lbl).join(', ')})` : ''}.`
    );
    if (bestTreat) {
      const bestTreatAvg =
        results.spiderLabels.reduce((acc, l) => acc + (results.spiderData[l]?.[bestTreat.idx] ?? 0), 0) /
        Math.max(1, nAttrs);
      const prefRank = results.preference.ranking.find((r) => r.idx === bestTreat.idx);
      concPoints.push(
        `${treatRoles.length > 0 ? 'Kandidat perlakuan terbaik' : 'Sampel dengan profil tertinggi'} adalah ${bestTreat.displayName} dengan rata-rata profil ${nAttrs} atribut sebesar ${bestTreatAvg.toFixed(2)}${prefRank && results.preference.hasData ? ` dan Preferensi peringkat #${prefRank.rank} (${prefRank.percentage.toFixed(1)}%)` : ''}.`
      );
    }

    concPoints.forEach((pt, idx) => {
      bodyChildren.push(
        p([run(`${idx + 1}. `, { bold: true, size: 19 }), run(pt, { size: 19 })], {
          spaceBefore: idx === 0 ? 100 : 20,
          spaceAfter: 50,
          indentLeft: 240,
        })
      );
    });

    // =========================================================================
    // BAGIAN D: TINDAK LANJUT
    // =========================================================================
    bodyChildren.push(sectionHeading('D. TINDAK LANJUT'));
    const actionPlan = buildBaselineAwareActionPlan(results);
    actionPlan.forEach((act, idx) => {
      const colonIdx = act.indexOf(':');
      const runs =
        colonIdx > 0
          ? [
              run(`${idx + 1}. `, { bold: true, size: 19 }),
              run(act.slice(0, colonIdx + 1), { bold: true, size: 19 }),
              run(act.slice(colonIdx + 1), { size: 19 }),
            ]
          : [run(`${idx + 1}. ${act}`, { size: 19 })];
      bodyChildren.push(p(runs, { spaceAfter: 60, indentLeft: 240 }));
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
  modeShort: string,
  roles: ReturnType<typeof getSampleRoles>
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
          `Berdasarkan hasil Uji ${modeShort} pada ${nAttrs} atribut yang ditunjukkan pada Diagram Spider Plot (Gambar 1), diperoleh profil sensori masing-masing sampel sebagai berikut:`,
          { size: 19 }
        ),
      ],
      { spaceAfter: 80 }
    )
  );

  const sampleAvgs = roles.map((role) => {
    const vals = results.spiderLabels.map((lbl) => ({
      lbl,
      val: results.spiderData[lbl]?.[role.idx] ?? 0,
    }));
    const avg = vals.reduce((acc, x) => acc + x.val, 0) / Math.max(1, vals.length);
    return { role, vals, avg };
  });
  const grandAvg =
    sampleAvgs.reduce((acc, s) => acc + s.avg, 0) / Math.max(1, sampleAvgs.length);

  sampleAvgs.forEach(({ role, vals, avg }) => {
    const sorted = [...vals].sort((a, b) => b.val - a.val);
    const top1 = sorted[0];
    const top2 = sorted[1];
    const low1 = sorted[sorted.length - 1];
    const range = top1 && low1 ? top1.val - low1.val : 0;
    const balanceNote =
      range <= 0.75
        ? 'profil sensori yang cukup seimbang antar atribut'
        : 'profil sensori yang memiliki variasi cukup lebar antar atribut';
    const levelNote =
      avg >= 4.0
        ? 'tingkat penerimaan sangat baik'
        : avg >= 3.5
          ? 'tingkat penerimaan baik'
          : avg >= 3.0
            ? 'tingkat penerimaan cukup baik'
            : 'tingkat penerimaan masih perlu peningkatan';

    const headerLabel = results.isQC ? `${role.name} (Sampel QC):` : `${role.displayName}:`;
    bodyChildren.push(
      p([run(headerLabel, { bold: true, size: 19 })], { spaceBefore: 60, spaceAfter: 30, keepNext: true })
    );

    bodyChildren.push(
      p(
        [
          run('• Secara Keseluruhan: ', { bold: true, size: 18 }),
          run(
            `Sampel ${role.name} menunjukkan rata-rata keseluruhan (${nAttrs} atribut) sebesar ${avg.toFixed(2)} dari skala ${results.scale.points}${!results.isQC ? ` (rata-rata seluruh sampel: ${grandAvg.toFixed(2)})` : ''}, yang mencerminkan ${levelNote}. Rentang nilai antar atribut sebesar ${range.toFixed(2)} (dari ${low1?.val.toFixed(2) ?? '0.00'} hingga ${top1?.val.toFixed(2) ?? '0.00'}), mengindikasikan ${balanceNote}.`,
            { size: 18 }
          ),
        ],
        { spaceAfter: 30, indentLeft: 240 }
      )
    );

    if (top1) {
      bodyChildren.push(
        p(
          [
            run('• Keunggulan: ', { bold: true, size: 18 }),
            run(
              `Atribut dengan penilaian tertinggi pada ${role.name} adalah ${top1.lbl} (mean ${top1.val.toFixed(2)})${top2 ? `, disusul oleh ${top2.lbl} (${top2.val.toFixed(2)}) sebagai atribut pendukung yang memperoleh penilaian positif dari panelis.` : '.'}`,
              { size: 18 }
            ),
          ],
          { spaceAfter: 30, indentLeft: 240 }
        )
      );
    }

    if (low1) {
      bodyChildren.push(
        p(
          [
            run('• Perlu Perbaikan / Catatan: ', { bold: true, size: 18 }),
            run(
              `Atribut dengan penilaian relatif terendah pada ${role.name} adalah ${low1.lbl} dengan nilai mean ${low1.val.toFixed(2)}. ${role.isBaseline ? 'Sebagai sampel standar/baseline, profil ini tetap menjadi acuan perbandingan utama.' : 'Aspek ini menjadi titik fokus evaluasi pengembangan lanjutan.'}`,
              { size: 18 }
            ),
          ],
          { spaceAfter: 60, indentLeft: 240 }
        )
      );
    }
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
  URL.revokeObjectURL(url);
}
