import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatDateTime, formatMoney, formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Plus,
  Trash2,
  Package,
  CreditCard,
  RotateCcw,
  User,
  UserCheck,
  Clock,
  StickyNote,
  AlertTriangle,
} from 'lucide-react';
import {
  InvoiceTransactionForm,
  type TransactionDraftRow,
} from '../Invoices/components/InvoiceTransactionForm';
import {
  InvoiceTransactionList,
  type InvoiceTransactionRecord,
} from '../Invoices/components/InvoiceTransactionList';
import { CancelPurchaseModal } from './components/CancelPurchaseModal';
import { PurchaseItemsList, type PurchaseItemRecord } from './components/PurchaseItemsList';
import { PurchaseReturnsList, type PurchaseReturnRecord } from './components/PurchaseReturnsList';

interface PaymentMethod {
  id: number;
  name: string;
}
interface Supplier {
  id: number;
  name: string;
  total_debt: string;
}
interface Purchase {
  id: number;
  supplier_id: number | null;
  supplier: Supplier | null;
  user: { name: string } | null;
  total: string;
  paid_amount: string;
  due_amount: string;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  settlements_total?: string | null;
  items: PurchaseItemRecord[];
  payments: InvoiceTransactionRecord[];
  returns: PurchaseReturnRecord[];
}
interface Props {
  purchase: Purchase;
  paymentMethods: PaymentMethod[];
  canManagePurchases?: boolean;
  flash?: { success?: string; error?: string };
  errors?: Record<string, string>;
}

const emptyRow = (): TransactionDraftRow => ({ payment_method_id: '', amount: '', notes: '' });

const statusLabel: Record<Purchase['payment_status'], string> = {
  unpaid: 'غير مدفوع',
  partial: 'جزئي',
  paid: 'مدفوع',
};

