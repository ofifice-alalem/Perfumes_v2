import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ModernMultiSelect } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  SlidersHorizontal,
  X,
  AlertTriangle,
  Check,
  Search,
  Tag,
  Layers,
  Info,
} from 'lucide-react';
import { Category, PriceTier, CatalogNameItem } from '../types';

interface ProductFilterDrawerProps {
  open: boolean;
  onClose: () => void;
  catalogNames?: CatalogNameItem[];
  categories: Category[];
  tiers: PriceTier[];
  appliedCat: number | null;
  appliedTier: number | null;
  appliedKeywords: string[];
  appliedLowStock: boolean;
  onApply: (cat: number | null, tier: number | null, keywords: string[], lowStock: boolean) => void;
}

export const ProductFilterDrawer: React.FC<ProductFilterDrawerProps> = ({
  open,
  onClose,
  catalogNames = [],
  categories,
  tiers,
  appliedCat,
  appliedTier,
  appliedKeywords,
  appliedLowStock,
  onApply,
}) => {
  const [draftCat, setDraftCat] = useState<number | null>(appliedCat);
  const [draftTier, setDraftTier] = useState<number | null>(appliedTier);
  const [draftSearchKeywords, setDraftSearchKeywords] = useState<string[]>(appliedKeywords);
  const [draftLowStockOnly, setDraftLowStockOnly] = useState<boolean>(appliedLowStock);

  useEffect(() => {
    if (open) {
      setDraftCat(appliedCat);
      setDraftTier(appliedTier);
      setDraftSearchKeywords([...appliedKeywords]);
      setDraftLowStockOnly(appliedLowStock);
    }
  }, [open, appliedCat, appliedTier, appliedKeywords, appliedLowStock]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  const hasDraftFilter =
    !!draftCat || !!draftTier || draftSearchKeywords.length > 0 || draftLowStockOnly;
  const selectedDraftCat = categories.find((c) => c.id === draftCat);
  const isOilOrTierCat =
    !!selectedDraftCat &&
    (selectedDraftCat.name.includes('زيت') ||
      (selectedDraftCat.unit === 'ml' && !selectedDraftCat.is_operational));

  const sectionCardCls =
    'sidebar-section-glow p-4 sm:p-5 rounded-card shadow-sm legacy:bg-white/85 dark:legacy:bg-white/[0.05] legacy:border legacy:border-slate-300/75 dark:legacy:border-white/[0.12] modern:rounded-none modern:border modern:border-black/15 dark:modern:border-white/15 modern:shadow-none flex flex-col gap-3.5';

  const sectionHeaderCls =
    'text-sm sm:text-base font-black flex items-center gap-2.5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 pb-2.5 select-none';

  const optionBtnCls = (active: boolean) =>
    cn(
      'flex items-center justify-between px-3.5 h-10 rounded-control modern:rounded-none font-bold text-xs sm:text-sm transition-all active:scale-[0.98] border cursor-pointer select-none touch-manipulation',
      active
        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
        : 'legacy:bg-white/80 dark:legacy:bg-white/[0.06] legacy:border-slate-300/75 dark:legacy:border-white/15 modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 text-foreground hover:border-primary/50 hover:bg-primary/5'
    );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl">
      <div
        className="fixed inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm transition-opacity duration-300 animate-in fade-in cursor-pointer"
        onClick={onClose}
      />
      <div
        data-drawer-panel
        className="modal-surface-glow relative w-full sm:w-[560px] md:w-[620px] max-w-[95vw] h-full spatial-drawer shadow-2xl flex flex-col z-10 border-l border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 animate-in slide-in-from-right duration-300 overflow-hidden cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 select-none shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-control modern:rounded-none bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-black text-foreground text-base sm:text-lg truncate">
                تصفية المنتجات
              </h2>
              <p className="hidden sm:block text-xs font-bold text-muted-foreground mt-0.5">
                حدد خيارات البحث والتصنيف وفئة التسعير وحالة المخزون
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] border border-slate-300/60 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 flex items-center justify-center text-muted-foreground hover:text-foreground transition-all active:scale-90 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 flex flex-col gap-5 scrollbar-none">
          {/* 1: Search Keywords */}
          <div className={sectionCardCls}>
            <h4 className={sectionHeaderCls}>
              <span className="w-8 h-8 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                <Search className="w-4 h-4" />
              </span>
              <span className="text-foreground">البحث بالمنتج (اختيار متعدد / QR)</span>
            </h4>

            <div className="flex flex-col gap-3">
              <ModernMultiSelect
                label=""
                placeholder="ابحث باسم العطر، كود QR، أو اكتب كلمة..."
                values={draftSearchKeywords}
                options={catalogNames.map((p) => ({
                  value: p.name,
                  label: p.name,
                  badge: p.category?.name,
                  searchKey: p.qrcode ? `${p.name} ${p.qrcode} ${p.id}` : `${p.name} ${p.id}`,
                }))}
                onSelect={setDraftSearchKeywords}
                allowFreeText={true}
              />

              {draftSearchKeywords.length > 0 && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-bold text-muted-foreground">
                    تم تحديد {draftSearchKeywords.length} محدد للبحث
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftSearchKeywords([])}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-xs' }),
                      'cursor-pointer'
                    )}
                  >
                    <X className="w-3.5 h-3.5" /> مسح الكلمات
                  </button>
                </div>
              )}

              <p className="text-xs font-bold text-muted-foreground flex items-start gap-2 leading-relaxed">
                <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <span>
                  يدعم التطابق الذكي للأخطاء الإملائية (الهمزات أ/إ/آ، التاء المربوطة والهاء، الياء
                  والألف المقصورة، وأل التعريف).
                </span>
              </p>
            </div>
          </div>

          {/* 2: Category Filter */}
          <div className={sectionCardCls}>
            <h4 className={sectionHeaderCls}>
              <span className="w-8 h-8 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                <Tag className="w-4 h-4" />
              </span>
              <span className="text-foreground">تصنيف المنتجات</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraftCat(null);
                  setDraftTier(null);
                }}
                className={optionBtnCls(!draftCat)}
              >
                <span>جميع التصنيفات</span>
              </button>
              {categories.map((cat) => {
                const active = draftCat === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setDraftCat(cat.id);
                      if (!cat.name.includes('زيت')) {
                        setDraftTier(null);
                      }
                    }}
                    className={optionBtnCls(active)}
                  >
                    <span className="truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3: Tier Filter (when Oil category selected) */}
          {isOilOrTierCat && (
            <div className={sectionCardCls}>
              <h4 className="text-base modern:text-sm font-black flex items-center justify-between border-b border-borderSubtle pb-3 select-none">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </span>
                  <span className="text-foreground">الفئة السعرية (التير)</span>
                </div>
                {draftTier && (
                  <button
                    type="button"
                    onClick={() => setDraftTier(null)}
                    className="text-xs font-black text-primary hover:underline cursor-pointer"
                  >
                    عرض كل التيرات
                  </button>
                )}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDraftTier(null)}
                  className={optionBtnCls(!draftTier)}
                >
                  <span>جميع التيرات</span>
                </button>
                {tiers.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setDraftTier(tier.id)}
                    className={optionBtnCls(draftTier === tier.id)}
                  >
                    <span className="truncate">{tier.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 4: Stock Alerts */}
          <div className={sectionCardCls}>
            <h4 className={sectionHeaderCls}>
              <span className="w-8 h-8 rounded-control bg-warning/15 text-warning border border-warning/25 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <span className="text-foreground">حالة المخزون والتنبيهات</span>
            </h4>

            <button
              type="button"
              onClick={() => setDraftLowStockOnly(!draftLowStockOnly)}
              className={cn(
                'flex items-center justify-between px-5 h-14 modern:h-12 rounded-control font-black text-base modern:text-sm transition-all active:scale-[0.98] border legacy:border-2 cursor-pointer select-none touch-manipulation',
                draftLowStockOnly
                  ? 'bg-warning text-warning-foreground border-warning shadow-sm'
                  : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-warning/40 hover:bg-warning/5'
              )}
            >
              <div className="flex items-center gap-3">
                <AlertTriangle
                  className={cn(
                    'w-5 h-5',
                    draftLowStockOnly ? 'text-warning-foreground' : 'text-warning'
                  )}
                />
                <span>المنتجات التي أوشكت على النفاد</span>
              </div>
              {draftLowStockOnly && <Check className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center gap-2.5 select-none shrink-0">
          <button
            type="button"
            onClick={() => {
              onApply(draftCat, draftTier, [...draftSearchKeywords], draftLowStockOnly);
              onClose();
            }}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-[2] justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none cursor-pointer'
            )}
          >
            <Check className="w-4 h-4" />
            تطبيق الفلتر
          </button>
          {hasDraftFilter && (
            <button
              type="button"
              onClick={() => {
                setDraftSearchKeywords([]);
                setDraftCat(null);
                setDraftTier(null);
                setDraftLowStockOnly(false);
              }}
              className={cn(
                buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                'flex-1 justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none cursor-pointer'
              )}
            >
              <X className="w-4 h-4" /> مسح الكل
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
