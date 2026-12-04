import { useState } from 'react';
import { NumberPadModal } from '@/components/ui/NumberPadModal';

interface Props {
  label?: string;
  valueFrom: string;
  valueTo: string;
  onChange: (from: string, to: string) => void;
  compact?: boolean;
}

export function AmountRangeInput({
  label = 'المبلغ (من — إلى)',
  valueFrom,
  valueTo,
  onChange,
  compact = false,
}: Props) {
  const [activePad, setActivePad] = useState<'from' | 'to' | null>(null);

  function fmt(v: string) {
    const n = parseFloat(v);
    return isNaN(n) ? '' : n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }

  const btnBase = compact
    ? 'spatial-input flex-1 min-w-0 h-11 rounded-control px-3 text-sm font-number font-bold text-center cursor-pointer hover:border-primary/40 transition-all active:scale-95 border'
    : 'spatial-input flex-1 min-w-0 h-14 sm:h-16 modern:h-11 rounded-control px-4 modern:px-3 text-base sm:text-xl modern:text-sm font-number font-black modern:font-bold text-center cursor-pointer hover:border-primary/40 transition-all shadow-sm modern:shadow-none active:scale-95';

  return (
    <div className={compact ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2 modern:gap-1.5'}>
      <label
        className={
          compact
            ? 'text-sm font-bold text-foreground'
            : 'text-xs sm:text-sm modern:text-sm font-black modern:font-bold text-foreground uppercase tracking-widest modern:tracking-normal'
        }
      >
        {label}
      </label>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setActivePad('from')}
          className={`${btnBase} ${valueFrom ? 'text-foreground' : 'text-muted-foreground/60'}`}
        >
          {valueFrom ? fmt(valueFrom) : 'من'}
        </button>

        <span className="flex items-center text-muted-foreground font-black text-base sm:text-lg modern:text-xs shrink-0">
          —
        </span>

        <button
          type="button"
          onClick={() => setActivePad('to')}
          className={`${btnBase} ${valueTo ? 'text-foreground' : 'text-muted-foreground/60'}`}
        >
          {valueTo ? fmt(valueTo) : 'إلى'}
        </button>
      </div>

      <NumberPadModal
        isOpen={activePad === 'from'}
        title="من مبلغ"
        initialValue={valueFrom}
        onClose={() => setActivePad(null)}
        onConfirm={(v) => {
          onChange(v, valueTo);
          setActivePad(null);
        }}
      />
      <NumberPadModal
        isOpen={activePad === 'to'}
        title="إلى مبلغ"
        initialValue={valueTo}
        onClose={() => setActivePad(null)}
        onConfirm={(v) => {
          onChange(valueFrom, v);
          setActivePad(null);
        }}
      />
    </div>
  );
}
