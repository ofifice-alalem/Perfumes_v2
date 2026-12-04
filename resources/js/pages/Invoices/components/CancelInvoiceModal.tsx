import { useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CancelableInvoice {
  id: number;
  invoice_number?: string | null;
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
    <div className="flex flex-col gap-3 modern:gap-2.5 pt-1" role="radiogroup">
      <button
        type="button"
        role="radio"
        aria-checked={value}
        onClick={() => onChange(true)}
        className={cn(
          'flex items-center gap-3.5 text-start cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-control p-2.5 modern:p-3 border transition-all',
          value
            ? 'border-destructive/45 bg-destructive/10'
            : 'border-black/10 dark:border-white/10 hover:border-destructive/30 modern:border-borderSubtle modern:bg-card modern:hover:border-destructive/30'
        )}
      >
        <div
          className={cn(
            'w-6 h-6 modern:w-5 modern:h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
            value
              ? 'border-destructive bg-destructive'
              : 'border-borderSubtle group-hover:border-destructive/60'
          )}
        >
          {value && <div className="w-2.5 h-2.5 modern:w-2 modern:h-2 rounded-full bg-destructive-foreground" />}
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="font-black text-foreground text-base sm:text-lg modern:text-[15px]">
            {yesLabel}
          </span>
          <span className="text-sm sm:text-base modern:text-sm font-bold text-muted-foreground">
            {yesDesc}
          </span>
        </div>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={!value}
        onClick={() => onChange(false)}
        className={cn(
          'flex items-center gap-3.5 text-start cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-control p-2.5 modern:p-3 border transition-all',
          !value
            ? 'border-primary/45 bg-primary/10'
            : 'border-black/10 dark:border-white/10 hover:border-primary/30 modern:border-borderSubtle modern:bg-card modern:hover:border-primary/30'
        )}
      >
        <div
          className={cn(
            'w-6 h-6 modern:w-5 modern:h-5 rounded-full border-2 flex items-center justify-center transition-all shrink-0',
            !value ? 'border-primary bg-primary' : 'border-borderSubtle group-hover:border-primary/60'
          )}
        >
          {!value && <div className="w-2.5 h-2.5 modern:w-2 modern:h-2 rounded-full bg-primary-foreground" />}
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="font-black text-foreground text-base sm:text-lg modern:text-[15px]">
            {noLabel}
          </span>
          <span className="text-sm sm:text-base modern:text-sm font-bold text-muted-foreground">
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
  const displayNumber = invoice.invoice_number || invoice.id;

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

      <div className="relative w-full sm:max-w-xl rounded-card overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200 spatial-drawer shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 pt-6 pb-4 modern:px-6 modern:py-4 bg-transparent modern:bg-destructive/5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 modern:w-11 modern:h-11 rounded-control bg-destructive/15 border border-destructive/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-7 h-7 modern:w-5 modern:h-5 text-destructive" />
            </div>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground">
                  إلغاء فاتورة البيع
                </h3>
                <span className="px-2.5 py-0.5 rounded-badge legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle font-number text-xs font-black text-muted-foreground">
                  #{displayNumber}
                </span>
              </div>
              <p className="text-sm sm:text-base modern:text-sm font-bold text-muted-foreground">
                تأكيد إلغاء الفاتورة ومعالجة الأرصدة المرتبطة
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="w-11 h-11 modern:w-9 modern:h-9 rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-surface-elevated border modern:border-borderSubtle hover:border-destructive/40 hover:bg-destructive hover:text-destructive-foreground text-muted-foreground flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5 modern:w-4 modern:h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 modern:p-6 flex flex-col gap-5 modern:gap-4 max-h-[70vh] overflow-y-auto custom-scroll">
          <div className="px-4 py-3.5 rounded-control bg-destructive/10 border border-destructive/25 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
            <p className="text-base sm:text-lg modern:text-[15px] font-bold text-foreground leading-relaxed">
              سيتم إلغاء الفاتورة واسترداد كميات الأصناف إلى المخزون تلقائياً.
            </p>
          </div>

          {hasPayments && (
            <div className="flex flex-col gap-3.5 modern:gap-3 p-5 modern:p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle">
              <div className="flex items-center justify-between gap-3">
                <span className="text-base sm:text-lg modern:text-[15px] font-black text-foreground">
                  الدفعات المرتبطة
                </span>
                <span className="px-3 py-1 rounded-badge bg-success/15 border border-success/30 font-number font-black text-success text-base modern:text-sm">
                  {formatAmount(invoice.paid_amount)} {currencyLabel}
                </span>
              </div>
              <div className="h-px legacy:bg-black/10 dark:legacy:bg-white/10 modern:bg-borderSubtle" />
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
            <div className="flex flex-col gap-3.5 modern:gap-3 p-5 modern:p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle">
              <div className="flex items-center justify-between gap-3">
                <span className="text-base sm:text-lg modern:text-[15px] font-black text-foreground">
                  التسويات المرتبطة
                </span>
                <span className="px-3 py-1 rounded-badge bg-info/15 border border-info/30 font-number font-black text-info text-base modern:text-sm">
                  {formatAmount(String(settlementsTotal))} {currencyLabel}
                </span>
              </div>
              <div className="h-px legacy:bg-black/10 dark:legacy:bg-white/10 modern:bg-borderSubtle" />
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
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 modern:px-6 modern:py-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle bg-transparent modern:bg-surface-subtle flex items-center gap-3 shrink-0">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className={cn(
              buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
              'flex-1 justify-center modern:h-12 modern:text-base'
            )}
          >
            <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>{isSubmitting ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء'}</span>
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'shrink-0 modern:h-12 modern:px-6 modern:min-w-[130px] modern:text-base'
            )}
          >
            تراجع
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
