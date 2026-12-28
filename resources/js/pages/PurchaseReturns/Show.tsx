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
  FileText,
  User,
  UserCheck,
  Clock,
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
import { PurchaseItemsList, type PurchaseItemRecord } from '../Purchases/components/PurchaseItemsList';
import { CancelPurchaseReturnModal } from './components/CancelPurchaseReturnModal';

interface PaymentMethod {
  id: number;
  name: string;
}
interface Supplier {
  id: number;
  name: string;
  total_debt?: string;
}
interface PurchaseRef {
  id: number;
  deleted_at?: string | null;
}
interface PurchaseReturn {
  id: number;
  supplier_id: number | null;
  supplier: Supplier | null;
  user: { name: string } | null;
  purchase: PurchaseRef | null;
  total: string;
  recovered_amount: string;
  due_recovery: string;
  recovery_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  settlements_total?: string | null;
  items: PurchaseItemRecord[];
  settlements: InvoiceTransactionRecord[];
}
interface Props {
  return: PurchaseReturn;
  paymentMethods: PaymentMethod[];
  canManageReturns?: boolean;
  flash?: { success?: string; error?: string };
  errors?: Record<string, string>;
}

const emptyRow = (): TransactionDraftRow => ({ payment_method_id: '', amount: '', notes: '' });

const recoveryLabel: Record<PurchaseReturn['recovery_status'], string> = {
  unpaid: 'لم يُسترد',
  partial: 'مسترد جزئياً',
  paid: 'مسترد بالكامل',
};

