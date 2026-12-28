import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Check, Plus, X } from 'lucide-react';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';

export interface SupplierOption {
  id: number;
  name: string;
  total_debt: string;
  is_active?: boolean | number;
}

export interface PaymentMethodOption {
  id: number;
  name: string;
}

interface SupplierPaymentCreateCardProps {
  suppliers: SupplierOption[];
  paymentMethods: PaymentMethodOption[];
  onClose: () => void;
}

/**
 * Collapsible creation form card for recording standalone supplier payments.
 */
export function SupplierPaymentCreateCard({
  suppliers,
  paymentMethods,
  onClose,
}: SupplierPaymentCreateCardProps) {
  const [showPad, setShowPad] = useState(false);

  const form = useForm({
    supplier_id: '',
    payment_method_id: '',
    amount: '',
    notes: '',
  });

  const selectedSupplier = suppliers.find((s) => String(s.id) === form.data.supplier_id);
  const supplierDebt = selectedSupplier ? parseFloat(selectedSupplier.total_debt) : 0;
  const canPay = selectedSupplier ? supplierDebt > 0 : false;
  const maxPayment = supplierDebt > 0 ? supplierDebt : undefined;

  const supplierOptions = suppliers
    .filter((s) => s.is_active !== 0 && s.is_active !== false)
    .map((s) => ({ label: s.name, meta: formatMoney(s.total_debt) }));

  const methodOptions = paymentMethods.map((m) => ({ label: m.name }));

  function submit() {
    form.post('/supplier-payments', {
      preserveScroll: true,
      onSuccess: () => {
        form.reset();
        onClose();
      },
    });
  }

  return (
    <>
      <SpatialCard
        title="تسجيل دفعة مورد جديدة"
        icon={<Plus className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
      >
        <div className="flex flex-col gap-5 modern:gap-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 modern:gap-3.5 items-start">
            <div className="flex flex-col gap-2">
              <ModernSelect
                compact
                label="المورد"
                placeholder="اختر المورد..."
                options={supplierOptions}
                defaultValue={selectedSupplier?.name ?? ''}
                onSelect={(val) => {
                  const found = suppliers.find((s) => s.name === val);
                  form.setData('supplier_id', found ? String(found.id) : '');
                  form.setData('amount', '');
                }}
              />
              {form.errors.supplier_id && (
                <p className="text-xs font-bold text-destructive">{form.errors.supplier_id}</p>
              )}
              {selectedSupplier && (
                <div
                  className={cn(
                    'px-3.5 py-2.5 rounded-control flex items-center justify-between border text-sm font-bold',
                    supplierDebt > 0
                      ? 'bg-warning/12 border-warning/30 text-warning'
                      : 'bg-success/12 border-success/30 text-success'
                  )}
                >
                  <span>دين المورد الحالي:</span>
                  <span className="font-number font-black">
                    {formatMoney(selectedSupplier.total_debt)} {CURRENCY_LABEL}
                    {supplierDebt <= 0 && <span className="text-xs mr-1.5">(لا يوجد دين)</span>}
                  </span>
                </div>
              )}
            </div>

            {selectedSupplier && !canPay && (
              <div className="md:col-span-2 px-4 py-3.5 rounded-control bg-warning/12 border border-warning/30 flex items-center gap-2.5 text-warning font-bold text-sm sm:text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>لا يمكن إنشاء دفعة — لا توجد ديون مستحقة على هذا المورد</span>
              </div>
            )}

            {canPay && (
              <>
                <div className="flex flex-col gap-1.5">
                  <ModernSelect
                    compact
                    label="وسيلة الدفع"
                    placeholder="اختر الوسيلة..."
                    options={methodOptions}
                    defaultValue={
                      paymentMethods.find((m) => String(m.id) === form.data.payment_method_id)
                        ?.name ?? ''
                    }
                    onSelect={(val) => {
                      const found = paymentMethods.find((m) => m.name === val);
                      form.setData('payment_method_id', found ? String(found.id) : '');
                    }}
                  />
                  {form.errors.payment_method_id && (
                    <p className="text-xs font-bold text-destructive">
                      {form.errors.payment_method_id}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-bold text-foreground">المبلغ المسدد</label>
                  <button
                    type="button"
                    onClick={() => setShowPad(true)}
                    className="spatial-input h-11 rounded-control px-3.5 text-base font-number font-black text-center cursor-pointer hover:border-primary/40 transition-all border"
                  >
                    {form.data.amount ? (
                      <span>
                        {formatMoney(form.data.amount)}{' '}
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground/60 font-bold text-sm">
                        {maxPayment
                          ? `${formatMoney(maxPayment)} ${CURRENCY_LABEL}`
                          : `0.00 ${CURRENCY_LABEL}`}
                      </span>
                    )}
                  </button>
                  {form.errors.amount && (
                    <p className="text-xs font-bold text-destructive">{form.errors.amount}</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 md:col-span-3">
                  <label className="text-sm font-bold text-foreground">ملاحظة (اختياري)</label>
                  <input
                    value={form.data.notes}
                    onChange={(e) => form.setData('notes', e.target.value)}
                    placeholder="ملاحظات إضافية عن الدفعة..."
                    className="spatial-input h-11 rounded-control px-3.5 text-sm font-bold border w-full"
                  />
                  {form.errors.notes && (
                    <p className="text-xs font-bold text-destructive">{form.errors.notes}</p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 pt-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            {canPay && (
              <button
                type="button"
                onClick={submit}
                disabled={
                  form.processing ||
                  !form.data.supplier_id ||
                  !form.data.payment_method_id ||
                  !form.data.amount
                }
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'flex-[2] sm:flex-none justify-center !h-10 !px-5 !text-sm gap-1.5 modern:rounded-none modern:shadow-none disabled:opacity-45'
                )}
              >
                <Check className="w-4 h-4" />
                <span>{form.processing ? 'جارٍ الحفظ...' : 'حفظ الدفعة'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                form.reset();
                onClose();
              }}
              className={cn(
                buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                'flex-1 sm:flex-none justify-center !h-10 !px-4 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
              )}
            >
              <X className="w-4 h-4" />
              <span>إلغاء</span>
            </button>
          </div>
        </div>
      </SpatialCard>

      <NumberPadModal
        isOpen={showPad}
        title="أدخل مبلغ الدفعة"
        initialValue={form.data.amount || (maxPayment ? String(maxPayment) : '')}
        maxValue={maxPayment}
        onClose={() => setShowPad(false)}
        onConfirm={(v) => {
          form.setData('amount', v);
          setShowPad(false);
        }}
      />
    </>
  );
}
