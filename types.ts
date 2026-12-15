export interface ComplexNumber {
  re: number;
  im: number;
}

export interface FrequencyPoint {
  f: number;
  mag: number; // dB
  phase: number; // Degrees
}

export interface SimulationPoint {
  freq: number;
  woofer: number | null;
  tweeter: number | null;
  sum: number | null;
  phase: number | null;
}

export type FilterType = 'Butterworth' | 'Linkwitz-Riley';

export interface CrossoverParams {
  lpf: number; // Low Pass Frequency
  hpf: number; // High Pass Frequency
  wo: number; // Woofer Order (1-4)
  to: number; // Tweeter Order (1-4)
  wType: FilterType; // Woofer Filter Type
  tType: FilterType; // Tweeter Filter Type
  tg: number; // Tweeter Gain
  inv: boolean; // Invert Tweeter
}

export interface SystemState {
  minTweeterFreq: number;
  lowPassFreq: number;
  highPassFreq: number;
  linkFreqs: boolean; // Toggle to link LPF and HPF
  wooferOrder: number;
  tweeterOrder: number;
  wooferType: FilterType;
  tweeterType: FilterType;
  tweeterGain: number;
  invertTweeter: boolean;
}