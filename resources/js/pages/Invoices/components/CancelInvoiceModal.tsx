import { useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CancelableInvoice {
  id: number;
  customer_id: number | null;
  paid_amount: string;
  settlements_total: string | null;
}

interface CancelInvoiceModalProps {
  invoice: CancelableInvoice;
  currencyLabel: string;
  formatAmount: (v: string | number) => string;
  onClose: () => void;
}

interface RadioOptionProps {
  value: boolean;
  onChange: (v: boolean) => void;
  yesLabel: string;
  yesDesc: string;
  noLabel: string;
  noDesc: string;
}

function RadioChoiceGroup({
  value,
  onChange,
  yesLabel,
  yesDesc,
  noLabel,
  noDesc,
}: RadioOptionProps) {
  return (
    <div className="flex flex-col gap-3 pt-1" role="radiogroup">
      <button
        type="button"
        role="radio"
        aria-checked={value}
        onClick={() => onChange(true)}
        className="flex items-center gap-3.5 text-start cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-control p-1"
      >
        <div
          className={cn(
            'w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
            value
              ? 'border-destructive bg-destructive'
              : 'border-borderSubtle group-hover:border-destructive/60'
          )}
        >
          {value && <div className="w-2.5 h-2.5 rounded-full bg-destructive-foreground" />}
        </div>
        <div className="flex flex-col">
          <span className="font-black text-foreground text-base sm:text-lg modern:text-sm">
            {yesLabel}
          </span>
          <span className="text-sm sm:text-base modern:text-xs font-bold text-muted-foreground">
            {yesDesc}
          </span>
        </div>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(false)}
        className="flex items-center gap-3.5 text-start cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-control p-1"
      >
        <div
          className={cn(
            'w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
            !value ? 'border-primary bg-primary' : 'border-borderSubtle group-hover:border-primary/60'
          )}
        >
          {!value && <div className="w-2.5 h-2.5 rounded-full bg-primary-foreground" />}
        </div>
        <div className="flex flex-col">
          <span className="font-black text-foreground text-base sm:text-lg modern:text-sm">
            {noLabel}
          </span>
          <span className="text-sm sm:text-base modern:text-xs font-bold text-muted-foreground">
            {noDesc}
          </span>
        </div>
      </button>
    </div>
  );
}

/**
 * Confirmation modal for cancelling a sales invoice and choosing how to handle
 * linked customer payments and settlements.
 */
export function CancelInvoiceModal({
  invoice,
  currencyLabel,
  formatAmount,
  onClose,
}: CancelInvoiceModalProps) {
  const [deletePayments, setDeletePayments] = useState(false);
  const [deleteSettlements, setDeleteSettlements] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isCash = invoice.customer_id === 1;
  const paidAmount = parseFloat(invoice.paid_amount);
  const settlementsTotal = parseFloat(invoice.settlements_total ?? '0');
  const hasPayments = !isCash && paidAmount > 0;
  const hasSettlements = !isCash && settlementsTotal > 0;

  function handleConfirm() {
    setIsSubmitting(true);
    router.delete(`/invoices/${invoice.id}`, {
      data: {
        delete_payments: isCash ? true : deletePayments,
        delete_settlements: isCash ? true : deleteSettlements,
      },
      onSuccess: onClose,
      onFinish: () => setIsSubmitting(false),
    });
  }

  return createPortal(
    <div className="fixed inset-0 z-overlay flex items-end sm:items-center justify-center p-4 sm:p-6">
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm"
        onClick={() => !isSubmitting && onClose()}
      />

      <div className="relative w-full sm:max-w-xl rounded-card p-6 sm:p-8 modern:p-6 flex flex-col gap-6 modern:gap-4 animate-in fade-in zoom-in-95 duration-200 border border-borderSubtle bg-card shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="w-16 h-16 modern:w-11 modern:h-11 rounded-control bg-destructive/15 border border-destructive/25 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 modern:w-5 modern:h-5 text-destructive" />
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-12 h-12 modern:w-9 modern:h-9 rounded-control bg-surface-elevated border border-borderSubtle hover:border-primary/40 text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer"
          >
            <X className="w-6 h-6 modern:w-4 modern:h-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-2xl sm:text-3xl modern:text-lg font-black text-foreground">
            إلغاء فاتورة البيع
          </h3>
          <p className="text-base sm:text-xl modern:text-sm font-bold text-muted-foreground leading-relaxed">
            سيتم إلغاء الفاتورة واسترداد المخزون.
          </p>
        </div>

        {hasPayments && (
          <div className="flex flex-col gap-4 modern:gap-3 p-5 modern:p-4 rounded-control bg-surface-subtle border border-borderSubtle">
            <div className="flex items-center justify-between">
              <span className="text-base sm:text-lg modern:text-sm font-black text-foreground">
                الدفعات المرتبطة
              </span>
              <span className="font-number font-black text-success text-lg sm:text-xl modern:text-base">
                {formatAmount(invoice.paid_amount)} {currencyLabel}
              </span>
            </div>
            <div className="h-px bg-borderSubtle" />
            <RadioChoiceGroup
              value={deletePayments}
              onChange={setDeletePayments}
              yesLabel="نعم، احذف الدفعات معها"
              yesDesc="الفاتورة كانت خطأ في الإدخال"
              noLabel="لا، أبقِ الدفعات كرصيد للعميل"
              noDesc="المال دُفع فعلاً وسيبقى في سجل العميل"
            />
          </div>
        )}

        {hasSettlements && (
          <div className="flex flex-col gap-4 modern:gap-3 p-5 modern:p-4 rounded-control bg-surface-subtle border border-borderSubtle">
            <div className="flex items-center justify-between">
              <span className="text-base sm:text-lg modern:text-sm font-black text-foreground">
                التسويات المرتبطة
              </span>
              <span className="font-number font-black text-info text-lg sm:text-xl modern:text-base">
                {formatAmount(String(settlementsTotal))} {currencyLabel}
              </span>
            </div>
            <div className="h-px bg-borderSubtle" />
            <RadioChoiceGroup
              value={deleteSettlements}
              onChange={setDeleteSettlements}
              yesLabel="نعم، احذف التسويات معها"
              yesDesc="التسوية لم تُنفَّذ فعلاً"
              noLabel="لا، أبقِ التسويات كرصيد مستقل"
              noDesc="المبلغ استُرد فعلاً وسيبقى في سجل العميل"
            />
          </div>
        )}

        <div className="flex items-center gap-4 modern:gap-3 pt-2">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'flex-1 justify-center'
            )}
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className={cn(
              buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
              'flex-1 justify-center'
            )}
          >
            <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>{isSubmitting ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
