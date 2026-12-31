export type DochiaParams = {
  version: string;
  popMean: number;
  popBetweenSd: number;
  withinSdPrior: number;
  priorWeight: number;
  minMean: number;
  maxMean: number;
  minWithinVar: number;
  maxWithinVar: number;
  lutealMean: number;
  lutealSd: number;
  fertileWindowDays: number;
  ovulationSdFloor: number;
  ovulationGridStep: number;
  varianceBlend: number;
  momentMatch: boolean;
  tailProbBase: number;
  tailProbMax: number;
  tailProbSdGain: number;
  tailProbRangeGain: number;
  tailProbGapBonus: number;
  tailShiftDays: number;
  tailSdMultiplier: number;
  trendEwma: number;
  trendThreshold: number;
  trendMaxShift: number;
  bodyScale: number;
  tailScaleLow: number;
  tailScaleHigh: number;
  tailAnchorLow: number;
  tailAnchorHigh: number;
  minLength: number;
  maxLength: number;
  hazardMaxDay: number;
  abstainGapDays: number;
  abstainRecentSd: number;
  abstainMinCycles: number;
};

export type LognormalMix = {
  mean: number;
  sd: number;
  tailProb: number;
  w: number[];
  m: number[];
  s: number[];
};

export type Calibrated = {
  mix: LognormalMix;
  anchorLow: number;
  anchorHigh: number;
  scaleLow: number;
  scaleHigh: number;
  qLow: number;
  qHigh: number;
};

export type PersonalState = {
  mean: number;
  withinVar: number;
  cycleSd: number;
  n: number;
  tailProb: number;
  trend: number;
  recentSd: number;
  recentRange: number;
  gap: boolean;
  abstain: boolean;
  confidence: "new" | "learning" | "building" | "established" | "abstain";
};

export type HazardForecast = {
  current_day: number;
  p_today: number;
  p_within_3: number;
  p_within_7: number;
  p_within_14: number;
  late_probability: number;
  curve: Record<number, number>;
};

export type OvulationForecast = {
  mean_day: number;
  sd_day: number;
  fertile_probabilities: Record<number, number>;
  peak_days: number[];
  window_start: number | null;
  window_end: number | null;
};

export type DochiaQuantileKey =
  | "0.025"
  | "0.05"
  | "0.1"
  | "0.25"
  | "0.5"
  | "0.75"
  | "0.9"
  | "0.95"
  | "0.975";

export type ForecastResult = {
  params_version: string;
  mean_length: number;
  sd_length: number;
  cycles_used: number;
  confidence: PersonalState["confidence"];
  abstain: boolean;
  tail_prob: number;
  trend: number;
  quantiles: Record<DochiaQuantileKey, number>;
  hazard: HazardForecast;
  ovulation: OvulationForecast;
};

export function normCdf(z: number): number;
export function normPdf(z: number): number;
export function normPpf(p: number): number;
export function lognormalParams(mean: number, sd: number): { m: number; s: number };
export function mixtureFromMoments(
  mean: number,
  sd: number,
  pi: number,
  tailShift: number,
  tailSdMult: number,
  momentMatch?: boolean,
): LognormalMix;
export function mixCdf(mix: LognormalMix, x: number): number;
export function mixPdf(mix: LognormalMix, x: number): number;
export function mixQuantile(mix: LognormalMix, p: number): number;
export function calibrated(mix: LognormalMix, params: DochiaParams): Calibrated;
export function calQuantile(cal: Calibrated, p: number): number;
export function calCdf(cal: Calibrated, x: number): number;
export function calPdf(cal: Calibrated, x: number): number;
export function personalState(lengthsIn: number[], params: DochiaParams): PersonalState;
export function predictive(state: PersonalState, params: DochiaParams): Calibrated;
export function hazardCurve(cal: Calibrated, params: DochiaParams): number[];
export function onsetProbs(
  cal: Calibrated,
  currentDay: number,
  params: DochiaParams,
): HazardForecast;
export function ovulationDistribution(
  cal: Calibrated,
  params: DochiaParams,
): OvulationForecast;
export function forecast(
  lengths: number[],
  currentDay?: number,
  params?: DochiaParams,
): ForecastResult;
export function literatureParams(): DochiaParams;
