import { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Check, Plus, X } from 'lucide-react';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';

export interface SupplierSettlementSupplierOption {
  id: number;
  name: string;
  total_debt: string;
  is_active?: boolean | number;
}

export interface SupplierSettlementMethodOption {
  id: number;
  name: string;
}

interface SupplierSettlementCreateCardProps {
  suppliers: SupplierSettlementSupplierOption[];
  paymentMethods: SupplierSettlementMethodOption[];
  onClose: () => void;
}

/**
 * Collapsible creation form card for recording standalone supplier settlements.
 */
export function SupplierSettlementCreateCard({
  suppliers,
  paymentMethods,
  onClose,
}: SupplierSettlementCreateCardProps) {
  const [showPad, setShowPad] = useState(false);

  const form = useForm({
    supplier_id: '',
    payment_method_id: '',
    amount: '',
    notes: '',
  });

  const selectedSupplier = suppliers.find((s) => String(s.id) === form.data.supplier_id);
  const debt = selectedSupplier ? parseFloat(selectedSupplier.total_debt) : 0;
  const canSettle = selectedSupplier ? debt < 0 : false;
  const maxSettlementLimit = canSettle ? Math.abs(debt) : 0;

  const supplierOptions = suppliers
    .filter((s) => s.is_active !== 0 && s.is_active !== false)
    .map((s) => ({ label: s.name, meta: formatMoney(s.total_debt) }));

  const methodOptions = paymentMethods.map((m) => ({ label: m.name }));

  function submit() {
    form.post('/supplier-settlements', {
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
        title="تسجيل تسوية مورد جديدة"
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
                    debt < 0
                      ? 'bg-info/12 border-info/30 text-info'
                      : 'bg-warning/12 border-warning/30 text-warning'
                  )}
                >
                  <span>حساب المورد:</span>
                  <span className="font-number font-black">
                    {debt < 0
                      ? `له مستحق (${formatMoney(Math.abs(debt))} ${CURRENCY_LABEL})`
                      : debt > 0
                        ? `عليه دين (${formatMoney(debt)} ${CURRENCY_LABEL})`
                        : `متزن (0 ${CURRENCY_LABEL})`}
                  </span>
                </div>
              )}
            </div>

            {selectedSupplier && !canSettle && (
              <div className="md:col-span-2 px-4 py-3.5 rounded-control bg-warning/12 border border-warning/30 flex items-center gap-2.5 text-warning font-bold text-sm sm:text-base">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <span>
                  {debt > 0
                    ? `لا يمكن إنشاء تسوية — المورد لا يزال مديناً بمبلغ (${formatMoney(debt)} ${CURRENCY_LABEL})`
                    : 'لا يمكن إنشاء تسوية — لا يوجد رصيد مستحق للاسترداد عند هذا المورد'}
                </span>
              </div>
            )}

            {canSettle && (
              <>
                <div className="flex flex-col gap-1.5">
                  <ModernSelect
                    compact
                    label="وسيلة الدفع / الرد"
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
                  <label className="text-sm font-bold text-foreground">مبلغ التسوية المسترد</label>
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
                        {formatMoney(maxSettlementLimit)} {CURRENCY_LABEL}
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
                    placeholder="ملاحظات إضافية عن التسوية..."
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
            {canSettle && (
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
                <span>{form.processing ? 'جارٍ الحفظ...' : 'حفظ التسوية'}</span>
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
        title="أدخل مبلغ التسوية"
        initialValue={form.data.amount || String(maxSettlementLimit)}
        maxValue={maxSettlementLimit}
        onClose={() => setShowPad(false)}
        onConfirm={(v) => {
          form.setData('amount', v);
          setShowPad(false);
        }}
      />
    </>
  );
}
