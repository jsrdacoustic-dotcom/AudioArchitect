import React from 'react';
import { Activity, RefreshCw } from 'lucide-react';

interface HeaderProps {
  onOptimize: () => void;
  isOptimizing: boolean;
}

export const Header: React.FC<HeaderProps> = ({ onOptimize, isOptimizing }) => {
  return (
    <header className="bg-slate-900 text-white px-6 py-4 flex justify-between items-center shadow-xl z-30 shrink-0">
      <div className="flex items-center gap-3">
        <img 
          src="data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAZABkDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigAooooAKKKKACiiigD//2Q==" 
          alt="Logo" 
          className="w-10 h-10 rounded object-cover border-2 border-slate-700"
        />
        <div>
          <h1 className="text-lg font-bold leading-tight tracking-tight">
            Crossover AI <span className="text-blue-500">v4</span>
          </h1>
          <p className="text-xs text-slate-400 font-bold">
            Fixed 50-100dB | Max 4th Order | Active Design
          </p>
        </div>
      </div>
      <div className="flex gap-3">
        <button 
          onClick={onOptimize}
          disabled={isOptimizing}
          className={`flex items-center gap-2 px-6 py-2 rounded-full font-bold transition-all transform active:scale-95 ${
            isOptimizing 
              ? 'bg-slate-800 text-slate-500 cursor-not-allowed' 
              : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg'
          }`}
        >
          <RefreshCw size={18} className={isOptimizing ? 'animate-spin' : ''} />
          {isOptimizing ? 'Optimization in progress...' : 'Auto Optimize Curve'}
        </button>
      </div>
    </header>
  );
};