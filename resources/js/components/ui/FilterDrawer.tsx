import React from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FilterDrawerProps {
  isOpen: boolean;
  title: string;
  subtitle?: string;
  activeCount?: number;
  onClose: () => void;
  applyFilter: () => void;
  resetFilter: () => void;
  hasFilter: boolean;
  children: React.ReactNode;
}

/**
 * Reusable slide-over filter drawer shared across resource index pages.
 * Driven by centralized CSS variables (.spatial-drawer) and [data-visual-theme] variants.
 */
export function FilterDrawer({
  isOpen,
  title,
  subtitle = 'حدد معايير البحث لتضييق النتائج بدقة',
  activeCount = 0,
  onClose,
  applyFilter,
  resetFilter,
  hasFilter,
  children,
}: FilterDrawerProps) {
  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl">
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      <div
        data-drawer-panel
        className="relative w-full sm:w-[760px] lg:w-[1040px] max-w-[95vw] h-full spatial-drawer modal-surface-glow shadow-xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-5 modern:px-4 modern:sm:px-6 modern:py-3.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle shrink-0 bg-transparent">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 sm:w-12 sm:h-12 modern:w-9 modern:h-9 rounded-control modern:rounded-none bg-primary/12 border border-primary/25 flex items-center justify-center text-primary shrink-0">
              <SlidersHorizontal className="w-4 h-4 sm:w-6 sm:h-6 modern:w-4 modern:h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-black text-foreground text-base sm:text-2xl modern:text-base modern:sm:text-xl">
                  {title}
                </h3>
                {activeCount > 0 && (
                  <span className="px-2 py-0.5 rounded-badge modern:rounded-none bg-primary text-primary-foreground text-[11px] font-number font-black">
                    {activeCount}
                  </span>
                )}
              </div>
              {subtitle && (
                <p className="hidden sm:block text-sm font-bold text-muted-foreground mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 sm:w-11 sm:h-11 modern:w-9 modern:h-9 rounded-control modern:rounded-none bg-surface-elevated modern:bg-transparent border border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5 modern:w-4 modern:h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 modern:p-4 modern:sm:p-5 space-y-4 custom-scroll">
          {children}
        </div>

        {/* Sticky Footer */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle bg-transparent flex items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={applyFilter}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-1 justify-center modern:h-12 modern:text-base'
            )}
          >
            <Search className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>تطبيق الفلتر</span>
          </button>

          {hasFilter && (
            <button
              type="button"
              onClick={resetFilter}
              className={cn(
                buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                'shrink-0 modern:h-12 modern:px-6 modern:min-w-[160px] modern:text-base'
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
