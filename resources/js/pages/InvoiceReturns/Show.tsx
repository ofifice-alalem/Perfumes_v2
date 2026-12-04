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
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Header Card */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'icon' }),
                    'w-12 h-12 modern:w-10 modern:h-10 rounded-control shrink-0'
                  )}
                  title="رجوع للمرتجعات"
                >
                  <ArrowRight className="w-6 h-6 modern:w-5 modern:h-5" />
                </Link>

                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="px-3.5 py-1.5 modern:px-3 modern:py-1 rounded-badge bg-primary text-primary-foreground font-number font-black text-lg modern:text-base shadow-sm">
                    #{ret.id}
                  </span>
                  {isCancelled ? (
                    <span className="text-sm modern:text-xs font-black px-3 py-1 rounded-badge bg-destructive/12 text-destructive border border-destructive/25">
                      ملغي
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'text-sm modern:text-xs font-black px-3 py-1 rounded-badge',
                        recoveryClass[ret.recovery_status]
                      )}
                    >
                      {recoveryLabel[ret.recovery_status]}
                    </span>
                  )}
                </div>
              </div>

              {canManageReturns && (
                <div className="flex items-center gap-3">
                  {isCancelled ? (
                    <RestoreModal
                      title="استعادة المرتجع"
                      description="هل أنت متأكد من استعادة هذا المرتجع؟ سيتم إعادة إضافة الأصناف للمخزون واستعادة التسويات المرتبطة."
                      onConfirm={() => router.post(`/invoice-returns/${ret.id}/restore`)}
                      trigger={
                        <button
                          type="button"
                          className={buttonVariants({
                            variant: 'dashboard-success',
                            size: 'dashboard',
                          })}
                        >
                          <RotateCcw className="w-5 h-5 modern:w-4 modern:h-4" />
                          <span>استعادة المرتجع</span>
                        </button>
                      }
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCancelModalOpen(true)}
                      className={buttonVariants({
                        variant: 'dashboard-destructive-solid',
                        size: 'dashboard',
                      })}
                    >
                      <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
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

          {/* Metadata Bar */}
          <SpatialCard hideHeader>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
          </SpatialCard>

          {/* Totals Summary Strip */}
          <SpatialCard hideHeader>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">إجمالي المرتجع</span>
                <span className="text-xl sm:text-2xl font-number font-black text-warning">
                  {formatMoney(ret.total)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">المسترد</span>
                <span className="text-xl sm:text-2xl font-number font-black text-info">
                  {formatMoney(ret.recovered_amount)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">المتبقي للاسترداد</span>
                <span
                  className={cn(
                    'text-xl sm:text-2xl font-number font-black',
                    due > 0 ? 'text-destructive' : 'text-muted-foreground'
                  )}
                >
                  {formatMoney(ret.due_recovery)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">دين العميل الحالي</span>
                <span
                  className={cn(
                    'text-xl sm:text-2xl font-number font-black',
                    customerDebt > 0
                      ? 'text-warning'
                      : customerDebt < 0
                        ? 'text-info'
                        : 'text-muted-foreground'
                  )}
                >
                  {formatMoney(customerDebt)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>
            </div>
          </SpatialCard>

          {/* Segmented Tabs */}
          <div className="flex gap-2 p-1.5 rounded-card legacy:bg-black/5 dark:legacy:bg-white/5 modern:bg-surface-subtle border border-borderSubtle overflow-x-auto">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={cn(
                  'flex-1 min-w-max px-5 py-2.5 rounded-control font-black text-sm sm:text-base transition-all whitespace-nowrap font-number cursor-pointer',
                  activeTab === t.key
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-card/60'
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab: Items */}
          {activeTab === 'items' && (
            <SpatialCard
              title={`المنتجات المرتجعة (${ret.items.length})`}
              icon={<Package className="w-5 h-5 text-primary" />}
            >
              <ReturnItemsList items={ret.items} />
            </SpatialCard>
          )}

          {/* Tab: Settlements */}
          {activeTab === 'settlements' && (
            <SpatialCard
              title={`التسويات المسجلة (${ret.settlements.length})`}
              icon={<RefreshCw className="w-5 h-5 text-info" />}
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
