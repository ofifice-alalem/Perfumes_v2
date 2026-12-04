import { useState, useEffect, useRef } from 'react';
import { Monitor, ZoomIn, ZoomOut, Check, SlidersHorizontal } from 'lucide-react';

const ZOOM_STEPS = [50, 60, 67, 75, 80, 90, 100, 110, 125];

interface ZoomControlProps {
  className?: string;
  variant?: 'default' | 'desktop';
}

export function ZoomControl({ className = '', variant = 'default' }: ZoomControlProps) {
  const [currentZoom, setCurrentZoom] = useState<number>(100);
  const [isOpen, setIsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('app_zoom_factor');
    const initial = saved ? Number(saved) : 100;
    if (!isNaN(initial) && initial >= 50 && initial <= 150) {
      applyZoom(initial);
      setCurrentZoom(initial);
    }

    function handleClickOutside(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function applyZoom(zoomVal: number) {
    const factor = zoomVal / 100;

    if ((window as any).electronAPI?.setZoomFactor) {
      (window as any).electronAPI.setZoomFactor(factor);
      document.body.style.zoom = '';
      (document.documentElement.style as any).zoom = '';
    } else {
      (document.documentElement.style as any).zoom = `${zoomVal}%`;
    }

    localStorage.setItem('app_zoom_factor', String(zoomVal));
    window.dispatchEvent(new CustomEvent('appZoomChanged', { detail: zoomVal }));
  }

  function zoomIn() {
    const next = ZOOM_STEPS.find((z) => z > currentZoom) || 125;
    applyZoom(next);
    setCurrentZoom(next);
  }

  function zoomOut() {
    const next = [...ZOOM_STEPS].reverse().find((z) => z < currentZoom) || 50;
    applyZoom(next);
    setCurrentZoom(next);
  }

  function setPreset(val: number) {
    applyZoom(val);
    setCurrentZoom(val);
    setIsOpen(false);
  }

  const presetOptions = [
    { val: 100, label: '100% — الحجم القياسي الكامل', desc: 'مناسب للشاشات الكبيرة والمكتبية' },
    { val: 80, label: '80% — حجم متوازن', desc: 'توسيع مناسب للمساحة' },
    { val: 67, label: '67% — شاشات الكاشير الصغيرة', desc: 'إظهار كافة العناصر والفاتورة دون تمرير' },
  ];

  if (variant === 'desktop') {
    return (
      <div className={`relative ${className}`} ref={popoverRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="h-8 px-2.5 rounded-badge border border-borderSubtle bg-surface-elevated hover:border-primary/40 text-foreground flex items-center gap-1.5 transition-colors cursor-pointer text-xs font-number font-bold"
          title="أبعاد وحجم الشاشة (Zoom)"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
          <span>{currentZoom}%</span>
        </button>

        {isOpen && (
          <div className="absolute left-0 top-full mt-1.5 w-60 rounded-card bg-card border border-borderSubtle p-3 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150 text-right select-none">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-borderSubtle">
              <div className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-black text-foreground">أبعاد وحجم الشاشة</span>
              </div>
              <span className="px-1.5 py-0.5 rounded-badge text-[10px] font-number font-bold bg-primary/15 text-primary">
                {currentZoom}%
              </span>
            </div>

            <div className="flex flex-col gap-1 mb-2.5">
              {presetOptions.map((opt) => {
                const isSelected = currentZoom === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setPreset(opt.val)}
                    className={`w-full p-2 rounded-control text-right transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-primary text-primary-foreground font-black'
                        : 'hover:bg-surface-elevated text-foreground font-bold'
                    }`}
                  >
                    <div>
                      <div className="text-xs">{opt.label}</div>
                      <div className={`text-[10px] ${isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                        {opt.desc}
                      </div>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-borderSubtle flex items-center justify-between">
              <span className="text-[11px] font-bold text-muted-foreground">تحكم دقيق:</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={zoomOut}
                  className="w-7 h-7 rounded-badge border border-borderSubtle bg-surface-elevated hover:border-primary/40 flex items-center justify-center text-foreground cursor-pointer active:scale-95"
                  title="تصغير"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={zoomIn}
                  className="w-7 h-7 rounded-badge border border-borderSubtle bg-surface-elevated hover:border-primary/40 flex items-center justify-center text-foreground cursor-pointer active:scale-95"
                  title="تكبير"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`} ref={popoverRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-12 h-12 lg:w-14 lg:h-14 rounded-badge modern:w-9 modern:h-9 modern:rounded-control modern:border modern:border-borderSubtle modern:bg-surface-elevated modern:hover:border-primary/40 bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all hover:scale-105 modern:hover:scale-100 active:scale-95 shrink-0 cursor-pointer relative"
        title="تعديل أبعاد وحجم الشاشة (Zoom)"
      >
        <Monitor className="w-5 h-5 lg:w-6 lg:h-6 modern:w-4 modern:h-4" />
        {currentZoom !== 100 && (
          <span className="absolute -top-1 -right-1 px-1.5 py-0.5 rounded-badge text-[10px] font-number font-black bg-primary text-primary-foreground shadow-md">
            {currentZoom}%
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-3 w-72 rounded-card bg-card border border-borderSubtle p-4 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-200 text-right select-none">
          <div className="flex items-center justify-between pb-3 mb-3 border-b border-borderSubtle">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-primary" />
              <span className="text-sm font-black text-foreground">أبعاد وحجم الشاشة</span>
            </div>
            <span className="px-2 py-0.5 rounded-badge text-xs font-number font-black bg-primary/15 text-primary">
              {currentZoom}%
            </span>
          </div>

          <div className="flex flex-col gap-1.5 mb-3">
            {presetOptions.map((opt) => {
              const isSelected = currentZoom === opt.val;
              return (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setPreset(opt.val)}
                  className={`w-full p-2.5 rounded-control text-right transition-all flex items-center justify-between cursor-pointer ${
                    isSelected
                      ? 'bg-primary text-primary-foreground shadow-md modern:shadow-none font-black'
                      : 'hover:bg-surface-elevated text-foreground font-bold'
                  }`}
                >
                  <div>
                    <div className="text-xs font-black">{opt.label}</div>
                    <div className={`text-[10px] ${isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                      {opt.desc}
                    </div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-borderSubtle flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">تحكم دقيق:</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={zoomOut}
                className="w-8 h-8 rounded-control bg-surface-elevated border border-borderSubtle hover:border-primary/40 flex items-center justify-center text-foreground cursor-pointer active:scale-95"
                title="تصغير"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-xs font-number font-black px-2 min-w-[40px] text-center text-foreground">
                {currentZoom}%
              </span>
              <button
                type="button"
                onClick={zoomIn}
                className="w-8 h-8 rounded-control bg-surface-elevated border border-borderSubtle hover:border-primary/40 flex items-center justify-center text-foreground cursor-pointer active:scale-95"
                title="تكبير"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className="mt-2.5 text-[10px] font-bold text-muted-foreground text-center">
            يمكنك أيضاً استخدام اختصارات الكيبورد Ctrl + و Ctrl -
          </p>
        </div>
      )}
    </div>
  );
}
