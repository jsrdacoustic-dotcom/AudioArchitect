import { ComplexNumber, FilterType } from '../types';

export const complex = {
  add: (a: ComplexNumber, b: ComplexNumber): ComplexNumber => ({ 
    re: a.re + b.re, 
    im: a.im + b.im 
  }),
  
  mul: (a: ComplexNumber, b: ComplexNumber): ComplexNumber => ({
    re: a.re * b.re - a.im * b.im,
    im: a.re * b.im + a.im * b.re
  }),
  
  div: (a: ComplexNumber, b: ComplexNumber): ComplexNumber => {
    const denom = b.re * b.re + b.im * b.im;
    if (denom === 0) return { re: 0, im: 0 };
    return {
      re: (a.re * b.re + a.im * b.im) / denom,
      im: (a.im * b.re - a.re * b.im) / denom
    };
  },

  fromPolar: (magDb: number, phaseDeg: number): ComplexNumber => {
    const mag = Math.pow(10, magDb / 20);
    const phaseRad = (phaseDeg * Math.PI) / 180;
    return { re: mag * Math.cos(phaseRad), im: mag * Math.sin(phaseRad) };
  },
  
  toMagDb: (c: ComplexNumber): number => 
    20 * Math.log10(Math.sqrt(c.re * c.re + c.im * c.im) + 1e-12),
  
  toPhaseDeg: (c: ComplexNumber): number => {
    let p = Math.atan2(c.im, c.re) * 180 / Math.PI;
    // Normalize to -180 to 180 (optional but cleaner)
    return p;
  }
};

// --- Standard Filter Implementation ---

// Helper to get s = j*omega normalized
// omega = f / fc for Low Pass, fc / f for High Pass (transformation)
const getS = (f: number, fc: number, isHighPass: boolean): ComplexNumber => {
  // We compute H(s) directly using s = j(f/fc) usually. 
  // But for HP/LP transforms:
  // LP: s = j * (f/fc)
  // HP: s = 1 / (j * (f/fc)) = -j * (fc/f)
  
  // Actually easier way for consistency:
  // Standard prototype H(s) is Low Pass. 
  // To convert to High Pass, replace s with 1/s.
  
  const ratio = f / fc;
  return { re: 0, im: ratio };
};

// Calculate generic Butterworth / Linkwitz-Riley response
export const calculateFilter = (
  f: number, 
  fc: number, 
  order: number, 
  type: FilterType, 
  isHighPass: boolean
): ComplexNumber => {
  if (fc === 0) return { re: 1, im: 0 }; // Pass through if 0 (though UI prevents this)

  // s = j * w (normalized frequency ratio)
  // For High Pass, we map f -> fc/f in the magnitude calc logic or invert s.
  // Standard approach: Calculate Low Pass H(s) then swap if needed.
  
  let s = { re: 0, im: f / fc };
  if (isHighPass) {
    // Transform s -> 1/s for High Pass
    // 1 / (j*w) = -j / w
    if (f === 0) s = { re: 0, im: -1e9 }; // Singularity at DC for HP
    else s = { re: 0, im: -1 * (fc / f) };
  }

  const one = { re: 1, im: 0 };
  let denom = { re: 1, im: 0 };

  // Note: Linkwitz-Riley is technically defined for even orders (2, 4, 8).
  // LR2 = Two 1st order poles at fc (Q=0.5)
  // LR4 = Two 2nd order Butterworths cascaded (Q=0.707 each) -> Total Q=0.5 at fc
  
  if (order === 1) {
    // 1st Order: 1 / (s + 1)
    denom = complex.add(s, one);
  } else if (order === 2) {
    // 2nd Order: 1 / (s^2 + s/Q + 1)
    const Q = type === 'Linkwitz-Riley' ? 0.5 : 0.7071; // BW=0.707, LR=0.5
    
    const s2 = complex.mul(s, s);
    const s_Q = { re: s.re / Q, im: s.im / Q };
    
    // denom = s^2 + s/Q + 1
    denom = complex.add(complex.add(s2, s_Q), one);

  } else if (order === 3) {
    // 3rd Order (Butterworth only, LR usually even): 1 / ((s+1)(s^2+s+1))
    // If user asks for LR 3rd order (uncommon), we fallback to BW 3rd.
    const s2 = complex.mul(s, s);
    // (s^2 + s + 1)
    const part1 = complex.add(complex.add(s2, s), one);
    // (s + 1)
    const part2 = complex.add(s, one);
    denom = complex.mul(part1, part2);

  } else if (order === 4) {
    if (type === 'Linkwitz-Riley') {
      // LR4 = BW2 * BW2 (Q=0.707 * Q=0.707)
      const Q = 0.7071;
      const s2 = complex.mul(s, s);
      const s_Q = { re: s.re / Q, im: s.im / Q };
      const bw2Denom = complex.add(complex.add(s2, s_Q), one);
      denom = complex.mul(bw2Denom, bw2Denom);
    } else {
      // BW4 = (s^2 + 0.7654s + 1)(s^2 + 1.8478s + 1)
      const s2 = complex.mul(s, s);
      
      const s_Q1 = { re: s.re * 0.7654, im: s.im * 0.7654 };
      const part1 = complex.add(complex.add(s2, s_Q1), one);

      const s_Q2 = { re: s.re * 1.8478, im: s.im * 1.8478 };
      const part2 = complex.add(complex.add(s2, s_Q2), one);
      
      denom = complex.mul(part1, part2);
    }
  }

  // H(s) = 1 / Denom
  return complex.div(one, denom);
};

export const parseFRD = (text: string): { f: number; mag: number; phase: number }[] => {
  const lines = text.split('\n');
  const result: { f: number; mag: number; phase: number }[] = [];
  lines.forEach(line => {
    const parts = line.trim().split(/\s+/);
    if (parts.length >= 2 && !isNaN(parseFloat(parts[0]))) {
      result.push({
        f: parseFloat(parts[0]),
        mag: parseFloat(parts[1]),
        phase: parts[2] ? parseFloat(parts[2]) : 0
      });
    }
  });
  return result;
};