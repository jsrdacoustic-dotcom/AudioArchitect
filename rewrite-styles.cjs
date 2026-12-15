const fs = require('fs');
let code = fs.readFileSync('App.tsx', 'utf8');

const newStyles = `<style>{\`
/* THEME DEFINITIONS */
.ui-modern {
  --radius: 0.5rem;
}

.ui-studio {
  --bg-base: #1C1A17 !important;
  --bg-panel: #2A2622 !important;
  --bg-card: #2A2622 !important;
  --bg-surface: #36322D !important;
  --text-dark: #EAE6DF !important;
  --text-muted: #A8A196 !important;
  --border-heavy: #000000 !important;
  --border-light: #4A443C !important;
  --accent-brand: #E58726 !important;
  --accent-secondary: #E58726 !important;
  --radius: 2px !important;
  --shadow-custom: inset 0 1px 0 rgba(255,255,255,0.05), 0 4px 6px rgba(0,0,0,0.3) !important;
}

.ui-teenage {
  --bg-base: #E2E2E6 !important;
  --bg-panel: #111111 !important;
  --bg-card: #F0F0F3 !important;
  --bg-surface: #FFFFFF !important;
  --text-dark: #111111 !important;
  --text-muted: #666666 !important;
  --border-heavy: #111111 !important;
  --border-light: #D0D0D5 !important;
  --accent-brand: #FFE600 !important;
  --accent-secondary: #FF4400 !important;
  --radius: 9999px !important;
  --shadow-custom: none !important;
}

.ui-swiss {
  --bg-base: #E8E8E3 !important;
  --bg-panel: #E8E8E3 !important;
  --bg-card: #F2F2EF !important;
  --bg-surface: #FFFFFF !important;
  --text-dark: #111111 !important;
  --text-muted: #555555 !important;
  --border-heavy: #111111 !important;
  --border-light: #CCCCCC !important;
  --accent-brand: #FF4400 !important;
  --accent-secondary: #FF4400 !important;
  --radius: 0px !important;
  --shadow-custom: none !important;
}

.ui-terminal {
  --bg-base: #000000 !important;
  --bg-panel: #000000 !important;
  --bg-card: #0A0A0A !important;
  --bg-surface: #111111 !important;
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
.ui-studio, .ui-teenage, .ui-swiss, .ui-terminal {
  /* Backgrounds */
  & .bg-slate-950, & nav.bg-slate-950 { background-color: var(--bg-base) !important; }
  & .bg-slate-900 { background-color: var(--bg-panel) !important; }
  & .bg-slate-50, & .bg-slate-100 { background-color: var(--bg-card) !important; }
  & .bg-white { background-color: var(--bg-surface) !important; }

  /* Text Colors */
  & .text-slate-900, & .text-slate-800, & .text-black { color: var(--text-dark) !important; }
  & .text-slate-600, & .text-slate-500, & .text-slate-400 { color: var(--text-muted) !important; }
  & nav span.text-white { color: var(--text-dark) !important; }
  & nav button.text-slate-400 { color: var(--text-muted) !important; }
  & nav button:hover.text-slate-400 { color: var(--text-dark) !important; }

  /* Borders */
  & .border-slate-900, & .border-slate-800, & .border-slate-700 { border-color: var(--border-heavy) !important; }
  & .border-slate-300, & .border-slate-200, & .border-slate-100 { border-color: var(--border-light) !important; }
  
  /* Accents */
  & .bg-blue-600, & .bg-blue-500 { background-color: var(--accent-brand) !important; color: #000 !important; }
  & .bg-green-600, & .bg-green-500, & .bg-emerald-500 { background-color: var(--accent-secondary) !important; color: #000 !important; }
  & .bg-yellow-600, & .bg-amber-500 { background-color: var(--accent-brand) !important; color: #000 !important; }
  & .bg-indigo-600 { background-color: var(--text-dark) !important; color: var(--bg-base) !important; }

  /* Accent Text */
  & .text-blue-600, & .text-blue-500 { color: var(--accent-brand) !important; }
  & .text-amber-500 { color: var(--accent-brand) !important; }
  & .text-green-500, & .text-emerald-500 { color: var(--accent-secondary) !important; }

  /* General shapes */
  & * { border-radius: var(--radius) !important; }
  & .shadow-sm, & .shadow, & .shadow-md, & .shadow-lg, & .shadow-xl { box-shadow: var(--shadow-custom) !important; }
}

/* Specific theme overrides */
.ui-teenage nav .bg-slate-900 { border: none !important; }
.ui-teenage nav button.text-slate-400 { color: #fff !important; }
.ui-teenage nav button.bg-slate-800 { background-color: #333 !important; }
.ui-teenage .text-slate-500 { font-weight: bold !important; }

.ui-terminal * { font-family: monospace !important; text-transform: uppercase !important; letter-spacing: 0.05em; }
.ui-terminal .border-slate-900, .ui-terminal .border-2 { border-width: 1px !important; }

body, button, input, select, textarea { font-family: inherit; }
\`}</style>`;

// Replace old style block completely
code = code.replace(/<style>\{`[\s\S]*?`\}<\/style>/, newStyles);

// Update dropdown
const dropdownMenuRegex = /<div className="absolute right-0 top-full pt-1 hidden group-hover:flex z-50">\s*<div className="bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 flex flex-col gap-1 w-36">[\s\S]*?<\/div>\s*<\/div>/g;

const newDropdownMenu = `<div className="absolute right-0 top-full pt-1 hidden group-hover:flex z-50">
                     <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-xl p-2 flex flex-col gap-1 w-40">
                         <p className="text-[10px] text-slate-400 font-bold uppercase px-2 mb-1">Theme / Vibe</p>
                         <button onClick={() => setUiStyle('modern')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'modern' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Modern (Default)</button>
                         <button onClick={() => setUiStyle('studio')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'studio' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Analog Studio</button>
                         <button onClick={() => setUiStyle('swiss')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'swiss' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Swiss Minimal</button>
                         <button onClick={() => setUiStyle('teenage')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'teenage' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Teenage Toy</button>
                         <button onClick={() => setUiStyle('terminal')} className={\`text-left text-xs px-2 py-1.5 rounded hover:bg-slate-700 \${uiStyle === 'terminal' ? 'text-white bg-slate-700' : 'text-slate-300'}\`}>Cyber Terminal</button>
                     </div>
                 </div>`;

code = code.replace(dropdownMenuRegex, newDropdownMenu);

// Update uiStyle state definition
code = code.replace(/const \[uiStyle, setUiStyle\] = useState<.+>\('.+'\);/, "const [uiStyle, setUiStyle] = useState<'modern' | 'studio' | 'swiss' | 'teenage' | 'terminal'>('studio');");

fs.writeFileSync('App.tsx', code);
