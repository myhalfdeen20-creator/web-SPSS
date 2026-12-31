export type TestMode = 'hedonik' | 'deskriptif';
export type StatisticalMethod = 'anova_duncan' | 'auto_fallback';
export type HedonikReportFormat = 'standard' | 'panel_komersial';

export interface ScaleConfig {
  points: number;
  labels: string[];
  threshold: number;
  label: string;
  prefix: string;
  thresholdLabel: string;
  testDescription: string;
}

export interface VariableDef {
  label: string;
  hedonik: string;
  scaleLabels?: string[];
}

export type VariableDefs = Record<string, VariableDef>;

export type DataRow = Record<string, string | number>;

export interface TargetConfig {
  enabled?: boolean;
  rawInput: string;
  treatments: string[];
  baselines: string[];
  numericTarget: number;
  isValid: boolean;
}

export interface ProjectSnapshot {
  projectName: string;
  panelDate?: string;
  numSamples: number;
  sampleNames: string[];
  dataColumns: string[];
  dataRows: DataRow[];
  variableDefs: VariableDefs;
  activeVariables: string[];
  testMode: TestMode;
  statisticalMethod?: StatisticalMethod;
  hedonikReportFormat?: HedonikReportFormat;
  priceRangeLabel?: string;
  targetConfig: TargetConfig;
}

export interface DescriptiveStat {
  attrKey: string;
  attrLabel: string;
  sampleIdx: number;
  sampleName: string;
  n: number;
  mean: number;
  stdDev: number;
  stdError: number;
  ciLower: number;
  ciUpper: number;
  min: number | null;
  max: number | null;
}

export interface ShapiroWilkResult {
  sample: number;
  sampleName: string;
  n: number;
  W: number;
  pValue: number;
  isNormal: boolean;
}

export interface LeveneResult {
  F: number;
  df1: number;
  df2: number;
  pValue: number;
  isHomogeneous: boolean;
}

export interface EffectSizeResult {
  etaSquared: number;
  omegaSquared: number;
  interpretation: 'Besar' | 'Sedang' | 'Kecil' | 'Sangat Kecil';
}

export interface AnovaAttributeResult {
  attrKey: string;
  attrLabel: string;
  isTwoWay: boolean;
  ssSample: number;
  dfBetween: number;
  msSample: number;
  ssPanelis?: number;
  dfPanelis?: number;
  msPanelis?: number;
  ssError: number;
  dfError: number;
  msError: number;
  ssTotal: number;
  dfTotal: number;
  F: number;
  fCrit: number;
  pValue: number;
  sig: boolean;
  sampleMeans: number[];
  sampleNs: number[];
  harmonicMeanN: number;
  duncanGroups: string[];
  effectSize: EffectSizeResult;
}

export interface FriedmanAttributeResult {
  chi2: number;
  df: number;
  pValue: number;
  critical: number;
  isSig: boolean;
  nv: number;
  meanRanks: number[];
}

export interface PairedTTestResult {
  tStat: number;
  df: number;
  pValue: number;
  meanDiff: number;
  isSig: boolean;
  verySig: boolean;
  nPairs: number;
}

export interface WilcoxonResult {
  W: number;
  z: number;
  pValue: number;
  isSig: boolean;
  nPairs: number;
  nNonZero: number;
}

export interface CronbachResult {
  sampleName: string;
  alpha: number;
  nItems: number;
  nCases: number;
  isReliable: boolean;
  level: string;
}

export interface SpearmanResult {
  attrKey: string;
  attrLabel: string;
  rho: number;
  pValue: number;
  n: number;
  strength: 'Kuat' | 'Sedang' | 'Lemah';
}

export interface SomersDMeasure {
  value: number;
  se: number;
  t: number;
  p: number;
}

export interface SomersDFullStats {
  symmetric: SomersDMeasure;
  yDependent: SomersDMeasure;
  xDependent: SomersDMeasure;
  nValid: number;
}

export interface CrosstabMatrix {
  valsX: number[];
  valsY: number[];
  freq: number[][];
  rowTotals: number[];
  colTotals: number[];
  grandTotal: number;
}

export interface DriverOfLikingItem {
  attrKey: string;
  attrLabel: string;
  val: number;
  absVal: number;
  pValue: number;
}

export interface JointT2BRow {
  sensoryKey: string;
  sensoryLabel: string;
  jointByTarget: Record<string, { pct: number; count: number; validN: number }>;
  marginalCount: number;
  marginalValidN: number;
  marginalPct: number;
  dislikeCount: number;
  dislikePct: number;
  mean: number;
}

export interface JointT2BSampleTable {
  sampleIdx: number;
  sampleName: string;
  totalResponden: number;
  targetAttrs: { key: string; label: string; targetMarginalPct: number }[];
  rows: JointT2BRow[];
}

export interface PreferenceRankItem {
  name: string;
  idx: number;
  score: number;
  average: number;
  percentage: number;
  rank: number;
  rankCounts: number[];
}

export interface PreferencePanelistRow {
  no: number;
  panelis: string;
  ranks: string[];
  comment: string;
}

