import { useState } from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DeleteModalProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  description?: string;
  onConfirm: () => void;
  trigger?: React.ReactNode;
  triggerClassName?: string;
  wrapperClassName?: string;
}

/**
 * Shared confirmation modal for deleting records, matching CancelInvoiceModal visual hierarchy.
 */
export function DeleteModal({
  title = 'تأكيد الحذف',
  subtitle = 'يرجى مراجعة التأثير قبل تأكيد الحذف',
  badge,
  description = 'هل أنت متأكد من الحذف؟ لا يمكن التراجع عن هذا الإجراء.',
  onConfirm,
  trigger,
  triggerClassName,
  wrapperClassName,
}: DeleteModalProps) {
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
            cn(
              buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
              'modern:h-9 modern:px-3.5 modern:text-sm'
            )
          }
        >
          <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" /> حذف
        </button>
      )}

      {open &&
        createPortal(
          <div className="fixed inset-0 z-overlay flex items-center justify-center p-4 sm:p-6 dir-rtl">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />

            {/* Modal */}
            <div className="modal-surface-glow relative w-full max-w-md rounded-2xl modern:rounded-none overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 spatial-drawer shadow-2xl">
              <div className="flex items-start justify-between gap-3 px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg modern:rounded-none bg-destructive/12 border border-destructive/25 flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                  </div>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base sm:text-lg font-black text-foreground leading-snug">
                        {title}
                      </h3>
                      {badge && (
                        <span className="px-2 py-0.5 rounded-md modern:rounded-none bg-black/[0.06] dark:bg-white/[0.1] font-number text-[11px] font-bold text-muted-foreground">
                          {badge}
                        </span>
                      )}
                    </div>
                    {subtitle && (
                      <p className="text-xs font-bold text-muted-foreground leading-snug">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="إغلاق"
                  className="w-8 h-8 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] border border-slate-300/60 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-4 sm:px-5 sm:py-5">
                <div className="px-3.5 py-3 rounded-lg modern:rounded-none bg-destructive/[0.08] border border-destructive/20">
                  <p className="text-xs sm:text-sm font-bold text-foreground leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>

              <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleConfirm}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
                    'flex-[2] justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                  )}
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>تأكيد الحذف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                    'flex-1 justify-center !h-10 !text-sm modern:rounded-none modern:shadow-none'
                  )}
                >
                  تراجع
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
