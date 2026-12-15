const fs = require('fs');
let code = fs.readFileSync('components/FrequencyAnalysisTool.tsx', 'utf8');

const exportFunctionRegex = /const handleExportChart = async \(mode: 'copy' \| 'download'\) => \{[\s\S]*?\n  \};\n\n  useEffect/m;

const newExportFunction = `const handleExportChart = async (mode: 'copy' | 'download') => {
      if (!chartContainerRef.current) return;
      
      try {
          if (mode === 'copy') {
              const blob = await toBlob(chartContainerRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
              if (blob) {
                  const item = new ClipboardItem({ 'image/png': blob });
                  await navigator.clipboard.write([item]);
                  alert("圖片已成功複製到剪貼簿！");
              }
          } else {
              const dataUrl = await toPng(chartContainerRef.current, { backgroundColor: '#ffffff', pixelRatio: 2 });
              const a = document.createElement('a');
              a.download = \`FrequencyResponse_\${new Date().getTime()}.png\`;
              a.href = dataUrl;
              a.click();
          }
      } catch (err) {
          console.error("Export failed", err);
          alert("輸出失敗，可能因為預覽框架的安全限制。請嘗試點擊右上角「在新分頁開啟 (Open in New Tab)」後再試一次！");
      }
  };

  useEffect`;

code = code.replace(exportFunctionRegex, newExportFunction);
fs.writeFileSync('components/FrequencyAnalysisTool.tsx', code);
