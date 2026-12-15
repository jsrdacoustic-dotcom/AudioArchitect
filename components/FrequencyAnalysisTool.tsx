import React, { useState, useMemo, useRef, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceArea, ReferenceLine, Label, ReferenceDot } from 'recharts';
import { toBlob, toPng } from 'html-to-image';
import { Upload, FileText, Settings, Activity, Move, CheckCircle, Info, Edit2, ArrowDownCircle, ChevronDown, Filter, Maximize, GripHorizontal, Copy, Download, Camera, Eye, EyeOff, X, RotateCcw } from 'lucide-react';

interface DataPoint {
  freq: number;
  mag: number;
  phase: number;
}

/**
 * 輔助函式：解析 TXT 檔案
 * 格式：Freq(Hz) Mag(dB) [Phase(deg)]
 */
const parseAudioData = (text: string): DataPoint[] => {
  const lines = text.split('\n');
  const data: DataPoint[] = [];
  
  for (let line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('*') || trimmed.startsWith('#') || isNaN(parseFloat(trimmed[0]))) continue;
    
    const parts = trimmed.split(/[\t\s,]+/).filter(p => p !== '');
    if (parts.length >= 2) {
      data.push({
        freq: parseFloat(parts[0]),
        mag: parseFloat(parts[1]),
        phase: parts.length > 2 ? parseFloat(parts[2]) : 0,
      });
    }
  }
  return data.sort((a, b) => a.freq - b.freq);
};

/**
 * 輔助函式：Octave Smoothing
 */
const applySmoothing = (data: DataPoint[], octaveFraction: number | null): DataPoint[] => {
  if (!octaveFraction || data.length === 0) return data;

  const N = 1 / octaveFraction;
  const factor = Math.pow(2, 1 / (2 * N));
  
  const smoothed: DataPoint[] = [];
  const len = data.length;
  let leftBound = 0;
  let rightBound = 0;

  for (let i = 0; i < len; i++) {
    const centerFreq = data[i].freq;
    const lowerFreq = centerFreq / factor;
    const upperFreq = centerFreq * factor;

    while (leftBound < len && data[leftBound].freq < lowerFreq) {
      leftBound++;
    }
    
    while (rightBound < len && data[rightBound].freq <= upperFreq) {
      rightBound++;
    }

    let sum = 0;
    let count = 0;
    for (let j = leftBound; j < rightBound; j++) {
      sum += data[j].mag;
      count++;
    }

    smoothed.push({
      ...data[i],
      mag: count > 0 ? sum / count : data[i].mag
    });
  }

  return smoothed;
};

/**
 * 輔助函式：線性插值獲取 Magnitude
 */
const getMagAtFreq = (data: DataPoint[], targetFreq: number): number => {
    if(!data || data.length === 0) return 0;
    const idx = data.findIndex(d => d.freq >= targetFreq);
    if(idx === -1) return data[data.length-1].mag;
    if(idx === 0) return data[0].mag;

    const p1 = data[idx-1];
    const p2 = data[idx];
    const ratio = (targetFreq - p1.freq) / (p2.freq - p1.freq);
    return p1.mag + (p2.mag - p1.mag) * ratio;
};

/**
 * 輔助函式：反向線性插值 (給定 Mag 找 Freq)
 * 用於精確尋找 roll-off 點
 */
const findFreqAtMagDescending = (data: DataPoint[], targetMag: number, ceilingFreq: number): number | null => {
    // 從 ceilingFreq 開始往低頻找
    // 找到第一個 mag < targetMag 的點 (pLow)，它的前一個點 (pHigh) 應該 >= targetMag
    
    // 1. 找到搜尋的起始索引 (即 <= ceilingFreq 的最大索引)
    let startIndex = data.length - 1;
    for (let i = 0; i < data.length; i++) {
        if (data[i].freq > ceilingFreq) {
            startIndex = i - 1;
            break;
        }
    }
    
    // 2. 往回掃描 (高頻 -> 低頻)
    for (let i = startIndex; i > 0; i--) {
        const pHigh = data[i];     // 較高頻 (通帶側)
        const pLow = data[i - 1];  // 較低頻 (滾降側)

        // 檢查是否跨越了目標值
        // 正常滾降：高頻能量高(>= target)，低頻能量低(< target)
        if (pHigh.mag >= targetMag && pLow.mag < targetMag) {
            // 進行線性插值： Mag = m * Freq + c
            // 這裡 Recharts 畫線是線性的，所以用線性插值最準確符合視覺
            const ratio = (targetMag - pLow.mag) / (pHigh.mag - pLow.mag);
            const exactFreq = pLow.freq + (pHigh.freq - pLow.freq) * ratio;
            return exactFreq;
        }
    }
    return null;
};


// Log Scale Ticks for X-Axis
const LOG_TICKS = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];

// Custom Label Badge for Horizontal Reference Lines (prevents clipping & background interference)
const ToleranceLabelBadge = ({ viewBox, value, color, position = "right" }: any) => {
    if (!viewBox) return null;
    const { x, y, width } = viewBox;
    const badgeW = 46;
    const badgeH = 16;
    const posX = position === "right" ? x + width - badgeW - 6 : x + 6;
    const posY = y - badgeH / 2;

    return (
        <g style={{ pointerEvents: 'none' }}>
            <rect 
                x={posX} 
                y={posY} 
                width={badgeW} 
                height={badgeH} 
                rx={3} 
                fill="rgba(255, 255, 255, 0.96)" 
                stroke={color} 
                strokeWidth={1.2} 
            />
            <text 
                x={posX + badgeW / 2} 
                y={posY + badgeH / 2} 
                fill={color} 
                fontSize={9} 
                fontWeight="bold" 
                textAnchor="middle" 
                dominantBaseline="central"
            >
                {value}
            </text>
        </g>
    );
};

// Custom Label Badge for Vertical Boundary Lines (placed at chart bottom to avoid horizontal line collisions)
const BoundaryLabelBadge = ({ viewBox, value, color = "#15803d" }: any) => {
    if (!viewBox) return null;
    const { x, y, height } = viewBox;
    const badgeW = 54;
    const badgeH = 16;
    const posX = Math.max(6, x - badgeW / 2);
    const posY = y + height - badgeH - 6;

    return (
        <g style={{ pointerEvents: 'none' }}>
            <rect 
                x={posX} 
                y={posY} 
                width={badgeW} 
                height={badgeH} 
                rx={3} 
                fill="rgba(255, 255, 255, 0.96)" 
                stroke={color} 
                strokeWidth={1.2} 
            />
            <text 
                x={posX + badgeW / 2} 
                y={posY + badgeH / 2} 
                fill={color} 
                fontSize={9} 
                fontWeight="bold" 
                textAnchor="middle" 
                dominantBaseline="central"
            >
                {value}
            </text>
        </g>
    );
};

