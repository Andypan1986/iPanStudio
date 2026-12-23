import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface DropZoneProps {
  accept?: string;
  title: string;
  subtitle?: string;
  compact?: boolean;
  disabled?: boolean;
  onFile: (file: File) => void;
  icon?: React.ReactNode;
  badge?: string;
}

export const DropZone: React.FC<DropZoneProps> = ({
  accept,
  title,
  subtitle,
  compact = false,
  disabled = false,
  onFile,
  icon,
  badge,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || !files.length || disabled) return;
    onFile(files[0]);
  };

  return (
    <div
      onClick={() => !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`relative rounded-2xl border-2 border-dashed transition-all duration-200 cursor-pointer select-none flex flex-col items-center justify-center text-center ${
        compact ? 'p-4 gap-1.5' : 'p-6 gap-2.5'
      } ${
        dragging
          ? 'border-sky-400 bg-sky-500/15 scale-[1.01] shadow-xl shadow-sky-500/20'
          : 'border-white/15 bg-slate-950/60 hover:border-sky-400/50 hover:bg-slate-900/80'
      } ${disabled ? 'opacity-50 pointer-events-none' : ''}`}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {badge && (
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/30 text-[10px] font-mono font-bold text-sky-300">
          {badge}
        </span>
      )}

      <div
        className={`rounded-2xl flex items-center justify-center transition ${
          compact ? 'w-9 h-9' : 'w-12 h-12'
        } ${dragging ? 'bg-sky-500 text-slate-950 scale-110' : 'bg-sky-500/15 text-sky-400'}`}
      >
        {icon || <Upload className={compact ? 'w-4 h-4' : 'w-5 h-5'} />}
      </div>

      <div className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-white`}>
        {dragging ? '松开鼠标，立即导入素材 ✨' : title}
      </div>
      {subtitle && <div className="text-[11px] text-slate-400 max-w-xs leading-relaxed">{subtitle}</div>}
    </div>
  );
};