const recoveryClass: Record<PurchaseReturn['recovery_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

export default function PurchaseReturnsShow({
  return: ret,
  paymentMethods = [],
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
      const saved = sessionStorage.getItem('purchase_return_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/purchase-returns\/\d+$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/purchase-returns';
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
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, [field]: val } : r)));
  }

  const due = parseFloat(ret.due_recovery);
  const isCancelled = !!ret.deleted_at;
  const isCash = !ret.supplier || ret.supplier.id === 1;
  const supplierDebt = parseFloat(ret.supplier?.total_debt ?? '0');
  const maxSettlementLimit = Math.min(due, Math.abs(supplierDebt < 0 ? supplierDebt : 0));
  const canSettle =
    !isCash && !isCancelled && ret.recovery_status !== 'paid' && supplierDebt < 0 && maxSettlementLimit > 0;

  const settlementMessage = (() => {
    if (isCancelled) return null;
    if (isCash) return 'لا يمكن إنشاء تسوية للمورد النقدي';
    if (ret.recovery_status === 'paid') return 'تم استرداد قيمة المرتجع بالكامل';
    if (supplierDebt > 0) {
      return `المورد لا يزال مديناً (${formatMoney(supplierDebt)} ${CURRENCY_LABEL})`;
    }
    if (supplierDebt === 0) {
      return 'لا يوجد رصيد مستحق للاسترداد عند هذا المورد حالياً';
    }
    return null;
  })();

  function submitSettlements() {
    if (!ret.supplier) return;
    const valid = rows.filter((r) => r.payment_method_id && parseFloat(r.amount) > 0);
    if (valid.length === 0) return;

    setValidationError(null);
    setSubmitting(true);

    const supplierId = String(ret.supplier.id);
    const purchaseId = ret.purchase ? String(ret.purchase.id) : null;

    function postNext(i: number) {
      if (i >= valid.length) {
        setSubmitting(false);
        setRows([emptyRow()]);
        setShowForm(false);
        return;
      }
      const row = valid[i];
      router.post(
        '/supplier-settlements',
        {
          supplier_id: supplierId,
          purchase_return_id: String(ret.id),
          purchase_id: purchaseId,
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
    { key: 'items', label: `المنتجات المرتجعة (${(ret.items || []).length})` },
    { key: 'settlements', label: `سجل الاسترداد المالي (${(ret.settlements || []).length})` },
  ] as const;

  const firstPageError = errors ? Object.values(errors)[0] : undefined;
  const activeError = validationError || flash?.error || firstPageError;

  return (
    <>
      <AppShell pageTitle={`تفاصيل مرتجع #${ret.id}`}>
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Header Top Bar */}
          <SpatialCard hideHeader>
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 lg:gap-4">
              <div className="flex items-center justify-between lg:justify-start gap-2.5 flex-wrap pb-2 lg:pb-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-3.5 py-1.5 rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-base sm:text-lg shadow-sm modern:shadow-none">
                    #{ret.id}
                  </span>
                  {isCancelled ? (
                    <span className="text-xs sm:text-sm font-black px-3 py-1.5 rounded-badge modern:rounded-none bg-destructive/15 border border-destructive/30 text-destructive">
                      ملغي
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'text-xs sm:text-sm font-black px-3 py-1.5 rounded-badge modern:rounded-none',
                        recoveryClass[ret.recovery_status]
                      )}
                    >
                      {recoveryLabel[ret.recovery_status]}
                    </span>
                  )}
                </div>

                <Link
                  href={backUrl}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                    'flex-1 lg:flex-none justify-center !h-9 !px-3 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                  )}
                  title="رجوع لمرتجعات الشراء"
                  aria-label="رجوع لمرتجعات الشراء"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>رجوع</span>
                </Link>
              </div>

              {canManageReturns && (
                <div className="flex items-center gap-2 flex-wrap">
                  {isCancelled ? (
                    <RestoreModal
                      title="استعادة مرتجع الشراء"
                      description="هل أنت متأكد من استعادة هذا المرتجع؟ سيتم إعادة خصم الأصناف من المخزون واستعادة التسويات المرتبطة."
                      onConfirm={() => router.post(`/purchase-returns/${ret.id}/restore`)}
                      trigger={
                        <button
                          type="button"
                          className={cn(
                            buttonVariants({ variant: 'dashboard-success', size: 'dashboard' }),
                            'flex-1 sm:flex-none justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                          )}
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>استعادة المرتجع</span>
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
                      <span>إلغاء المرتجع</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </SpatialCard>

          {/* Unified Metadata & Financial Summary */}
          <SpatialCard hideHeader>
            <div className="flex flex-col gap-5">
              {/* Metadata Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 md:gap-4 pb-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                    <User className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">المورد</span>
                    {ret.supplier ? (
                      <Link
                        href={`/purchase-returns?filter[supplier_id]=${ret.supplier.id}`}
                        className="block text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors truncate"
                      >
                        {ret.supplier.name}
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
                      {ret.user?.name ?? '—'}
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
                      {formatDateTime(ret.created_at)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 modern:w-4 modern:h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-muted-foreground">
                      الفاتورة المرجعية
                    </span>
                    {ret.purchase ? (
                      <Link
                        href={`/purchases/${ret.purchase.id}`}
                        className="block text-base sm:text-lg modern:text-base font-number font-black text-primary hover:underline truncate"
                      >
                        #{ret.purchase.id}
                        {ret.purchase.deleted_at ? ' (ملغية)' : ''}
                      </Link>
                    ) : (
                      <span className="block text-base sm:text-lg modern:text-base font-black text-muted-foreground truncate">
                        مرتجع مستقل
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Financial Totals Grid — unified flat KPI strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent">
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
                    المبلغ المسترد
                  </span>
                  <span className="text-lg sm:text-2xl font-number font-extrabold text-sky-600 dark:text-sky-400 modern:text-info leading-none">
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
                      due > 0
                        ? 'text-rose-600 dark:text-rose-400 modern:text-destructive'
                        : 'text-muted-foreground'
                    )}
                  >
                    {formatMoney(ret.due_recovery)}{' '}
                    <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>

                <div className="p-3.5 sm:p-4">
                  <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                    دين المورد الحالي
                  </span>
                  <span
                    className={cn(
                      'text-lg sm:text-2xl font-number font-extrabold leading-none',
                      supplierDebt > 0
                        ? 'text-amber-600 dark:text-amber-400 modern:text-warning'
                        : supplierDebt < 0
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
                    'flex-1 min-w-[120px] px-3 py-2 rounded-control modern:rounded-none font-bold text-xs sm:text-sm transition-all whitespace-nowrap border cursor-pointer font-number',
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

          {/* Tab 1: Returned Items (Reusing PurchaseItemsList with unit labels) */}
          {activeTab === 'items' && (
            <SpatialCard
              headerDot={false}
              title={`المنتجات المرتجعة (${(ret.items || []).length})`}
              icon={<Package className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
            >
              <PurchaseItemsList items={ret.items || []} />
            </SpatialCard>
          )}

          {/* Tab 2: Recoveries / Settlements */}
          {activeTab === 'settlements' && (
            <SpatialCard
              headerDot={false}
              title={`سجل الاسترداد المالي (${(ret.settlements || []).length})`}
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
                    <span>تسجيل استرداد</span>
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
                  title="تسجيل دفعة استرداد جديدة"
                  methodLabel="وسيلة الاسترداد"
                  saveLabel="حفظ الاسترداد"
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
                      'المبلغ المسترد',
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
                records={ret.settlements || []}
                methodColumnLabel="وسيلة الاسترداد"
                emptyMessage="لا توجد عمليات استرداد مسجلة لهذا المرتجع حتى الآن"
                deleteButtonLabel="حذف"
                deleteEndpointPrefix="/supplier-settlements"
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
            <SpatialCard
              headerDot={false}
              title="ملاحظات المرتجع"
              icon={<StickyNote className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
            >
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
        <CancelPurchaseReturnModal
          purchaseReturn={ret}
          onClose={() => setCancelModalOpen(false)}
        />
      )}
    </>
  );
}
