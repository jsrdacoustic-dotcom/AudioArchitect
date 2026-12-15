const fs = require('fs');
let code = fs.readFileSync('App.tsx', 'utf8');

// 1. Update State
code = code.replace(
  /const \[uiStyle, setUiStyle\] = useState<.+>\('modern'\);/,
  "const [uiStyle, setUiStyle] = useState<'modern' | 'classic' | 'sharp' | 'neo-brutalism' | 'minimalist' | 'soft'>('modern');"
);

// 2. Update Container
code = code.replace(
  /<div className=\{\`h-screen w-screen flex flex-col bg-slate-950 overflow-hidden \$\{fontFamily\} \$\{uiStyle === 'sharp' \? 'ui-sharp' : uiStyle === 'classic' \? 'ui-classic' : 'ui-modern'\}\`\}>/,
  "<div className={`h-screen w-screen flex flex-col bg-slate-950 overflow-hidden ${fontFamily} ui-${uiStyle}`}>"
);

// 3. Update Style block
const newStyles = "<style>{`" + `
        /* Sharp (No Radius) */
        .ui-sharp * { border-radius: 0 !important; }

        /* Classic (Muted) */
        .ui-classic .border-slate-900, .ui-classic .border-slate-800, .ui-classic .border-2 { border-color: #475569 !important; border-width: 1px !important; }
        .ui-classic .bg-slate-900 { background-color: #334155 !important; }
        .ui-classic .bg-slate-50 { background-color: #f8fafc !important; }
        .ui-classic .shadow-sm, .ui-classic .shadow-md, .ui-classic .shadow-xl { box-shadow: none !important; border: 1px solid #cbd5e1 !important; }

        /* Neo-Brutalism */
        .ui-neo-brutalism * { border-radius: 2px !important; }
        .ui-neo-brutalism .border-slate-900, .ui-neo-brutalism .border-slate-800, .ui-neo-brutalism .border-2, .ui-neo-brutalism .border-b { border-color: #000 !important; border-width: 3px !important; }
        .ui-neo-brutalism .bg-slate-900 { background-color: #000 !important; }
        .ui-neo-brutalism .shadow-sm, .ui-neo-brutalism .shadow-md, .ui-neo-brutalism .shadow-xl { box-shadow: 6px 6px 0px 0px rgba(0,0,0,1) !important; }
        .ui-neo-brutalism .bg-slate-50 { background-color: #fef08a !important; } 
        .ui-neo-brutalism .bg-slate-950 { background-color: #f8fafc !important; }
        .ui-neo-brutalism nav.bg-slate-950 { background-color: #000 !important; border-bottom: 3px solid #fff !important; }
        .ui-neo-brutalism nav button.text-slate-400 { color: #fff !important; }

        /* Minimalist */
        .ui-minimalist .border-slate-900, .ui-minimalist .border-slate-800, .ui-minimalist .border-2 { border-color: transparent !important; border-width: 0px !important; }
        .ui-minimalist .bg-slate-900 { background-color: transparent !important; }
        .ui-minimalist nav.bg-slate-950 { background-color: #fff !important; border-bottom: 1px solid #f1f5f9 !important; }
        .ui-minimalist .text-white { color: #0f172a !important; }
        .ui-minimalist .bg-slate-950 { background-color: #f8fafc !important; }
        .ui-minimalist .bg-slate-50 { background-color: #f1f5f9 !important; }
        .ui-minimalist .shadow-sm, .ui-minimalist .shadow-md, .ui-minimalist .shadow-xl { box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.05) !important; border: 1px solid #e2e8f0 !important; }
        .ui-minimalist nav button.text-slate-400 { color: #64748b !important; }
        .ui-minimalist nav button:hover.text-slate-400 { color: #0f172a !important; background-color: #f1f5f9 !important; }
        .ui-minimalist nav .bg-slate-900 { border-color: #f1f5f9 !important; }
        
        /* Soft (Neumorphic-ish) */
        .ui-soft * { border-radius: 16px !important; }
        .ui-soft .border-slate-900, .ui-soft .border-slate-800, .ui-soft .border-2 { border-color: #e2e8f0 !important; border-width: 1px !important; }
        .ui-soft .bg-slate-950 { background-color: #f1f5f9 !important; }
        .ui-soft .bg-slate-900 { background-color: transparent !important; }
        .ui-soft nav.bg-slate-950 { background-color: #f1f5f9 !important; border-bottom: none !important; }
        .ui-soft .text-white { color: #334155 !important; }
        .ui-soft .bg-slate-50 { background-color: #f1f5f9 !important; }
        .ui-soft .shadow-sm, .ui-soft .shadow-md, .ui-soft .shadow-xl { box-shadow: 8px 8px 16px #cbd5e1, -8px -8px 16px #ffffff !important; border: none !important; }
        .ui-soft nav button.text-slate-400 { color: #64748b !important; }
        .ui-soft nav button:hover.text-slate-400 { color: #0f172a !important; background-color: #e2e8f0 !important; }
        .ui-soft nav .bg-slate-900 { border-color: #e2e8f0 !important; }

        body, button, input, select, textarea { font-family: inherit; }
` + "      `}</style>";

code = code.replace(/<style>\{`[\s\S]*?`\}<\/style>/, newStyles);

// 4. Update Dropdown
const dropdownMenuRegex = /<p className="text-\[10px\] text-slate-400 font-bold uppercase px-2 mb-1">UI Style<\/p>[\s\S]*?<\/div>/;

const newDropdownMenu = `<p className="text-[10px] text-slate-400 font-bold uppercase px-2 mb-1">UI Style</p>
                     <button onClick={() => setUiStyle('modern')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'modern' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Modern</button>
                     <button onClick={() => setUiStyle('classic')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'classic' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Classic</button>
                     <button onClick={() => setUiStyle('sharp')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'sharp' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Sharp</button>
                     <button onClick={() => setUiStyle('neo-brutalism')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'neo-brutalism' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Neo-Brutalism</button>
                     <button onClick={() => setUiStyle('minimalist')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'minimalist' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Minimalist</button>
                     <button onClick={() => setUiStyle('soft')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'soft' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Soft Rounded</button>
                 </div>`;

code = code.replace(dropdownMenuRegex, newDropdownMenu);

fs.writeFileSync('App.tsx', code);