// Custom Label Badge for Average Line (Draggable)
const AvgLineBadge = ({ viewBox, value, offset = { dx: 0, dy: 0 }, onMouseDown }: any) => {
    if (!viewBox) return null;
    const { x, y } = viewBox;
    const badgeW = 90;
    const badgeH = 20;
    const posX = x + 8 + (offset?.dx || 0);
    const posY = y - badgeH - 6 + (offset?.dy || 0);

    return (
        <g 
            onMouseDown={onMouseDown}
            style={{ pointerEvents: 'all', cursor: 'grab' }}
            className="select-none"
        >
            <rect 
                x={posX} 
                y={posY} 
                width={badgeW} 
                height={badgeH} 
                rx={4} 
                fill="rgba(240, 253, 244, 0.98)" 
                stroke="#15803d" 
                strokeWidth={1.5} 
            />
            <text 
                x={posX + badgeW / 2} 
                y={posY + badgeH / 2} 
                fill="#15803d" 
                fontSize={10} 
                fontWeight="bold" 
                textAnchor="middle" 
                dominantBaseline="central"
            >
                {value}
            </text>
        </g>
    );
};

// Custom Visual Marker for Roll-off Points (X mark + Line + Label) with smart anti-collision staggering and Drag & Drop
const RollOffMarker = ({ cx, cy, label, color = "#ef4444", type = "f3", viewBox, offset = { dx: 0, dy: 0 }, onMouseDown }: any) => {
    if (!Number.isFinite(cx) || !Number.isFinite(cy)) return null;
    
    const chartWidth = viewBox?.width || 800;
    const chartHeight = viewBox?.height || 500;
    
    // Smart boundary detection
    const isNearRight = cx > chartWidth - 100;
    
    // Anti-collision offsets tailored for f3, f6, f10
    let baseDx = 46;
    let baseDy = -28;

    if (type === "f6") {
        baseDx = 60;
        baseDy = 4;
    } else if (type === "f10") {
        baseDx = 46;
        baseDy = 34;
    }

    if (isNearRight) {
        baseDx = -baseDx;
    }

    // Apply manual drag offset
    const finalDx = baseDx + (offset?.dx || 0);
    const finalDy = baseDy + (offset?.dy || 0);

    let badgeCenterX = cx + finalDx;
    let badgeCenterY = cy + finalDy;

    const badgeW = 76;
    const badgeH = 20;
    const rectX = badgeCenterX - badgeW / 2;
    const rectY = badgeCenterY - badgeH / 2;

    // Leader line connection points (from dot cx, cy to nearest edge of badge)
    const lineStartX = cx;
    const lineStartY = cy;
    const lineEndX = badgeCenterX > cx ? rectX : rectX + badgeW;
    const lineEndY = badgeCenterY;

    return (
        <g>
            {/* Target Mark: 'X' at the exact point & Ring & Guide line */}
            <g style={{ pointerEvents: 'none' }}>
                <line x1={cx - 4} y1={cy - 4} x2={cx + 4} y2={cy + 4} stroke={color} strokeWidth={2} />
                <line x1={cx - 4} y1={cy + 4} x2={cx + 4} y2={cy - 4} stroke={color} strokeWidth={2} />
                <circle cx={cx} cy={cy} r={7} fill="none" stroke={color} strokeWidth={1.5} opacity={0.7} />
                <line 
                    x1={lineStartX} 
                    y1={lineStartY} 
                    x2={lineEndX} 
                    y2={lineEndY} 
                    stroke={color} 
                    strokeWidth={1.2} 
                    strokeDasharray="2 2" 
                    strokeOpacity={0.85}
                />
            </g>

            {/* Draggable Label Text Background Badge */}
            <g 
                onMouseDown={onMouseDown} 
                style={{ pointerEvents: 'all', cursor: 'grab' }}
                className="select-none"
            >
                <rect 
                    x={rectX} 
                    y={rectY} 
                    width={badgeW} 
                    height={badgeH} 
                    fill="rgba(255, 255, 255, 0.98)" 
                    rx={4} 
                    stroke="#1e293b" 
                    strokeWidth={1.3} 
                />
                <text 
                    x={badgeCenterX} 
                    y={badgeCenterY} 
                    fill="#0f172a" 
                    fontSize={10} 
                    fontWeight="bold" 
                    textAnchor="middle" 
                    dominantBaseline="central"
                >
                    {label}
                </text>
            </g>
        </g>
    );
};

