const fs = require('fs');
let code = fs.readFileSync('App.tsx', 'utf8');

const importRegex = /import { Layers, Activity, Sliders, ScanSearch } from 'lucide-react';/;
code = code.replace(importRegex, "import { Layers, Activity, Sliders, ScanSearch, Settings, Type } from 'lucide-react';");

const stateRegex = /const \[activeBlock, setActiveBlock\] = useState<'A' \| 'B' \| 'C'>\('A'\);/;
code = code.replace(stateRegex, `const [activeBlock, setActiveBlock] = useState<'A' | 'B' | 'C'>('C');
  const [fontFamily, setFontFamily] = useState<'font-sans' | 'font-serif' | 'font-mono'>('font-sans');
  const [uiStyle, setUiStyle] = useState<'modern' | 'classic' | 'sharp'>('modern');`);

const returnRegex = /<div className="h-screen w-screen flex flex-col bg-slate-950 overflow-hidden">/;
code = code.replace(returnRegex, `<div className={\`h-screen w-screen flex flex-col bg-slate-950 overflow-hidden \${fontFamily} \${uiStyle === 'sharp' ? 'ui-sharp' : uiStyle === 'classic' ? 'ui-classic' : 'ui-modern'}\`}>
      <style>{\`
        \${uiStyle === 'sharp' ? '* { border-radius: 0 !important; }' : ''}
        \${uiStyle === 'classic' ? '.border-slate-900, .border-slate-800 { border-color: #475569 !important; border-width: 1px !important; } .bg-slate-900 { background-color: #334155 !important; } .bg-slate-50 { background-color: #f8fafc !important; } .shadow-sm, .shadow-md, .shadow-xl { box-shadow: none !important; border: 1px solid #cbd5e1 !important; }' : ''}
        body, button, input, select, textarea { font-family: inherit; }
      \`}</style>`);

const navEndRegex = /<\/div>\s*<\/nav>/;
code = code.replace(navEndRegex, `</div>
         {/* Appearance Settings */}
         <div className="flex items-center gap-2">
             <div className="relative group">
                 <button className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800 flex items-center gap-1">
                     <Type size={16} />
                 </button>
                 <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 hidden group-hover:flex flex-col gap-1 w-32 z-50">
                     <p className="text-[10px] text-slate-400 font-bold uppercase px-2 mb-1">Font Family</p>
                     <button onClick={() => setFontFamily('font-sans')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${fontFamily === 'font-sans' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Sans-serif</button>
                     <button onClick={() => setFontFamily('font-serif')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${fontFamily === 'font-serif' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Serif</button>
                     <button onClick={() => setFontFamily('font-mono')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${fontFamily === 'font-mono' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Monospace</button>
                 </div>
             </div>
             
             <div className="relative group">
                 <button className="text-slate-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-slate-800 flex items-center gap-1">
                     <Settings size={16} />
                 </button>
                 <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 hidden group-hover:flex flex-col gap-1 w-32 z-50">
                     <p className="text-[10px] text-slate-400 font-bold uppercase px-2 mb-1">UI Style</p>
                     <button onClick={() => setUiStyle('modern')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'modern' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Modern (Bold)</button>
                     <button onClick={() => setUiStyle('classic')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'classic' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Classic (Muted)</button>
                     <button onClick={() => setUiStyle('sharp')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'sharp' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Sharp (No Radius)</button>
                 </div>
             </div>
         </div>
      </nav>`);

fs.writeFileSync('App.tsx', code);
