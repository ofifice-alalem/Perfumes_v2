import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { Check, Pencil, UserPlus, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CustomerFormTarget {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_active: boolean;
}

interface CustomerFormModalProps {
  isOpen: boolean;
  customer: CustomerFormTarget | null;
  onClose: () => void;
}

const INPUT_LABEL_CLS = 'text-sm modern:text-xs font-black text-muted-foreground tracking-wide';
const FIELD_INPUT_CLS =
  'spatial-input h-14 modern:h-11 rounded-control px-4 text-base modern:text-sm font-bold border';

/**
 * Unified modal for creating and editing customer profiles across desktop and mobile viewports.
 */
export function CustomerFormModal({ isOpen, customer, onClose }: CustomerFormModalProps) {
  const isEditing = !!customer;

  const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
    name: '',
    phone: '',
    email: '',
    address: '',
    is_active: true,
  });

  useEffect(() => {
    if (!isOpen) return;
    clearErrors();
    if (customer) {
      setData({
        name: customer.name,
        phone: customer.phone ?? '',
        email: customer.email ?? '',
        address: customer.address ?? '',
        is_active: customer.is_active,
      });
    } else {
      setData({
        name: '',
        phone: '',
        email: '',
        address: '',
        is_active: true,
      });
    }
  }, [isOpen, customer]);

  if (!isOpen) return null;

  const canSubmit = data.name.trim().length > 0 && data.phone.trim().length > 0 && !processing;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    if (customer) {
      put(`/customers/${customer.id}`, {
        preserveScroll: true,
        onSuccess: () => {
          reset();
          onClose();
        },
      });
    } else {
      post('/customers', {
        preserveScroll: true,
        onSuccess: () => {
          reset();
          onClose();
        },
      });
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-overlay flex items-end sm:items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm"
        onClick={() => !processing && onClose()}
      />

      <form
        onSubmit={handleSubmit}
        className="relative w-full sm:max-w-xl rounded-card overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 spatial-drawer shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4 modern:px-6 modern:py-4 bg-transparent modern:bg-primary/5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0 text-primary">
              {isEditing ? (
                <Pencil className="w-6 h-6 modern:w-5 modern:h-5" />
              ) : (
                <UserPlus className="w-6 h-6 modern:w-5 modern:h-5" />
              )}
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground">
                  {isEditing ? 'تعديل بيانات العميل' : 'إضافة عميل جديد'}
                </h3>
                {customer && (
                  <span className="px-2.5 py-0.5 rounded-badge legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle font-number text-xs font-black text-muted-foreground">
                    #{customer.id}
                  </span>
                )}
              </div>
              <p className="text-sm modern:text-xs font-bold text-muted-foreground">
                {isEditing
                  ? 'تحديث بيانات التواصل والحالة للعميل المحدد'
                  : 'إدخال بيانات العميل الأساسية لفتح حساب له في النظام'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="w-11 h-11 modern:w-9 modern:h-9 rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5 modern:w-4 modern:h-4" />
          </button>
        </div>

        {/* Form Fields */}
        <div className="p-6 flex flex-col gap-4 max-h-[70vh] overflow-y-auto custom-scroll">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className={INPUT_LABEL_CLS}>
                اسم العميل <span className="text-destructive">*</span>
              </label>
              <input
                value={data.name}
                onChange={(e) => setData('name', e.target.value)}
                placeholder="مثال: خالد إبراهيم"
                className={FIELD_INPUT_CLS}
                autoFocus
              />
              {errors.name && (
                <p className="text-xs text-destructive font-bold mt-0.5">{errors.name}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={INPUT_LABEL_CLS}>
                رقم الهاتف <span className="text-destructive">*</span>
              </label>
              <input
                value={data.phone}
                onChange={(e) => setData('phone', e.target.value)}
                placeholder="09xxxxxxxx"
                className={cn(FIELD_INPUT_CLS, 'font-number dir-ltr text-right')}
              />
              {errors.phone && (
                <p className="text-xs text-destructive font-bold mt-0.5">{errors.phone}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={INPUT_LABEL_CLS}>البريد الإلكتروني (اختياري)</label>
              <input
                type="email"
                value={data.email}
                onChange={(e) => setData('email', e.target.value)}
                placeholder="name@example.com"
                className={cn(FIELD_INPUT_CLS, 'dir-ltr text-right')}
              />
              {errors.email && (
                <p className="text-xs text-destructive font-bold mt-0.5">{errors.email}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className={INPUT_LABEL_CLS}>العنوان (اختياري)</label>
              <input
                value={data.address}
                onChange={(e) => setData('address', e.target.value)}
                placeholder="مثال: طرابلس"
                className={FIELD_INPUT_CLS}
              />
              {errors.address && (
                <p className="text-xs text-destructive font-bold mt-0.5">{errors.address}</p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle bg-transparent modern:bg-surface-subtle flex items-center gap-3 shrink-0">
          <button
            type="submit"
            disabled={!canSubmit}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-1 justify-center modern:h-12 modern:text-base disabled:opacity-45'
            )}
          >
            <Check className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>
              {processing
                ? 'جارٍ الحفظ...'
                : isEditing
                  ? 'حفظ التعديلات'
                  : 'حفظ بيانات العميل'}
            </span>
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'shrink-0 modern:h-12 modern:px-6 modern:min-w-[120px] modern:text-base'
            )}
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>,
    document.body
  );
}
