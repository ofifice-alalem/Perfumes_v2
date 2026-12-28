import { Check, Plus, X } from 'lucide-react';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';

export interface PaymentCustomerOption {
  id: number;
  name: string;
  total_debt: string;
  is_active?: boolean | number;
}

export interface PaymentMethodOption {
  id: number;
  name: string;
}

export interface PaymentCreateFormState {
  data: {
    customer_id: string;
    payment_method_id: string;
    amount: string;
    notes: string;
  };
  errors: Record<string, string | undefined>;
  processing: boolean;
  setData: (field: 'customer_id' | 'payment_method_id' | 'amount' | 'notes', value: string) => void;
}

interface PaymentCreateCardProps {
  customers: PaymentCustomerOption[];
  paymentMethods: PaymentMethodOption[];
  form: PaymentCreateFormState;
  onOpenPad: (maxPayment?: number) => void;
  onSubmit: () => void;
  onCancel: () => void;
}

/**
 * Token-driven inline form card for recording a new customer payment.
 */
export function PaymentCreateCard({
  customers,
  paymentMethods,
  form,
  onOpenPad,
  onSubmit,
  onCancel,
}: PaymentCreateCardProps) {
  const selectedCustomer = customers.find((c) => String(c.id) === form.data.customer_id);
  const customerDebt = selectedCustomer ? parseFloat(selectedCustomer.total_debt) : 0;
  const maxPayment = customerDebt > 0 ? customerDebt : undefined;

  const customerOptions = customers
    .filter((c) => c.is_active !== 0 && c.is_active !== false)
    .map((c) => ({ label: c.name, meta: formatMoney(c.total_debt) }));
  const methodOptions = paymentMethods.map((m) => ({ label: m.name }));

  function resolveCustomerId(label: string) {
    return String(customers.find((c) => c.name === label)?.id ?? '');
  }

  function resolveMethodId(label: string) {
    return String(paymentMethods.find((m) => m.name === label)?.id ?? '');
  }

  return (
    <SpatialCard
      headerDot={false}
      title="تسجيل دفعة جديدة"
      icon={<Plus className="w-5 h-5 modern:w-4 modern:h-4" />}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        <div className="flex flex-col gap-2">
          <ModernSelect
            compact
            label="العميل"
            placeholder="اختر العميل..."
            options={customerOptions}
            defaultValue={selectedCustomer?.name ?? ''}
            onSelect={(val) => {
              form.setData('customer_id', resolveCustomerId(val));
              form.setData('amount', '');
            }}
          />
          {form.errors.customer_id && (
            <p className="text-xs font-bold text-destructive">{form.errors.customer_id}</p>
          )}
          {selectedCustomer && (
            <div
              className={cn(
                'px-3.5 py-2 rounded-control modern:rounded-none flex items-center justify-between border',
                customerDebt > 0
                  ? 'bg-warning/10 border-warning/30 text-warning'
                  : 'bg-success/10 border-success/30 text-success'
              )}
            >
              <span className="text-xs font-bold text-muted-foreground">دين العميل</span>
              <span className="font-number font-black text-sm sm:text-base">
                {formatMoney(selectedCustomer.total_debt)} {CURRENCY_LABEL}
                {customerDebt <= 0 && <span className="text-xs ms-1">(لا يوجد دين)</span>}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <ModernSelect
            compact
            label="وسيلة الدفع"
            placeholder="اختر وسيلة الدفع..."
            options={methodOptions}
            defaultValue={
              paymentMethods.find((m) => String(m.id) === form.data.payment_method_id)?.name ?? ''
            }
            onSelect={(val) => form.setData('payment_method_id', resolveMethodId(val))}
          />
          {form.errors.payment_method_id && (
            <p className="text-xs font-bold text-destructive">{form.errors.payment_method_id}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-bold text-foreground">المبلغ</label>
          <button
            type="button"
            onClick={() => onOpenPad(maxPayment)}
            className="spatial-input h-11 rounded-control px-4 text-base font-number font-bold text-center cursor-pointer hover:border-primary/40 transition-all border active:scale-95"
          >
            {form.data.amount ? (
              `${form.data.amount} ${CURRENCY_LABEL}`
            ) : (
              <span className="text-muted-foreground/60">
                {maxPayment ? `${formatMoney(maxPayment)} ${CURRENCY_LABEL}` : `0.00 ${CURRENCY_LABEL}`}
              </span>
            )}
          </button>
          {form.errors.amount && (
            <p className="text-xs font-bold text-destructive">{form.errors.amount}</p>
          )}
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2 lg:col-span-3">
          <label className="text-sm font-bold text-foreground">ملاحظة (اختياري)</label>
          <input
            type="text"
            value={form.data.notes}
            onChange={(e) => form.setData('notes', e.target.value)}
            placeholder="أدخل ملاحظة إضافية..."
            className="spatial-input h-11 rounded-control px-4 text-sm font-bold border"
          />
          {form.errors.notes && (
            <p className="text-xs font-bold text-destructive">{form.errors.notes}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-3 mt-4 pt-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
        <button
          type="button"
          onClick={onSubmit}
          disabled={form.processing || !form.data.customer_id || !form.data.payment_method_id || !form.data.amount}
          className="flex-[2] sm:flex-none h-11 px-6 rounded-control modern:rounded-none bg-primary hover:bg-primary/90 text-primary-foreground border border-primary font-black text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{form.processing ? 'جارٍ الحفظ...' : 'حفظ الدفعة'}</span>
        </button>

        <button
          type="button"
          onClick={onCancel}
          className="flex-1 sm:flex-none h-11 px-4 sm:px-5 rounded-control modern:rounded-none bg-transparent border border-slate-300/80 dark:border-white/[0.14] modern:border-black/15 dark:modern:border-white/20 text-foreground hover:border-primary/50 hover:text-primary font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-95"
        >
          <X className="w-4 h-4 shrink-0" />
          <span>إلغاء</span>
        </button>
      </div>
    </SpatialCard>
  );
}
