import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { X, Check, Ruler, Hash, Lock } from 'lucide-react';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { SizeRecord } from './SizeActionButtons';

interface SizeDrawerProps {
  open: boolean;
  editingSize: SizeRecord | null;
  onClose: () => void;
}

/**
 * Semantic slide-over drawer for creating or updating bottle sizes.
 */
export function SizeDrawer({ open, editingSize, onClose }: SizeDrawerProps) {
  const [showPad, setShowPad] = useState(false);

  const form = useForm({
    label: '',
    value: '',
  });

  useEffect(() => {
    if (!open) return;

    if (editingSize) {
      form.setData({
        label: editingSize.label,
        value: String(parseFloat(editingSize.value) || ''),
      });
    } else {
      form.setData({ label: '', value: '' });
    }
    form.clearErrors();
  }, [open, editingSize]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showPad) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, showPad, onClose]);

  if (!open) return null;

  const isValueLocked = Boolean(
    editingSize && (editingSize.invoice_items_count ?? 0) > 0
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.processing) return;

    if (editingSize) {
      form.put(`/sizes/${editingSize.id}`, {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    } else {
      form.post('/sizes', {
        preserveScroll: true,
        onSuccess: () => onClose(),
      });
    }
  }

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl select-none">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
            onClick={onClose}
          />

          {/* Drawer Panel */}
          <div
            data-drawer-panel
            className="relative w-full max-w-lg h-full spatial-drawer shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-6 py-5 modern:px-5 modern:py-4 border-b border-borderSubtle shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 modern:w-10 modern:h-10 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                  <Ruler className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-xl modern:text-lg font-black text-foreground truncate">
                    {editingSize ? `تعديل حجم "${editingSize.label}"` : 'إضافة حجم جديد'}
                  </h2>
                  <p className="text-xs font-bold text-muted-foreground mt-0.5">
                    {editingSize
                      ? 'تحديث بيانات الحجم المعروض في شاشات البيع والتسعير'
                      : 'تحديد تسمية وحجم العبوة بالمليلتر (ملي)'}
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
              {/* Label */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-muted-foreground">
                  التسمية *
                </label>
                <input
                  type="text"
                  value={form.data.label}
                  onChange={(e) => form.setData('label', e.target.value)}
                  placeholder="مثال: 10ml، 30ml، تولة..."
                  className="spatial-input w-full h-14 modern:h-12 rounded-control px-4 text-base font-bold text-foreground"
                  autoFocus
                />
                {form.errors.label && (
                  <p className="text-xs text-destructive font-bold">{form.errors.label}</p>
                )}
              </div>

              {/* Volume Value (ml) */}
              <div className="flex flex-col gap-2">
                <label className="text-xs font-black text-muted-foreground">
                  القيمة الحجمية (ملي) *
                </label>

                {isValueLocked ? (
                  <>
                    <div className="h-12 rounded-control px-4 bg-surface-subtle border border-borderSubtle flex items-center justify-between gap-2 text-sm font-black text-foreground">
                      <span className="font-number">{formatQuantity(form.data.value)} ملي</span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-warning">
                        <Lock className="w-3.5 h-3.5" />
                        <span>مقفل</span>
                      </span>
                    </div>
                    <p className="text-xs font-bold text-warning">
                      لا يمكن تعديل القيمة الحجمية لأن الحجم مرتبط بـ {editingSize?.invoice_items_count} بند مبيعات تاريخي.
                    </p>
                  </>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <div className="relative flex-1">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={form.data.value}
                        onChange={(e) => form.setData('value', e.target.value)}
                        placeholder="0"
                        className="spatial-input w-full h-14 modern:h-12 rounded-control px-4 pl-14 text-lg font-number font-black text-foreground"
                      />
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-black text-muted-foreground pointer-events-none">
                        ملي
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowPad(true)}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-soft', size: 'icon' }),
                        'w-14 h-14 modern:w-12 modern:h-12 rounded-control shrink-0'
                      )}
                      title="لوحة الأرقام"
                      aria-label="فتح لوحة الأرقام"
                    >
                      <Hash className="w-5 h-5" />
                    </button>
                  </div>
                )}

                {form.errors.value && (
                  <p className="text-xs text-destructive font-bold">{form.errors.value}</p>
                )}
              </div>

              {/* Drawer Footer */}
              <div className="flex items-center gap-3 mt-auto pt-4 border-t border-borderSubtle">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                    'flex-1 justify-center'
                  )}
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  disabled={form.processing}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                    'flex-1 justify-center'
                  )}
                >
                  <Check className="w-5 h-5 modern:w-4 modern:h-4" />
                  <span>
                    {form.processing
                      ? 'جاري الحفظ...'
                      : editingSize
                        ? 'تعديل الحجم'
                        : 'حفظ الحجم'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {showPad && (
        <NumberPadModal
          isOpen={showPad}
          title="قيمة الحجم (مليلتر)"
          initialValue={form.data.value}
          onConfirm={(val) => {
            form.setData('value', val);
            setShowPad(false);
          }}
          onClose={() => setShowPad(false)}
        />
      )}
    </>
  );
}
