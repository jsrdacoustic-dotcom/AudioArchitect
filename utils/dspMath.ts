// --- DSP 數學運算核心 (Complex Biquad Response) ---

export const calculateBiquadComplex = (freq: number, type: string, f0: number, dbGain: number, Q: number, Fs: number) => {
  if (f0 <= 0 || freq <= 0) return { magDb: 0, phaseDeg: 0 };

  const A = Math.pow(10, dbGain / 40);
  const w0 = 2 * Math.PI * f0 / Fs;
  const alpha = Math.sin(w0) / (2 * Q);
  const cosW0 = Math.cos(w0);

  let b0 = 0, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;

  switch (type) {
    case 'PK': // Peaking EQ
      b0 = 1 + alpha * A;
      b1 = -2 * cosW0;
      b2 = 1 - alpha * A;
      a0 = 1 + alpha / A;
      a1 = -2 * cosW0;
      a2 = 1 - alpha / A;
      break;
    case 'LS': // Low Shelf
      b0 = A * ((A + 1) - (A - 1) * cosW0 + 2 * Math.sqrt(A) * alpha);
      b1 = 2 * A * ((A - 1) - (A + 1) * cosW0);
      b2 = A * ((A + 1) - (A - 1) * cosW0 - 2 * Math.sqrt(A) * alpha);
      a0 = (A + 1) + (A - 1) * cosW0 + 2 * Math.sqrt(A) * alpha;
      a1 = -2 * ((A - 1) + (A + 1) * cosW0);
      a2 = (A + 1) + (A - 1) * cosW0 - 2 * Math.sqrt(A) * alpha;
      break;
    case 'HS': // High Shelf
      b0 = A * ((A + 1) + (A - 1) * cosW0 + 2 * Math.sqrt(A) * alpha);
      b1 = -2 * A * ((A - 1) + (A + 1) * cosW0);
      b2 = A * ((A + 1) + (A - 1) * cosW0 - 2 * Math.sqrt(A) * alpha);
      a0 = (A + 1) - (A - 1) * cosW0 + 2 * Math.sqrt(A) * alpha;
      a1 = 2 * ((A - 1) - (A + 1) * cosW0);
      a2 = (A + 1) - (A - 1) * cosW0 - 2 * Math.sqrt(A) * alpha;
      break;
    default:
      return { magDb: 0, phaseDeg: 0 };
  }

  // Normalize coefficients
  const b0n = b0 / a0;
  const b1n = b1 / a0;
  const b2n = b2 / a0;
  const a1n = a1 / a0;
  const a2n = a2 / a0;

  // Evaluate H(z) at z = e^(jw)
  const w = 2 * Math.PI * freq / Fs;
  const cosW = Math.cos(w);
  const cos2W = Math.cos(2 * w);
  const sinW = Math.sin(w);
  const sin2W = Math.sin(2 * w);

  // Euler's formula: e^(-jx) = cos(x) - j*sin(x)
  // Numerator: b0 + b1*z^-1 + b2*z^-2
  const numR = b0n + b1n * cosW + b2n * cos2W;
  const numI = -(b1n * sinW + b2n * sin2W);

  // Denominator: 1 + a1*z^-1 + a2*z^-2
  const denR = 1 + a1n * cosW + a2n * cos2W;
  const denI = -(a1n * sinW + a2n * sin2W);

  // Magnitude
  const magSquared = (numR * numR + numI * numI) / (denR * denR + denI * denI);
  const magDb = 10 * Math.log10(magSquared);

  // Phase (Argument)
  // Phase = atan2(NumIm, NumRe) - atan2(DenIm, DenRe)
  let phaseRad = Math.atan2(numI, numR) - Math.atan2(denI, denR);
  
  // Simple degree conversion
  let phaseDeg = phaseRad * 180 / Math.PI;

  return { magDb, phaseDeg };
};

// 對數與線性轉換工具
export const toLog = (value: number, min: number, max: number) => {
  const minLog = Math.log(min);
  const maxLog = Math.log(max);
  const scale = (maxLog - minLog) / 100;
  return Math.exp(minLog + scale * value);
};

export const fromLog = (value: number, min: number, max: number) => {
  const minLog = Math.log(min);
  const maxLog = Math.log(max);
  const scale = (maxLog - minLog) / 100;
  return (Math.log(value) - minLog) / scale;
};