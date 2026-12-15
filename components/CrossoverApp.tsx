import React, { useState, useEffect, useCallback } from 'react';
import { Info } from 'lucide-react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { ChartArea } from './ChartArea';
import { parseFRD } from '../utils/math';
import { computeSystemResponse, runOptimization, generateMockData } from '../services/dspService';
import { FrequencyPoint, SimulationPoint, SystemState, CrossoverParams } from '../types';

export const CrossoverApp: React.FC = () => {
  const [wooferData, setWooferData] = useState<FrequencyPoint[]>([]);
  const [tweeterData, setTweeterData] = useState<FrequencyPoint[]>([]);
  const [combinedData, setCombinedData] = useState<SimulationPoint[]>([]);
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Initialize with more detailed state
  const [state, setState] = useState<SystemState>({
    minTweeterFreq: 1800,
    lowPassFreq: 2500,
    highPassFreq: 2500,
    linkFreqs: true,
    wooferOrder: 4,
    tweeterOrder: 4,
    wooferType: 'Linkwitz-Riley',
    tweeterType: 'Linkwitz-Riley',
    tweeterGain: 0,
    invertTweeter: false,
  });

  const updateState = (updates: Partial<SystemState>) => {
    setState(prev => ({ ...prev, ...updates }));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'woofer' | 'tweeter') => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result && typeof event.target.result === 'string') {
          const parsed = parseFRD(event.target.result);
          if (type === 'woofer') setWooferData(parsed);
          else setTweeterData(parsed);
        }
      };
      reader.readAsText(file);
    }
  };

  // Main calculation effect
  // Now triggers if EITHER wooferData OR tweeterData has content
  useEffect(() => {
    if (wooferData.length > 0 || tweeterData.length > 0) {
      const params: CrossoverParams = {
        lpf: state.lowPassFreq,
        hpf: state.highPassFreq,
        wo: state.wooferOrder,
        to: state.tweeterOrder,
        wType: state.wooferType,
        tType: state.tweeterType,
        tg: state.tweeterGain,
        inv: state.invertTweeter
      };
      
      const result = computeSystemResponse(params, wooferData, tweeterData);
      setCombinedData(result);
    }
  }, [wooferData, tweeterData, state]);

  // Optimization Handler
  const handleOptimization = useCallback(() => {
    if (wooferData.length === 0 || tweeterData.length === 0) return;
    setIsOptimizing(true);

    // Use setTimeout to allow UI to render "Optimizing..." state before blocking main thread
    setTimeout(() => {
      // Run global optimization on all parameters (Freq, Order, Type, Gain, Invert)
      const resultParams = runOptimization(wooferData, tweeterData, state.minTweeterFreq);

      updateState({
        lowPassFreq: resultParams.lpf,
        highPassFreq: resultParams.hpf,
        wooferOrder: resultParams.wo,
        tweeterOrder: resultParams.to,
        wooferType: resultParams.wType,
        tweeterType: resultParams.tType,
        tweeterGain: resultParams.tg,
        invertTweeter: resultParams.inv,
        linkFreqs: true // Auto-link freq after optimization usually makes sense
      });
      
      setIsOptimizing(false);
    }, 50);
  }, [wooferData, tweeterData, state.minTweeterFreq]);

  const loadDemoData = () => {
    setWooferData(generateMockData(80, 3));
    setTweeterData(generateMockData(83, 6));
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 text-slate-900 font-sans">
      <Header onOptimize={handleOptimization} isOptimizing={isOptimizing} />

      <main className="flex-1 flex overflow-hidden min-h-0">
        <Sidebar 
          state={state} 
          updateState={updateState} 
          onFileUpload={handleFileUpload} 
          onLoadDemo={loadDemoData}
          hasData={wooferData.length > 0 || tweeterData.length > 0}
        />

        <ChartArea 
          data={combinedData} 
          crossFreq={state.highPassFreq} 
          minTweeterFreq={state.minTweeterFreq}
          isOptimizing={isOptimizing}
        />
      </main>

      <footer className="bg-white border-t border-slate-200 px-6 py-2 flex justify-between items-center text-sm text-slate-400 font-bold shrink-0 z-20">
        <div className="flex gap-8">
          <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-red-500"></div> Range Lock: 50~100dB</span>
          <span className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-600"></div> BW / LR Filters (1st-4th)</span>
        </div>
        <div className="flex items-center gap-3">
          <Info size={14} className="text-blue-500" />
          <span>Active DSP Simulation</span>
        </div>
      </footer>
    </div>
  );
};