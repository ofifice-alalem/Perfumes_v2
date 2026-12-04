import { Plus, Trash2 } from 'lucide-react';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface TransactionDraftRow {
  payment_method_id: string;
  amount: string;
  notes: string;
}

interface PaymentMethodOption {
  id: number;
  name: string;
}

interface InvoiceTransactionFormProps {
  title: string;
  methodLabel: string;
  saveLabel: string;
  tone: 'primary' | 'info';
  rows: TransactionDraftRow[];
  paymentMethods: PaymentMethodOption[];
  maxTotal: number;
  defaultAmountLabel: string;
  currencyLabel: string;
  submitting: boolean;
  onAddRow: () => void;
  onRemoveRow: (index: number) => void;
  onUpdateRow: (index: number, field: keyof TransactionDraftRow, value: string) => void;
  onOpenAmountPad: (index: number, remainingMax: number) => void;
  onSubmit: () => void;
  onCancel: () => void;
  formatAmount: (value: string | number) => string;
}

/**
 * Shared multi-row transaction entry form used by both invoice payments and settlements.
 */
export function InvoiceTransactionForm({
  title,
  methodLabel,
  saveLabel,
  tone,
  rows,
  paymentMethods,
  maxTotal,
  defaultAmountLabel,
  currencyLabel,
  submitting,
  onAddRow,
  onRemoveRow,
  onUpdateRow,
  onOpenAmountPad,
  onSubmit,
  onCancel,
  formatAmount,
}: InvoiceTransactionFormProps) {
  const methodOptions = paymentMethods.map((m) => ({ label: m.name }));
  const totalAmount = rows.reduce((sum, r) => sum + (parseFloat(r.amount) || 0), 0);
  const exceedsMax = totalAmount > maxTotal + 0.001;

  function resolveMethodId(label: string): string {
    return String(paymentMethods.find((m) => m.name === label)?.id ?? '');
  }

  return (
    <div
      className={cn(
        'mb-6 modern:mb-4 p-6 modern:p-4 rounded-card border flex flex-col gap-5 modern:gap-3.5',
        tone === 'primary'
          ? 'bg-primary/5 border-primary/25'
          : 'bg-info/5 border-info/25'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-black text-foreground text-lg sm:text-xl modern:text-base">
            {title}
          </span>
          <span className="text-sm modern:text-xs font-bold text-muted-foreground font-number">
            الحد الأقصى: {formatAmount(maxTotal)} {currencyLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={onAddRow}
          className={cn(
            buttonVariants({
              variant: tone === 'primary' ? 'dashboard-soft' : 'dashboard-secondary',
              size: 'dashboard-sm',
            }),
            'modern:h-10 modern:text-sm'
          )}
        >
          <Plus className="w-4 h-4" />
          <span>إضافة وسيلة</span>
        </button>
      </div>

      <div className="flex flex-col gap-3">
        {rows.map((row, idx) => {
          const othersTotal = rows.reduce(
            (sum, r, i) => (i === idx ? sum : sum + (parseFloat(r.amount) || 0)),
            0
          );
          const remainingForRow = Math.max(0, maxTotal - othersTotal);

          return (
            <div
              key={idx}
              className="grid grid-cols-1 md:grid-cols-[1.2fr_170px_1fr_auto] gap-3.5 items-end p-4 modern:p-3.5 rounded-control bg-card border border-borderSubtle"
            >
              <ModernSelect
                label={methodLabel}
                options={methodOptions}
                defaultValue={
                  paymentMethods.find((m) => String(m.id) === row.payment_method_id)?.name ?? ''
                }
                onSelect={(val) => onUpdateRow(idx, 'payment_method_id', resolveMethodId(val))}
              />

              <div className="flex flex-col gap-2 modern:gap-1.5">
                <label className="text-sm modern:text-sm font-bold text-foreground">المبلغ</label>
                <button
                  type="button"
                  onClick={() => onOpenAmountPad(idx, remainingForRow)}
                  className="spatial-input h-16 sm:h-20 modern:h-11 rounded-control px-4 modern:px-3 text-xl modern:text-base font-number font-black modern:font-bold text-center cursor-pointer hover:border-primary/50 transition-all border-2 modern:border"
                >
                  {row.amount || (
                    <span className="text-muted-foreground/50 font-bold">{defaultAmountLabel}</span>
                  )}
                </button>
              </div>

              <div className="flex flex-col gap-2 modern:gap-1.5">
                <label className="text-sm modern:text-sm font-bold text-foreground">ملاحظة</label>
                <input
                  value={row.notes}
                  onChange={(e) => onUpdateRow(idx, 'notes', e.target.value)}
                  placeholder="اختياري..."
                  className="spatial-input h-16 sm:h-20 modern:h-11 rounded-control px-4 modern:px-3.5 text-lg modern:text-[15px] font-bold border-2 modern:border"
                />
              </div>

              <button
                type="button"
                onClick={() => (rows.length > 1 ? onRemoveRow(idx) : undefined)}
                disabled={rows.length === 1}
                className={cn(
                  buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                  'modern:h-11 modern:px-3.5 modern:text-sm disabled:opacity-35 disabled:cursor-not-allowed'
                )}
              >
                <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>حذف السطر</span>
              </button>
            </div>
          );
        })}
      </div>

      {rows.length > 1 && (
        <div className="flex items-center justify-between px-3 py-2 rounded-control bg-surface-subtle border border-borderSubtle">
          <span className="font-bold text-muted-foreground text-base modern:text-sm">
            إجمالي هذه العملية
          </span>
          <span
            className={cn(
              'font-number font-black text-xl modern:text-base',
              exceedsMax ? 'text-destructive' : 'text-success'
            )}
          >
            {formatAmount(totalAmount)} {currencyLabel}
            {exceedsMax && <span className="text-xs ms-1.5">(يتجاوز الحد)</span>}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting || exceedsMax || totalAmount <= 0}
          className={cn(
            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
            'modern:h-11 modern:px-6 modern:text-base disabled:opacity-50'
          )}
        >
          {submitting ? 'جارٍ الحفظ...' : saveLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={cn(
            buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
            'modern:h-11 modern:px-5 modern:text-base'
          )}
        >
          إلغاء
        </button>
      </div>
    </div>
  );
}
