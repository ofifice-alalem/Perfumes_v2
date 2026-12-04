import React from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface InvoicesFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  applyFilter: () => void;
  resetFilter: () => void;
  hasFilter: boolean;
  children: React.ReactNode;
}

/**
 * Slide-over filter drawer for advanced invoice searching.
 * Styled through centralized design tokens and [data-visual-theme] variants.
 */
export function InvoicesFilterDrawer({
  isOpen,
  onClose,
  applyFilter,
  resetFilter,
  hasFilter,
  children,
}: InvoicesFilterDrawerProps) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl">
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      <div className="relative w-full sm:w-[720px] md:w-[840px] lg:w-[900px] max-w-[95vw] h-full bg-card shadow-2xl border-e border-borderSubtle flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default">
        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 modern:px-6 modern:py-4 border-b border-borderSubtle shrink-0 bg-surface-subtle">
          <div className="flex items-center gap-4 modern:gap-3">
            <div className="w-16 h-16 modern:w-10 modern:h-10 rounded-control bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <SlidersHorizontal className="w-8 h-8 modern:w-5 modern:h-5" />
            </div>
            <div>
              <h3 className="font-black text-foreground text-2xl sm:text-3xl modern:text-lg">
                تصفية الفواتير المتقدمة
              </h3>
              <p className="text-sm modern:text-xs font-bold text-muted-foreground mt-1 modern:mt-0.5">
                تخصيص نتائج البحث والفلترة بكفاءة عالية
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-14 h-14 modern:w-9 modern:h-9 rounded-control bg-surface-elevated border border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <X className="w-7 h-7 modern:w-4 modern:h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-8 modern:p-5 space-y-6 modern:space-y-4 custom-scroll">
          {children}
        </div>

        {/* Sticky Footer */}
        <div className="px-8 py-5 modern:px-6 modern:py-3.5 border-t border-borderSubtle bg-surface-subtle flex items-center gap-4 modern:gap-3 shrink-0">
          <button
            type="button"
            onClick={applyFilter}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-1 justify-center'
            )}
          >
            <Search className="w-6 h-6 modern:w-4 modern:h-4" />
            <span>تطبيق الفلتر</span>
          </button>

          {hasFilter && (
            <button
              type="button"
              onClick={resetFilter}
              className={cn(
                buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                'shrink-0'
              )}
            >
              <RotateCcw className="w-5 h-5 modern:w-4 modern:h-4" />
              <span>إعادة تعيين</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
