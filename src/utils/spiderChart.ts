import type { AnalysisResults } from '../types';
import { SAMPLE_COLORS } from '../data/presets';

export interface SpiderRenderOptions {
  isDark?: boolean;
  width?: number;
  height?: number;
  title?: string;
  showDataLabels?: boolean;
  legendPosition?: 'top' | 'bottom';
  seriesNames?: string[];
}

interface SeriesDef {
  name: string;
  values: number[];
  hex: string;
  fill: string;
  dashed?: boolean;
  marker: 'circle' | 'square' | 'diamond' | 'triangle' | 'star';
}

const MARKER_SHAPES: SeriesDef['marker'][] = ['circle', 'square', 'diamond', 'triangle', 'star'];

/**
 * Publication-ready palette matching executive sensory reports (emerald/crimson/royal blue/amber/violet).
 */
const PUBLICATION_COLORS = [
  { hex: '#15803d', fill: 'rgba(21, 128, 61, 0.13)' }, // Deep Emerald (Baseline / Sample 1)
  { hex: '#dc2626', fill: 'rgba(220, 38, 38, 0.11)' }, // Crimson Red (Sample 2)
  { hex: '#2563eb', fill: 'rgba(37, 99, 235, 0.11)' }, // Royal Blue (Sample 3)
  { hex: '#d97706', fill: 'rgba(217, 119, 6, 0.11)' }, // Amber (Sample 4)
  { hex: '#7c3aed', fill: 'rgba(124, 58, 237, 0.11)' }, // Violet (Sample 5)
];

function wrapLabelText(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if ((cur + ' ' + w).length <= maxCharsPerLine) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > 3) {
    const third = lines.slice(2).join(' ');
    return [lines[0], lines[1], third.length > maxCharsPerLine ? `${third.slice(0, maxCharsPerLine - 1)}…` : third];
  }
  return lines;
}

function drawMarker(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  shape: SeriesDef['marker'],
  fillHex: string,
  outlineHex: string
): void {
  ctx.save();
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(x, y, size, 0, Math.PI * 2);
  } else if (shape === 'square') {
    ctx.rect(x - size * 0.9, y - size * 0.9, size * 1.8, size * 1.8);
  } else if (shape === 'diamond') {
    const d = size * 1.2;
    ctx.moveTo(x, y - d);
    ctx.lineTo(x + d, y);
    ctx.lineTo(x, y + d);
    ctx.lineTo(x - d, y);
    ctx.closePath();
  } else if (shape === 'triangle') {
    const h = size * 1.2;
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + h, y + h * 0.85);
    ctx.lineTo(x - h, y + h * 0.85);
    ctx.closePath();
  } else {
    const h = size * 1.2;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + h, y - h * 0.85);
    ctx.lineTo(x - h, y - h * 0.85);
    ctx.closePath();
  }
  ctx.fillStyle = fillHex;
  ctx.fill();
  ctx.strokeStyle = outlineHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a crisp, High-DPI Spider Web Chart (or Horizontal Bar Chart if < 3 attributes, or QC Actual vs Target chart)
 * onto any CanvasRenderingContext2D. Supports both Light/Dark UI cards and publication-grade LHP / Excel exports
 * with numeric mean labels at every vertex and bottom framed legend.
 */