const statusClass: Record<Purchase['payment_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

export default function PurchasesShow({
  purchase,
  paymentMethods,
  canManagePurchases = false,
  flash,
  errors,
}: Props) {
  const [activeTab, setActiveTab] = useState<'items' | 'payments' | 'returns'>('items');
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentRows, setPaymentRows] = useState<TransactionDraftRow[]>([emptyRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  const [showPad, setShowPad] = useState(false);
  const [padTitle, setPadTitle] = useState('');
  const [padInitial, setPadInitial] = useState('');
  const [padMax, setPadMax] = useState<number | undefined>(undefined);
  const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('purchase_show_return_url');
      if (saved && saved.startsWith('/') && !/^\/purchases\/\d+(\/edit)?$/.test(saved.split('?')[0])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/purchases';
  })();

  function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
    setPadTitle(title);
    setPadInitial(initial);
    setPadMax(max);
    setPadCallback(() => cb);
    setShowPad(true);
  }

  function setRow(idx: number, field: keyof TransactionDraftRow, val: string) {
    setValidationError(null);
    setPaymentRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  }

  const due = parseFloat(purchase.due_amount);
  const supplierDebt = parseFloat(purchase.supplier?.total_debt ?? '0');
  const maxPayment = Math.max(0, Math.min(due, supplierDebt));
  const isCash = !purchase.supplier || purchase.supplier.id === 1;
  const isCancelled = !!purchase.deleted_at;

  function submitPayments() {
    if (!purchase.supplier) return;
    const valid = paymentRows.filter((r) => r.payment_method_id && parseFloat(r.amount) > 0);
    if (valid.length === 0) return;

    setValidationError(null);
    setSubmitting(true);

    const supplierId = String(purchase.supplier.id);

    function postNext(i: number) {
      if (i >= valid.length) {
        setSubmitting(false);
        setPaymentRows([emptyRow()]);
        setShowPaymentForm(false);
        return;
      }
      const row = valid[i];
      router.post(
        '/supplier-payments',
        {
          supplier_id: supplierId,
          purchase_id: String(purchase.id),
          payment_method_id: row.payment_method_id,
          amount: row.amount,
          notes: row.notes || null,
        },
        {
          preserveScroll: true,
          onSuccess: () => postNext(i + 1),
          onError: (errs) => {
            setSubmitting(false);
            const firstErr = Object.values(errs)[0];
            setValidationError(typeof firstErr === 'string' ? firstErr : 'تعذر تسجيل الدفعة');
          },
        }
      );
    }

    postNext(0);
  }

  const tabs = [
    { key: 'items', label: `المنتجات (${purchase.items.length})` },
    { key: 'payments', label: `الدفعات (${purchase.payments.length})` },
    { key: 'returns', label: `المرتجعات (${purchase.returns.length})` },
  ] as const;

  const firstPageError = errors ? Object.values(errors)[0] : undefined;
  const activeError = validationError || flash?.error || firstPageError;

  return (
    <>
      <AppShell pageTitle={`فاتورة شراء #${purchase.id}`}>
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Header Top Bar */}
          <SpatialCard hideHeader>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 lg:gap-4">
              <div className="flex items-center gap-2.5 w-full lg:w-auto pb-2 lg:pb-0">
                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                    'flex-1 lg:flex-none !h-9 !px-3 gap-1.5 justify-center lg:w-9 lg:px-0 shrink-0 modern:rounded-none modern:shadow-none modern:bg-transparent'
                  )}
                  title="رجوع للمشتريات"
                  aria-label="رجوع للمشتريات"
                >
                  <ArrowRight className="w-4 h-4 shrink-0" />
                  <span className="lg:hidden text-xs font-bold">رجوع</span>
                </Link>

                <span className="h-9 px-3.5 inline-flex items-center rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-base sm:text-lg shadow-sm modern:shadow-none shrink-0">
                  #{purchase.id}
                </span>
                <span
                  className={cn(
                    'h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none border shrink-0',
                    statusClass[purchase.payment_status]
                  )}
                >
                  {statusLabel[purchase.payment_status]}
                </span>
                {isCancelled && (
                  <span className="h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none bg-destructive/15 border border-destructive/30 text-destructive shrink-0">
                    ملغية
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {!isCancelled && purchase.supplier && (
                  <Link
                    href={`/purchase-returns/create?purchase_id=${purchase.id}&supplier_id=${purchase.supplier.id}`}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                      'flex-1 sm:flex-none justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                    )}
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>إنشاء مرتجع</span>
                  </Link>
                )}

                {canManagePurchases &&
                  (isCancelled ? (
                    <RestoreModal
                      title="استعادة فاتورة الشراء"
                      description="هل أنت متأكد من استعادة هذه الفاتورة؟ سيتم إعادة إضافة المواد للمخزون واستعادة الدفعات والتسويات المرتبطة."
                      onConfirm={() => router.post(`/purchases/${purchase.id}/restore`)}
                      trigger={
                        <button
                          type="button"
                          className={cn(
                            buttonVariants({ variant: 'dashboard-success', size: 'dashboard' }),
                            'flex-1 sm:flex-none justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                          )}
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>استعادة الفاتورة</span>
                        </button>
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCancelModalOpen(true)}
                      className={cn(
                        buttonVariants({
                          variant: 'dashboard-destructive',
                          size: 'dashboard',
                        }),
                        'flex-1 sm:flex-none justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                      )}
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>إلغاء الفاتورة</span>
                    </button>
                  ))}
              </div>
            </div>
          </SpatialCard>

          {/* Metadata & Financial Summary */}
          <SpatialCard hideHeader>
            <div className="flex flex-col gap-5">
              {/* Metadata Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-4 pb-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">المورد</span>
                    {purchase.supplier ? (
                      <Link
                        href={`/purchases?filter[supplier_id]=${purchase.supplier.id}`}
                        className="block text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors truncate"
                      >
                        {purchase.supplier.name}
                      </Link>
                    ) : (
                      <span className="block text-base sm:text-lg modern:text-base font-black text-foreground truncate">
                        مورد غير معروف
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-info/10 text-info border border-info/20 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">
                      الموظف / الكاشير
                    </span>
                    <span className="block text-base sm:text-lg modern:text-base font-black text-foreground truncate">
                      {purchase.user?.name ?? '—'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-surface-subtle text-muted-foreground border border-borderSubtle flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">
                      تاريخ الإنشاء
                    </span>
                    <span className="block text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr text-end">
                      {formatDateTime(purchase.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Totals Grid — unified flat KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent">
                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    الإجمالي
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5] leading-none">
                    {formatMoney(purchase.total)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    المدفوع
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-emerald-600 dark:text-emerald-400 modern:text-success leading-none">
                    {formatMoney(purchase.paid_amount)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    المتبقي
                  </span>
                  <span
                    className={cn(
                      'text-lg sm:text-2xl font-number font-extrabold leading-none',
                      due > 0
                        ? 'text-amber-600 dark:text-amber-400 modern:text-warning'
                        : 'text-muted-foreground'
                    )}
                  >
                    {formatMoney(purchase.due_amount)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    دين المورد الكلي
                  </span>
                  <span
                    className={cn(
                      'text-lg sm:text-2xl font-number font-extrabold leading-none',
                      supplierDebt > 0
                        ? 'text-sky-600 dark:text-sky-400 modern:text-info'
                        : 'text-muted-foreground'
                    )}
                  >
                    {formatMoney(supplierDebt)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>
              </div>
            </div>
          </SpatialCard>

          {/* Flash & Validation Banners */}
          {flash?.success && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-3 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-sm">
              {flash.success}
            </div>
          )}
          {activeError && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-3 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-sm flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 modern:w-4 modern:h-4 shrink-0" />
              <span>{activeError}</span>
            </div>
          )}

          {/* Segmented Tabs */}
          <div className="flex flex-wrap gap-1.5 p-1 rounded-control modern:rounded-none bg-surface-subtle modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15">
            {tabs.map((t) => {
              const isActive = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    'flex-1 min-w-[100px] px-3 py-2 rounded-control modern:rounded-none font-bold text-xs sm:text-sm transition-all whitespace-nowrap border cursor-pointer font-number',
                    isActive
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Products */}
          {activeTab === 'items' && (
            <SpatialCard
              title={`المنتجات المسجلة (${purchase.items.length})`}
              icon={<Package className="w-5 h-5 text-primary" />}
            >
              <PurchaseItemsList items={purchase.items} />
            </SpatialCard>
          )}

          {/* Tab 2: Payments */}
          {activeTab === 'payments' && (
            <SpatialCard
              title={`الدفعات المسجلة (${purchase.payments.length})`}
              icon={<CreditCard className="w-5 h-5 text-primary" />}
              action={
                !isCash &&
                !isCancelled &&
                purchase.payment_status !== 'paid' &&
                maxPayment > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowPaymentForm((p) => !p);
                      setPaymentRows([emptyRow()]);
                      setValidationError(null);
                    }}
                    className={buttonVariants({
                      variant: 'dashboard-primary',
                      size: 'dashboard',
                    })}
                  >
                    <Plus className="w-5 h-5 modern:w-4 modern:h-4" />
                    <span>تسجيل دفع</span>
                  </button>
                )
              }
            >
              {showPaymentForm && (
                <InvoiceTransactionForm
                  title="تسجيل دفعات جديدة للمورد"
                  methodLabel="وسيلة الدفع"
                  saveLabel="حفظ الدفعات"
                  tone="primary"
                  rows={paymentRows}
                  paymentMethods={paymentMethods}
                  maxTotal={maxPayment}
                  defaultAmountLabel={formatMoney(maxPayment)}
                  currencyLabel={CURRENCY_LABEL}
                  submitting={submitting}
                  onAddRow={() => setPaymentRows((p) => [...p, emptyRow()])}
                  onRemoveRow={(idx) =>
                    setPaymentRows((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : p))
                  }
                  onUpdateRow={setRow}
                  onOpenAmountPad={(idx, remainingMax) =>
                    openPad(
                      'المبلغ',
                      paymentRows[idx].amount || formatMoney(remainingMax),
                      (v) => {
                        const val = parseFloat(v) || 0;
                        setRow(idx, 'amount', val > remainingMax ? String(remainingMax) : v);
                      },
                      remainingMax
                    )
                  }
                  onSubmit={submitPayments}
                  onCancel={() => {
                    setShowPaymentForm(false);
                    setValidationError(null);
                  }}
                  formatAmount={formatMoney}
                />
              )}

              <InvoiceTransactionList
                records={purchase.payments}
                methodColumnLabel="وسيلة الدفع"
                emptyMessage="لا توجد دفعات مسجلة لهذه الفاتورة"
                deleteButtonLabel="حذف"
                deleteEndpointPrefix="/supplier-payments"
                amountTone="success"
                currencyLabel={CURRENCY_LABEL}
                canDelete={canManagePurchases && !isCancelled}
                formatAmount={formatMoney}
                formatShortDate={formatShortDate}
              />
            </SpatialCard>
          )}

          {/* Tab 3: Returns */}
          {activeTab === 'returns' && (
            <SpatialCard
              title={`المرتجعات المرتبطة (${purchase.returns.length})`}
              icon={<RotateCcw className="w-5 h-5 text-warning" />}
            >
              <PurchaseReturnsList returns={purchase.returns} />
            </SpatialCard>
          )}

          {/* Notes */}
          {purchase.notes && (
            <SpatialCard
              title="ملاحظات فاتورة الشراء"
              icon={<StickyNote className="w-5 h-5 text-primary" />}
            >
              <p className="font-bold text-base sm:text-lg text-foreground leading-relaxed">
                {purchase.notes}
              </p>
            </SpatialCard>
          )}
        </div>
      </AppShell>

      <NumberPadModal
        isOpen={showPad}
        title={padTitle}
        initialValue={padInitial}
        maxValue={padMax}
        onClose={() => setShowPad(false)}
        onConfirm={(v) => {
          padCallback?.(v);
          setShowPad(false);
        }}
      />

      {cancelModalOpen && (
        <CancelPurchaseModal purchase={purchase} onClose={() => setCancelModalOpen(false)} />
      )}
    </>
  );
}
