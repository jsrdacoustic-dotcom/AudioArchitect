import React from 'react';
import { Upload, ShieldAlert, Sliders, Link as LinkIcon, Link2Off } from 'lucide-react';
import { SystemState, FilterType } from '../types';

interface SidebarProps {
  state: SystemState;
  updateState: (updates: Partial<SystemState>) => void;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>, type: 'woofer' | 'tweeter') => void;
  onLoadDemo: () => void;
  hasData: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ 
  state, 
  updateState, 
  onFileUpload, 
  onLoadDemo, 
  hasData 
}) => {
  const { 
    minTweeterFreq, lowPassFreq, highPassFreq, linkFreqs,
    wooferOrder, tweeterOrder, wooferType, tweeterType,
    tweeterGain, invertTweeter 
  } = state;

  const handleFreqChange = (val: number, isLpf: boolean) => {
    if (linkFreqs) {
      updateState({ lowPassFreq: val, highPassFreq: val });
    } else {
      updateState(isLpf ? { lowPassFreq: val } : { highPassFreq: val });
    }
  };

  const getSlopeLabel = (order: number) => {
    return `${order * 6}dB/oct (${order}${getOrdinal(order)})`;
  };

  const getOrdinal = (n: number) => {
    if(n === 1) return 'st';
    if(n === 2) return 'nd';
    if(n === 3) return 'rd';
    return 'th';
  };

  return (
    <aside className="w-80 bg-white border-r border-slate-200 overflow-y-auto p-5 space-y-6 shadow-2xl z-20 shrink-0">
      {/* File Upload Section */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-slate-400 flex items-center gap-2">
          <Upload size={14} /> Import Data (.frd)
        </h2>
        <div className="space-y-2">
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 hover:border-blue-300 transition-colors group">
            <label className="block text-xs font-bold text-slate-500 mb-1 group-hover:text-blue-500 transition-colors">Woofer</label>
            <input 
              type="file" 
              accept=".frd,.txt"
              onChange={(e) => onFileUpload(e, 'woofer')} 
              className="text-xs w-full cursor-pointer file:mr-4 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100" 
            />
          </div>
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 hover:border-pink-300 transition-colors group">
            <label className="block text-xs font-bold text-slate-500 mb-1 group-hover:text-pink-500 transition-colors">Tweeter</label>
            <input 
              type="file" 
              accept=".frd,.txt"
              onChange={(e) => onFileUpload(e, 'tweeter')} 
              className="text-xs w-full cursor-pointer file:mr-4 file:py-1 file:px-2 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-pink-50 file:text-pink-700 hover:file:bg-pink-100" 
            />
          </div>
          {!hasData && (
            <button 
              onClick={onLoadDemo}
              className="w-full py-2 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors border border-blue-100"
            >
              Load Demo Simulation Data
            </button>
          )}
        </div>
      </section>

      {/* Safety Section */}
      <section className="p-4 bg-slate-900 rounded-2xl space-y-4 shadow-lg border border-slate-800">
        <div className="flex items-center gap-2 text-red-500">
          <ShieldAlert size={16} />
          <h2 className="text-xs font-bold">Safety Limits</h2>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-400 mb-1">Min Tweeter Freq (Hz)</label>
          <input 
            type="number" 
            value={minTweeterFreq} 
            onChange={e => updateState({ minTweeterFreq: Number(e.target.value) })} 
            className="w-full text-center text-sm p-2 bg-slate-800 text-white border-slate-700 border rounded-lg font-mono outline-none focus:border-red-500 transition-colors" 
          />
        </div>
      </section>

      {/* Crossover Settings */}
      <section className="space-y-5 pt-2 border-t border-slate-100">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-bold text-slate-400 flex items-center gap-2">
            <Sliders size={14} /> Network Config
          </h2>
          <button 
            onClick={() => updateState({ linkFreqs: !linkFreqs })}
            className={`p-1.5 rounded-lg transition-all ${linkFreqs ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-400'}`}
            title={linkFreqs ? "Unlink Frequencies" : "Link Frequencies"}
          >
            {linkFreqs ? <LinkIcon size={14} /> : <Link2Off size={14} />}
          </button>
        </div>
        
        <div className="space-y-4">
          
          {/* Woofer Config */}
          <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 space-y-3">
             <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-blue-800">Woofer (LPF)</span>
                <span className="text-blue-600 font-mono text-xs font-bold">{lowPassFreq} Hz</span>
             </div>
             
             <input 
                type="range" min="50" max="6000" step="10" 
                value={lowPassFreq} 
                onChange={e => handleFreqChange(Number(e.target.value), true)} 
                className="w-full h-1.5 bg-blue-200 rounded-lg appearance-none cursor-pointer accent-blue-600 block" 
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                   <label className="block text-xs font-bold text-slate-500 mb-1">Type</label>
                   <select 
                      value={wooferType} 
                      onChange={e => updateState({ wooferType: e.target.value as FilterType })} 
                      className="w-full text-xs p-1.5 bg-white border border-blue-200 rounded font-bold text-slate-700"
                   >
                      <option value="Butterworth">Butterworth</option>
                      <option value="Linkwitz-Riley">Linkwitz-Riley</option>
                   </select>
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 mb-1">Slope</label>
                   <select 
                      value={wooferOrder} 
                      onChange={e => updateState({ wooferOrder: Number(e.target.value) })} 
                      className="w-full text-xs p-1.5 bg-white border border-blue-200 rounded font-bold text-slate-700"
                   >
                      {[1,2,3,4].map(o => (
                        <option key={o} value={o}>{getSlopeLabel(o)}</option>
                      ))}
                   </select>
                </div>
              </div>
          </div>

          {/* Tweeter Config */}
          <div className="p-3 bg-pink-50/50 rounded-xl border border-pink-100 space-y-3">
             <div className="flex justify-between items-center mb-1">
                <span className="text-xs font-bold text-pink-800">Tweeter (HPF)</span>
                <span className={`font-mono text-xs font-bold ${highPassFreq < minTweeterFreq ? 'text-red-500 animate-pulse' : 'text-pink-600'}`}>
                  {highPassFreq} Hz
                </span>
             </div>
             
             <input 
                type="range" min={minTweeterFreq} max="8000" step="10" 
                value={highPassFreq} 
                onChange={e => handleFreqChange(Number(e.target.value), false)} 
                className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer block ${highPassFreq < minTweeterFreq ? 'bg-red-200 accent-red-500' : 'bg-pink-200 accent-pink-500'}`}
              />

              <div className="grid grid-cols-2 gap-2">
                <div>
                   <label className="block text-xs font-bold text-slate-500 mb-1">Type</label>
                   <select 
                      value={tweeterType} 
                      onChange={e => updateState({ tweeterType: e.target.value as FilterType })} 
                      className="w-full text-xs p-1.5 bg-white border border-pink-200 rounded font-bold text-slate-700"
                   >
                      <option value="Butterworth">Butterworth</option>
                      <option value="Linkwitz-Riley">Linkwitz-Riley</option>
                   </select>
                </div>
                <div>
                   <label className="block text-xs font-bold text-slate-500 mb-1">Slope</label>
                   <select 
                      value={tweeterOrder} 
                      onChange={e => updateState({ tweeterOrder: Number(e.target.value) })} 
                      className="w-full text-xs p-1.5 bg-white border border-pink-200 rounded font-bold text-slate-700"
                   >
                      {[1,2,3,4].map(o => (
                        <option key={o} value={o}>{getSlopeLabel(o)}</option>
                      ))}
                   </select>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-bold mb-1 text-slate-500">
                  <span>Gain</span>
                  <span>{tweeterGain} dB</span>
                </div>
                <input 
                  type="range" min="-20" max="15" step="0.5" 
                  value={tweeterGain} 
                  onChange={e => updateState({ tweeterGain: Number(e.target.value) })} 
                  className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-slate-500" 
                />
              </div>

              <button 
                onClick={() => updateState({ invertTweeter: !invertTweeter })}
                className={`w-full py-2 rounded-lg text-xs font-bold shadow-sm transition-all border flex items-center justify-center gap-2 ${
                  invertTweeter 
                    ? 'bg-red-50 border-red-500 text-red-600' 
                    : 'bg-white border-slate-200 text-slate-500 hover:border-slate-400'
                }`}
              >
                {invertTweeter ? 'Phase Inverted (180°)' : 'Phase Normal (0°)'}
              </button>
          </div>

        </div>
      </section>
    </aside>
  );
};