export function drawSpiderChartOnCanvas(
  canvas: HTMLCanvasElement,
  results: AnalysisResults,
  options: SpiderRenderOptions = {}
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = options.isDark ?? false;
  const logicalWidth = options.width ?? 680;
  const logicalHeight = options.height ?? 420;
  const showDataLabels = options.showDataLabels ?? false;
  const legendPosition = options.legendPosition ?? (options.title ? 'bottom' : 'top');
  const titleText = options.title ?? '';
  const usePubPalette = Boolean(options.title || showDataLabels);
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 2;

  canvas.width = Math.round(logicalWidth * dpr);
  canvas.height = Math.round(logicalHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const bg = isDark ? '#0f172a' : '#ffffff';
  const gridStroke = isDark ? '#334155' : '#dce3ec';
  const axisStroke = isDark ? '#475569' : '#cbd5e1';
  const textPrimary = isDark ? '#f1f5f9' : '#1e293b';
  const textMuted = isDark ? '#94a3b8' : '#64748b';
  const labelPillBg = isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  const labels = results.spiderLabels;
  const n = labels.length;
  const maxVal = results.scale.points || 5;
  const k = results.numSamples;

  if (n === 0) return;

  const palette = usePubPalette ? PUBLICATION_COLORS : SAMPLE_COLORS;

  // Build series list (for QC 1-sample, overlay Target reference polygon/bars!)
  const series: SeriesDef[] = [];
  for (let si = 0; si < k; si++) {
    const color = palette[si % palette.length];
    series.push({
      name: options.seriesNames?.[si] || results.sampleNames[si] || `Sampel ${si + 1}`,
      values: labels.map((lbl) => results.spiderData[lbl]?.[si] ?? 0),
      hex: color.hex,
      fill: color.fill,
      marker: MARKER_SHAPES[si % MARKER_SHAPES.length],
    });
  }

  if (results.isQC && results.qcTargetVal !== undefined) {
    series.push({
      name: `Target QC (${results.qcTargetVal.toFixed(1)})`,
      values: labels.map(() => results.qcTargetVal as number),
      hex: '#dc2626',
      fill: 'rgba(220, 38, 38, 0.08)',
      dashed: true,
      marker: 'diamond',
    });
  }

  // Fallback to Grouped Horizontal Bar Chart when < 3 attributes
  if (n < 3) {
    drawHorizontalBarFallback(ctx, logicalWidth, logicalHeight, labels, series, maxVal, {
      bg,
      textPrimary,
      textMuted,
      gridStroke,
      titleText,
    });
    return;
  }

  // Title at top (for publication exports)
  let topReserve = legendPosition === 'top' ? 34 : 18;
  if (titleText) {
    ctx.fillStyle = textPrimary;
    ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(titleText, logicalWidth / 2, 16);
    topReserve = legendPosition === 'top' ? 66 : 48;
  }

  const bottomReserve = legendPosition === 'bottom' ? 62 : 22;
  const usableH = logicalHeight - topReserve - bottomReserve;
  const cx = logicalWidth / 2;
  const cy = topReserve + usableH / 2 + 4;
  const radius = Math.min(logicalWidth * 0.30, usableH * 0.38);

  // Legend
  if (legendPosition === 'top') {
    drawLegend(ctx, logicalWidth, titleText ? 48 : 18, series, textPrimary, false, bg, axisStroke);
  } else {
    drawLegend(ctx, logicalWidth, logicalHeight - 28, series, textPrimary, true, bg, axisStroke);
  }

  // Concentric polygon grid rings (1..maxVal)
  ctx.font = '500 11px "JetBrains Mono", monospace';
  for (let level = 1; level <= maxVal; level++) {
    const r = (radius * level) / maxVal;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = level === maxVal ? axisStroke : gridStroke;
    ctx.lineWidth = level === maxVal ? 1.35 : 0.9;
    ctx.stroke();

    // Scale number along slight right of top vertical axis
    ctx.fillStyle = textMuted;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(level), cx + 7, cy - r + 2);
  }

  // Axis spokes & multi-line attribute labels
  const labelFontSize = showDataLabels ? 11.5 : 11;
  const maxChars = showDataLabels ? 20 : 16;
  for (let i = 0; i < n; i++) {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    const xEnd = cx + radius * Math.cos(angle);
    const yEnd = cy + radius * Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(xEnd, yEnd);
    ctx.strokeStyle = gridStroke;
    ctx.lineWidth = 0.9;
    ctx.stroke();

    const labelGap = showDataLabels ? 28 : 22;
    const lx = cx + (radius + labelGap) * Math.cos(angle);
    const ly = cy + (radius + labelGap) * Math.sin(angle);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    ctx.fillStyle = textPrimary;
    ctx.font = `600 ${labelFontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = Math.abs(cos) < 0.22 ? 'center' : cos > 0 ? 'left' : 'right';
    ctx.textBaseline = 'middle';

    const lines = wrapLabelText(labels[i], maxChars);
    const lineH = labelFontSize + 3.5;
    let startY = ly - ((lines.length - 1) * lineH) / 2;
    if (sin < -0.85) startY -= (lines.length - 1) * 4;
    if (sin > 0.85) startY += (lines.length - 1) * 4;

    lines.forEach((line, li) => {
      ctx.fillText(line, lx, startY + li * lineH);
    });
  }

  // Polygons & vertex markers for each series
  series.forEach((s) => {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const v = Math.max(0, Math.min(maxVal, s.values[i] ?? 0));
      const r = (radius * v) / maxVal;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = s.fill;
    ctx.fill();
    ctx.strokeStyle = s.hex;
    ctx.lineWidth = s.dashed ? 2 : 2.35;
    if (s.dashed) ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.restore();

    if (!s.dashed) {
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
        const v = Math.max(0, Math.min(maxVal, s.values[i] ?? 0));
        const r = (radius * v) / maxVal;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        drawMarker(ctx, x, y, showDataLabels ? 4.2 : 3.5, s.marker, s.hex, bg);
      }
    }
  });

  // Collision-aware numeric mean labels per vertex (when showDataLabels is enabled)
  if (showDataLabels) {
    const activeSeries = series.filter((s) => !s.dashed);
    const placedBoxes: { x: number; y: number; w: number; h: number }[] = [];

    const boxesOverlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
      Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + 1;

    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let i = 0; i < n; i++) {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const perpX = -sin;
      const perpY = cos;

      // Sort series at this spoke descending so highest gets outer position, lowest gets inner
      const spokePoints = activeSeries
        .map((s, si) => ({
          si,
          hex: s.hex,
          val: Math.max(0, Math.min(maxVal, s.values[i] ?? 0)),
        }))
        .sort((a, b) => b.val - a.val);

      spokePoints.forEach((pt, rankIdx) => {
        const r = (radius * pt.val) / maxVal;
        const vx = cx + r * cos;
        const vy = cy + r * sin;
        const text = pt.val.toFixed(2);
        const tw = ctx.measureText(text).width + 6;
        const th = 13;

        // Candidate offsets: outer for highest, inner for lowest, lateral for middle/collisions
        const candidates: [number, number][] =
          rankIdx === 0
            ? [
                [cos * 14, sin * 14],
                [cos * 15 + perpX * 14, sin * 15 + perpY * 14],
                [cos * 15 - perpX * 14, sin * 15 - perpY * 14],
                [cos * 24, sin * 24],
              ]
            : rankIdx === spokePoints.length - 1
              ? [
                  [-cos * 14, -sin * 14],
                  [-cos * 12 + perpX * 16, -sin * 12 + perpY * 16],
                  [-cos * 12 - perpX * 16, -sin * 12 - perpY * 16],
                  [-cos * 24, -sin * 24],
                ]
              : [
                  [perpX * 18, perpY * 18],
                  [-perpX * 18, -perpY * 18],
                  [cos * 10 + perpX * 20, sin * 10 + perpY * 20],
                  [-cos * 10 - perpX * 20, -sin * 10 - perpY * 20],
                ];

        let chosenX = vx + candidates[0][0];
        let chosenY = vy + candidates[0][1];
        for (const [dx, dy] of candidates) {
          const box = { x: vx + dx, y: vy + dy, w: tw, h: th };
          if (!placedBoxes.some((b) => boxesOverlap(b, box))) {
            chosenX = box.x;
            chosenY = box.y;
            break;
          }
        }

        placedBoxes.push({ x: chosenX, y: chosenY, w: tw, h: th });

        ctx.fillStyle = labelPillBg;
        ctx.beginPath();
        ctx.roundRect(chosenX - tw / 2, chosenY - th / 2, tw, th, 3);
        ctx.fill();

        ctx.fillStyle = pt.hex;
        ctx.fillText(text, chosenX, chosenY + 0.5);
      });
    }
  }
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  width: number,
  y: number,
  series: SeriesDef[],
  textPrimary: string,
  framed: boolean,
  bgHex: string,
  borderHex: string
): void {
  ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
  const itemGap = 18;
  const iconW = 24;
  const itemWidths = series.map((s) => ctx.measureText(s.name).width + iconW + 6);
  const totalWidth = itemWidths.reduce((a, b) => a + b, 0) + Math.max(0, series.length - 1) * itemGap;

  if (framed) {
    const padX = 16;
    const boxW = Math.min(width - 24, totalWidth + padX * 2);
    const boxX = (width - boxW) / 2;
    ctx.save();
    ctx.fillStyle = bgHex;
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(boxX, y - 14, boxW, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  let x = Math.max(16, (width - totalWidth) / 2);
  series.forEach((s, idx) => {
    ctx.save();
    ctx.strokeStyle = s.hex;
    ctx.lineWidth = 2.4;
    if (s.dashed) ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + iconW, y);
    ctx.stroke();
    ctx.restore();

    if (!s.dashed) {
      drawMarker(ctx, x + iconW / 2, y, 3.6, s.marker, s.hex, bgHex);
    }

    ctx.fillStyle = textPrimary;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.name, x + iconW + 6, y);
    x += itemWidths[idx] + itemGap;
  });
}

function drawHorizontalBarFallback(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  labels: string[],
  series: SeriesDef[],
  maxVal: number,
  colors: { bg: string; textPrimary: string; textMuted: string; gridStroke: string; titleText?: string }
): void {
  if (colors.titleText) {
    ctx.fillStyle = colors.textPrimary;
    ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(colors.titleText, width / 2, 12);
  }
  drawLegend(ctx, width, colors.titleText ? 42 : 18, series, colors.textPrimary, false, colors.bg, colors.gridStroke);
  const padLeft = 145;
  const padRight = 40;
  const padTop = colors.titleText ? 68 : 48;
  const padBottom = 32;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  ctx.font = '10px "JetBrains Mono", monospace';
  for (let v = 0; v <= maxVal; v++) {
    const x = padLeft + (chartW * v) / maxVal;
    ctx.beginPath();
    ctx.moveTo(x, padTop);
    ctx.lineTo(x, padTop + chartH);
    ctx.strokeStyle = colors.gridStroke;
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = colors.textMuted;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(v), x, padTop + chartH + 8);
  }

  const groupH = chartH / labels.length;
  const barH = Math.min(24, (groupH * 0.72) / Math.max(1, series.length));

  labels.forEach((lbl, li) => {
    const groupTop = padTop + li * groupH;
    ctx.fillStyle = colors.textPrimary;
    ctx.font = '600 11px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(lbl, padLeft - 12, groupTop + groupH / 2);

    const totalBarsH = barH * series.length + (series.length - 1) * 4;
    const startY = groupTop + (groupH - totalBarsH) / 2;

    series.forEach((s, si) => {
      const val = Math.max(0, Math.min(maxVal, s.values[li] ?? 0));
      const bw = (chartW * val) / maxVal;
      const by = startY + si * (barH + 4);
      ctx.fillStyle = s.hex;
      ctx.beginPath();
      ctx.roundRect(padLeft, by, Math.max(2, bw), barH, 3);
      ctx.fill();

      ctx.fillStyle = colors.textPrimary;
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(val.toFixed(2), padLeft + bw + 6, by + barH / 2);
    });
  });
}

/**
 * Renders a light-themed publication-ready PNG Data URL offscreen for ExcelJS, PDF, & LHP DOCX embeds,
 * matching the executive Spider Plot style (title, numeric mean labels per vertex, distinct markers, bottom legend).
 */
export function renderSpiderChartToDataUrl(
  results: AnalysisResults,
  width = 880,
  height = 680,
  extraOptions: Partial<SpiderRenderOptions> = {}
): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const defaultTitle = `Profil Sensori ${results.spiderLabels.length} Atribut (n = ${results.nPanelists})`;
  drawSpiderChartOnCanvas(canvas, results, {
    isDark: false,
    width,
    height,
    title: extraOptions.title ?? defaultTitle,
    showDataLabels: extraOptions.showDataLabels ?? true,
    legendPosition: extraOptions.legendPosition ?? 'bottom',
    seriesNames: extraOptions.seriesNames,
  });
  return canvas.toDataURL('image/png');
}
