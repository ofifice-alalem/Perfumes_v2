import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { X, Check, Tag, Lock } from 'lucide-react';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  CATEGORY_UNIT_LIST,
  getUnitMeta,
  unitFromSelectLabel,
  type CategoryRecord,
  type CategoryUnit,
} from './categoryConstants';

interface CategoryDrawerProps {
  open: boolean;
  editingCategory: CategoryRecord | null;
  onClose: () => void;
}

/**
 * Semantic slide-over drawer for creating or updating product categories.
 */
export function CategoryDrawer({
  open,
  editingCategory,
  onClose,
}: CategoryDrawerProps) {
  const form = useForm({
    name: '',
    unit: 'ml' as CategoryUnit,
    is_operational: false,
  });

  useEffect(() => {
    if (!open) return;

    if (editingCategory) {
      form.setData({
        name: editingCategory.name,
        unit: editingCategory.unit,
        is_operational: editingCategory.is_operational,
      });
    } else {
      form.setData({
        name: '',
        unit: 'ml',
        is_operational: false,
      });
    }
    form.clearErrors();
  }, [open, editingCategory]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isUnitLocked = Boolean(
    editingCategory && (editingCategory.products_count ?? 0) > 0
  );
  const currentUnitMeta = getUnitMeta(form.data.unit);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.processing) return;

    if (editingCategory) {
      form.put(`/categories/${editingCategory.id}`, {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    } else {
      form.post('/categories', {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl select-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
        onClick={onClose}
      />

      {/* Drawer Panel */}
      <div
        data-drawer-panel
        className="modal-surface-glow relative w-full max-w-lg h-full spatial-drawer shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-5 modern:px-5 modern:py-4 border-b border-borderSubtle shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 modern:w-10 modern:h-10 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              <Tag className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl modern:text-lg font-black text-foreground truncate">
                {editingCategory ? `تعديل تصنيف "${editingCategory.name}"` : 'إضافة تصنيف جديد'}
              </h2>
              <p className="text-xs font-bold text-muted-foreground mt-0.5">
                {editingCategory
                  ? 'تحديث اسم التصنيف وإعداداته التشغيلية'
                  : 'تعريف تصنيف منتجات جديد ووحدة قياسه'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 legacy:rounded-full modern:rounded-control bg-surface-subtle hover:bg-muted border border-borderSubtle text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 flex-1 p-6 modern:p-5 overflow-y-auto">
          {/* Category Name */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-black text-muted-foreground">
              اسم التصنيف *
            </label>
            <input
              type="text"
              value={form.data.name}
              onChange={(e) => form.setData('name', e.target.value)}
              placeholder="مثال: عطور زيتية، زجاجات..."
              className="spatial-input w-full h-14 modern:h-12 rounded-control px-4 text-base font-bold text-foreground"
              autoFocus
            />
            {form.errors.name && (
              <p className="text-xs text-destructive font-bold">{form.errors.name}</p>
            )}
          </div>

          {/* Unit Select */}
          <div className="flex flex-col gap-2">
            {isUnitLocked ? (
              <>
                <label className="text-xs font-black text-muted-foreground">
                  وحدة القياس
                </label>
                <div className="h-12 rounded-control px-4 bg-surface-subtle border border-borderSubtle flex items-center justify-between gap-2 text-sm font-black text-foreground">
                  <span>{currentUnitMeta.selectLabel}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-warning">
                    <Lock className="w-3.5 h-3.5" />
                    <span>مقفل</span>
                  </span>
                </div>
                <p className="text-xs font-bold text-warning">
                  لا يمكن تغيير وحدة القياس لأن التصنيف مرتبط حالياً بـ {editingCategory?.products_count} منتج.
                </p>
              </>
            ) : (
              <ModernSelect
                compact
                key={`cat-unit-${editingCategory?.id ?? 'new'}-${open}`}
                label="وحدة القياس *"
                options={CATEGORY_UNIT_LIST.map((u) => ({
                  label: u.selectLabel,
                  badge: u.unit,
                }))}
                value={currentUnitMeta.selectLabel}
                onSelect={(val) => form.setData('unit', unitFromSelectLabel(val))}
              />
            )}
            {form.errors.unit && (
              <p className="text-xs text-destructive font-bold">{form.errors.unit}</p>
            )}
          </div>

          {/* Operational Switch */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-black text-muted-foreground">الحالة التشغيلية</span>
            <button
              type="button"
              role="switch"
              aria-checked={form.data.is_operational}
              onClick={() => form.setData('is_operational', !form.data.is_operational)}
              className={cn(
                'w-full flex items-center justify-between gap-4 p-4 rounded-card border transition-all text-start cursor-pointer',
                form.data.is_operational
                  ? 'bg-primary/10 border-primary/35'
                  : 'bg-surface-subtle border-borderSubtle hover:border-primary/40'
              )}
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-black text-foreground text-base">تصنيف تشغيلي</span>
                <span className="text-xs font-bold text-muted-foreground">
                  يستخدم للمواد التشغيلية التي تستهلك داخلياً ولا تباع مباشرة
                </span>
              </div>

              <span
                className={cn(
                  'w-14 h-8 legacy:rounded-full modern:rounded-control transition-colors duration-200 flex items-center px-1 shrink-0',
                  form.data.is_operational ? 'bg-primary' : 'bg-muted-foreground/30'
                )}
              >
                <span
                  className={cn(
                    'w-6 h-6 legacy:rounded-full modern:rounded-badge bg-card shadow-sm transition-transform duration-200',
                    form.data.is_operational ? '-translate-x-6' : 'translate-x-0'
                  )}
                />
              </span>
            </button>
          </div>

          {/* Drawer Footer */}
          <div className="flex items-center gap-2.5 mt-auto pt-4 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            <button
              type="submit"
              disabled={form.processing}
              className={cn(
                buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                'flex-[2] justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
              )}
            >
              <Check className="w-4 h-4" />
              <span>
                {form.processing
                  ? 'جاري الحفظ...'
                  : editingCategory
                    ? 'تعديل التصنيف'
                    : 'حفظ التصنيف'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className={cn(
                buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                'flex-1 justify-center !h-10 !text-sm modern:rounded-none modern:shadow-none'
              )}
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
