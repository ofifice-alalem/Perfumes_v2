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
          <div className="fixed inset-0 z-overlay flex items-end sm:items-center justify-center p-4 sm:p-6">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm"
              onClick={() => setOpen(false)}
            />

            {/* Modal */}
            <div className="relative w-full sm:max-w-lg rounded-card overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 spatial-drawer shadow-2xl">
              <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4 modern:px-6 modern:py-4 bg-transparent modern:bg-destructive/5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 modern:w-11 modern:h-11 rounded-control bg-destructive/15 border border-destructive/30 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-7 h-7 modern:w-5 modern:h-5 text-destructive" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground">
                        {title}
                      </h3>
                      {badge && (
                        <span className="px-2.5 py-0.5 rounded-badge legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle font-number text-xs font-black text-muted-foreground">
                          {badge}
                        </span>
                      )}
                    </div>
                    {subtitle && (
                      <p className="text-sm sm:text-base modern:text-sm font-bold text-muted-foreground">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-11 h-11 modern:w-9 modern:h-9 rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5 modern:w-4 modern:h-4" />
                </button>
              </div>

              <div className="p-6 modern:p-6">
                <div className="px-4 py-3.5 rounded-control bg-destructive/10 border border-destructive/25 flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
                  <p className="text-base sm:text-lg modern:text-[15px] font-bold text-foreground leading-relaxed">
                    {description}
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle bg-transparent modern:bg-surface-subtle flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleConfirm}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
                    'flex-1 justify-center modern:h-12 modern:text-base'
                  )}
                >
                  <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
                  <span>تأكيد الحذف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                    'shrink-0 modern:h-12 modern:px-6 modern:min-w-[120px] modern:text-base'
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
