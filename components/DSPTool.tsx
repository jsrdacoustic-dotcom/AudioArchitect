import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Upload, Activity, Sliders, Download, Trash2, Plus, Play, Eye, EyeOff, X, Waves, Settings2, Zap, BarChart3, CheckCircle2, ChevronRight, GripHorizontal } from 'lucide-react';
import { calculateBiquadComplex, toLog, fromLog } from '../utils/dspMath';

interface DSPFilter {
  id: number;
  name: string;
  type: string;
  freq: number;
  gain: number;
  q: number;
  enabled: boolean;
}

interface DSPPoint {
  freq: number;
  mag: number;
  phase: number;
  predicted?: number;
  predictedPhase?: number;
}

export const DSPTool: React.FC = () => {
  const [rawData, setRawData] = useState<DSPPoint[]>([]); 
  const [fileName, setFileName] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  
  // DSP Settings
  const [sampleRate, setSampleRate] = useState(48000);
  const [targetLevel, setTargetLevel] = useState(90);
  const [showIndividualLines, setShowIndividualLines] = useState(false);
  const [showPhase, setShowPhase] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  
  // Auto-EQ Settings
  const [filters, setFilters] = useState<DSPFilter[]>([]); 
  const [maxAutoFilters, setMaxAutoFilters] = useState(20);
  const [autoMaxGain, setAutoMaxGain] = useState(18);
  const [autoMaxCut, setAutoMaxCut] = useState(-30);
  const [eqRangeMin, setEqRangeMin] = useState(20);
  const [eqRangeMax, setEqRangeMax] = useState(20000);
  const [autoTolerance, setAutoTolerance] = useState(0.2);
  const [isCalculating, setIsCalculating] = useState(false);
  const [calcProgress, setCalcProgress] = useState(0);
  
  // Strict Mode Setting
  const [strictMode, setStrictMode] = useState(true); 

  const [hoverData, setHoverData] = useState<DSPPoint | null>(null);

  // Legend Drag State
  const [legendPos, setLegendPos] = useState({ x: 0, y: 0 });
  const [isDraggingLegend, setIsDraggingLegend] = useState(false);
  const legendDragStartRef = useRef({ x: 0, y: 0 });

  // --- 檔案處理 ---
  
  const processFile = (file: File) => {
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (!text) return;
      
      const lines = text.split(/\r?\n/);
      const parsedData: DSPPoint[] = [];
      lines.forEach(line => {
        line = line.trim();
        if (!line || line.startsWith('*') || line.startsWith('#') || isNaN(parseFloat(line[0]))) return;
        const parts = line.split(/[\s,]+/).filter(p => p !== "");
        if (parts.length >= 2) {
          const freq = parseFloat(parts[0]);
          const mag = parseFloat(parts[1]);
          let phase = 0;
          if (parts.length > 2) {
             phase = parseFloat(parts[2]);
          }
          if (freq > 0) parsedData.push({ freq, mag, phase });
        }
      });
      parsedData.sort((a, b) => a.freq - b.freq);
      setRawData(parsedData);
      if (parsedData.length > 0) {
        // Calculate average magnitude roughly around 1kHz to 4kHz as default target
        const midBand = parsedData.filter(d => d.freq >= 1000 && d.freq <= 4000);
        const refData = midBand.length > 0 ? midBand : parsedData;
        const avgMag = refData.reduce((acc, curr) => acc + curr.mag, 0) / refData.length;
        setTargetLevel(parseFloat(avgMag.toFixed(1)));
      }
    };
    reader.readAsText(file);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      processFile(e.target.files[0]);
    }
  };

  // --- Legend Drag Handlers ---
  const handleLegendMouseDown = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDraggingLegend(true);
      legendDragStartRef.current = {
          x: e.clientX - legendPos.x,
          y: e.clientY - legendPos.y
      };
  };

  useEffect(() => {
      const handleMouseMove = (e: MouseEvent) => {
          if (!isDraggingLegend) return;
          const newX = e.clientX - legendDragStartRef.current.x;
          const newY = e.clientY - legendDragStartRef.current.y;
          setLegendPos({ x: newX, y: newY });
      };

      const handleMouseUp = () => {
          setIsDraggingLegend(false);
      };

      if (isDraggingLegend) {
          window.addEventListener('mousemove', handleMouseMove);
          window.addEventListener('mouseup', handleMouseUp);
      }
      return () => {
          window.removeEventListener('mousemove', handleMouseMove);
          window.removeEventListener('mouseup', handleMouseUp);
      };
  }, [isDraggingLegend]);

  // --- 計算邏輯 (Mag + Phase) ---

  const processedData = useMemo(() => {
    if (rawData.length === 0) return [];
    const activeFilters = filters.filter(f => f.enabled);

    return rawData.map(p => {
      let eqMagCorrection = 0;
      let eqPhaseCorrection = 0;

      activeFilters.forEach(f => {
        const resp = calculateBiquadComplex(p.freq, f.type, f.freq, f.gain, f.q, sampleRate);
        eqMagCorrection += resp.magDb;
        eqPhaseCorrection += resp.phaseDeg;
      });
      
      let totalPhase = p.phase + eqPhaseCorrection;
      // Normalize to -180...180 range
      while (totalPhase > 180) totalPhase -= 360;
      while (totalPhase <= -180) totalPhase += 360;

      return {
        ...p,
        predicted: p.mag + eqMagCorrection,
        predictedPhase: totalPhase
      };
    });
  }, [rawData, filters, sampleRate]);

  // --- Auto-EQ 演算法 V6 (Global Iterative Optimization) ---
  
  const runAutoEQ = useCallback(() => {
    if (rawData.length === 0) return;
    setIsCalculating(true);

    setTimeout(() => {
        let currentFilters: DSPFilter[] = [];
        
        let residualData = rawData.map(p => ({ 
            f: p.freq, 
            error: p.mag - targetLevel
        }));

        const qCandidates = [
            0.1, 0.25, 0.5, 0.707, 1.0, 1.414, 2.0, 2.5, 3.0, 4.0, 
            5.0, 6.0, 7.5, 9.0, 11.0, 14.0, 18.0
        ];
        
        const candidateTypes = ['PK', 'LS', 'HS'];
        const validIndices = residualData.map((d, i) => (d.f >= eqRangeMin && d.f <= eqRangeMax) ? i : -1).filter(i => i !== -1);

        for (let i = 0; i < maxAutoFilters; i++) {
            let maxErrorVal = 0;
            let peakFreq = 0;
            
            for (const idx of validIndices) {
                const err = residualData[idx].error;
                
                if (Math.abs(err) > Math.abs(maxErrorVal)) {
                    maxErrorVal = err;
                    peakFreq = residualData[idx].f;
                }
            }

            if (Math.abs(maxErrorVal) < autoTolerance || peakFreq === 0) break;

            let baseIdealGain = -maxErrorVal;
            if (baseIdealGain > autoMaxGain) baseIdealGain = autoMaxGain;
            if (baseIdealGain < autoMaxCut) baseIdealGain = autoMaxCut;

            if (Math.abs(baseIdealGain) < 0.1) break;

            let bestFilterParams = {
                type: 'PK',
                freq: peakFreq,
                gain: baseIdealGain,
                q: 1.414,
                bestFitness: -Infinity
            };

            const freqCandidates = [
                peakFreq * 0.9, peakFreq * 0.95, peakFreq * 0.98, peakFreq, peakFreq * 1.02, peakFreq * 1.05, peakFreq * 1.1
            ];
            
            const gainStep = baseIdealGain > 0 ? 0.5 : -0.5;
            const gainCandidates = [];
            for (let g = gainStep; Math.abs(g) <= Math.abs(baseIdealGain); g += gainStep) {
                if (g <= autoMaxGain && g >= autoMaxCut) gainCandidates.push(g);
            }
            if (gainCandidates.length === 0 || gainCandidates[gainCandidates.length - 1] !== baseIdealGain) {
                gainCandidates.push(baseIdealGain);
            }

            for (const type of candidateTypes) {
                if (type === 'HS' && peakFreq < 800) continue; 
                if (type === 'LS' && peakFreq > 1200) continue;

                for (const fTest of freqCandidates) {
                    if (fTest < eqRangeMin || fTest > eqRangeMax) continue;

                    for (const clampedGain of gainCandidates) {
                        for (const qTest of qCandidates) {
                            if (type === 'PK' && strictMode && qTest < 0.5) continue; 

                            let newSSE = 0;
                            
                            for (const idx of validIndices) {
                                const p = residualData[idx];
                                const resp = calculateBiquadComplex(p.f, type, fTest, clampedGain, qTest, sampleRate);
                                const newError = p.error + resp.magDb;
                                newSSE += newError * newError;
                            }

                            const fitness = -newSSE;

                            if (fitness > bestFilterParams.bestFitness) {
                                bestFilterParams = {
                                    type,
                                    freq: fTest,
                                    gain: clampedGain,
                                    q: qTest,
                                    bestFitness: fitness
                                };
                            }
                        }
                    }
                }
            }

            let currentSSE = 0;
            for (const idx of validIndices) {
                currentSSE += residualData[idx].error * residualData[idx].error;
            }
            if (bestFilterParams.bestFitness < -currentSSE) {
                break;
            }

            const newFilter: DSPFilter = {
                id: Date.now() + i,
                name: `EQ ${i + 1}`,
                type: bestFilterParams.type,
                freq: parseFloat(bestFilterParams.freq.toFixed(1)),
                gain: parseFloat(bestFilterParams.gain.toFixed(2)),
                q: parseFloat(bestFilterParams.q.toFixed(2)),
                enabled: true
            };
            
            currentFilters.push(newFilter);
            
            for (let idx = 0; idx < residualData.length; idx++) {
                const resp = calculateBiquadComplex(residualData[idx].f, newFilter.type, newFilter.freq, newFilter.gain, newFilter.q, sampleRate);
                residualData[idx].error += resp.magDb;
            }
        }
        
        // --- 2. Iterative Backfitting (Global Refinement) ---
        const refitPasses = 4;

        for(let pass = 0; pass < refitPasses; pass++) {
            for(let i=0; i<currentFilters.length; i++) {
                const targetFilter = currentFilters[i];
                
                let tempResidual = rawData.map(p => ({
                    f: p.freq,
                    error: p.mag - targetLevel
                }));
                
                for(let j=0; j<currentFilters.length; j++) {
                    if (i === j) continue;
                    const f = currentFilters[j];
                    for(const idx of validIndices) {
                        const mag = calculateBiquadComplex(tempResidual[idx].f, f.type, f.freq, f.gain, f.q, sampleRate).magDb;
                        tempResidual[idx].error += mag;
                    }
                }
                
                let currentGlobalSSE = 0;
                let maxLocError = 0;
                let peakLocFreq = targetFilter.freq;

                for (const idx of validIndices) {
                    const err = tempResidual[idx].error;
                    currentGlobalSSE += err * err;
                    if (Math.abs(err) > Math.abs(maxLocError)) {
                        maxLocError = err;
                        peakLocFreq = tempResidual[idx].f;
                    }
                }
                
                const baseFreq = targetFilter.freq;
                const freqOpts = [
                    baseFreq * 0.9, baseFreq * 0.95, baseFreq, baseFreq * 1.05, baseFreq * 1.1, peakLocFreq
                ];
                
                let baseIdealGain = -maxLocError; 
                if (baseIdealGain > autoMaxGain) baseIdealGain = autoMaxGain;
                if (baseIdealGain < autoMaxCut) baseIdealGain = autoMaxCut;

                const gainOpts = [
                    targetFilter.gain * 0.8, targetFilter.gain, targetFilter.gain * 1.2, baseIdealGain, 0
                ];

                let bestRefit = { ...targetFilter, bestFitness: -(currentGlobalSSE) };
                
                for (const fTest of freqOpts) {
                    if (fTest < eqRangeMin || fTest > eqRangeMax) continue;
                    for (const gTest of gainOpts) {
                        let clampedGain = gTest;
                        if (clampedGain > autoMaxGain) clampedGain = autoMaxGain;
                        if (clampedGain < autoMaxCut) clampedGain = autoMaxCut;
                        
                        const qOpts = [targetFilter.q * 0.5, targetFilter.q * 0.8, targetFilter.q, targetFilter.q * 1.2, targetFilter.q * 1.5];
                        for (const qAdd of [-0.5, 0.5, 1.0]) qOpts.push(targetFilter.q + qAdd);
                        
                        for (const qTest of qOpts) {
                            if (qTest < 0.1 || qTest > 20) continue;
                            if (targetFilter.type === 'PK' && strictMode && qTest < 0.5) continue;
                            
                            let newSSE = 0;
                            for (const idx of validIndices) {
                                const p = tempResidual[idx];
                                const resp = calculateBiquadComplex(p.f, targetFilter.type, fTest, clampedGain, qTest, sampleRate);
                                
                                const newError = p.error + resp.magDb;
                                newSSE += newError * newError;
                            }
                            
                            const fitness = -newSSE;
                            if (fitness > bestRefit.bestFitness) {
                                bestRefit = {
                                    ...targetFilter,
                                    freq: fTest,
                                    gain: clampedGain,
                                    q: qTest,
                                    bestFitness: fitness
                                };
                            }
                        }
                    }
                }
                
                if (bestRefit.bestFitness > -(currentGlobalSSE)) {
                    targetFilter.freq = parseFloat(bestRefit.freq.toFixed(1));
                    targetFilter.gain = parseFloat(bestRefit.gain.toFixed(2));
                    targetFilter.q = parseFloat(bestRefit.q.toFixed(2));
                } else if (Math.abs(bestRefit.gain) < 0.1) {
                    targetFilter.gain = 0;
                }
            }
        }

        currentFilters = currentFilters.filter(f => Math.abs(f.gain) > 0.1);
        
        currentFilters.forEach((f, idx) => {
            f.name = `EQ ${idx + 1}`;
        });

        setFilters(currentFilters);
        setIsCalculating(false);
    }, 50);
  }, [rawData, targetLevel, eqRangeMin, eqRangeMax, maxAutoFilters, autoMaxGain, autoMaxCut, strictMode, autoTolerance, sampleRate]);

  const addFilter = () => {
    setFilters([...filters, {
      id: Date.now(),
      name: `Band ${filters.length + 1}`,
      type: 'PK',
      freq: 1000,
      gain: 0,
      q: 1.41,
      enabled: true
    }]);
  };

  const updateFilter = (id: number, field: keyof DSPFilter, value: any) => {
    setFilters(filters.map(f => f.id === id ? { ...f, [field]: value } : f));
  };

  const removeFilter = (id: number) => {
    setFilters(filters.filter(f => f.id !== id));
  };

  const exportEQ = () => {
    let content = `Reference Level: ${targetLevel} dB\nSample Rate: ${sampleRate} Hz\nGenerated by AudioDSP Tool Pro\n\n`;
    content += `Name           | Type | Freq (Hz) | Gain (dB) | Q-Factor\n`;
    content += `--------------------------------------------------------\n`;
    filters.forEach((f) => {
      if(f.enabled) {
        content += `${f.name.padEnd(14)} | ${f.type.padEnd(4)} | ${f.freq.toString().padEnd(9)} | ${f.gain.toString().padEnd(9)} | ${f.q}\n`;
      }
    });
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eq_settings.txt';
    a.click();
  };

  // --- SVG Chart Engine ---
  const Chart = () => {
    const svgRef = useRef<SVGSVGElement>(null);
    const [dims, setDims] = useState({ w: 800, h: 400 });
    const [isDraggingTarget, setIsDraggingTarget] = useState(false);

    useEffect(() => {
      if (svgRef.current) {
        setDims({ w: svgRef.current.clientWidth, h: svgRef.current.clientHeight });
        
        // Initial position for legend (Top Right)
        if (legendPos.x === 0 && legendPos.y === 0) {
            setLegendPos({ x: svgRef.current.clientWidth - 180, y: 20 });
        }
      }
      const handleResize = () => {
        if (svgRef.current) setDims({ w: svgRef.current.clientWidth, h: svgRef.current.clientHeight });
      };
      window.addEventListener('resize', handleResize);
      return () => window.removeEventListener('resize', handleResize);
    }, []);

    const margin = { top: 20, right: 50, bottom: 30, left: 40 };
    const chartW = dims.w - margin.left - margin.right;
    const chartH = dims.h - margin.top - margin.bottom;
    const minFreq = 20;
    const maxFreq = 20000;
    
    let minDb = -20;
    let maxDb = 20;
    
    if (processedData.length > 0) {
      const allMags = processedData.flatMap(d => [d.mag, d.predicted || -100, targetLevel]);
      const dataMin = Math.min(...allMags);
      const dataMax = Math.max(...allMags);
      minDb = Math.floor(dataMin / 5) * 5 - 10;
      maxDb = Math.ceil(dataMax / 5) * 5 + 10;
    }

    const xToPix = (f: number) => {
      const logF = Math.log10(f);
      const logMin = Math.log10(minFreq);
      const logMax = Math.log10(maxFreq);
      return ((logF - logMin) / (logMax - logMin)) * chartW;
    };
    const yToPix = (db: number) => chartH - ((db - minDb) / (maxDb - minDb)) * chartH;
    const phaseToPix = (deg: number) => chartH - ((deg + 180) / 360) * chartH;

    const handleGlobalMouseMove = useCallback((e: MouseEvent) => {
        if (!isDraggingTarget || !svgRef.current) return;
        const rect = svgRef.current.getBoundingClientRect();
        let y = e.clientY - rect.top - margin.top;
        y = Math.max(0, Math.min(y, chartH));
        const newDb = (1 - y / chartH) * (maxDb - minDb) + minDb;
        setTargetLevel(parseFloat(newDb.toFixed(2))); 
    }, [isDraggingTarget, chartH, maxDb, minDb, margin]);

    const handleGlobalMouseUp = useCallback(() => {
        setIsDraggingTarget(false);
    }, []);

    useEffect(() => {
        if (isDraggingTarget) {
            window.addEventListener('mousemove', handleGlobalMouseMove);
            window.addEventListener('mouseup', handleGlobalMouseUp);
        }
        return () => {
            window.removeEventListener('mousemove', handleGlobalMouseMove);
            window.removeEventListener('mouseup', handleGlobalMouseUp);
        }
    }, [isDraggingTarget, handleGlobalMouseMove, handleGlobalMouseUp]);

    const handleMouseDownTarget = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDraggingTarget(true);
    };

    if (processedData.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full bg-white rounded-lg border-2 border-dashed border-slate-300 text-slate-400 relative">
          <input type="file" accept=".txt,.frd" onChange={(e) => e.target.files?.[0] && processFile(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
          <div className="p-4 bg-slate-50 shadow-sm border-2 border-slate-200 rounded-full mb-4">
             <Upload size={40} className="text-slate-500" />
          </div>
          <p className="font-bold text-slate-700 text-lg">Drop Measurement File</p>
          <p className="text-sm text-slate-500 mt-2 font-medium">.txt or .frd format</p>
        </div>
      );
    }

    const generatePath = (dataKey: 'mag' | 'predicted' | 'predictedPhase', isPhase = false) => {
      let path = "";
      let started = false;
      processedData.forEach((p) => {
        if (p.freq < minFreq || p.freq > maxFreq) return;
        const x = xToPix(p.freq);
        const val = p[dataKey];
        if (val === undefined) return;
        const y = isPhase ? phaseToPix(val) : yToPix(val);
        
        if (isNaN(y)) return;
        if (!started) { path += `M ${x},${y} `; started = true; } 
        else { path += `L ${x},${y} `; }
      });
      return path;
    };

    const generateIndividualFilterPath = (filter: DSPFilter) => {
      let path = "";
      let started = false;
      processedData.forEach((p) => {
        if (p.freq < minFreq || p.freq > maxFreq) return;
        const resp = calculateBiquadComplex(p.freq, filter.type, filter.freq, filter.gain, filter.q, sampleRate);
        const x = xToPix(p.freq);
        const y = yToPix(targetLevel + resp.magDb);
        if (isNaN(y)) return;
        if (!started) { path += `M ${x},${y} `; started = true; } 
        else { path += `L ${x},${y} `; }
      });
      return path;
    };

    const rangeStartX = xToPix(eqRangeMin);
    const rangeEndX = xToPix(eqRangeMax);
    const freqLabels = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
    const dbLabels = [];
    for (let db = minDb; db <= maxDb; db += 10) dbLabels.push(db);

    const handleChartHover = (e: React.MouseEvent) => {
      if (isDraggingTarget || !svgRef.current) return;
      const rect = svgRef.current.getBoundingClientRect();
      const x = e.clientX - rect.left - margin.left;
      const logMin = Math.log10(minFreq);
      const logMax = Math.log10(maxFreq);
      const logF = (x / chartW) * (logMax - logMin) + logMin;
      const freq = Math.pow(10, logF);
      
      if (!processedData.length || isNaN(freq)) return;

      const nearest = processedData.reduce((prev, curr) => 
        Math.abs(curr.freq - freq) < Math.abs(prev.freq - freq) ? curr : prev
      );
      setHoverData(nearest);
    };

    return (
      <div className={`relative h-full w-full bg-white rounded-lg border-2 border-slate-900 overflow-hidden shadow-inner ${isDraggingTarget ? 'cursor-row-resize' : 'cursor-crosshair'}`}>
        <svg 
          ref={svgRef}
          width="100%" height="100%" 
          onMouseMove={handleChartHover}
          onMouseLeave={() => setHoverData(null)}
        >
          <g transform={`translate(${margin.left},${margin.top})`}>
            {/* Grids - Darker and more visible */}
            {freqLabels.map(f => (
              <g key={`grid-x-${f}`}>
                <line x1={xToPix(f)} y1={0} x2={xToPix(f)} y2={chartH} stroke="#000000" strokeOpacity={0.2} strokeWidth={1} strokeDasharray="2,2" />
                <text x={xToPix(f)} y={chartH + 15} fill="#000000" fontSize="9" fontWeight="bold" textAnchor="middle">{f < 1000 ? f : f/1000 + 'k'}</text>
              </g>
            ))}
            {dbLabels.map(db => (
              <g key={`grid-y-${db}`}>
                <line x1={0} y1={yToPix(db)} x2={chartW} y2={yToPix(db)} stroke="#000000" strokeOpacity={0.2} strokeWidth={1} strokeDasharray="2,2" />
                <text x={-10} y={yToPix(db) + 4} fill="#000000" fontSize="9" fontWeight="bold" textAnchor="end">{db}</text>
              </g>
            ))}
            
            {showPhase && [-180, -90, 0, 90, 180].map(deg => (
               <text key={`ph-${deg}`} x={chartW + 10} y={phaseToPix(deg) + 4} fill="#8b5cf6" fontSize="9" fontWeight="bold" textAnchor="start">{deg}°</text>
            ))}

            {/* Range Highlight */}
            <rect x={rangeStartX} y={0} width={Math.max(0, rangeEndX - rangeStartX)} height={chartH} fill="#3b82f6" opacity="0.05" />
            <line x1={rangeStartX} y1={0} x2={rangeStartX} y2={chartH} stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="4,2" opacity="0.4" />
            <line x1={rangeEndX} y1={0} x2={rangeEndX} y2={chartH} stroke="#3b82f6" strokeWidth={1.5} strokeDasharray="4,2" opacity="0.4" />
            
            {/* Target Line */}
            <g onMouseDown={handleMouseDownTarget} className="cursor-row-resize group">
                <rect x={0} y={yToPix(targetLevel) - 20} width={chartW} height={40} fill="transparent" />
                <line x1={0} y1={yToPix(targetLevel)} x2={chartW} y2={yToPix(targetLevel)} stroke="#10b981" strokeWidth={isDraggingTarget ? 2 : 1.5} strokeDasharray="5,5" opacity="1" className="transition-all" />
                <line x1={0} y1={yToPix(targetLevel)} x2={chartW} y2={yToPix(targetLevel)} stroke="#10b981" strokeWidth={4} opacity="0" className="group-hover:opacity-20 transition-opacity" />
            </g>
            
            {showIndividualLines && filters.map(f => f.enabled && (
              <path key={`ind-path-${f.id}`} d={generateIndividualFilterPath(f)} fill="none" stroke="#94a3b8" strokeWidth="1.5" opacity="0.8" />
            ))}
            
            {/* Main Curves */}
            <path d={generatePath('mag')} fill="none" stroke="#3b82f6" strokeWidth="2" opacity="0.4" pointerEvents="none" />
            
            {showPhase && (
               <path d={generatePath('predictedPhase', true)} fill="none" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="3,3" opacity="0.8" pointerEvents="none" />
            )}

            {/* Predicted - Amber 600 for better visibility on white */}
            <path d={generatePath('predicted')} fill="none" stroke="#d97706" strokeWidth={2.5} pointerEvents="none" />
            
            {hoverData && !isDraggingTarget && (
              <g pointerEvents="none">
                <line x1={xToPix(hoverData.freq)} y1={0} x2={xToPix(hoverData.freq)} y2={chartH} stroke="#64748b" strokeWidth="2" opacity="0.6" />
                <circle cx={xToPix(hoverData.freq)} cy={yToPix(hoverData.predicted!)} r="5" fill="#d97706" stroke="#fff" strokeWidth="2" />
                {showPhase && <circle cx={xToPix(hoverData.freq)} cy={phaseToPix(hoverData.predictedPhase!)} r="4" fill="#8b5cf6" stroke="#fff" strokeWidth="2" />}
              </g>
            )}
          </g>
        </svg>

        {/* Draggable Legend */}
        {showLegend && (
          <div 
            onMouseDown={handleLegendMouseDown}
            className="absolute z-30 bg-white/95 rounded-lg border-2 border-slate-900 text-xs text-slate-800 shadow-lg flex flex-col backdrop-blur-md cursor-grab active:cursor-grabbing min-w-[200px]"
            style={{ left: legendPos.x, top: legendPos.y }}
          >
               <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-200 bg-slate-50/50 rounded-t-lg select-none">
                  <span className="font-bold text-slate-700 text-xs">Legend</span>
                  <div className="flex items-center gap-1">
                    <GripHorizontal size={12} className="text-slate-400" />
                    <button 
                      onClick={(e) => { e.stopPropagation(); setShowLegend(false); }}
                      className="text-slate-400 hover:text-slate-900 p-0.5 rounded hover:bg-slate-200"
                      title="Hide Legend"
                    >
                      <X size={12} />
                    </button>
                  </div>
               </div>
               
               <div className="p-3 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2"><div className="w-3 h-0.5 bg-blue-500 opacity-50"></div>Raw Measurement</div>
                  <div className="flex items-center gap-2"><div className="w-3 h-0.5 bg-green-500 border-dashed border-t"></div>Target ({targetLevel.toFixed(2)}dB)</div>
                  <div className="flex items-center gap-2"><div className="w-3 h-0.5 bg-amber-600"></div>Predicted Result</div>
                  {showPhase && <div className="flex items-center gap-2 text-purple-600"><div className="w-3 h-0.5 bg-purple-500 border-dashed border-t"></div>Phase (Deg)</div>}
               </div>
          </div>
        )}

        {hoverData && !isDraggingTarget && (
          <div className="absolute bottom-3 left-14 bg-white/95 p-3 rounded-lg border-2 border-slate-900 shadow-xl pointer-events-none text-xs z-10 flex gap-6 text-slate-900 backdrop-blur-md">
            <div className="flex flex-col"><span className="text-xs text-slate-600 font-bold">Frequency</span> <span className="font-mono text-blue-700 font-bold">{Math.round(hoverData.freq)} Hz</span></div>
            <div className="flex flex-col"><span className="text-xs text-slate-600 font-bold">Magnitude</span> <span className="font-mono text-amber-700 font-bold">{hoverData.predicted?.toFixed(2)} dB</span></div>
            {showPhase && <div className="flex flex-col"><span className="text-xs text-slate-600 font-bold">Phase</span> <span className="font-mono text-purple-700 font-bold">{hoverData.predictedPhase?.toFixed(1)}°</span></div>}
          </div>
        )}
      </div>
    );
  };

  // Helper to color code rack - darker borders
  const getBandColor = (freq: number) => {
      if (freq < 200) return 'border-blue-700'; // Bass
      if (freq < 2000) return 'border-green-700'; // Mids
      return 'border-orange-700'; // Highs
  };

  const getFilterTypeColor = (type: string) => {
      if (type === 'PK') return 'bg-blue-100 text-blue-900 border-blue-500';
      if (type === 'LS') return 'bg-yellow-100 text-yellow-900 border-yellow-500';
      if (type === 'HS') return 'bg-purple-100 text-purple-900 border-purple-500';
      return 'bg-slate-100 border-slate-400';
  };

  return (
    <div 
      className={`h-full flex flex-col bg-slate-50 text-slate-800 transition-all relative ${isDragging ? 'ring-4 ring-inset ring-blue-500/50 bg-slate-100/50' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragging(false);
          }
      }}
      onDrop={onDrop}
    >
      <div className="flex-1 flex flex-col gap-4 p-4 min-h-0">
        
        {/* Header Bar */}
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-white p-4 rounded-xl border-2 border-slate-900 shadow-sm shrink-0">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Zap className="text-amber-500" size={24} fill="currentColor" />
              DSP Auto-EQ <span className="text-xs bg-slate-100 text-slate-900 px-2 py-0.5 rounded-full border-2 border-slate-900">Block B</span>
            </h1>
            <p className="text-slate-500 text-xs mt-1 font-medium">
              {fileName ? `Loaded: ${fileName} (${rawData.length} pts)` : "No measurement loaded. Drag & drop file."}
            </p>
          </div>
          
          <div className="flex flex-wrap gap-3 items-center">
             
             {/* Sample Rate Selector */}
             <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border-2 border-slate-900" title="System Sample Rate (Affects high frequency EQ shape)">
               <span className="text-xs font-bold text-slate-900">Fs</span>
               <select 
                  value={sampleRate} 
                  onChange={(e) => setSampleRate(Number(e.target.value))}
                  className="bg-transparent text-xs text-blue-900 font-bold outline-none border-none cursor-pointer hover:text-blue-700"
               >
                 <option value={44100}>44.1 kHz</option>
                 <option value={48000}>48 kHz</option>
                 <option value={88200}>88.2 kHz</option>
                 <option value={96000}>96 kHz</option>
                 <option value={192000}>192 kHz</option>
               </select>
             </div>

             <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg border-2 border-slate-900">
               <span className="text-xs font-bold text-slate-900">Target</span>
               <input 
                 type="number" step="0.1" value={targetLevel} 
                 onChange={(e) => setTargetLevel(Number(e.target.value))}
                 className="w-16 bg-transparent text-center font-mono text-green-900 font-bold outline-none border-b-2 border-slate-600 focus:border-green-800"
               />
               <span className="text-xs font-bold text-slate-900">dB</span>
             </div>

             <div className="h-8 w-0.5 bg-slate-900 mx-1"></div>

             <div className="flex bg-slate-50 rounded-lg border-2 border-slate-900 p-1">
               <button 
                 onClick={() => setShowLegend(!showLegend)}
                 className={`flex items-center gap-1.5 px-3 py-1 rounded transition-all text-xs font-bold tracking-wide border-2 ${showLegend ? 'bg-indigo-50 text-indigo-900 shadow-sm border-indigo-700' : 'text-slate-500 border-transparent hover:text-slate-800'}`}
                 title="Toggle Legend"
               >
                 {showLegend ? <Eye size={12} className="text-indigo-600" /> : <EyeOff size={12} />} Legend
               </button>
               <button 
                 onClick={() => setShowIndividualLines(!showIndividualLines)}
                 className={`flex items-center gap-1.5 px-3 py-1 rounded transition-all text-xs font-bold tracking-wide border-2 ${showIndividualLines ? 'bg-white text-slate-900 shadow-sm border-slate-900' : 'text-slate-500 border-transparent hover:text-slate-800'}`}
               >
                 <Eye size={12} /> Shapes
               </button>
               <button 
                 onClick={() => setShowPhase(!showPhase)}
                 className={`flex items-center gap-1.5 px-3 py-1 rounded transition-all text-xs font-bold tracking-wide border-2 ${showPhase ? 'bg-purple-100 text-purple-900 shadow-sm border-purple-800' : 'text-slate-500 border-transparent hover:text-slate-800'}`}
               >
                 <Waves size={12} /> Phase
               </button>
             </div>

             <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg cursor-pointer transition shadow-lg shadow-blue-900/10 active:scale-95 border-2 border-blue-800">
               <Upload size={14} />
               <span>Load .FRD</span>
               <input type="file" accept=".txt,.frd" onChange={handleFileUpload} className="hidden" />
             </label>

             <button 
                onClick={exportEQ} 
                disabled={filters.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 border-2 border-slate-900 text-white text-xs font-bold rounded-lg transition disabled:opacity-50 active:scale-95"
              >
               <Download size={14} />
               <span>Export</span>
             </button>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="flex-1 flex flex-col lg:flex-row gap-4 min-h-0">
            
          {/* LEFT: Chart & Control */}
          <div className="flex-[3] flex flex-col gap-4 min-h-0 min-w-0">
             <div className="flex-1 min-h-0 bg-white rounded-xl border-2 border-slate-900 p-1 shadow-sm relative">
               <Chart />
             </div>
             
             {/* Bottom Channel Rack */}
             <div className="h-64 shrink-0 bg-white rounded-xl border-2 border-slate-900 flex flex-col min-h-0 overflow-hidden shadow-lg">
                <div className="px-4 py-3 border-b-2 border-slate-900 bg-white flex justify-between items-center shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-1.5 bg-slate-100 rounded text-slate-800 border border-slate-400"><Settings2 size={16}/></div>
                        <h3 className="text-slate-900 text-sm font-bold tracking-tight">Channel Rack</h3>
                        <span className="text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border-2 border-slate-900">{filters.length} / {maxAutoFilters} Bands</span>
                    </div>
                    <button onClick={addFilter} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-600 hover:bg-green-500 text-white text-xs font-bold rounded transition shadow-lg shadow-green-900/10 border-2 border-green-800">
                    <Plus size={14} /> Add Filter
                    </button>
                </div>
                
                <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 bg-slate-50 w-full custom-scrollbar">
                    <div className="flex gap-3 h-full">
                        {filters.length === 0 ? (
                            <div className="w-full flex flex-col items-center justify-center text-slate-400 opacity-60">
                                <BarChart3 size={48} className="mb-3" strokeWidth={1} />
                                <p className="font-medium">No filters active</p>
                                <p className="text-xs mt-1">Run Auto-EQ or add manually</p>
                            </div>
                        ) : (
                            filters.map((f) => (
                                <div key={f.id} className={`min-w-[10rem] max-w-[14rem] flex-1 shrink-0 flex flex-col bg-white border-t-4 ${getBandColor(f.freq)} rounded-b-lg shadow-sm border-x-2 border-b-2 border-slate-900 relative group transition-all hover:shadow-md`}>
                                    
                                    {/* Header */}
                                    <div className="p-2 border-b-2 border-slate-200 flex items-center justify-between bg-white rounded-t">
                                        <div className="flex items-center gap-2">
                                            <div className="relative">
                                                <input 
                                                    type="checkbox" 
                                                    checked={f.enabled} 
                                                    onChange={(e) => updateFilter(f.id, 'enabled', e.target.checked)}
                                                    className="peer appearance-none w-3.5 h-3.5 border-2 border-slate-500 rounded bg-slate-50 checked:bg-green-600 checked:border-green-600 cursor-pointer"
                                                />
                                                <CheckCircle2 size={10} className="absolute top-0.5 left-0.5 text-white opacity-0 peer-checked:opacity-100 pointer-events-none"/>
                                            </div>
                                            <span className="text-xs font-bold text-slate-500">#{filters.indexOf(f) + 1}</span>
                                            
                                            {/* Filter Type Badge */}
                                            <span className={`text-xs px-1.5 border rounded font-bold ${getFilterTypeColor(f.type)}`}>
                                                {f.type}
                                            </span>
                                        </div>
                                        <button onClick={() => removeFilter(f.id)} className="text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Trash2 size={12} />
                                        </button>
                                    </div>

                                    {/* Main Controls */}
                                    <div className="flex-1 p-3 flex flex-col gap-2.5 text-xs">
                                        {/* Freq */}
                                        <div className="space-y-0.5">
                                            <div className="flex justify-between font-bold text-slate-700">
                                                <span>Freq</span>
                                                <input 
                                                    type="number" 
                                                    value={f.freq}
                                                    onChange={(e) => updateFilter(f.id, 'freq', parseFloat(e.target.value))}
                                                    className="w-16 bg-transparent text-right text-blue-900 outline-none border-b-2 border-slate-300 hover:border-blue-600 focus:border-blue-800 font-bold"
                                                />
                                            </div>
                                            <input 
                                                type="range" min="0" max="100" step="0.01"
                                                value={fromLog(f.freq, 20, 20000)}
                                                onChange={(e) => updateFilter(f.id, 'freq', parseFloat(toLog(parseFloat(e.target.value), 20, 20000).toFixed(2)))}
                                                className="w-full h-1 bg-slate-300 rounded-full appearance-none cursor-pointer accent-blue-800"
                                            />
                                        </div>

                                        {/* Gain */}
                                        <div className="space-y-0.5">
                                            <div className="flex justify-between font-bold text-slate-700">
                                                <span>Gain</span>
                                                <input 
                                                    type="number" step="0.1"
                                                    value={f.gain}
                                                    onChange={(e) => updateFilter(f.id, 'gain', parseFloat(e.target.value))}
                                                    className={`w-16 bg-transparent text-right outline-none border-b-2 border-slate-300 hover:border-slate-500 focus:border-slate-800 font-bold ${f.gain > 0 ? 'text-green-800' : f.gain < 0 ? 'text-red-800' : 'text-slate-600'}`}
                                                />
                                            </div>
                                            <input 
                                                type="range" min="-18" max="18" step="0.05"
                                                value={f.gain}
                                                onChange={(e) => updateFilter(f.id, 'gain', parseFloat(e.target.value))}
                                                className={`w-full h-1 bg-slate-300 rounded-full appearance-none cursor-pointer ${f.gain > 0 ? 'accent-green-700' : 'accent-red-700'}`}
                                            />
                                        </div>

                                        {/* Q */}
                                        <div className="space-y-0.5">
                                            <div className="flex justify-between font-bold text-slate-700">
                                                <span>Q</span>
                                                <input 
                                                    type="number" step="0.01"
                                                    value={f.q}
                                                    onChange={(e) => updateFilter(f.id, 'q', parseFloat(e.target.value))}
                                                    className="w-12 bg-transparent text-right text-purple-900 outline-none border-b-2 border-slate-300 hover:border-purple-500 focus:border-purple-800 font-bold"
                                                />
                                            </div>
                                            <input 
                                                type="range" min="0.1" max="15" step="0.01"
                                                value={f.q}
                                                onChange={(e) => updateFilter(f.id, 'q', parseFloat(e.target.value))}
                                                className="w-full h-1 bg-slate-300 rounded-full appearance-none cursor-pointer accent-purple-800"
                                            />
                                        </div>
                                        
                                        {/* Type Selector (Full Buttons) */}
                                        <div className="mt-auto pt-2 border-t border-slate-200 flex justify-between gap-1">
                                            {['PK', 'LS', 'HS'].map(type => (
                                                <button
                                                    key={type}
                                                    onClick={() => updateFilter(f.id, 'type', type)}
                                                    className={`flex-1 text-xs font-bold py-1 rounded transition-all border-2 ${
                                                        f.type === type 
                                                        ? getFilterTypeColor(type) + ' shadow-sm' 
                                                        : 'bg-white border-slate-300 text-slate-500 hover:text-slate-800 hover:border-slate-500'
                                                    }`}
                                                >
                                                    {type}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
             </div>
          </div>

          {/* RIGHT: Auto-EQ Panel */}
          <div className="w-full lg:w-72 bg-white rounded-xl border-2 border-slate-900 p-5 flex flex-col gap-6 shadow-sm shrink-0 overflow-y-auto">
            <div>
                <h3 className="text-slate-900 text-sm font-bold flex items-center gap-2 mb-4">
                <Sliders size={16} className="text-amber-600" />
                Auto-EQ Configuration
                </h3>
                
                <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700">Min Freq</label>
                            <input type="number" value={eqRangeMin} onChange={(e)=>setEqRangeMin(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-slate-900 text-slate-900 rounded px-3 py-2 text-xs font-mono focus:border-amber-500 outline-none transition-colors font-bold"/>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-slate-700">Max Freq</label>
                            <input type="number" value={eqRangeMax} onChange={(e)=>setEqRangeMax(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-slate-900 text-slate-900 rounded px-3 py-2 text-xs font-mono focus:border-amber-500 outline-none transition-colors font-bold"/>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700">Max Filter Bands</label>
                        <div className="flex items-center gap-2">
                            <input type="range" min="1" max="30" value={maxAutoFilters} onChange={(e)=>setMaxAutoFilters(Number(e.target.value))} className="flex-1 h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-amber-600"/>
                            <span className="text-xs font-mono text-slate-900 w-6 text-right font-bold">{maxAutoFilters}</span>
                        </div>
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700" title="Stop optimization when max deviation is below this value">Target Tolerance (dB)</label>
                        <div className="flex items-center gap-2">
                            <input type="range" min="0.1" max="2" step="0.1" value={autoTolerance} onChange={(e)=>setAutoTolerance(Number(e.target.value))} className="flex-1 h-1.5 bg-slate-300 rounded-lg appearance-none cursor-pointer accent-blue-600"/>
                            <span className="text-xs font-mono text-slate-900 w-8 text-right font-bold">±{autoTolerance.toFixed(1)}</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-green-800">Max Boost</label>
                            <input type="number" min="0" value={autoMaxGain} onChange={(e)=>setAutoMaxGain(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-slate-900 text-green-800 rounded px-3 py-2 text-xs font-mono focus:border-green-600 outline-none transition-colors font-bold"/>
                        </div>
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-red-800">Max Cut</label>
                            <input type="number" max="0" value={autoMaxCut} onChange={(e)=>setAutoMaxCut(Number(e.target.value))} className="w-full bg-slate-50 border-2 border-slate-900 text-red-800 rounded px-3 py-2 text-xs font-mono focus:border-red-500 outline-none transition-colors font-bold"/>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-3 rounded-lg border-2 border-slate-900 mt-2">
                        <label className="flex items-start gap-3 cursor-pointer group">
                            <div className="relative flex items-center">
                                <input type="checkbox" checked={strictMode} onChange={(e)=>setStrictMode(e.target.checked)} className="peer appearance-none w-4 h-4 border-2 border-slate-500 rounded bg-white checked:bg-amber-500 checked:border-amber-500 transition-colors"/>
                                <CheckCircle2 size={12} className="absolute left-0.5 text-white opacity-0 peer-checked:opacity-100 pointer-events-none"/>
                            </div>
                            <div>
                                <span className="block text-xs font-bold text-slate-800 group-hover:text-black transition-colors">Precision Mode</span>
                                <span className="block text-xs text-slate-600 mt-0.5 leading-tight">Restrict high-Q filters. Disable to allow sharp notches.</span>
                            </div>
                        </label>
                    </div>
                </div>
            </div>

            <div className="mt-auto">
                <button 
                onClick={runAutoEQ}
                disabled={rawData.length === 0 || isCalculating}
                className={`w-full py-4 rounded-xl text-sm font-bold tracking-wide flex justify-center items-center gap-2 transition-all shadow-md active:scale-95 ${
                    isCalculating 
                    ? 'bg-slate-100 text-slate-400 cursor-wait border-2 border-slate-300' 
                    : rawData.length === 0 
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed border-2 border-slate-300'
                        : 'bg-amber-500 hover:bg-amber-400 text-white shadow-amber-900/10 border-2 border-amber-700'
                }`}
                >
                {isCalculating ? (
                    <>Calculating...</>
                ) : (
                    <><Play size={16} fill="currentColor" /> Run Auto-EQ</>
                )}
                </button>
                <p className="text-xs text-center text-slate-400 mt-2 font-medium leading-tight">Accurate Peak-Search Optimization</p>
            </div>

            {filters.length > 0 && (
                <div className="mt-2 border-t-2 border-slate-200 pt-4">
                    <h4 className="text-sm font-bold text-slate-800 mb-3 flex items-center justify-between">
                        Generated Details
                        <span className="px-1.5 py-0.5 bg-blue-100 text-blue-800 rounded border border-blue-200">{filters.length}</span>
                    </h4>
                    <div className="flex flex-col gap-1.5">
                        {filters.map((f, i) => (
                            <div key={f.id} className={`flex items-center justify-between text-sm font-mono bg-slate-50 px-2.5 py-1.5 rounded border border-slate-200 ${!f.enabled ? 'opacity-50' : ''}`}>
                                <span className="font-bold text-slate-600">EQ{i+1}</span>
                                <span className={`text-xs w-5 text-center font-bold ${f.type === 'PK' ? 'text-blue-700' : f.type === 'LS' ? 'text-yellow-700' : 'text-purple-700'}`}>{f.type}</span>
                                <span className="text-slate-700 w-16 text-right"><span className="text-slate-400 mr-0.5">fs=</span>{f.freq}</span>
                                <span className={`w-14 text-right ${f.gain > 0 ? 'text-green-700' : f.gain < 0 ? 'text-red-700' : 'text-slate-600'}`}><span className="text-slate-400 mr-0.5">dB=</span>{f.gain > 0 ? '+' : ''}{f.gain}</span>
                                <span className="text-slate-700 w-12 text-right"><span className="text-slate-400 mr-0.5">Q=</span>{f.q}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}