import { FrequencyPoint, SimulationPoint, CrossoverParams, FilterType } from '../types';
import { complex, calculateFilter } from '../utils/math';

export const computeSystemResponse = (
  params: CrossoverParams,
  wData: FrequencyPoint[],
  tData: FrequencyPoint[]
): SimulationPoint[] => {
  const { lpf, hpf, wo, to, wType, tType, tg, inv } = params;
  
  // If no data at all, return empty
  if (!wData.length && !tData.length) return [];

  // Determine which frequency set to iterate over. 
  // Ideally we use a standard log scale, but using the source data points is good for preserving resolution.
  // We will use the data from whichever driver exists, or merge them if both exist.
  // For simplicity and speed: Use Woofer frequencies if available, else Tweeter.
  let frequencies: number[] = [];
  if (wData.length > 0) frequencies = wData.map(d => d.f);
  else frequencies = tData.map(d => d.f);

  return frequencies.map(f => {
    let wFinal = { re: 0, im: 0 };
    let tFinal = { re: 0, im: 0 };
    let hasWoofer = false;
    let hasTweeter = false;

    // --- Process Woofer ---
    if (wData.length > 0) {
      // Find exact or nearest neighbor
      const wOrig = wData.find(d => d.f === f) || 
                    wData.reduce((prev, curr) => Math.abs(curr.f - f) < Math.abs(prev.f - f) ? curr : prev);
      
      if (wOrig) {
        const lowFilter = calculateFilter(f, lpf, wo, wType, false);
        const wRaw = complex.fromPolar(wOrig.mag, wOrig.phase);
        wFinal = complex.mul(wRaw, lowFilter);
        hasWoofer = true;
      }
    }

    // --- Process Tweeter ---
    if (tData.length > 0) {
       // Interpolation for Tweeter if frequencies don't align perfectly (using Nearest Neighbor for performance)
       const tOrig = tData.reduce((prev, curr) => 
        Math.abs(curr.f - f) < Math.abs(prev.f - f) ? curr : prev
      );

      if (tOrig) {
        const highFilter = calculateFilter(f, hpf, to, tType, true);
        const tRaw = complex.fromPolar(tOrig.mag + tg, tOrig.phase + (inv ? 180 : 0));
        tFinal = complex.mul(tRaw, highFilter);
        hasTweeter = true;
      }
    }

    // --- Summation ---
    const total = complex.add(wFinal, tFinal);
    
    return {
      freq: f,
      // If we don't have data, return null so chart doesn't plot 0 lines or weird artifacts
      woofer: hasWoofer ? complex.toMagDb(wFinal) : null,
      tweeter: hasTweeter ? complex.toMagDb(tFinal) : null,
      sum: (hasWoofer && hasTweeter) ? complex.toMagDb(total) : null,
      phase: (hasWoofer && hasTweeter) ? complex.toPhaseDeg(total) : null
    };
  });
};

export const runOptimization = (
  wData: FrequencyPoint[], 
  tData: FrequencyPoint[], 
  minFreq: number
): CrossoverParams => {
  // Optimization Strategy: Monte Carlo Simulation
  // We explore the solution space randomly to find a global minimum for flatness.
  
  let bestParams: CrossoverParams = {
    lpf: 2500, hpf: 2500, 
    wo: 4, to: 4, 
    wType: 'Linkwitz-Riley', tType: 'Linkwitz-Riley', 
    tg: 0, inv: false
  };
  let minError = Infinity;

  const ITERATIONS = 3000;
  const allowedOrders = [2, 4]; // Focus on standard active crossover orders (12dB/24dB)
  const allowedTypes: FilterType[] = ['Butterworth', 'Linkwitz-Riley'];

  for (let i = 0; i < ITERATIONS; i++) {
    // 1. Randomize Frequency (Linked for stability, but we search a range)
    // Range: minFreq to 5500Hz
    const f = Math.floor(minFreq + Math.random() * (5500 - minFreq));
    
    // 2. Randomize Orders
    const wo = allowedOrders[Math.floor(Math.random() * allowedOrders.length)];
    const to = allowedOrders[Math.floor(Math.random() * allowedOrders.length)];

    // 3. Randomize Types
    const wType = allowedTypes[Math.floor(Math.random() * allowedTypes.length)];
    const tType = allowedTypes[Math.floor(Math.random() * allowedTypes.length)];

    // 4. Randomize Gain (-12dB to +3dB is a reasonable tweeter padding range)
    const tg = -12 + Math.random() * 15;

    // 5. Randomize Phase Invert
    const inv = Math.random() > 0.5;

    const testParams: CrossoverParams = {
      lpf: f, hpf: f,
      wo, to,
      wType, tType,
      tg, inv
    };

    // Evaluate
    const result = computeSystemResponse(testParams, wData, tData);
    
    // Target Band: Critical listening range 500Hz - 10000Hz
    const targetBand = result.filter(r => r.freq >= 500 && r.freq <= 10000 && r.sum !== null);
    
    if (targetBand.length > 10) {
      const mags = targetBand.map(r => r.sum as number);
      
      // Calculate variance (flatness)
      const avg = mags.reduce((a, b) => a + b, 0) / mags.length;
      const variance = mags.reduce((a, b) => a + Math.pow(b - avg, 2), 0) / mags.length;
      const stdDev = Math.sqrt(variance);
      
      if (stdDev < minError) {
        minError = stdDev;
        bestParams = testParams;
      }
    }
  }
  
  // Return optimized params, rounding values for UI cleanliness
  return {
    ...bestParams,
    lpf: Math.round(bestParams.lpf / 10) * 10,
    hpf: Math.round(bestParams.hpf / 10) * 10,
    tg: Math.round(bestParams.tg * 2) / 2 // Round to nearest 0.5dB
  };
};

export const generateMockData = (offsetMag: number, phaseSlope: number): FrequencyPoint[] => {
  return Array.from({length: 100}, (_, i) => ({
    f: 20 * Math.pow(1.08, i),
    mag: offsetMag + (Math.random() - 0.5) * 1.5,
    phase: -i * phaseSlope * 0.5
  }));
};