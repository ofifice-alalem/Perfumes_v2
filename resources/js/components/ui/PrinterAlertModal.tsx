import { Printer, X, AlertTriangle } from 'lucide-react';
import { createPortal } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PrinterAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  message?: string;
}

/**
 * Shared alert modal displayed when the local printer bridge service is unavailable.
 */
export function PrinterAlertModal({
  isOpen,
  onClose,
  title = 'تنبيه طابعة الفواتير',
  message = 'قم بفحص سيرفر الطباعة',
}: PrinterAlertModalProps) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-overlay flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200 dir-rtl select-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md cursor-pointer transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="relative z-10 w-full max-w-md rounded-card overflow-hidden flex flex-col animate-in zoom-in-95 duration-200 spatial-drawer border-warning/40 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 pt-6 pb-4 modern:py-4 bg-transparent modern:bg-warning/10 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
          <div className="flex items-center gap-3.5">
            <div className="relative flex items-center justify-center shrink-0">
              <div className="w-14 h-14 modern:w-11 modern:h-11 rounded-control bg-warning/15 border border-warning/35 flex items-center justify-center text-warning">
                <Printer className="w-7 h-7 modern:w-5 modern:h-5" />
              </div>
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-warning text-warning-foreground flex items-center justify-center border-2 border-card shadow">
                <AlertTriangle className="w-3 h-3 stroke-[2.5]" />
              </div>
            </div>
            <h3 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground">
              {title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 modern:w-9 modern:h-9 rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            title="إغلاق"
          >
            <X className="w-5 h-5 modern:w-4 modern:h-4" />
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 modern:p-6">
          <div className="p-4 rounded-control bg-warning/10 border border-warning/25 text-foreground">
            <p className="text-base sm:text-lg modern:text-[15px] font-bold leading-relaxed">
              {message}
            </p>
            <p className="text-xs modern:text-sm text-warning font-bold mt-1.5">
              يرجى التأكد من تشغيل تطبيق الوسيط (printer_bridge) على المنفذ 9124
            </p>
          </div>
        </div>

        {/* Footer Action */}
        <div className="px-6 py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle bg-transparent modern:bg-surface-subtle flex items-center">
          <button
            type="button"
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'w-full justify-center modern:h-11 modern:text-base'
            )}
          >
            <span>حسناً، فهمت</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
