import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { X, Check, Tags } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { TierRecord } from './TierActionButtons';

interface TierDrawerProps {
  open: boolean;
  editingTier: TierRecord | null;
  onClose: () => void;
}

/**
 * Semantic slide-over drawer for creating or updating pricing tier metadata.
 */
export function TierDrawer({ open, editingTier, onClose }: TierDrawerProps) {
  const form = useForm({
    name: '',
    description: '',
  });

  useEffect(() => {
    if (!open) return;

    if (editingTier) {
      form.setData({
        name: editingTier.name,
        description: editingTier.description ?? '',
      });
    } else {
      form.setData({ name: '', description: '' });
    }
    form.clearErrors();
  }, [open, editingTier]);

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.processing) return;

    if (editingTier) {
      form.put(`/price-tiers/${editingTier.id}`, {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    } else {
      form.post('/price-tiers', {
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
              <Tags className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-xl modern:text-lg font-black text-foreground truncate">
                {editingTier ? `تعديل التير "${editingTier.name}"` : 'إضافة تير جديد'}
              </h2>
              <p className="text-xs font-bold text-muted-foreground mt-0.5">
                تعريف رمز التير ووصفه المختصر (بحد أقصى 10 أحرف للرمز)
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
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-5 flex-1 p-6 modern:p-5 overflow-y-auto"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-muted-foreground">
                اسم التير *
              </label>
              <span className="font-number text-xs font-bold text-muted-foreground">
                {form.data.name.length} / 10
              </span>
            </div>
            <input
              type="text"
              maxLength={10}
              value={form.data.name}
              onChange={(e) => form.setData('name', e.target.value)}
              placeholder="مثال: A، B، فاخر..."
              className="spatial-input w-full h-14 modern:h-12 rounded-control px-4 text-base font-bold text-foreground"
              autoFocus
            />
            {form.errors.name && (
              <p className="text-xs text-destructive font-bold">{form.errors.name}</p>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-xs font-black text-muted-foreground">الوصف</label>
            <input
              type="text"
              maxLength={255}
              value={form.data.description}
              onChange={(e) => form.setData('description', e.target.value)}
              placeholder="مثال: اقتصادي، فاخر..."
              className="spatial-input w-full h-14 modern:h-12 rounded-control px-4 text-base font-bold text-foreground"
            />
            {form.errors.description && (
              <p className="text-xs text-destructive font-bold">{form.errors.description}</p>
            )}
          </div>

          {/* Footer */}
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
                  : editingTier
                    ? 'تعديل التير'
                    : 'حفظ التير'}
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
