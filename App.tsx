import React, { useState } from 'react';
import { CrossoverApp } from './components/CrossoverApp';
import { DSPTool } from './components/DSPTool';
import { FrequencyAnalysisTool } from './components/FrequencyAnalysisTool';
import { Layers, Activity, Sliders, ScanSearch, Settings, Type } from 'lucide-react';

const App = () => {
  const [activeBlock, setActiveBlock] = useState<'A' | 'B' | 'C'>('C');
  const [fontFamily, setFontFamily] = useState<'font-sans' | 'font-serif' | 'font-mono'>('font-sans');
  const [uiStyle, setUiStyle] = useState<'modern' | 'paper' | 'studio' | 'swiss' | 'teenage' | 'terminal'>('paper');

  return (
    <div className={`h-screen w-screen flex flex-col bg-slate-950 overflow-hidden ${fontFamily} ui-${uiStyle}`}>
      <style>{`
/* THEME DEFINITIONS */
.ui-modern {
  --radius: 0.75rem;
}

.ui-studio {
  --bg-base: #25221F !important;
  --bg-panel: #2D2A26 !important;
  --bg-card: #2D2A26 !important;
  --bg-surface: #383430 !important;
  --text-dark: #F5EFEB !important;
  --text-muted: #B3A9A0 !important;
  --border-heavy: #1A1816 !important;
  --border-light: #4A443C !important;
  --accent-brand: #E57234 !important;
  --accent-secondary: #E57234 !important;
  --radius: 4px !important;
  --shadow-custom: inset 0 2px 4px rgba(0,0,0,0.1), 0 2px 4px rgba(0,0,0,0.2) !important;
}

.ui-paper {
  --bg-base: #F4F1EA !important;
  --bg-panel: #F4F1EA !important;
  --bg-card: #FAF8F5 !important;
  --bg-surface: #FFFFFF !important;
  --text-dark: #2C2C2A !important;
  --text-muted: #73706B !important;
  --border-heavy: #D6D2C9 !important;
  --border-light: #EBE6DF !important;
  --accent-brand: #416B54 !important;
  --accent-secondary: #8C4B4B !important;
  --radius: 12px !important;
  --shadow-custom: 0 4px 12px rgba(140, 130, 115, 0.08), 0 1px 3px rgba(140, 130, 115, 0.05) !important;
}

.ui-teenage {
  --bg-base: #E8E8ED !important;
  --bg-panel: #222225 !important;
  --bg-card: #FFFFFF !important;
  --bg-surface: #FFFFFF !important;
  --text-dark: #222225 !important;
  --text-muted: #888899 !important;
  --border-heavy: #222225 !important;
  --border-light: #D5D5DD !important;
  --accent-brand: #FF4A00 !important;
  --accent-secondary: #0044FF !important;
  --radius: 20px !important;
  --shadow-custom: none !important;
}

.ui-swiss {
  --bg-base: #EEEEEE !important;
  --bg-panel: #EEEEEE !important;
  --bg-card: #F9F9F9 !important;
  --bg-surface: #FFFFFF !important;
  --text-dark: #000000 !important;
  --text-muted: #666666 !important;
  --border-heavy: #000000 !important;
  --border-light: #CCCCCC !important;
  --accent-brand: #FF0000 !important;
  --accent-secondary: #FF0000 !important;
  --radius: 0px !important;
  --shadow-custom: none !important;
}

.ui-terminal {
  --bg-base: #050505 !important;
  --bg-panel: #050505 !important;
  --bg-card: #0F0F0F !important;
  --bg-surface: #151515 !important;
  --text-dark: #00FF41 !important;
  --text-muted: #008F11 !important;
  --border-heavy: #00FF41 !important;
  --border-light: #004F08 !important;
  --accent-brand: #00FF41 !important;
  --accent-secondary: #00FF41 !important;
  --radius: 0px !important;
  --shadow-custom: none !important;
}

/* APPLY MAPPINGS FOR ALL THEMES EXCEPT MODERN */
.ui-studio, .ui-teenage, .ui-swiss, .ui-terminal, .ui-paper {
  /* Backgrounds */
  & .bg-slate-950, & nav.bg-slate-950 { background-color: var(--bg-base) !important; }
  & .bg-slate-900 { background-color: var(--bg-panel) !important; }
  & .bg-slate-50, & .bg-slate-100 { background-color: var(--bg-card) !important; }
  & .bg-white { background-color: var(--bg-surface) !important; }

  /* Text Colors */
  & .text-slate-900, & .text-slate-800, & .text-black, & .text-slate-700 { color: var(--text-dark) !important; }
  & .text-slate-600, & .text-slate-500, & .text-slate-400 { color: var(--text-muted) !important; }
  & nav span.text-white { color: var(--text-dark) !important; }
  & nav button.text-slate-400 { color: var(--text-muted) !important; }
  & nav button:hover.text-slate-400 { color: var(--text-dark) !important; }

  /* Borders */
  & .border-slate-900, & .border-slate-800, & .border-slate-700 { border-color: var(--border-heavy) !important; }
  & .border-slate-300, & .border-slate-200, & .border-slate-100 { border-color: var(--border-light) !important; }
  
  /* Accents */
  & .bg-blue-600, & .bg-blue-500 { background-color: var(--accent-brand) !important; color: #FFF !important; }
  & .bg-green-600, & .bg-green-500, & .bg-emerald-500 { background-color: var(--accent-secondary) !important; color: #FFF !important; }
  & .bg-yellow-600, & .bg-amber-500 { background-color: var(--accent-brand) !important; color: #FFF !important; }
  & .bg-indigo-600 { background-color: var(--text-dark) !important; color: var(--bg-base) !important; }

  /* Accent Text */
  & .text-blue-600, & .text-blue-500 { color: var(--accent-brand) !important; }
  & .text-amber-500 { color: var(--accent-brand) !important; }
  & .text-green-500, & .text-emerald-500 { color: var(--accent-secondary) !important; }

  /* General shapes - ONLY target tailwind rounding classes safely */
  & .rounded-lg, & .rounded-md, & .rounded-xl, & .rounded, & .rounded-2xl, .rounded-3xl { border-radius: var(--radius) !important; }
  & .shadow-sm, & .shadow, & .shadow-md, & .shadow-lg, & .shadow-xl { box-shadow: var(--shadow-custom) !important; }
}

/* Specific theme overrides */
.ui-paper {
   & .border-2 { border-width: 1px !important; }
   & nav .bg-slate-900 { border: none !important; }
   & nav.bg-slate-950 { border-bottom: 1px solid var(--border-light) !important; }
}

.ui-teenage {
  & nav .bg-slate-900 { border: none !important; }
  & nav button.text-slate-400 { color: #fff !important; }
  & nav button.bg-slate-800 { background-color: #333 !important; }
  & .text-slate-500 { font-weight: bold !important; }
  & .rounded-full { border-radius: 9999px !important; } /* Restore pills only where intended */
  & .border-2 { border-width: 2px !important; }
}

.ui-terminal {
  font-family: monospace !important;
  & button, & span, & p, & h1, & h2, & h3, & h4, & div, & input, & select { 
      font-family: monospace !important; 
      letter-spacing: 0.05em; 
  }
  & .border-slate-900, & .border-2 { border-width: 1px !important; }
}

body, button, input, select, textarea { font-family: inherit; }
`}</style>
      {/* Top Navigation Bar */}
      <nav className="h-12 bg-slate-950 border-b border-slate-800 flex items-center px-4 shrink-0 z-50 justify-between">
         <div className="flex items-center gap-2">
            <img 
              src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAZABkDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigD//2Q==" 
              alt="Logo" 
              className="w-6 h-6 rounded object-cover shadow-lg shadow-blue-900/50"
            />
            <span className="text-white font-bold tracking-tight">AudioArchitect</span>
         </div>
         
         <div className="flex gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
            <button 
                onClick={() => setActiveBlock('A')}
                className={`px-3 py-1 text-xs font-bold rounded-md flex items-center gap-1.5 transition-all ${
                  activeBlock === 'A' 
                    ? 'bg-blue-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
            >
                <Layers size={14} />
                <span className="hidden sm:inline">Block A:</span> Crossover
            </button>
            <button 
                onClick={() => setActiveBlock('B')}
                className={`px-3 py-1 text-xs font-bold rounded-md flex items-center gap-1.5 transition-all ${
                  activeBlock === 'B' 
                    ? 'bg-yellow-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
            >
                <Sliders size={14} />
                <span className="hidden sm:inline">Block B:</span> DSP Auto-EQ
            </button>
            <button 
                onClick={() => setActiveBlock('C')}
                className={`px-3 py-1 text-xs font-bold rounded-md flex items-center gap-1.5 transition-all ${
                  activeBlock === 'C' 
                    ? 'bg-indigo-600 text-white shadow-md' 
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                }`}
            >
                <ScanSearch size={14} />
                <span className="hidden sm:inline">Block C:</span> Response Analysis
            </button>
         </div>
         {/* Appearance Settings */}
         <div className="flex items-center gap-2">
             <div className="relative group">
                 <button className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800 flex items-center gap-1">
                     <Type size={16} />
                 </button>
                 <div className="absolute right-0 top-full pt-1 hidden group-hover:flex z-50">
                     <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 flex flex-col gap-1 w-32">
                         <p className="text-xs text-slate-400 font-bold px-2 mb-1">Font Family</p>
                         <button onClick={() => setFontFamily('font-sans')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${fontFamily === 'font-sans' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Sans-serif</button>
                         <button onClick={() => setFontFamily('font-serif')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${fontFamily === 'font-serif' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Serif</button>
                         <button onClick={() => setFontFamily('font-mono')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${fontFamily === 'font-mono' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Monospace</button>
                     </div>
                 </div>
             </div>
             
             <div className="relative group">
                 <button className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800 flex items-center gap-1">
                     <Settings size={16} />
                 </button>
                 <div className="absolute right-0 top-full pt-1 hidden group-hover:flex z-50">
                     <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 flex flex-col gap-1 w-40">
                         <p className="text-xs text-slate-400 font-bold px-2 mb-1">Theme / Vibe</p>
                         <button onClick={() => setUiStyle('modern')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'modern' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Default</button>
                         <button onClick={() => setUiStyle('paper')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'paper' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Organic Paper</button>
                         <button onClick={() => setUiStyle('studio')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'studio' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Analog Studio</button>
                         <button onClick={() => setUiStyle('swiss')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'swiss' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Swiss Minimal</button>
                         <button onClick={() => setUiStyle('teenage')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'teenage' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Playful</button>
                         <button onClick={() => setUiStyle('terminal')} className={`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 ${uiStyle === 'terminal' ? 'text-white bg-slate-700' : 'text-slate-300'}`}>Terminal</button>
                     </div>
                 </div>
             </div>
         </div>
      </nav>

      {/* Main Content Area - Persist both views using CSS visibility */}
      <div className="flex-1 overflow-hidden relative">
        <div className={`absolute inset-0 w-full h-full ${activeBlock === 'A' ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'}`}>
            <CrossoverApp />
        </div>
        <div className={`absolute inset-0 w-full h-full ${activeBlock === 'B' ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'}`}>
            <DSPTool />
        </div>
        <div className={`absolute inset-0 w-full h-full ${activeBlock === 'C' ? 'z-10 opacity-100 pointer-events-auto' : 'z-0 opacity-0 pointer-events-none'}`}>
            <FrequencyAnalysisTool />
        </div>
      </div>
    </div>
  );
};
export default App;