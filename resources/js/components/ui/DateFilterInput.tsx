import { useState } from 'react';
import { NumberPadModal } from './NumberPadModal';

interface Props {
  label: string;
  value: string; // YYYY-MM-DD or ''
  onChange: (v: string) => void;
  compact?: boolean;
}

function pad(n: string) {
  return n.length === 1 ? '0' + n : n;
}

function clamp(val: string, max: number): string {
  const n = parseInt(val, 10);
  if (isNaN(n) || n < 1) return '';
  return String(Math.min(n, max));
}

export function DateFilterInput({ label, value, onChange, compact = false }: Props) {
  const parts = value ? value.split('-') : ['', '', ''];
  const year = parts[0] ?? '';
  const month = parts[1] ? String(parseInt(parts[1], 10)) : '';
  const day = parts[2] ? String(parseInt(parts[2], 10)) : '';

  const [padOpen, setPadOpen] = useState<'day' | 'month' | 'year' | null>(null);

  function update(d: string, m: string, y: string) {
    if (!d && !m && !y) {
      onChange('');
      return;
    }
    const dd = d ? pad(d) : '01';
    const mm = m ? pad(m) : '01';
    const yy = y || new Date().getFullYear().toString();
    onChange(`${yy}-${mm}-${dd}`);
  }

  function handleDay(v: string) {
    update(clamp(v, 31), month, year);
  }
  function handleMonth(v: string) {
    update(day, clamp(v, 12), year);
  }
  function handleYear(v: string) {
    update(day, month, v);
  }

  const fieldCls = compact
    ? 'spatial-input h-11 rounded-control text-[15px] font-number font-bold text-center cursor-pointer hover:border-primary/50 transition-all flex items-center justify-center select-none active:scale-95 border'
    : 'spatial-input h-16 sm:h-20 modern:h-11 rounded-control text-xl sm:text-2xl modern:text-[15px] font-number font-black modern:font-bold text-center cursor-pointer hover:border-primary/50 transition-all flex items-center justify-center select-none shadow-md modern:shadow-none active:scale-95 border-2 modern:border';
  const placeholder = compact
    ? 'text-muted-foreground/50 font-bold text-sm'
    : 'text-muted-foreground/50 font-bold text-base sm:text-lg modern:text-sm';

  return (
    <>
      <div className={compact ? 'flex flex-col gap-1.5' : 'flex flex-col gap-2.5 modern:gap-1.5'}>
        <label
          className={
            compact
              ? 'text-sm font-bold text-foreground'
              : 'text-sm sm:text-base modern:text-sm font-black modern:font-bold text-foreground uppercase tracking-wider modern:tracking-normal'
          }
        >
          {label}
        </label>
        <div className={compact ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-3 gap-2.5 modern:gap-2'}>
          <div className={compact ? 'flex flex-col gap-1' : 'flex flex-col gap-1.5 modern:gap-1'}>
            <span
              className={
                compact
                  ? 'text-xs font-bold text-muted-foreground text-center'
                  : 'text-xs sm:text-sm modern:text-xs font-black modern:font-bold text-muted-foreground text-center uppercase tracking-wider'
              }
            >
              يوم
            </span>
            <button type="button" onClick={() => setPadOpen('day')} className={fieldCls}>
              {day ? <span className="text-foreground">{pad(day)}</span> : <span className={placeholder}>--</span>}
            </button>
          </div>

          <div className={compact ? 'flex flex-col gap-1' : 'flex flex-col gap-1.5 modern:gap-1'}>
            <span
              className={
                compact
                  ? 'text-xs font-bold text-muted-foreground text-center'
                  : 'text-xs sm:text-sm modern:text-xs font-black modern:font-bold text-muted-foreground text-center uppercase tracking-wider'
              }
            >
              شهر
            </span>
            <button type="button" onClick={() => setPadOpen('month')} className={fieldCls}>
              {month ? <span className="text-foreground">{pad(month)}</span> : <span className={placeholder}>--</span>}
            </button>
          </div>

          <div className={compact ? 'flex flex-col gap-1' : 'flex flex-col gap-1.5 modern:gap-1'}>
            <span
              className={
                compact
                  ? 'text-xs font-bold text-muted-foreground text-center'
                  : 'text-xs sm:text-sm modern:text-xs font-black modern:font-bold text-muted-foreground text-center uppercase tracking-wider'
              }
            >
              سنة
            </span>
            <button type="button" onClick={() => setPadOpen('year')} className={fieldCls}>
              {year ? <span className="text-foreground">{year}</span> : <span className={placeholder}>----</span>}
            </button>
          </div>
        </div>
      </div>

      <NumberPadModal
        isOpen={padOpen === 'day'}
        title="اليوم"
        initialValue={day}
        maxValue={31}
        onClose={() => setPadOpen(null)}
        onConfirm={(v) => {
          handleDay(v);
          setPadOpen(null);
        }}
      />
      <NumberPadModal
        isOpen={padOpen === 'month'}
        title="الشهر"
        initialValue={month}
        maxValue={12}
        onClose={() => setPadOpen(null)}
        onConfirm={(v) => {
          handleMonth(v);
          setPadOpen(null);
        }}
      />
      <NumberPadModal
        isOpen={padOpen === 'year'}
        title="السنة"
        initialValue={year}
        onClose={() => setPadOpen(null)}
        onConfirm={(v) => {
          handleYear(v);
          setPadOpen(null);
        }}
      />
    </>
  );
}
