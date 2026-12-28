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
  RefreshCw,
  RotateCcw,
  User,
  UserCheck,
  Clock,
  FileText,
  AlertTriangle,
  StickyNote,
} from 'lucide-react';
import {
  InvoiceTransactionForm,
  type TransactionDraftRow,
} from '../Invoices/components/InvoiceTransactionForm';
import {
  InvoiceTransactionList,
  type InvoiceTransactionRecord,
} from '../Invoices/components/InvoiceTransactionList';
import { CancelReturnModal } from './components/CancelReturnModal';
import { ReturnItemsList, type ReturnItemRecord } from './components/ReturnItemsList';

interface PaymentMethod {
  id: number;
  name: string;
}
interface Customer {
  id: number;
  name: string;
  total_debt: string;
}
interface InvoiceRef {
  id: number;
  invoice_number?: string | null;
  deleted_at?: string | null;
}
interface InvoiceReturn {
  id: number;
  customer_id: number | null;
  customer: Customer | null;
  user: { name: string } | null;
  invoice: InvoiceRef | null;
  total: string;
  recovered_amount: string;
  due_recovery: string;
  recovery_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  items: ReturnItemRecord[];
  settlements: InvoiceTransactionRecord[];
}
interface Props {
  return: InvoiceReturn;
  paymentMethods: PaymentMethod[];
  canManageReturns?: boolean;
  flash?: { success?: string; error?: string };
  errors?: Record<string, string>;
}

const emptyRow = (): TransactionDraftRow => ({ payment_method_id: '', amount: '', notes: '' });

const recoveryLabel: Record<InvoiceReturn['recovery_status'], string> = {
  unpaid: 'لم يُسترد',
  partial: 'مسترد جزئياً',
  paid: 'مسترد بالكامل',
};

