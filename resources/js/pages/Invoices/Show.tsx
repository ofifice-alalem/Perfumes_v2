import { useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { PrinterAlertModal } from '@/components/ui/PrinterAlertModal';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Plus,
  Package,
  CreditCard,
  RotateCcw,
  RefreshCw,
  Edit,
  Printer,
  Zap,
  User,
  UserCheck,
  Clock,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { InvoiceItemsTable, type InvoiceItemRecord } from './components/InvoiceItemsTable';
import {
  InvoiceTransactionForm,
  type TransactionDraftRow,
} from './components/InvoiceTransactionForm';
import {
  InvoiceTransactionList,
  type InvoiceTransactionRecord,
} from './components/InvoiceTransactionList';

interface PaymentMethod {
  id: number;
  name: string;
}
interface Customer {
  id: number;
  name: string;
  total_debt: string;
}
interface ReturnItem {
  id: number;
  product: { id: number; name: string };
  quantity: string;
  line_total: string;
}
interface InvoiceReturn {
  id: number;
  total: string;
  notes: string | null;
  created_at: string;
  items: ReturnItem[];
  settlement: InvoiceTransactionRecord | null;
}
interface Invoice {
  id: number;
  invoice_number: string | null;
  customer: Customer | null;
  user: { name: string } | null;
  total: string;
  paid_amount: string;
  due_amount: string;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  items: InvoiceItemRecord[];
  payments: InvoiceTransactionRecord[];
  settlements: InvoiceTransactionRecord[];
  returns: InvoiceReturn[];
}
interface Props {
  invoice: Invoice;
  paymentMethods: PaymentMethod[];
  canManageInvoices?: boolean;
  flash?: { success?: string; error?: string };
}

const CURRENCY_LABEL = 'دينار';

const emptyDraftRow = (): TransactionDraftRow => ({
  payment_method_id: '',
  amount: '',
  notes: '',
});

const statusLabel = { unpaid: 'غير مدفوع', partial: 'جزئي', paid: 'مدفوع' };
const statusClass = {
  unpaid: 'bg-destructive/15 text-destructive border-destructive/30',
  partial: 'bg-warning/15 text-warning border-warning/30',
  paid: 'bg-success/15 text-success border-success/30',
};

function fmt(v: string | number) {
  const n = typeof v === 'string' ? parseFloat(v) : v;
  return isNaN(n)
    ? '0'
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(dStr: string) {
  if (!dStr) return '—';
  try {
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12;
    return `${yyyy}-${mm}-${dd} | ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
  } catch {
    return dStr;
  }
}

function formatShortDate(dStr: string) {
  if (!dStr) return '—';
  const d = new Date(dStr);
  return isNaN(d.getTime())
    ? '—'
    : d
        .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })
        .replace(/\//g, '-');
}

export default function InvoicesShow({
  invoice,
  paymentMethods,
  canManageInvoices = false,
  flash,
}: Props) {
  const { errors } = usePage().props as { errors?: Record<string, string> };
  const [activeTab, setActiveTab] = useState<'items' | 'payments' | 'settlements' | 'returns'>(
    'items'
  );
  const [showPayForm, setShowPayForm] = useState(false);
  const [showSetForm, setShowSetForm] = useState(false);
  const [payRows, setPayRows] = useState<TransactionDraftRow[]>([emptyDraftRow()]);
  const [setRows, setSetRows] = useState<TransactionDraftRow[]>([emptyDraftRow()]);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // NumberPad
  const [showPad, setShowPad] = useState(false);
  const [padTitle, setPadTitle] = useState('');
  const [padInitial, setPadInitial] = useState('');
  const [padMax, setPadMax] = useState<number | undefined>(undefined);
  const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

  // Printing
  const [printingNode, setPrintingNode] = useState(false);
  const [printerAlertOpen, setPrinterAlertOpen] = useState(false);

  function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
    setPadTitle(title);
    setPadInitial(initial);
    setPadMax(max);
    setPadCallback(() => cb);
    setShowPad(true);
  }

  const due = parseFloat(invoice.due_amount);
  const customerDebt = parseFloat(invoice.customer?.total_debt ?? '0');
  const maxPayment = Math.min(due, Math.max(0, customerDebt));
  const isCash = invoice.customer?.id === 1 || !invoice.customer;
  const isCancelled = !!invoice.deleted_at;
  const maxSettlementLimit = Math.abs(customerDebt < 0 ? customerDebt : 0);
  const canSettle = !isCash && !isCancelled && customerDebt < 0;

  const settlementMessage = (() => {
    if (isCancelled) return null;
    if (isCash) return 'لا يمكن إنشاء تسوية للزبون النقدي';
    if (customerDebt >= 0) return `العميل لا يزال مديناً (${fmt(customerDebt)} ${CURRENCY_LABEL})`;
    return null;
  })();

  function updateRowList(
    setter: React.Dispatch<React.SetStateAction<TransactionDraftRow[]>>,
    idx: number,
    field: keyof TransactionDraftRow,
    val: string
  ) {
    setter((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  }

  function submitSequentialRows(
    endpoint: '/payments' | '/settlements',
    rows: TransactionDraftRow[],
    resetRows: () => void,
    closeForm: () => void
  ) {
    const valid = rows.filter((r) => r.payment_method_id && parseFloat(r.amount) > 0);
    if (valid.length === 0) return;

    setValidationError(null);
    setSubmitting(true);

    function postNext(i: number) {
      if (i >= valid.length) {
        setSubmitting(false);
        resetRows();
        closeForm();
        return;
      }
      const row = valid[i];
      router.post(
        endpoint,
        {
          customer_id: String(invoice.customer?.id ?? 1),
          invoice_id: String(invoice.id),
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
            setValidationError(typeof firstErr === 'string' ? firstErr : 'تعذر حفظ المعاملة');
          },
        }
      );
    }

    postNext(0);
  }

  const handleDirectPrint = () => {
    const iframeId = 'thermal-print-iframe';
    let iframe = document.getElementById(iframeId) as HTMLIFrameElement;
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = iframeId;
      iframe.style.position = 'fixed';
      iframe.style.right = '0';
      iframe.style.bottom = '0';
      iframe.style.width = '0';
      iframe.style.height = '0';
      iframe.style.border = '0';
      iframe.style.visibility = 'hidden';
      document.body.appendChild(iframe);
    }
    iframe.src = `/thermal-receipt/${invoice.id}?autoplay=1`;
  };

  const handleNodeDirectPrint = async () => {
    setPrintingNode(true);
    try {
      const res = await fetch('/settings/node-printer/print', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-TOKEN':
            (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
        },
        body: JSON.stringify({ invoice_id: invoice.id, multi: true }),
      });
      const resData = await res.json();
      if (!resData.success) {
        setPrinterAlertOpen(true);
      }
    } catch {
      setPrinterAlertOpen(true);
    } finally {
      setPrintingNode(false);
    }
  };

  const tabs = [
    { key: 'items', label: `الأصناف (${invoice.items.length})` },
    { key: 'payments', label: `الدفعات (${invoice.payments.length})` },
    { key: 'settlements', label: `التسويات (${invoice.settlements?.length ?? 0})` },
    { key: 'returns', label: `المرتجعات (${invoice.returns.length})` },
  ] as const;

  const firstPageError = errors ? Object.values(errors)[0] : undefined;
  const activeError = validationError || flash?.error || firstPageError;

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('invoice_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/invoices\/\d+(\/edit)?$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/invoices';
  })();

  return (
    <>
      <AppShell pageTitle={`فاتورة #${invoice.invoice_number || invoice.id}`}>
        <div className="flex flex-col gap-4 modern:gap-3.5 pb-28 lg:pb-8">
          {/* Header Top Bar */}
          <SpatialCard hideHeader>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 sm:gap-4">
              <div className="flex items-center gap-2.5 w-full lg:w-auto pb-2 lg:pb-0">
                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                    'flex-1 lg:flex-none !h-9 !px-3 gap-1.5 justify-center lg:w-9 lg:px-0 shrink-0 modern:rounded-none modern:shadow-none modern:bg-transparent'
                  )}
                  title="رجوع"
                  aria-label="رجوع"
                >
                  <ArrowRight className="w-4 h-4 shrink-0" />
                  <span className="lg:hidden text-xs font-bold">رجوع</span>
                </Link>

                <span className="h-9 px-3.5 inline-flex items-center rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-base sm:text-lg shadow-sm modern:shadow-none shrink-0">
                  #{invoice.invoice_number || invoice.id}
                </span>

                <span
                  className={cn(
                    'h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none border shrink-0',
                    statusClass[invoice.payment_status]
                  )}
                >
                  {statusLabel[invoice.payment_status]}
                </span>
                {isCancelled && (
                  <span className="h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none bg-destructive/15 border border-destructive/30 text-destructive shrink-0">
                    ملغية
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleNodeDirectPrint}
                  disabled={printingNode}
                  className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none bg-primary hover:bg-primary/90 text-primary-foreground border border-primary transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span className="truncate">{printingNode ? 'جاري الطباعة...' : 'طباعة'}</span>
                </button>

                {!isCancelled && (
                  <Link
                    href={`/invoices/${invoice.id}/edit`}
                    className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none bg-slate-100/80 dark:bg-white/[0.06] modern:bg-transparent dark:modern:bg-transparent text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-white/[0.14] modern:border-black/15 dark:modern:border-white/20 hover:border-primary/60 hover:text-primary transition-colors cursor-pointer active:scale-95"
                  >
                    <Edit className="w-4 h-4 shrink-0" />
                    <span>تعديل</span>
                  </Link>
                )}

                {isCancelled && canManageInvoices && (
                  <RestoreModal
                    title="استعادة الفاتورة"
                    description="هل أنت متأكد من استعادة هذه الفاتورة؟ سيتم استعادة الدفعات والتسويات المرتبطة بها."
                    onConfirm={() => router.post(`/invoices/${invoice.id}/restore`)}
                    wrapperClassName="w-full sm:w-auto"
                    trigger={
                      <button
                        type="button"
                        className="w-full inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none bg-emerald-500/10 modern:bg-transparent text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-500/60 transition-colors cursor-pointer active:scale-95"
                      >
                        <RotateCcw className="w-4 h-4 shrink-0" />
                        <span>استعادة</span>
                      </button>
                    }
                  />
                )}
              </div>
            </div>
          </SpatialCard>

          {/* Metadata & Financial Summary */}
          <SpatialCard hideHeader>
            <div className="flex flex-col gap-5 modern:gap-4">
              {/* Metadata Row */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 modern:gap-3 pb-4 modern:pb-3.5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-borderSubtle">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">العميل</span>
                    <span className="block text-base sm:text-lg modern:text-base font-black text-foreground truncate">
                      {invoice.customer?.name ?? 'زبون نقدي'}
                    </span>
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
                      {invoice.user?.name ?? '—'}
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
                      {formatDate(invoice.created_at)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Totals Grid — unified 2x2 / 4x1 KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-slate-50/70 dark:bg-white/[0.03] modern:bg-transparent dark:modern:bg-transparent">
                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    الإجمالي
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5] leading-none">
                    {fmt(invoice.total)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    المدفوع
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-emerald-600 dark:text-emerald-400 modern:text-success leading-none">
                    {fmt(invoice.paid_amount)}{' '}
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
                      due > 0 ? 'text-amber-600 dark:text-amber-400 modern:text-warning' : 'text-muted-foreground'
                    )}
                  >
                    {fmt(invoice.due_amount)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    دين العميل الحالي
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
                    {fmt(invoice.customer?.total_debt ?? '0')}{' '}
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
          <div className="grid grid-cols-2 sm:flex gap-1.5 p-1.5 rounded-control modern:rounded-none bg-surface-subtle modern:bg-transparent border border-borderSubtle">
            {tabs.map((t) => {
              const isActive = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={cn(
                    'sm:flex-1 px-3 py-2 rounded-control modern:rounded-none font-bold text-xs sm:text-sm transition-all whitespace-nowrap border cursor-pointer',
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
              title={`الأصناف (${invoice.items.length})`}
              icon={<Package className="w-5 h-5 modern:w-4 modern:h-4" />}
            >
              <InvoiceItemsTable
                items={invoice.items}
                currencyLabel={CURRENCY_LABEL}
                formatAmount={fmt}
              />
            </SpatialCard>
          )}

          {/* Tab: Payments */}
          {activeTab === 'payments' && (
            <SpatialCard
              headerDot={false}
              title={`الدفعات (${invoice.payments.length})`}
              icon={<CreditCard className="w-5 h-5 modern:w-4 modern:h-4" />}
              action={
                !isCash &&
                !isCancelled &&
                invoice.payment_status !== 'paid' &&
                maxPayment > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowPayForm((p) => !p);
                      setPayRows([emptyDraftRow()]);
                      setValidationError(null);
                    }}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                      'modern:h-9 modern:px-3.5 modern:text-sm'
                    )}
                  >
                    <Plus className="w-4 h-4" />
                    <span>تسجيل دفع</span>
                  </button>
                )
              }
            >
              {showPayForm && (
                <InvoiceTransactionForm
                  title="تسجيل دفعات جديدة"
                  methodLabel="وسيلة الدفع"
                  saveLabel="حفظ الدفعات"
                  tone="primary"
                  rows={payRows}
                  paymentMethods={paymentMethods}
                  maxTotal={maxPayment}
                  defaultAmountLabel={fmt(maxPayment)}
                  currencyLabel={CURRENCY_LABEL}
                  submitting={submitting}
                  onAddRow={() => setPayRows((p) => [...p, emptyDraftRow()])}
                  onRemoveRow={(idx) => setPayRows((p) => p.filter((_, i) => i !== idx))}
                  onUpdateRow={(idx, field, val) => updateRowList(setPayRows, idx, field, val)}
                  onOpenAmountPad={(idx, remaining) =>
                    openPad(
                      'المبلغ',
                      payRows[idx]?.amount || fmt(maxPayment),
                      (v) => {
                        const num = parseFloat(v) || 0;
                        updateRowList(setPayRows, idx, 'amount', num > remaining ? String(remaining) : v);
                      },
                      remaining
                    )
                  }
                  onSubmit={() =>
                    submitSequentialRows(
                      '/payments',
                      payRows,
                      () => setPayRows([emptyDraftRow()]),
                      () => setShowPayForm(false)
                    )
                  }
                  onCancel={() => {
                    setShowPayForm(false);
                    setValidationError(null);
                  }}
                  formatAmount={fmt}
                />
              )}

              <InvoiceTransactionList
                records={invoice.payments}
                methodColumnLabel="وسيلة الدفع"
                emptyMessage="لا توجد دفعات مسجلة"
                deleteButtonLabel="حذف الدفعة"
                deleteEndpointPrefix="/payments"
                amountTone="success"
                currencyLabel={CURRENCY_LABEL}
                canDelete={!isCancelled}
                formatAmount={fmt}
                formatShortDate={formatShortDate}
              />
            </SpatialCard>
          )}

          {/* Tab: Settlements */}
          {activeTab === 'settlements' && (
            <SpatialCard
              headerDot={false}
              title={`التسويات (${invoice.settlements?.length ?? 0})`}
              icon={<RefreshCw className="w-5 h-5 modern:w-4 modern:h-4" />}
              action={
                canSettle && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSetForm((p) => !p);
                      setSetRows([emptyDraftRow()]);
                      setValidationError(null);
                    }}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                      'modern:h-9 modern:px-3.5 modern:text-sm'
                    )}
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة تسوية</span>
                  </button>
                )
              }
            >
              {settlementMessage && (
                <div className="mb-5 modern:mb-4 px-4 py-3 rounded-control bg-warning/15 border border-warning/30 flex items-center gap-2.5 text-warning">
                  <AlertTriangle className="w-5 h-5 modern:w-4 modern:h-4 shrink-0" />
                  <span className="text-base modern:text-sm font-bold">{settlementMessage}</span>
                </div>
              )}

              {showSetForm && (
                <InvoiceTransactionForm
                  title="تسجيل تسوية جديدة"
                  methodLabel="وسيلة التسوية"
                  saveLabel="حفظ التسوية"
                  tone="info"
                  rows={setRows}
                  paymentMethods={paymentMethods}
                  maxTotal={maxSettlementLimit}
                  defaultAmountLabel={fmt(maxSettlementLimit)}
                  currencyLabel={CURRENCY_LABEL}
                  submitting={submitting}
                  onAddRow={() => setSetRows((p) => [...p, emptyDraftRow()])}
                  onRemoveRow={(idx) => setSetRows((p) => p.filter((_, i) => i !== idx))}
                  onUpdateRow={(idx, field, val) => updateRowList(setSetRows, idx, field, val)}
                  onOpenAmountPad={(idx, remaining) =>
                    openPad(
                      'المبلغ',
                      setRows[idx]?.amount || fmt(maxSettlementLimit),
                      (v) => {
                        const num = parseFloat(v) || 0;
                        updateRowList(setSetRows, idx, 'amount', num > remaining ? String(remaining) : v);
                      },
                      remaining
                    )
                  }
                  onSubmit={() =>
                    submitSequentialRows(
                      '/settlements',
                      setRows,
                      () => setSetRows([emptyDraftRow()]),
                      () => setShowSetForm(false)
                    )
                  }
                  onCancel={() => {
                    setShowSetForm(false);
                    setValidationError(null);
                  }}
                  formatAmount={fmt}
                />
              )}

              <InvoiceTransactionList
                records={invoice.settlements ?? []}
                methodColumnLabel="وسيلة التسوية"
                emptyMessage="لا توجد تسويات مسجلة"
                deleteButtonLabel="حذف التسوية"
                deleteEndpointPrefix="/settlements"
                amountTone="info"
                currencyLabel={CURRENCY_LABEL}
                canDelete={!isCancelled}
                formatAmount={fmt}
                formatShortDate={formatShortDate}
              />
            </SpatialCard>
          )}

          {/* Tab: Returns */}
          {activeTab === 'returns' && (
            <SpatialCard
              headerDot={false}
              title={`المرتجعات (${invoice.returns.length})`}
              icon={<RotateCcw className="w-5 h-5 modern:w-4 modern:h-4" />}
              action={
                !isCancelled && (
                  <Link
                    href={`/invoice-returns/create?customer_id=${invoice.customer?.id ?? 1}&invoice_id=${invoice.id}`}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-warning', size: 'dashboard-sm' }),
                      'modern:h-9 modern:px-3.5 modern:text-sm'
                    )}
                  >
                    <Plus className="w-4 h-4" />
                    <span>مرتجع جديد</span>
                  </Link>
                )
              }
            >
              {invoice.returns.length === 0 ? (
                <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
                  لا توجد مرتجعات
                </p>
              ) : (
                <div className="flex flex-col gap-3.5">
                  {invoice.returns.map((ret) => (
                    <div
                      key={ret.id}
                      className="p-5 modern:p-4 rounded-card bg-warning/5 border border-warning/25 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          href={`/invoice-returns/${ret.id}`}
                          className="font-black text-xl modern:text-base text-foreground hover:text-primary transition-colors"
                        >
                          مرتجع #{ret.id}
                        </Link>
                        <span className="font-number font-black text-2xl modern:text-lg text-warning">
                          {fmt(ret.total)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {ret.items.map((item) => (
                          <span
                            key={item.id}
                            className="text-sm modern:text-xs font-bold px-3 py-1 rounded-badge bg-card text-foreground border border-borderSubtle"
                          >
                            {item.product.name} ×{' '}
                            <span className="font-number">
                              {parseFloat(item.quantity).toLocaleString('en-US')}
                            </span>
                          </span>
                        ))}
                      </div>

                      {ret.settlement && (
                        <p className="text-sm font-black text-info font-number">
                          ✓ تسوية مرتبطة: {fmt(ret.settlement.amount)} {CURRENCY_LABEL}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </SpatialCard>
          )}

          {/* Notes Card */}
          {invoice.notes && (
            <SpatialCard
              headerDot={false}
              title="ملاحظات الفاتورة"
              icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4" />}
            >
              <p className="font-bold text-foreground text-base sm:text-lg modern:text-[15px] leading-relaxed">
                {invoice.notes}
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

      <PrinterAlertModal
        isOpen={printerAlertOpen}
        onClose={() => setPrinterAlertOpen(false)}
        message="قم بفحص سيرفر الطباعة"
      />
    </>
  );
}
