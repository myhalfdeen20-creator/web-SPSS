import React, { useEffect, useRef } from 'react';
import type { AnalysisResults } from '../types';
import { drawSpiderChartOnCanvas } from '../utils/spiderChart';

interface SpiderChartCanvasProps {
  results: AnalysisResults;
  isDark: boolean;
  width?: number;
  height?: number;
  className?: string;
}

export const SpiderChartCanvas: React.FC<SpiderChartCanvasProps> = ({
  results,
  isDark,
  width = 640,
  height = 380,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawSpiderChartOnCanvas(canvas, results, { isDark, width, height });
  }, [results, isDark, width, height]);

  return (
    <div className={`w-full flex justify-center overflow-x-auto ${className}`}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', maxWidth: `${width}px`, height: 'auto', aspectRatio: `${width} / ${height}` }}
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
      />
    </div>
  );
};