const recoveryClass: Record<InvoiceReturn['recovery_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

const SUMMARY_BOX_CLS =
  'flex flex-col gap-1 p-4 modern:p-3.5 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle';

export default function InvoiceReturnsShow({
  return: ret,
  paymentMethods,
  canManageReturns = false,
  flash,
  errors,
}: Props) {
  const [activeTab, setActiveTab] = useState<'items' | 'settlements'>('items');
  const [showForm, setShowForm] = useState(false);
  const [rows, setRows] = useState<TransactionDraftRow[]>([emptyRow()]);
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
      const saved = sessionStorage.getItem('invoice_return_show_return_url');
      if (saved && saved.startsWith('/') && !/^\/invoice-returns\/\d+$/.test(saved.split('?')[0])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/invoice-returns';
  })();

  function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
    setPadTitle(title);
    setPadInitial(initial);
    setPadMax(max);
    setPadCallback(() => cb);
    setShowPad(true);
  }

  const due = parseFloat(ret.due_recovery);
  const isCancelled = !!ret.deleted_at;
  const customerDebt = parseFloat(ret.customer?.total_debt ?? '0');
  const customerIsCash = !ret.customer || ret.customer.id === 1;
  const maxSettlementLimit = Math.min(due, Math.abs(customerDebt < 0 ? customerDebt : 0));
  const canSettle =
    !customerIsCash && !isCancelled && ret.recovery_status !== 'paid' && customerDebt < 0;

  const settlementMessage = (() => {
    if (isCancelled) return null;
    if (customerIsCash) return 'لا يمكن إنشاء تسوية للزبون النقدي';
    if (ret.recovery_status === 'paid') return 'تم استرداد المرتجع بالكامل';
    if (customerDebt >= 0) {
      return `العميل لا يزال مديناً (${formatMoney(customerDebt)} ${CURRENCY_LABEL})`;
    }
    return null;
  })();

  function setRow(idx: number, field: keyof TransactionDraftRow, val: string) {
    setValidationError(null);
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  }

  function submitSettlements() {
    if (!ret.customer) return;
    const valid = rows.filter((r) => r.payment_method_id && parseFloat(r.amount) > 0);
    if (valid.length === 0) return;

    setValidationError(null);
    setSubmitting(true);

    const customerId = String(ret.customer.id);
    const invoiceId = ret.invoice ? String(ret.invoice.id) : null;

    function postNext(i: number) {
      if (i >= valid.length) {
        setSubmitting(false);
        setRows([emptyRow()]);
        setShowForm(false);
        return;
      }
      const row = valid[i];
      router.post(
        '/settlements',
        {
          customer_id: customerId,
          invoice_id: invoiceId,
          invoice_return_id: String(ret.id),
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
            setValidationError(typeof firstErr === 'string' ? firstErr : 'تعذر تسجيل التسوية');
          },
        }
      );
    }

    postNext(0);
  }

  const tabs = [
    { key: 'items', label: `المنتجات المرتجعة (${ret.items.length})` },
    { key: 'settlements', label: `التسويات (${ret.settlements.length})` },
  ] as const;

  const firstPageError = errors ? Object.values(errors)[0] : undefined;
  const activeError = validationError || flash?.error || firstPageError;

  return (
    <>
      <AppShell pageTitle={`مرتجع #${ret.id}`}>
        <div className="flex flex-col gap-4 modern:gap-3.5 pb-28 lg:pb-8">
          {/* Header Card */}
          <SpatialCard hideHeader>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
              <div className="flex items-center gap-2.5 w-full lg:w-auto pb-2 lg:pb-0">
                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                    'flex-1 lg:flex-none !h-9 !px-3 gap-1.5 justify-center lg:w-9 lg:px-0 shrink-0 modern:rounded-none modern:shadow-none modern:bg-transparent'
                  )}
                  title="رجوع للمرتجعات"
                >
                  <ArrowRight className="w-4 h-4 shrink-0" />
                  <span className="lg:hidden text-xs font-bold">رجوع</span>
                </Link>

                <span className="h-9 px-3.5 inline-flex items-center rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-base sm:text-lg shadow-sm modern:shadow-none shrink-0">
                  #{ret.id}
                </span>
                {isCancelled ? (
                  <span className="h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none bg-destructive/15 text-destructive border border-destructive/30 shrink-0">
                    ملغي
                  </span>
                ) : (
                  <span
                    className={cn(
                      'h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none shrink-0',
                      recoveryClass[ret.recovery_status]
                    )}
                  >
                    {recoveryLabel[ret.recovery_status]}
                  </span>
                )}
              </div>

              {canManageReturns && (
                <div className="flex items-center gap-2.5 w-full lg:w-auto">
                  {isCancelled ? (
                    <RestoreModal
                      title="استعادة المرتجع"
                      description="هل أنت متأكد من استعادة هذا المرتجع؟ سيتم إعادة إضافة الأصناف للمخزون واستعادة التسويات المرتبطة."
                      onConfirm={() => router.post(`/invoice-returns/${ret.id}/restore`)}
                      wrapperClassName="w-full lg:w-auto"
                      trigger={
                        <button
                          type="button"
                          className="w-full lg:w-auto inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none bg-emerald-500/10 modern:bg-transparent text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-500/60 transition-colors cursor-pointer active:scale-95"
                        >
                          <RotateCcw className="w-4 h-4 shrink-0" />
                          <span>استعادة المرتجع</span>
                        </button>
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCancelModalOpen(true)}
                      className="w-full lg:w-auto inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/70 bg-rose-500/5 dark:bg-rose-500/10 transition-colors cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>إلغاء المرتجع</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </SpatialCard>

          {flash?.success && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-xs">
              {flash.success}
            </div>
          )}
          {activeError && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-xs">
              {activeError}
            </div>
          )}

          {/* Metadata & Financial Summary (matches Invoices/Show.tsx) */}
          <SpatialCard hideHeader>
            <div className="flex flex-col gap-5 modern:gap-4">
              {/* Metadata Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-4 pb-5 sm:pb-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-borderSubtle">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground">العميل</span>
                  {ret.customer ? (
                    <Link
                      href={`/invoice-returns?filter[customer_id]=${ret.customer.id}`}
                      className="text-base font-black text-foreground hover:text-primary transition-colors"
                    >
                      {ret.customer.name}
                    </Link>
                  ) : (
                    <span className="text-base font-black text-foreground">زبون نقدي</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-primary/10 border border-primary/20 text-primary flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground">الموظف / الكاشير</span>
                  <span className="text-base font-black text-foreground">
                    {ret.user?.name ?? '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-surface-subtle border border-borderSubtle text-muted-foreground flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground">تاريخ الإنشاء</span>
                  <span className="text-base font-number font-black text-foreground dir-ltr text-right">
                    {formatDateTime(ret.created_at)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-info/10 border border-info/20 text-info flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="flex flex-col">
                  <span className="text-xs font-bold text-muted-foreground">الفاتورة المرجعية</span>
                  {ret.invoice ? (
                    <Link
                      href={`/invoices/${ret.invoice.id}`}
                      className="text-base font-number font-black text-primary hover:underline"
                    >
                      #{ret.invoice.invoice_number || ret.invoice.id}
                      {ret.invoice.deleted_at ? ' (ملغاة)' : ''}
                    </Link>
                  ) : (
                    <span className="text-base font-black text-muted-foreground">مستقل</span>
                  )}
                </div>
              </div>
            </div>
              {/* Financial Totals Grid — unified 2x2 / 4x1 KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-slate-50/70 dark:bg-white/[0.03] modern:bg-transparent dark:modern:bg-transparent">
                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    إجمالي المرتجع
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-amber-600 dark:text-amber-400 modern:text-warning leading-none">
                    {formatMoney(ret.total)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    المسترد
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-info leading-none">
                    {formatMoney(ret.recovered_amount)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    المتبقي للاسترداد
                  </span>
                  <span
                    className={cn(
                      'text-lg sm:text-2xl font-number font-extrabold leading-none',
                      due > 0 ? 'text-destructive' : 'text-muted-foreground'
                    )}
                  >
                    {formatMoney(ret.due_recovery)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    إجمالي الديون
                  </span>
                  <span
                    className={cn(
                      'text-lg sm:text-2xl font-number font-extrabold leading-none',
                      customerDebt > 0
                        ? 'text-amber-600 dark:text-amber-400 modern:text-warning'
                        : customerDebt < 0
                          ? 'text-info'
                          : 'text-muted-foreground'
                    )}
                  >
                    {formatMoney(customerDebt)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>
              </div>
            </div>
          </SpatialCard>

          {/* Segmented Tabs */}
          <div className="grid grid-cols-2 sm:flex gap-1.5 p-1.5 rounded-control modern:rounded-none bg-surface-subtle modern:bg-transparent border border-borderSubtle">
            {tabs.map((t) => {
              const isActive = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    'sm:flex-1 px-3 py-2 rounded-control modern:rounded-none font-bold text-xs sm:text-sm transition-all whitespace-nowrap border cursor-pointer font-number',
                    isActive
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm modern:shadow-none'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:bg-card modern:hover:bg-white/[0.04]'
                  )}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Tab: Items */}
          {activeTab === 'items' && (
            <SpatialCard
              headerDot={false}
              title={`المنتجات المرتجعة (${ret.items.length})`}
              icon={<Package className="w-5 h-5 modern:w-4 modern:h-4" />}
            >
              <ReturnItemsList items={ret.items} />
            </SpatialCard>
          )}

          {/* Tab: Settlements */}
          {activeTab === 'settlements' && (
            <SpatialCard
              headerDot={false}
              title={`التسويات المسجلة (${ret.settlements.length})`}
              icon={<RefreshCw className="w-5 h-5 modern:w-4 modern:h-4 text-info" />}
              action={
                canSettle && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm((p) => !p);
                      setRows([emptyRow()]);
                      setValidationError(null);
                    }}
                    className={buttonVariants({
                      variant: 'dashboard-primary',
                      size: 'dashboard',
                    })}
                  >
                    <Plus className="w-5 h-5 modern:w-4 modern:h-4" />
                    <span>تسجيل تسوية</span>
                  </button>
                )
              }
            >
              {settlementMessage && (
                <div className="mb-5 px-4 py-3.5 rounded-control bg-warning/12 border border-warning/30 flex items-center gap-2.5 text-warning font-bold text-sm sm:text-base">
                  <AlertTriangle className="w-5 h-5 shrink-0" />
                  <span>{settlementMessage}</span>
                </div>
              )}

              {showForm && (
                <InvoiceTransactionForm
                  title="تسجيل تسوية جديدة للمرتجع"
                  methodLabel="وسيلة التسوية"
                  saveLabel="حفظ التسوية"
                  tone="info"
                  rows={rows}
                  paymentMethods={paymentMethods}
                  maxTotal={maxSettlementLimit}
                  defaultAmountLabel={formatMoney(maxSettlementLimit)}
                  currencyLabel={CURRENCY_LABEL}
                  submitting={submitting}
                  onAddRow={() => setRows((p) => [...p, emptyRow()])}
                  onRemoveRow={(idx) =>
                    setRows((p) => (p.length > 1 ? p.filter((_, i) => i !== idx) : p))
                  }
                  onUpdateRow={setRow}
                  onOpenAmountPad={(idx, remainingMax) =>
                    openPad(
                      'المبلغ',
                      rows[idx].amount || formatMoney(remainingMax),
                      (v) => {
                        const val = parseFloat(v) || 0;
                        setRow(idx, 'amount', val > remainingMax ? String(remainingMax) : v);
                      },
                      remainingMax
                    )
                  }
                  onSubmit={submitSettlements}
                  onCancel={() => {
                    setShowForm(false);
                    setValidationError(null);
                  }}
                  formatAmount={formatMoney}
                />
              )}

              <InvoiceTransactionList
                records={ret.settlements}
                methodColumnLabel="وسيلة التسوية"
                emptyMessage="لا توجد تسويات مسجلة لهذا المرتجع"
                deleteButtonLabel="حذف"
                deleteEndpointPrefix="/settlements"
                amountTone="info"
                currencyLabel={CURRENCY_LABEL}
                canDelete={canManageReturns && !isCancelled}
                formatAmount={formatMoney}
                formatShortDate={formatShortDate}
              />
            </SpatialCard>
          )}

          {/* Notes */}
          {ret.notes && (
            <SpatialCard title="ملاحظات المرتجع" icon={<StickyNote className="w-5 h-5 text-primary" />}>
              <p className="font-bold text-base sm:text-lg text-foreground leading-relaxed">
                {ret.notes}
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
        <CancelReturnModal invoiceReturn={ret} onClose={() => setCancelModalOpen(false)} />
      )}
    </>
  );
}