// Axis Input Component
const AxisInput = ({ value, onChange, className, style }: { value: number; onChange: (val: number | string) => void; className?: string; style?: React.CSSProperties }) => {
    const [localValue, setLocalValue] = useState<string | number>(value);
    
    useEffect(() => {
        setLocalValue(value);
    }, [value]);

    const handleBlur = () => {
        if (Number(localValue) !== value) {
            onChange(Number(localValue));
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            (e.target as HTMLInputElement).blur();
        }
    };

    return (
        <input
            type="number"
            value={localValue}
            onChange={(e) => setLocalValue(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            className={`absolute bg-white border-2 border-slate-900 text-black text-xs px-1 py-0.5 rounded shadow-sm focus:border-blue-700 focus:ring-1 focus:ring-blue-700 outline-none w-16 text-center z-20 font-bold ${className}`}
            style={style}
        />
    );
};

export const FrequencyAnalysisTool: React.FC = () => {
  // --- State ---
  const [rawData, setRawData] = useState<DataPoint[]>([]);
  const [fileName, setFileName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  
  // Controls
  const [smoothing, setSmoothing] = useState('unsmoothed'); 
  const [showPhase, setShowPhase] = useState(false);
  const [avgMode, setAvgMode] = useState('1'); 
  const [showLegend, setShowLegend] = useState(true);
  
  // Custom Calculation Range
  const [customStart, setCustomStart] = useState<number | string>(100);
  const [customEnd, setCustomEnd] = useState<number | string>(5000);
  const [customPoints, setCustomPoints] = useState<string>('1000');

  // Roll-off Detection Limit (Default increased to 200Hz)
  const [rollOffCeiling, setRollOffCeiling] = useState<number | string>(200);

  // Roll-off Visibility Toggles
  const [showF3, setShowF3] = useState(true);
  const [showF6, setShowF6] = useState(true);
  const [showF10, setShowF10] = useState(true);

  // Axis Configuration State
  const [axisConfig, setAxisConfig] = useState({
      xMin: 20,
      xMax: 20000,
      yMin: 50,
      yMax: 100
  });

  // Custom Tolerance (Editable)
  const [customTolerance, setCustomTolerance] = useState<number | string>(1.5);
  const [isEditingTolerance, setIsEditingTolerance] = useState(false);
  const toleranceInputRef = useRef<HTMLInputElement>(null);

  // --- Draggable Legend State ---
  const [legendPos, setLegendPos] = useState({ x: 0, y: 0 }); // Relative to chart container top-right by default, but we'll use absolute px
  const [isDraggingLegend, setIsDraggingLegend] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const legendRef = useRef<HTMLDivElement>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // --- Draggable Chart Badges State (f3, f6, f10, avg) ---
  const [badgeOffsets, setBadgeOffsets] = useState<{ [key: string]: { dx: number; dy: number } }>({
    avg: { dx: 0, dy: 0 },
    f3: { dx: 0, dy: 0 },
    f6: { dx: 0, dy: 0 },
    f10: { dx: 0, dy: 0 },
  });
  const [draggingBadge, setDraggingBadge] = useState<string | null>(null);
  const badgeDragStartRef = useRef<{ startX: number; startY: number; initDx: number; initDy: number }>({ startX: 0, startY: 0, initDx: 0, initDy: 0 });

  const handleBadgeMouseDown = (e: React.MouseEvent, key: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDraggingBadge(key);
    const current = badgeOffsets[key] || { dx: 0, dy: 0 };
    badgeDragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      initDx: current.dx,
      initDy: current.dy,
    };
  };

  const handleResetBadgePositions = () => {
    setBadgeOffsets({
      avg: { dx: 0, dy: 0 },
      f3: { dx: 0, dy: 0 },
      f6: { dx: 0, dy: 0 },
      f10: { dx: 0, dy: 0 },
    });
  };

  const hasCustomBadgeOffsets = Object.values(badgeOffsets).some(o => Math.abs(o.dx) > 1 || Math.abs(o.dy) > 1);

  // Initialize Legend Position (default Top Right)
  useEffect(() => {
    if (chartContainerRef.current && legendPos.x === 0 && legendPos.y === 0) {
        // Initial offset
        setLegendPos({ x: chartContainerRef.current.offsetWidth - 280, y: 20 });
    }
  }, [chartContainerRef.current]);


  // --- Derived Data ---
  
  const processedData = useMemo(() => {
    if (rawData.length === 0) return [];
    let oct: number | null = null;
    if (smoothing === '3') oct = 1/3;
    if (smoothing === '6') oct = 1/6;
    if (smoothing === '12') oct = 1/12;
    
    return applySmoothing(rawData, oct);
  }, [rawData, smoothing]);

  const calculationResult = useMemo(() => {
    if (processedData.length === 0) return null;

    let rangeStart = 0;
    let rangeEnd = 0;
    let avgValue = 0;
    let isValid = false;

    let pointsArr: number[] | null = null;
    
    // 1. Determine Average Range
    if (avgMode === '1') { // 300Hz ~ 3000Hz
        rangeStart = 300;
        rangeEnd = 3000;
    } else if (avgMode === '2') { // 100Hz ~ 1000Hz
        rangeStart = 100;
        rangeEnd = 1000;
    } else if (avgMode === '4') { // Custom
        rangeStart = Number(customStart);
        rangeEnd = Number(customEnd);
    } else if (avgMode === '3') { // Specific Points
        const points = [500, 1000, 1500, 2000];
        let total = 0;
        points.forEach(f => total += getMagAtFreq(processedData, f));
        avgValue = total / points.length;
        rangeStart = 500;
        rangeEnd = 2000;
        pointsArr = points;
        isValid = true;
        // Proceed to roll-off calculation directly below
    } else if (avgMode === '5') { // Custom specific points
        const points = customPoints.split(',').map(s => parseFloat(s.trim())).filter(n => !isNaN(n) && n > 0);
        if (points.length > 0) {
            let total = 0;
            points.forEach(f => total += getMagAtFreq(processedData, f));
            avgValue = total / points.length;
            
            if (points.length === 1) {
                // For a single point, make the range span 1 octave around it just for visual representation
                rangeStart = points[0] / 2;
                rangeEnd = points[0] * 2;
            } else {
                rangeStart = Math.min(...points);
                rangeEnd = Math.max(...points);
            }
            pointsArr = points;
            isValid = true;
        }
    }

    // 2. Calculate Average
    if (avgMode === '1' || avgMode === '2' || avgMode === '4') {
        if (rangeStart > 0 && rangeEnd > rangeStart) {
            let sum = 0;
            let count = 0;
            for (let p of processedData) {
                if (p.freq >= rangeStart && p.freq <= rangeEnd) {
                    sum += p.mag;
                    count++;
                }
            }
            if (count > 0) {
                avgValue = sum / count;
                isValid = true;
            }
        }
    }

    if (!isValid) return null;

    // 3. Low Frequency Roll-off Detection (Interpolated for Accuracy)
    // 獨立的搜尋上限
    const searchCeiling = Number(rollOffCeiling);
    
    // 使用插值函數尋找精確的交叉點
    const f3 = findFreqAtMagDescending(processedData, avgValue - 3, searchCeiling);
    const f6 = findFreqAtMagDescending(processedData, avgValue - 6, searchCeiling);
    const f10 = findFreqAtMagDescending(processedData, avgValue - 10, searchCeiling);

    return { 
        avg: avgValue, 
        calcStart: rangeStart,
        calcEnd: rangeEnd, 
        type: 'range',
        points: pointsArr,
        rollOff: { f3, f6, f10 }
    };
  }, [processedData, avgMode, customStart, customEnd, customPoints, rollOffCeiling]);

  // Generate Y-axis ticks
  const yTicks = useMemo(() => {
    const ticks = [];
    const min = Math.floor(axisConfig.yMin / 10) * 10;
    const max = Math.ceil(axisConfig.yMax / 10) * 10;
    for (let i = min; i <= max; i += 10) {
        ticks.push(i);
    }
    return ticks;
  }, [axisConfig.yMin, axisConfig.yMax]);


  // --- Handlers ---
  
  // Auto-scale function
  const autoScaleY = (data: DataPoint[]) => {
      if (!data || data.length === 0) return;
      const mags = data.map(d => d.mag);
      const minMag = Math.min(...mags);
      const maxMag = Math.max(...mags);
      
      // Round to nice numbers (padding 5dB, round to nearest 10)
      const yMin = Math.floor((minMag - 5) / 10) * 10;
      const yMax = Math.ceil((maxMag + 5) / 10) * 10;
      
      setAxisConfig(prev => ({
          ...prev,
          yMin: yMin,
          yMax: yMax
      }));
  };

  const handleFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result;
      if (typeof text === 'string') {
        const data = parseAudioData(text);
        if (data.length > 0) {
            setRawData(data);
            setFileName(file.name);
            autoScaleY(data); // Auto-scale on load
        } else {
            alert("無法解析檔案，請確認格式。");
        }
      }
    };
    reader.readAsText(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) handleFileUpload(e.dataTransfer.files[0]);
  };

  const updateAxis = (key: keyof typeof axisConfig, val: string | number) => {
      setAxisConfig(prev => ({ ...prev, [key]: Number(val) }));
  };
  
  // Manual trigger for auto-scale
  const handleManualAutoScale = () => {
      if (processedData.length > 0) {
          autoScaleY(processedData);
      }
  };

  // Export Chart Function
  const handleExportChart = async (mode: 'copy' | 'download') => {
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
              a.download = `FrequencyResponse_${new Date().getTime()}.png`;
              a.href = dataUrl;
              a.click();
          }
      } catch (err) {
          console.error("Export failed", err);
          alert("輸出失敗，可能因為預覽框架的安全限制。請嘗試點擊右上角「在新分頁開啟 (Open in New Tab)」後再試一次！");
      }
  };

  useEffect(() => {
    if (isEditingTolerance && toleranceInputRef.current) {
        toleranceInputRef.current.focus();
    }
  }, [isEditingTolerance]);


  // --- Legend Drag Handling ---
  const handleLegendMouseDown = (e: React.MouseEvent) => {
      e.preventDefault();
      setIsDraggingLegend(true);
      dragStartRef.current = {
          x: e.clientX - legendPos.x,
          y: e.clientY - legendPos.y
      };
  };

  useEffect(() => {
      const handleMouseMove = (e: MouseEvent) => {
          if (!isDraggingLegend) return;
          
          let newX = e.clientX - dragStartRef.current.x;
          let newY = e.clientY - dragStartRef.current.y;

          // Simple Bounds Check (Optional, but good for UX)
          if (chartContainerRef.current) {
              const bounds = chartContainerRef.current.getBoundingClientRect();
              const legendRect = legendRef.current?.getBoundingClientRect();
              const w = legendRect ? legendRect.width : 200;
              const h = legendRect ? legendRect.height : 100;
              
              // Ensure we don't drag it totally off screen relative to the container
              // We are using absolute positioning inside the container
              // Note: clientX is global, so our offset logic handles the delta.
              // Just clamping to sensible values inside container
              newX = Math.max(0, Math.min(newX, chartContainerRef.current.offsetWidth - w));
              newY = Math.max(0, Math.min(newY, chartContainerRef.current.offsetHeight - h));
          }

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

  // --- Badge Dragging Effect ---
  useEffect(() => {
      const handleBadgeMouseMove = (e: MouseEvent) => {
          if (!draggingBadge) return;
          const deltaX = e.clientX - badgeDragStartRef.current.startX;
          const deltaY = e.clientY - badgeDragStartRef.current.startY;
          setBadgeOffsets(prev => ({
              ...prev,
              [draggingBadge]: {
                  dx: badgeDragStartRef.current.initDx + deltaX,
                  dy: badgeDragStartRef.current.initDy + deltaY,
              }
          }));
      };

      const handleBadgeMouseUp = () => {
          setDraggingBadge(null);
      };

      if (draggingBadge) {
          window.addEventListener('mousemove', handleBadgeMouseMove);
          window.addEventListener('mouseup', handleBadgeMouseUp);
      }
      return () => {
          window.removeEventListener('mousemove', handleBadgeMouseMove);
          window.removeEventListener('mouseup', handleBadgeMouseUp);
      };
  }, [draggingBadge]);


  return (
    <div 
        className={`h-full flex flex-col bg-slate-50 text-slate-800 p-6 overflow-hidden relative transition-all ${isDragging ? 'ring-4 ring-inset ring-blue-500/50 bg-slate-100/50' : ''}`}
        onDrop={onDrop}
        onDragOver={(e) => {e.preventDefault(); setIsDragging(true);}}
        onDragLeave={(e) => {
            // Only set dragging to false if we leave the main container, not its children
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                setIsDragging(false);
            }
        }}
    >
      
      {/* Header */}
      <div className="flex justify-between items-center border-b-2 border-slate-900 pb-4 mb-6 shrink-0">
        <div className="flex items-center gap-3">
          <img 
            src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAZABkDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigD//2Q==" 
            alt="Logo" 
            className="w-10 h-10 rounded object-cover border-2 border-slate-200 shadow-sm"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Frequency Response Analysis</h1>
            <p className="text-xs text-slate-500 font-bold tracking-wide">Tolerance Monitor • Roll-off Detection</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
             {processedData.length > 0 && (
                <>
                  <div className="flex items-center gap-2">
                    {hasCustomBadgeOffsets && (
                        <button 
                            onClick={handleResetBadgePositions}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border-2 border-amber-600 text-amber-900 rounded-lg text-xs font-bold transition-colors shadow-sm"
                            title="Reset all dragged tag positions to default"
                        >
                            <RotateCcw className="w-3 h-3 text-amber-700" />
                            <span className="hidden sm:inline">Reset Tags</span>
                        </button>
                    )}
                    <button 
                        onClick={() => setShowLegend(!showLegend)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 border-2 rounded-lg text-xs font-bold transition-colors shadow-sm ${showLegend ? 'bg-indigo-50 border-indigo-600 text-indigo-700' : 'bg-white hover:bg-slate-50 border-slate-900 text-slate-700'}`}
                        title={showLegend ? "Hide Legend" : "Show Legend"}
                    >
                        {showLegend ? <Eye className="w-3 h-3 text-indigo-600" /> : <EyeOff className="w-3 h-3 text-slate-500" />}
                        <span className="hidden sm:inline">Legend</span>
                    </button>
                    <button 
                        onClick={() => handleExportChart('copy')}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border-2 border-slate-900 rounded-lg text-xs transition-colors text-slate-900 font-bold shadow-sm"
                        title="Copy Chart Image"
                    >
                        <Copy className="w-3 h-3 text-slate-700" />
                        <span className="hidden sm:inline">Copy</span>
                    </button>
                    <button 
                        onClick={() => handleExportChart('download')}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-slate-50 border-2 border-slate-900 rounded-lg text-xs transition-colors text-slate-900 font-bold shadow-sm"
                        title="Save Chart Image"
                    >
                        <Download className="w-3 h-3 text-slate-700" />
                        <span className="hidden sm:inline">Save</span>
                    </button>
                  </div>
                  <div className="h-6 w-0.5 bg-slate-900"></div>
                  <button 
                      onClick={handleManualAutoScale}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow-md shadow-indigo-900/10 border-2 border-indigo-900"
                      title="Auto Scale Y-Axis"
                  >
                      <Maximize className="w-3 h-3" /> Auto Scale
                  </button>
                </>
             )}
            <div className="text-sm text-slate-600 font-mono pl-2 border-l-2 border-slate-900 font-bold">
                {fileName ? `File: ${fileName}` : 'No file loaded'}
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-0 flex-1">
        
        {/* Left Panel */}
        <div className="lg:col-span-1 flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">

            <div className="bg-white rounded-xl p-5 border-2 border-slate-900 shadow-sm space-y-6">
                
                {/* Smoothing (Dropdown Style) */}
                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-2">
                        <Move className="w-3 h-3" /> Smoothing
                    </label>
                    <div className="relative">
                        <select 
                            value={smoothing}
                            onChange={(e) => setSmoothing(e.target.value)}
                            className="w-full bg-slate-50 border-2 border-slate-900 text-slate-900 text-sm rounded-lg p-2.5 outline-none appearance-none cursor-pointer focus:border-blue-700 transition-colors font-bold"
                        >
                            <option value="unsmoothed">Raw (Unsmoothed)</option>
                            <option value="3">1/3 Octave</option>
                            <option value="6">1/6 Octave</option>
                            <option value="12">1/12 Octave</option>
                        </select>
                        <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-slate-900 pointer-events-none" />
                    </div>
                </div>

                {/* Phase */}
                <div className="flex items-center justify-between bg-slate-50 p-3 rounded-lg border-2 border-slate-900">
                    <label className="text-xs font-bold text-slate-600">Show Phase</label>
                    <button onClick={() => setShowPhase(!showPhase)} className={`w-10 h-5 rounded-full p-0.5 transition-colors border border-slate-500 ${showPhase ? 'bg-indigo-600' : 'bg-slate-300'}`}>
                        <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform border border-slate-200 ${showPhase ? 'translate-x-5' : 'translate-x-0'}`} />
                    </button>
                </div>

                {/* Calculation */}
                <div>
                    <label className="flex items-center gap-2 text-xs font-bold text-slate-600 mb-2">
                        <Settings className="w-3 h-3" /> Analysis Range
                    </label>
                    
                    {/* Range Select */}
                    <div className="mb-3">
                        <div className="relative">
                            <select value={avgMode} onChange={(e) => setAvgMode(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-900 text-slate-900 text-sm rounded-lg p-2.5 outline-none appearance-none font-bold">
                                <option value="1">Midband (300Hz - 3kHz)</option>
                                <option value="2">Low-Mid (100Hz - 1kHz)</option>
                                <option value="3">Points (500, 1k, 1.5k, 2k)</option>
                                <option value="5">Custom Point(s)</option>
                                <option value="4">Custom Range</option>
                            </select>
                            <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-slate-900 pointer-events-none" />
                        </div>
                    </div>

                    {avgMode === '4' && (
                        <div className="flex gap-2 mb-3">
                            <input type="number" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-900 rounded px-3 py-2 text-xs text-center font-mono outline-none focus:border-blue-700 text-slate-900 font-bold" placeholder="Start Hz" />
                            <input type="number" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-full bg-slate-50 border-2 border-slate-900 rounded px-3 py-2 text-xs text-center font-mono outline-none focus:border-blue-700 text-slate-900 font-bold" placeholder="End Hz" />
                        </div>
                    )}
                    
                    {avgMode === '5' && (
                        <div className="mb-3">
                            <input 
                                type="text" 
                                value={customPoints} 
                                onChange={(e) => setCustomPoints(e.target.value)} 
                                className="w-full bg-slate-50 border-2 border-slate-900 rounded px-3 py-2 text-xs text-center font-mono outline-none focus:border-blue-700 text-slate-900 font-bold" 
                                placeholder="e.g. 1000 or 500,1000,2000" 
                                title="Enter one or more frequencies separated by commas"
                            />
                            <p className="text-xs text-slate-500 mt-1 text-center font-medium">Use commas for multiple points avg</p>
                        </div>
                    )}

                    {/* Roll-off Limit Input */}
                    <div className="flex flex-col gap-2 bg-slate-50 p-3 rounded-lg border-2 border-slate-900 mt-4">
                        <div className="flex items-center justify-between">
                            <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
                                <Filter className="w-3 h-3" />
                                Roll-off Ceiling
                            </label>
                            <div className="flex items-center gap-1.5">
                                <input 
                                    type="number" 
                                    value={rollOffCeiling}
                                    onChange={(e) => setRollOffCeiling(e.target.value)}
                                    className="w-16 bg-white border-2 border-slate-900 rounded px-2 py-1 text-xs text-center text-slate-900 focus:border-blue-700 outline-none font-mono font-bold"
                                />
                                <span className="text-xs text-slate-500 font-bold">Hz</span>
                            </div>
                        </div>
                        
                        <div className="pt-2 border-t border-slate-200">
                            <label className="text-xs font-bold text-slate-600 mb-2 block">Display Markers</label>
                            <div className="flex items-center gap-4">
                                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input type="checkbox" checked={showF3} onChange={(e) => setShowF3(e.target.checked)} className="accent-red-600 w-3.5 h-3.5" /> -3dB
                                </label>
                                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input type="checkbox" checked={showF6} onChange={(e) => setShowF6(e.target.checked)} className="accent-red-600 w-3.5 h-3.5" /> -6dB
                                </label>
                                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                                    <input type="checkbox" checked={showF10} onChange={(e) => setShowF10(e.target.checked)} className="accent-red-600 w-3.5 h-3.5" /> -10dB
                                </label>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Stats */}
                {calculationResult && (
                    <div className="bg-slate-50 rounded-lg p-4 border-2 border-slate-900 space-y-4">
                        <div>
                            <div className="text-xs font-bold text-slate-500 mb-1">
                                {calculationResult.points && calculationResult.points.length === 1 ? 'Reference Level' : 'Calculated Average'}
                            </div>
                            <div className="text-3xl font-bold text-green-700 tracking-tight flex items-baseline gap-1">
                                {calculationResult.avg.toFixed(2)} <span className="text-sm font-bold text-slate-600">dB</span>
                            </div>
                            <div className="text-xs text-slate-600 mt-1 flex flex-col gap-0.5 font-medium">
                                {calculationResult.points ? (
                                    <div className="flex items-center gap-1">
                                        <CheckCircle className="w-3 h-3 text-green-600 shrink-0" />
                                        Point(s): {calculationResult.points.join(', ')} Hz
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-1">
                                        <CheckCircle className="w-3 h-3 text-green-600 shrink-0" />
                                        Range: {calculationResult.calcStart} - {calculationResult.calcEnd} Hz
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Roll-off Stats */}
                        {calculationResult.rollOff && (
                            <div className="pt-4 border-t-2 border-slate-900">
                                <div className="text-xs font-bold text-slate-600 mb-3 flex items-center gap-1">
                                    <ArrowDownCircle className="w-3 h-3 text-red-600" />
                                    Low Freq Roll-off
                                    <span className="ml-auto opacity-50">(&lt;{rollOffCeiling}Hz)</span>
                                </div>
                                <div className="grid grid-cols-3 gap-2 text-center">
                                    <div className="bg-white rounded-lg p-2 border-2 border-slate-900 shadow-sm">
                                        <div className="text-xs font-bold text-red-600 mb-0.5">-3dB</div>
                                        <div className="font-mono text-xs font-bold text-slate-900">{calculationResult.rollOff.f3 ? `${Math.round(calculationResult.rollOff.f3)}` : '-'}</div>
                                    </div>
                                    <div className="bg-white rounded-lg p-2 border-2 border-slate-900 shadow-sm">
                                        <div className="text-xs font-bold text-red-600 mb-0.5">-6dB</div>
                                        <div className="font-mono text-xs font-bold text-slate-900">{calculationResult.rollOff.f6 ? `${Math.round(calculationResult.rollOff.f6)}` : '-'}</div>
                                    </div>
                                    <div className="bg-white rounded-lg p-2 border-2 border-slate-900 shadow-sm">
                                        <div className="text-xs font-bold text-red-600 mb-0.5">-10dB</div>
                                        <div className="font-mono text-xs font-bold text-slate-900">{calculationResult.rollOff.f10 ? `${Math.round(calculationResult.rollOff.f10)}` : '-'}</div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>

        {/* Right Panel: Chart */}
        <div ref={chartContainerRef} className="lg:col-span-3 bg-white rounded-xl border-2 border-slate-900 shadow-sm flex flex-col p-1 relative group overflow-hidden min-h-[400px]">
            
            {/* --- Interactive Axis Inputs --- */}
            
            {/* Y Max (Top Left) */}
            <AxisInput 
                value={axisConfig.yMax} 
                onChange={(v) => updateAxis('yMax', v)} 
                style={{ top: '20px', left: '10px' }} 
            />

            {/* Y Min (Bottom Left) */}
            <AxisInput 
                value={axisConfig.yMin} 
                onChange={(v) => updateAxis('yMin', v)} 
                style={{ bottom: '45px', left: '10px' }} 
            />

            {/* X Min (Bottom Left, Right of Y Axis) */}
            <AxisInput 
                value={axisConfig.xMin} 
                onChange={(v) => updateAxis('xMin', v)} 
                style={{ bottom: '10px', left: '60px' }} 
            />

            {/* X Max (Bottom Right) */}
            <AxisInput 
                value={axisConfig.xMax} 
                onChange={(v) => updateAxis('xMax', v)} 
                style={{ bottom: '10px', right: '60px' }} 
            />


            {/* Draggable Chart Info Overlay (Legend) */}
            {showLegend && calculationResult && (
                <div 
                    ref={legendRef}
                    className="absolute z-30 bg-white/95 backdrop-blur-md rounded-xl border-2 border-slate-900 text-xs text-slate-800 shadow-lg flex flex-col min-w-[240px]"
                    style={{ 
                        left: legendPos.x, 
                        top: legendPos.y,
                        cursor: isDraggingLegend ? 'grabbing' : 'auto' 
                    }}
                >
                    {/* Drag Handle Header */}
                    <div 
                        onMouseDown={handleLegendMouseDown}
                        className="flex items-center justify-between px-3 py-2 border-b-2 border-slate-900 bg-slate-100 rounded-t-xl cursor-grab active:cursor-grabbing hover:bg-slate-200 transition-colors"
                    >
                         <div className="flex items-center gap-2">
                            <Info className="w-3 h-3 text-blue-600" />
                            <span className="font-bold text-blue-700 text-xs">Tolerance Monitor</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <GripHorizontal className="w-4 h-4 text-slate-400" />
                            <button 
                                onClick={(e) => { e.stopPropagation(); setShowLegend(false); }}
                                className="text-slate-400 hover:text-slate-900 p-0.5 rounded hover:bg-slate-300 transition-colors"
                                title="Hide Legend"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                    
                    <div className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 px-4 py-3 items-center">
                        <span className="text-slate-500 font-bold text-xs">
                            {calculationResult.points ? 'Point(s)' : 'Avg Range'}
                        </span>
                        <span className="text-slate-900 font-mono text-right pointer-events-none font-bold text-xs whitespace-nowrap" title={calculationResult.points ? calculationResult.points.join(', ') + ' Hz' : ''}>
                            {calculationResult.points ? calculationResult.points.join(', ') : `${calculationResult.calcStart} - ${calculationResult.calcEnd} Hz`}
                        </span>
                        
                        <span className="text-slate-500 font-bold text-xs">
                            {calculationResult.points && calculationResult.points.length === 1 ? 'Ref Level' : 'Avg Level'}
                        </span>
                        <span className="text-slate-900 font-mono font-bold text-right pointer-events-none">{calculationResult.avg.toFixed(2)} dB</span>
                        
                        <div className="col-span-2 h-0.5 bg-slate-900 my-1"></div>
                        
                        <span className="text-yellow-700 font-bold text-xs">Wide Band</span>
                        <span className="text-yellow-700 font-mono text-right pointer-events-none font-bold">+/- 6.0 dB</span>
                        
                        <span className="text-green-700 font-bold text-xs">Std Band</span>
                        <span className="text-green-700 font-mono text-right pointer-events-none font-bold">+/- 3.0 dB</span>
                        
                        <span className="text-blue-600 font-bold text-xs flex items-center gap-1">
                            Custom Band
                            <Edit2 className="w-3 h-3 cursor-pointer opacity-50 hover:opacity-100" onClick={() => setIsEditingTolerance(true)} />
                        </span>
                        
                        {isEditingTolerance ? (
                            <div className="flex items-center justify-end">
                                <span className="text-blue-600 mr-1">+/-</span>
                                <input 
                                    ref={toleranceInputRef}
                                    type="number" 
                                    className="w-12 bg-white text-slate-900 px-1 py-0.5 rounded text-xs border-2 border-blue-600 outline-none text-right font-bold"
                                    value={customTolerance}
                                    onChange={(e) => setCustomTolerance(e.target.value)}
                                    onBlur={() => setIsEditingTolerance(false)}
                                    onKeyDown={(e) => e.key === 'Enter' && setIsEditingTolerance(false)}
                                    step="0.5"
                                />
                            </div>
                        ) : (
                            <span 
                                className="text-blue-700 font-mono cursor-pointer hover:bg-slate-100 px-1 rounded transition-colors text-right font-bold"
                                onDoubleClick={() => setIsEditingTolerance(true)}
                                title="Double click to edit"
                            >
                                +/- {Number(customTolerance).toFixed(1)} dB
                            </span>
                        )}
                    </div>
                </div>
            )}

            {processedData.length > 0 ? (
                <div className="w-full h-full min-h-[500px] bg-white rounded-lg overflow-hidden">
                     <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={processedData} margin={{ top: 20, right: 35, left: 10, bottom: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#000000" strokeOpacity={0.25} strokeWidth={1} />
                            <XAxis 
                                dataKey="freq" 
                                scale="log" 
                                domain={[axisConfig.xMin, axisConfig.xMax]} 
                                type="number" 
                                ticks={LOG_TICKS}
                                tickFormatter={(tick) => tick >= 1000 ? `${tick/1000}k` : tick}
                                stroke="#000000"
                                tick={{fill: '#000000', fontSize: 10, fontWeight: 'bold'}}
                                allowDataOverflow={true}
                                label={{ value: 'Frequency (Hz)', position: 'bottom', offset: 0, fill: '#000000', fontSize: 10, fontWeight: 'bold' }}
                            />
                            <YAxis 
                                yAxisId="mag"
                                domain={[axisConfig.yMin, axisConfig.yMax]}
                                type="number"
                                ticks={yTicks}
                                allowDataOverflow={true}
                                tick={{fill: '#000000', fontSize: 10, fontWeight: 'bold'}}
                                stroke="#000000"
                                label={{ value: 'Magnitude (dB)', angle: -90, position: 'insideLeft', fill: '#000000', fontSize: 10, fontWeight: 'bold' }}
                            />
                            <YAxis 
                                yAxisId="phase" 
                                orientation="right" 
                                domain={[-180, 180]} 
                                hide={!showPhase}
                                stroke="#6366f1"
                                tick={{fill: '#6366f1', fontSize: 10}}
                                label={showPhase ? { value: 'Phase (deg)', angle: 90, position: 'insideRight', fill: '#6366f1', fontSize: 10 } : ''}
                            />
                            
                            <Tooltip 
                                contentStyle={{ backgroundColor: '#ffffff', borderColor: '#000000', color: '#000000', borderRadius: '4px', borderWidth: '2px', fontSize: '12px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                                itemStyle={{ padding: 0 }}
                                labelFormatter={(label) => `Freq: ${Number(label).toFixed(1)} Hz`}
                                formatter={(value, name) => [Number(value).toFixed(2), name === 'Magnitude' ? 'dB' : 'Deg']}
                            />

                            {/* --- Tolerance Bands --- */}

                            {calculationResult && (
                                <>
                                    {/* 1. +/- 6dB (Yellow) */}
                                    <ReferenceArea 
                                        yAxisId="mag"
                                        x1={axisConfig.xMin} 
                                        x2={axisConfig.xMax} 
                                        y1={calculationResult.avg - 6} 
                                        y2={calculationResult.avg + 6} 
                                        fill="#eab308" 
                                        fillOpacity={0.08} 
                                        strokeOpacity={0}
                                        ifOverflow="extendDomain"
                                    />

                                    {/* 2. +/- 3dB (Green) */}
                                    <ReferenceArea 
                                        yAxisId="mag"
                                        x1={axisConfig.xMin} 
                                        x2={axisConfig.xMax} 
                                        y1={calculationResult.avg - 3} 
                                        y2={calculationResult.avg + 3} 
                                        fill="#22c55e" 
                                        fillOpacity={0.12} 
                                        strokeOpacity={0}
                                        ifOverflow="extendDomain"
                                    />

                                    {/* 3. +/- Custom dB (Blue) */}
                                    {Math.abs(Number(customTolerance) - 3) > 0.05 && Math.abs(Number(customTolerance) - 6) > 0.05 && (
                                        <ReferenceArea 
                                            yAxisId="mag"
                                            x1={axisConfig.xMin} 
                                            x2={axisConfig.xMax} 
                                            y1={calculationResult.avg - Number(customTolerance)} 
                                            y2={calculationResult.avg + Number(customTolerance)} 
                                            fill="#3b82f6" 
                                            fillOpacity={0.15} 
                                            strokeOpacity={0}
                                            ifOverflow="extendDomain"
                                        />
                                    )}
                                </>
                            )}

                            {/* --- Tolerance Lines & Labels --- */}
                            {calculationResult && (
                                <>
                                    {/* Standard +6/-6 dB lines */}
                                    <ReferenceLine yAxisId="mag" y={calculationResult.avg + 6} stroke="#eab308" strokeDasharray="3 3" strokeOpacity={0.85}>
                                        <Label content={(props: any) => <ToleranceLabelBadge {...props} value="+6 dB" color="#ca8a04" position="right" />} />
                                    </ReferenceLine>
                                    <ReferenceLine yAxisId="mag" y={calculationResult.avg - 6} stroke="#eab308" strokeDasharray="3 3" strokeOpacity={0.85}>
                                        <Label content={(props: any) => <ToleranceLabelBadge {...props} value="-6 dB" color="#ca8a04" position="right" />} />
                                    </ReferenceLine>

                                    {/* Standard +3/-3 dB lines */}
                                    <ReferenceLine yAxisId="mag" y={calculationResult.avg + 3} stroke="#22c55e" strokeDasharray="3 3" strokeOpacity={0.85}>
                                        <Label content={(props: any) => <ToleranceLabelBadge {...props} value="+3 dB" color="#16a34a" position="right" />} />
                                    </ReferenceLine>
                                    <ReferenceLine yAxisId="mag" y={calculationResult.avg - 3} stroke="#22c55e" strokeDasharray="3 3" strokeOpacity={0.85}>
                                        <Label content={(props: any) => <ToleranceLabelBadge {...props} value="-3 dB" color="#16a34a" position="right" />} />
                                    </ReferenceLine>

                                    {/* Custom tolerance lines on LEFT side so they never collide with right-side standard labels */}
                                    {Math.abs(Number(customTolerance) - 3) > 0.05 && Math.abs(Number(customTolerance) - 6) > 0.05 && (
                                        <>
                                            <ReferenceLine yAxisId="mag" y={calculationResult.avg + Number(customTolerance)} stroke="#3b82f6" strokeDasharray="2 2" strokeOpacity={0.9}>
                                                <Label content={(props: any) => <ToleranceLabelBadge {...props} value={`+${Number(customTolerance)} dB`} color="#2563eb" position="left" />} />
                                            </ReferenceLine>
                                            <ReferenceLine yAxisId="mag" y={calculationResult.avg - Number(customTolerance)} stroke="#3b82f6" strokeDasharray="2 2" strokeOpacity={0.9}>
                                                <Label content={(props: any) => <ToleranceLabelBadge {...props} value={`-${Number(customTolerance)} dB`} color="#2563eb" position="left" />} />
                                            </ReferenceLine>
                                        </>
                                    )}
                                </>
                            )}

                            {/* --- Roll-off Markers (Updated with Custom X + Line + Text) --- */}
                            {/* Guide Lines (Faint, Vertical) */}
                            {showF3 && calculationResult?.rollOff?.f3 && (
                                <ReferenceLine yAxisId="mag" x={calculationResult.rollOff.f3} stroke="#ef4444" strokeOpacity={0.3} strokeDasharray="2 2" />
                            )}
                            {showF6 && calculationResult?.rollOff?.f6 && (
                                <ReferenceLine yAxisId="mag" x={calculationResult.rollOff.f6} stroke="#ef4444" strokeOpacity={0.3} strokeDasharray="2 2" />
                            )}
                            {showF10 && calculationResult?.rollOff?.f10 && (
                                <ReferenceLine yAxisId="mag" x={calculationResult.rollOff.f10} stroke="#ef4444" strokeOpacity={0.3} strokeDasharray="2 2" />
                            )}

                            {/* The Custom Markers on Curve */}
                            {showF3 && calculationResult?.rollOff?.f3 && (
                                <ReferenceDot 
                                    yAxisId="mag" 
                                    x={calculationResult.rollOff.f3} 
                                    y={calculationResult.avg - 3} 
                                    shape={(props: any) => (
                                        <RollOffMarker 
                                            {...props} 
                                            type="f3" 
                                            label={`f3: ${calculationResult.rollOff.f3!.toFixed(1)}Hz`} 
                                            offset={badgeOffsets.f3}
                                            onMouseDown={(e: any) => handleBadgeMouseDown(e, 'f3')}
                                        />
                                    )}
                                />
                            )}
                            {showF6 && calculationResult?.rollOff?.f6 && (
                                <ReferenceDot 
                                    yAxisId="mag" 
                                    x={calculationResult.rollOff.f6} 
                                    y={calculationResult.avg - 6} 
                                    shape={(props: any) => (
                                        <RollOffMarker 
                                            {...props} 
                                            type="f6" 
                                            label={`f6: ${calculationResult.rollOff.f6!.toFixed(1)}Hz`} 
                                            offset={badgeOffsets.f6}
                                            onMouseDown={(e: any) => handleBadgeMouseDown(e, 'f6')}
                                        />
                                    )}
                                />
                            )}
                            {showF10 && calculationResult?.rollOff?.f10 && (
                                <ReferenceDot 
                                    yAxisId="mag" 
                                    x={calculationResult.rollOff.f10} 
                                    y={calculationResult.avg - 10} 
                                    shape={(props: any) => (
                                        <RollOffMarker 
                                            {...props} 
                                            type="f10" 
                                            label={`f10: ${calculationResult.rollOff.f10!.toFixed(1)}Hz`} 
                                            offset={badgeOffsets.f10}
                                            onMouseDown={(e: any) => handleBadgeMouseDown(e, 'f10')}
                                        />
                                    )}
                                />
                            )}

                            {/* Average Line */}
                            {calculationResult && (
                                <ReferenceLine
                                    yAxisId="mag"
                                    segment={[
                                        { x: calculationResult.calcStart, y: calculationResult.avg },
                                        { x: calculationResult.calcEnd, y: calculationResult.avg }
                                    ]}
                                    stroke="#16a34a"
                                    strokeDasharray="5 5"
                                    strokeWidth={2.5}
                                    label={showLegend ? (props: any) => (
                                        <AvgLineBadge 
                                            {...props} 
                                            offset={badgeOffsets.avg}
                                            onMouseDown={(e: any) => handleBadgeMouseDown(e, 'avg')}
                                            value={(calculationResult.points && calculationResult.points.length === 1) 
                                                ? `REF: ${calculationResult.avg.toFixed(1)} dB` 
                                                : `AVG: ${calculationResult.avg.toFixed(1)} dB`
                                            } 
                                        />
                                    ) : undefined}
                                />
                            )}

                            {/* Calc Boundaries / Points */}
                            {calculationResult && !calculationResult.points && (
                                <>
                                    <ReferenceLine yAxisId="mag" x={calculationResult.calcStart} stroke="#16a34a" strokeOpacity={0.5} strokeDasharray="2 2">
                                        <Label content={(props: any) => <BoundaryLabelBadge {...props} value={`${calculationResult.calcStart}Hz`} color="#15803d" />} />
                                    </ReferenceLine>
                                    <ReferenceLine yAxisId="mag" x={calculationResult.calcEnd} stroke="#16a34a" strokeOpacity={0.5} strokeDasharray="2 2">
                                        <Label content={(props: any) => <BoundaryLabelBadge {...props} value={`${calculationResult.calcEnd}Hz`} color="#15803d" />} />
                                    </ReferenceLine>
                                </>
                            )}
                            {calculationResult && calculationResult.points && calculationResult.points.map((pt, i) => (
                                <ReferenceLine key={i} yAxisId="mag" x={pt} stroke="#16a34a" strokeOpacity={0.5} strokeDasharray="4 4">
                                    <Label content={(props: any) => <BoundaryLabelBadge {...props} value={`${pt}Hz`} color="#15803d" />} />
                                </ReferenceLine>
                            ))}
                            
                            {/* Phase Curve */}
                            {showPhase && (
                                <Line 
                                    yAxisId="phase"
                                    type="monotone" 
                                    dataKey="phase" 
                                    stroke="#6366f1" 
                                    dot={false} 
                                    strokeWidth={1} 
                                    strokeOpacity={0.6}
                                    name="Phase"
                                    isAnimationActive={false}
                                />
                            )}

                            {/* Mag Curve */}
                            <Line 
                                yAxisId="mag"
                                type="monotone" 
                                dataKey="mag" 
                                stroke="#3b82f6" 
                                dot={false} 
                                strokeWidth={2} 
                                name="Magnitude"
                                isAnimationActive={false}
                            />

                        </LineChart>
                     </ResponsiveContainer>
                </div>
            ) : (
                <div className="flex-grow flex flex-col items-center justify-center text-slate-400 bg-white rounded-lg border-2 border-dashed border-slate-300 relative">
                    <input type="file" accept=".txt,.frd" onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" />
                    <div className="p-4 bg-slate-50 shadow-sm border-2 border-slate-200 rounded-full mb-4">
                        <Upload className="w-10 h-10 text-slate-500" />
                    </div>
                    <p className="font-bold text-slate-700 text-lg">Drop Measurement File</p>
                    <p className="text-sm mt-2 font-medium text-slate-500">.txt or .frd format</p>
                </div>
            )}
        </div>

      </div>
    </div>
  );
};