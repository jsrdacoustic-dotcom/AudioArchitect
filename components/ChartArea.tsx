import React from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine 
} from 'recharts';
import { SimulationPoint } from '../types';

interface ChartAreaProps {
  data: SimulationPoint[];
  crossFreq: number;
  minTweeterFreq: number;
  isOptimizing: boolean;
}

export const ChartArea: React.FC<ChartAreaProps> = ({ 
  data, 
  crossFreq, 
  minTweeterFreq, 
  isOptimizing 
}) => {
  const actualCrossFreq = Math.max(crossFreq, minTweeterFreq);

  return (
    <section className="flex-1 p-8 flex flex-col gap-6 bg-slate-50 overflow-hidden h-full">
      {/* Magnitude Response */}
      <div className="flex-[3] bg-white rounded-xl shadow-2xl border border-slate-200 p-8 relative overflow-hidden min-h-0">
        <div className="absolute top-8 left-12 z-10 pointer-events-none">
           <h3 className="text-[16px] font-bold text-slate-900 tracking-tighter mb-2">System Magnitude Response</h3>
           <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-blue-500 opacity-40"></div>
                <span className="text-xs font-bold text-slate-400">Woofer</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-pink-500 opacity-40"></div>
                <span className="text-xs font-bold text-slate-400">Tweeter</span>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <div className="w-10 h-1.5 bg-slate-900 rounded-full"></div>
                <span className="text-sm font-bold text-slate-900">Summed Response</span>
              </div>
           </div>
        </div>

        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 60, right: 10, left: 0, bottom: 20 }}>
            <CartesianGrid strokeDasharray="1 4" vertical={true} stroke="#e2e8f0" />
            <XAxis 
              dataKey="freq" 
              type="number" 
              domain={[20, 20000]} 
              scale="log" 
              ticks={[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]}
              tick={{fontSize: 11, fill: '#94a3b8', fontWeight: 'bold'}}
            />
            <YAxis 
              domain={[50, 100]} 
              ticks={[50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100]}
              tick={{fontSize: 11, fill: '#64748b', fontWeight: 'bold'}}
              width={40}
              allowDataOverflow={true}
            />
            <Tooltip 
              contentStyle={{ 
                fontSize: '12px', 
                borderRadius: '16px', 
                border: 'none', 
                boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' 
              }}
              formatter={(v: number) => v.toFixed(2) + ' dB'}
            />
            <ReferenceLine 
              x={actualCrossFreq} 
              stroke="#94a3b8" 
              strokeWidth={1} 
              strokeDasharray="10 5" 
              label={{ 
                value: `${actualCrossFreq}Hz`, 
                position: 'top', 
                fontSize: 11, 
                fill: '#64748b', 
                fontWeight: 'black' 
              }} 
            />
            
            <Line name="Woofer" type="monotone" dataKey="woofer" stroke="#3b82f6" strokeWidth={2} dot={false} opacity={0.3} isAnimationActive={false} />
            <Line name="Tweeter" type="monotone" dataKey="tweeter" stroke="#ec4899" strokeWidth={2} dot={false} opacity={0.3} isAnimationActive={false} />
            <Line name="Summed" type="monotone" dataKey="sum" stroke="#0f172a" strokeWidth={4} dot={false} isAnimationActive={!isOptimizing} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Phase Analysis */}
      <div className="flex-1 bg-white rounded-[1.5rem] shadow-lg border border-slate-200 p-6 flex flex-col min-h-0">
        <h4 className="text-xs font-bold text-slate-400 mb-3 text-center">System Phase Analysis (Degrees)</h4>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="1 6" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="freq" type="number" domain={[20, 20000]} scale="log" hide />
            <YAxis domain={[-180, 180]} ticks={[-180, -90, 0, 90, 180]} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 'bold'}} width={40} />
            <Line name="Phase" type="monotone" dataKey="phase" stroke="#8b5cf6" strokeWidth={2} dot={false} isAnimationActive={false} />
            <ReferenceLine y={0} stroke="#cbd5e1" strokeWidth={1} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};