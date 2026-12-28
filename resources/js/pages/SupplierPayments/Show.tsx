import React from 'react';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatDateTime, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  CreditCard,
  User,
  FileText,
  Calendar,
  Wallet,
  StickyNote,
  Link2,
  RotateCcw,
  Trash2,
} from 'lucide-react';

interface Supplier {
  id: number;
  name: string;
  phone: string | null;
  total_debt: string;
}
interface Purchase {
  id: number;
  total: string;
  payment_status: string;
  deleted_at?: string | null;
}
interface PaymentMethod {
  id: number;
  name: string;
}
interface PaymentUser {
  id: number;
  name: string;
}

interface SupplierPayment {
  id: number;
  supplier: Supplier | null;
  purchase: Purchase | null;
  payment_method: PaymentMethod | null;
  user: PaymentUser | null;
  amount: string;
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
}

interface Props {
  payment: SupplierPayment;
  canManagePayments?: boolean;
  flash?: { success?: string; error?: string };
}

const PURCHASE_STATUS_META: Record<string, { label: string; cls: string }> = {
  paid: { label: 'مدفوع', cls: 'bg-success/15 text-success border-success/30' },
  partial: { label: 'جزئي', cls: 'bg-warning/15 text-warning border-warning/30' },
  unpaid: { label: 'غير مدفوع', cls: 'bg-destructive/15 text-destructive border-destructive/30' },
};

const ROW_SURFACE_CLS =
  'flex items-center justify-between gap-3 p-3.5 sm:p-4 rounded-control modern:rounded-none legacy:bg-black/[0.025] dark:legacy:bg-white/[0.04] legacy:border-slate-300/75 dark:legacy:border-white/[0.12] modern:bg-transparent border modern:border-black/15 dark:modern:border-white/15';

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={ROW_SURFACE_CLS}>
      <span className="text-sm font-bold text-muted-foreground">{label}</span>
      <div>{children}</div>
    </div>
  );
}

