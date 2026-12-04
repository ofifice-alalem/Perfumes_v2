import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Delete, Check } from 'lucide-react';

interface NumberPadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (value: string) => void;
  initialValue?: string;
  title: string;
  maxValue?: number;
  allowDecimal?: boolean;
}

export function NumberPadModal({
  isOpen,
  onClose,
  onConfirm,
  initialValue = '',
  title,
  maxValue,
  allowDecimal = true,
}: NumberPadModalProps) {
  const [value, setValue] = useState('');
  const [hasStartedTyping, setHasStartedTyping] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setValue('');
      setHasStartedTyping(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const arabicIndicMap: Record<string, string> = {
        '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
        '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
        '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
        '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
        '٫': '.', '،': '.',
      };

      const normalizedKey = arabicIndicMap[e.key] || e.key;

      if (/^[0-9.]$/.test(normalizedKey) || ['Backspace', 'Delete', 'Enter', 'Escape'].includes(e.key)) {
        e.preventDefault();
      }
      switch (normalizedKey) {
        case '0': case '1': case '2': case '3': case '4':
        case '5': case '6': case '7': case '8': case '9':
          handleNumberClick(normalizedKey);
          break;
        case '.':
        case ',':
          if (allowDecimal) handleNumberClick('.');
          break;
        case 'Backspace':
        case 'Delete':
          if (hasStartedTyping) handleDelete();
          break;
        case 'Enter':
          handleConfirm();
          break;
        case 'Escape':
          onClose();
          break;
        case 'c':
        case 'C':
          if (e.ctrlKey || e.metaKey) {
            e.preventDefault();
            return;
          }
          if (hasStartedTyping) handleClear();
          break;
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, value, hasStartedTyping, initialValue]);

  if (!isOpen) return null;

  function handleNumberClick(num: string) {
    if (num === '.') {
      if (!allowDecimal || value.includes('.')) return;
      setValue((prev) => (hasStartedTyping ? prev : '0') + '.');
      setHasStartedTyping(true);
      return;
    }
    const next = (hasStartedTyping ? value : '') + num;
    if (maxValue !== undefined && +next > maxValue) return;
    setValue(next);
    setHasStartedTyping(true);
  }
  function handleDelete() {
    setValue((prev) => prev.slice(0, -1));
  }
  function handleClear() {
    setValue('');
    setHasStartedTyping(false);
  }
  function handleConfirm() {
    const finalValue = hasStartedTyping ? value : initialValue || '1';
    if (!finalValue || finalValue === '0') return;
    onConfirm(finalValue);
    onClose();
  }

  const currentNum = hasStartedTyping ? +value : +(initialValue || 0);
  const isOverMax = maxValue !== undefined && currentNum > maxValue;
  const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  const keyBtnClass =
    'w-full h-18 sm:h-20 modern:h-12 rounded-control bg-surface-subtle hover:bg-primary/15 hover:border-primary/40 border-2 modern:border border-borderSubtle text-foreground font-number font-black text-4xl sm:text-5xl modern:text-xl transition-all active:scale-95 shadow-sm modern:shadow-none cursor-pointer flex items-center justify-center';

  const displayBox = (
    <div className="px-6 pt-5 pb-2 modern:px-5 modern:pt-4 shrink-0">
      <div
        className={`w-full h-18 sm:h-20 modern:h-14 rounded-control border-2 modern:border flex items-center justify-between px-6 modern:px-4 transition-colors ${
          isOverMax ? 'bg-destructive/10 border-destructive/40' : 'bg-surface-subtle border-borderSubtle'
        }`}
      >
        <span className="text-xs sm:text-sm font-black text-muted-foreground uppercase tracking-wider">
          القيمة
        </span>
        {hasStartedTyping ? (
          <span
            className={`font-number font-black text-3xl sm:text-4xl modern:text-2xl ${
              isOverMax ? 'text-destructive' : 'text-foreground'
            }`}
          >
            {value || '0'}
          </span>
        ) : (
          <span className="font-number font-black text-xl modern:text-base text-muted-foreground/60">
            {initialValue || 'ابدأ الكتابة...'}
          </span>
        )}
      </div>
      {maxValue !== undefined && (
        <p
          className={`text-center text-xs sm:text-sm modern:text-xs font-black mt-2 ${
            isOverMax ? 'text-destructive' : 'text-muted-foreground'
          }`}
        >
          {isOverMax ? `يتجاوز المتاح (${maxValue})` : `المتاح: ${maxValue}`}
        </p>
      )}
    </div>
  );

  const keypadContent = (
    <div className="px-6 pb-6 pt-2 modern:px-5 modern:pb-5 flex flex-col gap-3.5 modern:gap-2.5 shrink-0">
      <div className="grid grid-cols-3 gap-3.5 modern:gap-2" dir="ltr">
        {nums.map((n) => (
          <button key={n} type="button" onClick={() => handleNumberClick(n)} className={keyBtnClass}>
            {n}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleNumberClick('.')}
          disabled={!allowDecimal || value.includes('.')}
          className={`${keyBtnClass} disabled:opacity-30`}
        >
          .
        </button>
        <button type="button" onClick={() => handleNumberClick('0')} className={keyBtnClass}>
          0
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={!hasStartedTyping || !value}
          className="w-full h-18 sm:h-20 modern:h-12 rounded-control bg-warning/15 hover:bg-warning/25 border-2 modern:border border-warning/30 text-warning font-black transition-all active:scale-95 flex items-center justify-center disabled:opacity-30 shadow-sm modern:shadow-none cursor-pointer"
        >
          <Delete className="w-8 h-8 sm:w-9 sm:h-9 modern:w-5 modern:h-5" />
        </button>
      </div>

      <button
        type="button"
        onClick={handleConfirm}
        disabled={isOverMax}
        className="w-full h-18 sm:h-20 modern:h-11 rounded-control bg-success hover:bg-success/90 text-success-foreground font-black text-2xl sm:text-3xl modern:text-sm transition-all active:scale-95 shadow-xl modern:shadow-none border border-success/40 flex items-center justify-center gap-3 modern:gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <Check className="w-6 h-6 modern:w-4 modern:h-4 stroke-[3]" />
        <span>تأكيد القيمة</span>
      </button>
    </div>
  );

  if (!isMobile) {
    return createPortal(
      <div
        onClick={onClose}
        className="fixed inset-0 z-[100000] flex items-center justify-center bg-foreground/40 dark:bg-background/80 backdrop-blur-md cursor-pointer p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="bg-card rounded-card border border-borderSubtle shadow-2xl w-[460px] modern:w-[360px] max-w-[95vw] max-h-[92vh] overflow-y-auto cursor-default flex flex-col"
        >
          <div className="flex items-center justify-between px-6 py-4 modern:px-5 modern:py-3.5 border-b border-borderSubtle shrink-0">
            <h3 className="font-black text-foreground text-xl sm:text-2xl modern:text-base">{title}</h3>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 modern:w-8 modern:h-8 rounded-control bg-surface-elevated border border-borderSubtle hover:border-primary/40 flex items-center justify-center text-muted-foreground hover:text-foreground transition-all active:scale-95 cursor-pointer"
            >
              <X className="w-5 h-5 modern:w-4 modern:h-4" />
            </button>
          </div>
          {displayBox}
          {keypadContent}
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100000] flex flex-col justify-end bg-foreground/40 dark:bg-background/80 backdrop-blur-md cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full bg-card rounded-t-card border-t border-borderSubtle shadow-2xl overflow-hidden cursor-default"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-borderSubtle">
          <h3 className="font-black text-foreground text-xl modern:text-base">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 modern:w-8 modern:h-8 rounded-control bg-surface-elevated border border-borderSubtle flex items-center justify-center text-muted-foreground"
          >
            <X className="w-5 h-5 modern:w-4 modern:h-4" />
          </button>
        </div>
        {displayBox}
        {keypadContent}
      </div>
    </div>,
    document.body
  );
}