export interface PreferenceRankingResult {
  ranking: PreferenceRankItem[];
  panelistRows: PreferencePanelistRow[];
  totalValidPanelists: number;
  isTie: boolean;
  hasData: boolean;
}

export interface TargetEvalDetail {
  attrLabel: string;
  pass: boolean;
  avgBaseMean: number;
  baseMeans: { idx: number; name: string; mean: number }[];
  treatMeans: { idx: number; name: string; mean: number; pass: boolean }[];
}

export interface TargetEvaluationResult {
  passCount: number;
  total: number;
  details: TargetEvalDetail[];
  baseIndices: number[];
  treatIndices: number[];
  error?: string;
}

export interface QCAttributeResult {
  attrKey: string;
  attrLabel: string;
  n: number;
  mean: number;
  stdDev: number;
  stdError: number;
  ciLower: number;
  ciUpper: number;
  target: number;
  deviation: number;
  tStat: number;
  df: number;
  pValue: number;
  sigDiffFromTarget: boolean;
  passedTarget: boolean;
  t2bCount: number;
  t2bPct: number;
}

export interface PricePerceptionSampleResult {
  sampleIdx: number;
  sampleName: string;
  /** Counts for [1: Sangat Mahal, 2: Mahal, 3: Cukup Murah, 4: Murah, 5: Sangat Murah] */
  counts: [number, number, number, number, number];
  /** Percentages (0-100) for [1: Sangat Mahal, 2: Mahal, 3: Cukup Murah, 4: Murah, 5: Sangat Murah] */
  pcts: [number, number, number, number, number];
  total: number;
  /** Cukup Murah + Murah + Sangat Murah (scores 3, 4, 5) */
  favorableCount: number;
  favorablePct: number;
  /** Sangat Mahal + Mahal (scores 1, 2) */
  expensiveCount: number;
  expensivePct: number;
}

export interface PricePerceptionSummary {
  hasData: boolean;
  priceRangeLabel: string;
  categories: [string, string, string, string, string];
  samples: PricePerceptionSampleResult[];
}

export interface AnalysisResults {
  timestamp: string;
  panelDate?: string;
  isQC: boolean;
  isGold: boolean;
  analysisMode: TestMode;
  statisticalMethod: StatisticalMethod;
  hedonikReportFormat: HedonikReportFormat;
  t2bAcceptanceThreshold: number;
  numSamples: number;
  nPanelists: number;
  sampleNames: string[];
  activeVariables: string[];
  variableDefs: VariableDefs;
  overallKey: string;
  overallLabel: string;
  scale: ScaleConfig;
  spiderLabels: string[];
  spiderData: Record<string, number[]>;
  descriptives: DescriptiveStat[];

  // QC 1-sample specific
  qcTargetVal?: number;
  qcResults?: QCAttributeResult[];

  // Multi-sample specific
  modelLabel: string;
  isBalanced: boolean;
  incompletePanelists: number;
  useFriedmanFallback: boolean;
  normalityResults: Record<string, ShapiroWilkResult[]>;
  leveneResults: Record<string, LeveneResult>;
  anovaResults: Record<string, AnovaAttributeResult>;
  friedmanResults: Record<string, FriedmanAttributeResult>;
  pairedTTestResults: Record<string, PairedTTestResult>;
  wilcoxonResults: Record<string, WilcoxonResult>;
  hedonikNPct: Record<string, { sampleIdx: number; count: number; n: number; pct: number }[]>;
  cronbachResults: CronbachResult[];
  spearmanResults: SpearmanResult[];
  preference: PreferenceRankingResult;
  pricePerception: PricePerceptionSummary;
  targetEnabled: boolean;
  targetEvaluation: TargetEvaluationResult;
  targetRawInput: string;
  driversOfLiking: DriverOfLikingItem[];
  t2bTables: JointT2BSampleTable[];
  somersOverall: {
    rowAttrs: { key: string; label: string }[];
    targetAttrs: { key: string; label: string }[];
    cells: Record<string, Record<string, SomersDFullStats | null>>;
  } | null;
  somersPerSample: {
    sampleIdx: number;
    sampleName: string;
    n: number;
    cells: Record<string, Record<string, SomersDFullStats | null>>;
    crosstabs: {
      targetKey: string;
      targetLabel: string;
      sensoryKey: string;
      sensoryLabel: string;
      matrix: CrosstabMatrix;
      stats: SomersDFullStats;
    }[];
  }[];
}

export interface ToastItem {
  id: number;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
}

export interface ChatAction {
  label: string;
  action:
    | 'run_standard'
    | 'run_pro'
    | 'export_excel'
    | 'export_summary_pdf'
    | 'open_variables'
    | 'open_target'
    | 'open_import'
    | 'toggle_mode'
    | 'add_row'
    | 'load_sample_1'
    | 'load_sample_2'
    | 'load_sample_4'
    | 'load_sample_5'
    | 'explain_last'
    | 'quick_reply';
  payload?: string;
  variant?: 'primary' | 'amber' | 'emerald' | 'rose' | 'neutral';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  actions?: ChatAction[];
}