export default function SupplierPaymentsShow({
  payment,
  canManagePayments = false,
  flash,
}: Props) {
  const isSoftDeleted = !!payment.deleted_at;
  const supplierDebt = parseFloat(payment.supplier?.total_debt ?? '0');

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('supplier_payment_show_return_url');
      if (saved && saved.startsWith('/') && !/^\/supplier-payments\/\d+$/.test(saved.split('?')[0])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/supplier-payments';
  })();

  const purchaseStatus = payment.purchase
    ? PURCHASE_STATUS_META[payment.purchase.payment_status]
    : null;

  return (
    <AppShell pageTitle={`دفعة مورد #${payment.id}`}>
      <div className="flex flex-col gap-5 modern:gap-4 pb-32 lg:pb-8">
        {/* Header Section */}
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
                #{payment.id}
              </span>

              {isSoftDeleted && (
                <span className="h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none bg-destructive/15 text-destructive border border-destructive/30 shrink-0">
                  ملغية
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              {payment.purchase && (
                <Link
                  href={`/purchases/${payment.purchase.id}`}
                  className="inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none bg-slate-100/80 dark:bg-white/[0.06] modern:bg-transparent dark:modern:bg-transparent text-slate-800 dark:text-slate-100 border border-slate-300/80 dark:border-white/[0.14] modern:border-black/15 dark:modern:border-white/20 hover:border-primary/60 hover:text-primary transition-colors font-number"
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span className="truncate">الفاتورة #{payment.purchase.id}</span>
                </Link>
              )}

              {canManagePayments &&
                (isSoftDeleted ? (
                  <RestoreModal
                    title="استعادة الدفعة"
                    description="هل أنت متأكد من استعادة هذه الدفعة؟ سيتم إعادة احتساب رصيد المورد والفاتورة المرتبطة تلقائياً."
                    onConfirm={() => router.post(`/supplier-payments/${payment.id}/restore`)}
                    wrapperClassName={!payment.purchase ? 'col-span-2 sm:col-span-1' : 'w-full sm:w-auto'}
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
                ) : (
                  <DeleteModal
                    title="حذف دفعة المورد"
                    subtitle="تأكيد حذف الدفعة وإعادة احتساب الأرصدة"
                    badge={`#${payment.id}`}
                    description="هل أنت متأكد من حذف هذه الدفعة؟ سيتم إعادة احتساب رصيد المورد والفاتورة المرتبطة تلقائياً."
                    onConfirm={() => router.delete(`/supplier-payments/${payment.id}`)}
                    wrapperClassName={!payment.purchase ? 'col-span-2 sm:col-span-1' : 'w-full sm:w-auto'}
                    trigger={
                      <button
                        type="button"
                        className="w-full inline-flex items-center justify-center gap-2 h-9 sm:h-10 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/70 bg-rose-500/5 dark:bg-rose-500/10 transition-colors cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-4 h-4 shrink-0" />
                        <span>حذف الدفعة</span>
                      </button>
                    }
                  />
                ))}
            </div>
          </div>
        </SpatialCard>

        {flash?.success && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-sm">
            {flash.success}
          </div>
        )}
        {flash?.error && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-sm">
            {flash.error}
          </div>
        )}

        {/* Summary KPI Strip — unified 2x2 / 4x1 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent">
          <div className="p-3.5 sm:p-4 border-b lg:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
              مبلغ الدفعة
            </span>
            <span className="text-lg sm:text-2xl font-number font-extrabold text-emerald-600 dark:text-emerald-400 modern:text-success leading-none">
              {formatMoney(payment.amount)}{' '}
              <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
            </span>
          </div>

          <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
              وسيلة الدفع
            </span>
            <span className="text-base sm:text-xl font-black text-foreground leading-none">
              {payment.payment_method?.name ?? '—'}
            </span>
          </div>

          <div className="p-3.5 sm:p-4 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
              الموظف
            </span>
            <span className="text-base sm:text-xl font-black text-foreground leading-none truncate block">
              {payment.user?.name ?? '—'}
            </span>
          </div>

          <div className="p-3.5 sm:p-4">
            <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
              تاريخ السداد
            </span>
            <span className="text-xs sm:text-base font-number font-extrabold text-foreground dir-ltr inline-block leading-snug">
              {formatDateTime(payment.created_at)}
            </span>
          </div>
        </div>

        {/* Details Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 modern:gap-4">
          {/* Supplier Info */}
          <SpatialCard
            headerDot={false}
            title="بيانات المورد"
            icon={<User className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {payment.supplier ? (
                <>
                  <InfoRow label="اسم المورد">
                    <Link
                      href={`/supplier-payments?filter[supplier_id]=${payment.supplier.id}`}
                      className="text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors"
                      title="عرض جميع دفعات هذا المورد"
                    >
                      {payment.supplier.name}
                    </Link>
                  </InfoRow>

                  {payment.supplier.phone && (
                    <InfoRow label="رقم الهاتف">
                      <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr inline-block">
                        {payment.supplier.phone}
                      </span>
                    </InfoRow>
                  )}

                  <InfoRow label="إجمالي الديون">
                    <span
                      className={cn(
                        'text-lg sm:text-xl modern:text-lg font-number font-black',
                        supplierDebt > 0
                          ? 'text-warning'
                          : supplierDebt < 0
                            ? 'text-info'
                            : 'text-success'
                      )}
                    >
                      {formatMoney(payment.supplier.total_debt ?? '0')} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : (
                <div className="p-6 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-control bg-primary/10 text-primary flex items-center justify-center">
                    <User className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">مورد غير محدد</h3>
                </div>
              )}
            </div>
          </SpatialCard>

          {/* Linked Purchase or Independent Status */}
          <SpatialCard
            headerDot={false}
            title="ربط الفاتورة"
            icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {payment.purchase ? (
                <>
                  <InfoRow label="رقم فاتورة الشراء">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/purchases/${payment.purchase.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-primary hover:underline"
                      >
                        #{payment.purchase.id}
                      </Link>
                      {payment.purchase.deleted_at && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                          ملغية
                        </span>
                      )}
                    </div>
                  </InfoRow>

                  {purchaseStatus && (
                    <InfoRow label="حالة الفاتورة">
                      <span
                        className={cn(
                          'text-xs sm:text-sm font-black px-2.5 py-1 rounded-badge border',
                          purchaseStatus.cls
                        )}
                      >
                        {purchaseStatus.label}
                      </span>
                    </InfoRow>
                  )}

                  <InfoRow label="إجمالي قيمة الفاتورة">
                    <span className="text-lg sm:text-xl modern:text-lg font-number font-black text-foreground">
                      {formatMoney(payment.purchase.total)} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : (
                <div className="p-6 rounded-control bg-primary/5 border border-primary/25 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-control bg-primary/15 text-primary flex items-center justify-center">
                    <Link2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">دفعة مستقلة</h3>
                  <p className="text-sm font-bold text-muted-foreground">
                    هذه الدفعة سُجلت كدفعة عامة لحساب المورد وغير مرتبطة برقم فاتورة شراء محددة.
                  </p>
                </div>
              )}
            </div>
          </SpatialCard>
        </div>

        {/* Notes Card */}
        {payment.notes && (
          <SpatialCard
            headerDot={false}
            title="ملاحظات الدفعة"
            icon={<StickyNote className="w-5 h-5 modern:w-4 modern:h-4 text-warning" />}
          >
            <p className="text-base sm:text-lg modern:text-[15px] font-bold text-foreground leading-relaxed">
              {payment.notes}
            </p>
          </SpatialCard>
        )}
      </div>
    </AppShell>
  );
}
