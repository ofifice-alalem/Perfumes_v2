import { useState } from 'react';
import { RotateCcw, AlertTriangle, X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface RestoreModalProps {
  title?: string;
  description?: string;
  onConfirm: () => void;
  trigger?: React.ReactNode;
  triggerClassName?: string;
  wrapperClassName?: string;
}

export function RestoreModal({
  title = 'تأكيد الاستعادة',
  description = 'هل أنت متأكد من استعادة هذا العنصر؟',
  onConfirm,
  trigger,
  triggerClassName,
  wrapperClassName,
}: RestoreModalProps) {
  const [open, setOpen] = useState(false);

  function handleConfirm() {
    setOpen(false);
    onConfirm();
  }

  return (
    <>
      {trigger ? (
        <div className={wrapperClassName} onClick={() => setOpen(true)}>
          {trigger}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={
            triggerClassName ??
            'flex items-center justify-center gap-2 px-6 h-16 sm:h-20 modern:h-8 modern:px-3 rounded-control border-2 modern:border border-success/30 bg-success/10 text-success hover:bg-success hover:text-success-foreground transition-all font-black modern:font-bold text-lg sm:text-2xl modern:text-xs shadow-md modern:shadow-none active:scale-95 cursor-pointer'
          }
        >
          <RotateCcw className="w-6 h-6 sm:w-7 sm:h-7 modern:w-3.5 modern:h-3.5" /> استعادة
        </button>
      )}

      {open &&
        createPortal(
          <div className="fixed inset-0 z-overlay flex items-end sm:items-center justify-center p-4 sm:p-6">
            <div
              className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md"
              onClick={() => setOpen(false)}
            />

            <div className="relative w-full sm:max-w-md rounded-card p-7 sm:p-8 modern:p-6 flex flex-col gap-6 modern:gap-4 animate-in fade-in zoom-in-95 duration-200 spatial-drawer shadow-2xl">
              <div className="flex items-center justify-between">
                <div className="w-16 h-16 modern:w-11 modern:h-11 rounded-control bg-success/15 border border-success/25 flex items-center justify-center">
                  <AlertTriangle className="w-8 h-8 modern:w-5 modern:h-5 text-success" />
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-12 h-12 modern:w-9 modern:h-9 rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle hover:border-primary/40 text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer"
                >
                  <X className="w-6 h-6 modern:w-4 modern:h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-2xl sm:text-3xl modern:text-lg font-black text-foreground">
                  {title}
                </h3>
                <p className="text-base sm:text-xl modern:text-sm font-bold text-muted-foreground leading-relaxed">
                  {description}
                </p>
              </div>

              <div className="flex items-center gap-4 modern:gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="flex-1 h-16 sm:h-18 modern:h-10 rounded-control bg-surface-elevated hover:bg-muted text-foreground font-black modern:font-bold text-lg sm:text-2xl modern:text-sm transition-all border border-borderSubtle active:scale-95 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="flex-1 h-16 sm:h-18 modern:h-10 rounded-control bg-success hover:bg-success/90 text-success-foreground font-black modern:font-bold text-lg sm:text-2xl modern:text-sm transition-all flex items-center justify-center gap-3 modern:gap-2 shadow-lg modern:shadow-none active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="w-6 h-6 sm:w-7 sm:h-7 modern:w-4 modern:h-4" /> استعادة
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
