import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { SlidersHorizontal, X, Search, RotateCcw } from 'lucide-react';
import { ModernSelect, ModernMultiSelect } from '@/components/ui/SpatialComponents';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Category {
  id: number;
  name: string;
}

interface Product {
  id: number;
  name: string;
}

interface ProfitFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: 'daily' | 'stock_profit';
  products: Product[];
  categories: Category[];
  dateFrom: string;
  setDateFrom: (v: string) => void;
  dateTo: string;
  setDateTo: (v: string) => void;
  multiSearch: string[];
  setMultiSearch: (v: string[]) => void;
  onSearchDaily: () => void;
  onResetDaily: () => void;
  stockDateFrom: string;
  setStockDateFrom: (v: string) => void;
  stockDateTo: string;
  setStockDateTo: (v: string) => void;
  stockCategoryId: string;
  setStockCategoryId: (v: string) => void;
  stockMultiSearch: string[];
  setStockMultiSearch: (v: string[]) => void;
  compactView: boolean;
  setCompactView: React.Dispatch<React.SetStateAction<boolean>>;
  onSearchStock: () => void;
  onResetStock: () => void;
}

export const ProfitFilterDrawer: React.FC<ProfitFilterDrawerProps> = ({
  isOpen,
  onClose,
  activeTab,
  products,
  categories,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  multiSearch,
  setMultiSearch,
  onSearchDaily,
  onResetDaily,
  stockDateFrom,
  setStockDateFrom,
  stockDateTo,
  setStockDateTo,
  stockCategoryId,
  setStockCategoryId,
  stockMultiSearch,
  setStockMultiSearch,
  compactView,
  setCompactView,
  onSearchStock,
  onResetStock,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sectionCls =
    'p-5 rounded-card shadow-sm legacy:bg-white/85 dark:legacy:bg-white/[0.05] legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-4';

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start select-none dir-rtl">
      <div
        className="fixed inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm transition-opacity animate-in fade-in duration-300 cursor-pointer"
        onClick={onClose}
      />

      <div
        data-drawer-panel
        className="relative w-full max-w-xl h-full spatial-drawer shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 modern:px-5 modern:py-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <span className="w-11 h-11 modern:w-10 modern:h-10 rounded-control bg-primary/15 text-primary border border-primary/30 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-xl modern:text-lg font-black text-foreground truncate">
                خيارات الفلترة والتصفية
              </h3>
              <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                {activeTab === 'daily'
                  ? 'فلاتر التحليل اليومي للمبيعات والربح'
                  : 'فلاتر تقرير أرباح المنتجات'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 legacy:rounded-full modern:rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 modern:bg-surface-subtle hover:bg-muted border legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-5 scrollbar-none">
          {activeTab === 'daily' ? (
            <div className={sectionCls}>
              <ModernMultiSelect
                label="البحث أو تحديد المنتجات"
                placeholder="الكل (اختر أو اكتب للبحث...)"
                options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                defaultValues={multiSearch}
                onSelect={setMultiSearch}
                allowFreeText={true}
              />
              <DateFilterInput label="من تاريخ" value={dateFrom} onChange={setDateFrom} />
              <DateFilterInput label="إلى تاريخ" value={dateTo} onChange={setDateTo} />
            </div>
          ) : (
            <>
              <div className={sectionCls}>
                <ModernSelect
                  label="التصنيف المحاسبي"
                  placeholder="جميع التصنيفات"
                  options={[{ label: 'الكل' }, ...categories.map((c) => ({ label: c.name }))]}
                  defaultValue={
                    stockCategoryId
                      ? (categories.find((c) => String(c.id) === stockCategoryId)?.name ?? '')
                      : 'الكل'
                  }
                  onSelect={(val) =>
                    setStockCategoryId(
                      val === 'الكل'
                        ? ''
                        : String(categories.find((c) => c.name === val)?.id ?? '')
                    )
                  }
                />

                <ModernMultiSelect
                  label="البحث أو تحديد المنتجات"
                  placeholder="الكل (اختر أو اكتب للبحث...)"
                  options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                  defaultValues={stockMultiSearch}
                  onSelect={setStockMultiSearch}
                  allowFreeText={true}
                />

                <DateFilterInput
                  label="من تاريخ"
                  value={stockDateFrom}
                  onChange={setStockDateFrom}
                />
                <DateFilterInput label="إلى تاريخ" value={stockDateTo} onChange={setStockDateTo} />
              </div>

              <button
                type="button"
                onClick={() => setCompactView((p) => !p)}
                className={cn(
                  'p-4 rounded-card border legacy:border-2 flex items-center justify-between gap-3 cursor-pointer select-none transition-all text-right',
                  compactView
                    ? 'bg-primary/10 border-primary/40 shadow-sm'
                    : 'legacy:bg-white/85 dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/20 modern:bg-surface-subtle modern:border-borderSubtle hover:border-primary/40'
                )}
              >
                <div className="flex flex-col gap-0.5">
                  <span className="text-base font-black text-foreground">عرض مختصر للربح</span>
                  <span className="text-xs font-bold text-muted-foreground">
                    إظهار المنتجات التي تمت عليها مبيعات فقط
                  </span>
                </div>
                <div
                  className={cn(
                    'w-12 h-7 legacy:rounded-full modern:rounded-control transition-colors relative border shrink-0',
                    compactView
                      ? 'bg-primary border-primary'
                      : 'bg-muted border-borderSubtle'
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 w-5 h-5 legacy:rounded-full modern:rounded-badge bg-card shadow-sm transition-all',
                      compactView ? 'right-6' : 'right-0.5'
                    )}
                  />
                </div>
              </button>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle legacy:bg-black/[0.03] dark:legacy:bg-white/[0.03] modern:bg-surface-subtle flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'daily') onSearchDaily();
              else onSearchStock();
              onClose();
            }}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-1 cursor-pointer'
            )}
          >
            <Search className="w-5 h-5" />
            <span>عرض التقرير</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'daily') onResetDaily();
              else onResetStock();
              onClose();
            }}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'cursor-pointer shrink-0'
            )}
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة تعيين</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
