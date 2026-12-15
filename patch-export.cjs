const fs = require('fs');
let code = fs.readFileSync('components/FrequencyAnalysisTool.tsx', 'utf8');

if (!code.includes("import { toBlob, toPng } from 'html-to-image';")) {
    code = code.replace("import { Upload", "import { toBlob, toPng } from 'html-to-image';\nimport { Upload");
}

const exportFunctionRegex = /const handleExportChart = async \(mode: 'copy' \| 'download'\) => \{[\s\S]*?\n  \};\n\n  useEffect/m;

const newExportFunction = `const handleExportChart = async (mode: 'copy' | 'download') => {
      if (!chartContainerRef.current) return;
      
      try {
          if (mode === 'copy') {
              // Get blob and copy
              const blob = await toBlob(chartContainerRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
              if (blob) {
                  const item = new ClipboardItem({ 'image/png': blob });
                  await navigator.clipboard.write([item]);
              }
          } else {
              // Get data url and download
              const dataUrl = await toPng(chartContainerRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
              const a = document.createElement('a');
              a.download = \`FrequencyResponse_\${new Date().getTime()}.png\`;
              a.href = dataUrl;
              a.click();
          }
      } catch (err) {
          console.error("Export failed", err);
      }
  };

  useEffect`;

code = code.replace(exportFunctionRegex, newExportFunction);
fs.writeFileSync('components/FrequencyAnalysisTool.tsx', code);
