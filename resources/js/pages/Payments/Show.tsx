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

interface Customer {
  id: number;
  name: string;
  phone: string | null;
  total_debt: string;
}
interface Invoice {
  id: number;
  invoice_number?: string | null;
  total: string;
  payment_status: 'unpaid' | 'partial' | 'paid' | string;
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

interface Payment {
  id: number;
  customer: Customer | null;
  invoice: Invoice | null;
  payment_method: PaymentMethod;
  user: PaymentUser | null;
  amount: string;
  notes: string | null;
  created_at: string;
  deleted_at?: string | null;
}

interface Props {
  payment: Payment;
  canManagePayments?: boolean;
  flash?: { success?: string; error?: string };
}

const INVOICE_STATUS_META: Record<string, { label: string; cls: string }> = {
  paid: { label: 'مدفوع', cls: 'bg-success/15 text-success border-success/30' },
  partial: { label: 'جزئي', cls: 'bg-warning/15 text-warning border-warning/30' },
  unpaid: { label: 'غير مدفوع', cls: 'bg-destructive/15 text-destructive border-destructive/30' },
};

const ROW_SURFACE_CLS =
  'flex items-center justify-between gap-3 p-4 modern:p-3.5 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle';

function InfoRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={ROW_SURFACE_CLS}>
      <span className="text-sm font-bold text-muted-foreground">{label}</span>
      <div>{children}</div>
    </div>
  );
}

export default function PaymentsShow({ payment, canManagePayments = false, flash }: Props) {
  const isSoftDeleted = !!payment.deleted_at;
  const customerDebt = parseFloat(payment.customer?.total_debt ?? '0');

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('payment_show_return_url');
      if (saved && saved.startsWith('/') && !/^\/payments\/\d+$/.test(saved.split('?')[0])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/payments';
  })();

  const invoiceDisplayNumber = payment.invoice
    ? payment.invoice.invoice_number || payment.invoice.id
    : null;
  const invoiceStatus = payment.invoice
    ? INVOICE_STATUS_META[payment.invoice.payment_status]
    : null;

  return (
    <AppShell pageTitle={`تفاصيل دفعة الزبون #${payment.id}`}>
      <div className="flex flex-col gap-5 modern:gap-4 pb-32 lg:pb-8">
        {/* Header Section */}
        <SpatialCard hideHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <Link
                href={backUrl}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                )}
                title="رجوع"
                aria-label="رجوع"
              >
                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
              </Link>

              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    تفاصيل دفعة الزبون
                  </h1>
                  <span className="px-3 py-1 rounded-control bg-primary text-primary-foreground font-number font-black text-base modern:text-sm">
                    #{payment.id}
                  </span>
                  {isSoftDeleted && (
                    <span className="text-sm font-black px-3 py-1 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                      ملغية / محذوفة
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                  {payment.customer?.name ?? 'زبون نقدي'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {payment.invoice && (
                <Link
                  href={`/invoices/${payment.invoice.id}`}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                    'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm font-number'
                  )}
                >
                  <FileText className="w-4 h-4" />
                  <span>عرض الفاتورة #{invoiceDisplayNumber}</span>
                </Link>
              )}

              {canManagePayments &&
                (isSoftDeleted ? (
                  <RestoreModal
                    title="استعادة الدفعة"
                    description="هل أنت متأكد من استعادة هذه الدفعة؟ سيتم تحديث رصيد العميل تلقائياً."
                    onConfirm={() => router.post(`/payments/${payment.id}/restore`)}
                    trigger={
                      <button
                        type="button"
                        className={cn(
                          buttonVariants({ variant: 'dashboard-success', size: 'dashboard' }),
                          'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm'
                        )}
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>استعادة</span>
                      </button>
                    }
                  />
                ) : (
                  <DeleteModal
                    title="حذف دفعة العميل"
                    subtitle="تأكيد حذف الدفعة وإعادة احتساب الأرصدة"
                    badge={`#${payment.id}`}
                    description="هل أنت متأكد من حذف هذه الدفعة؟ سيتم إعادة احتساب رصيد العميل والفاتورة المرتبطة تلقائياً."
                    onConfirm={() => router.delete(`/payments/${payment.id}`)}
                    trigger={
                      <button
                        type="button"
                        className={cn(
                          buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
                          'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm modern:shadow-sm'
                        )}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>حذف الدفعة</span>
                      </button>
                    }
                  />
                ))}
            </div>
          </div>
        </SpatialCard>

        {/* Flash Messages */}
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

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 modern:gap-3">
          <div className="p-5 modern:p-4 rounded-card bg-success/10 border border-success/30 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs modern:text-sm font-black text-success uppercase tracking-wider modern:tracking-normal">
                مبلغ الدفعة
              </span>
              <Wallet className="w-5 h-5 text-success" />
            </div>
            <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-success">
              {formatMoney(payment.amount)}{' '}
              <span className="text-sm font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
            </span>
          </div>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  وسيلة الدفع
                </span>
                <CreditCard className="w-5 h-5 text-primary" />
              </div>
              <span className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                {payment.payment_method?.name ?? '—'}
              </span>
            </div>
          </SpatialCard>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  الموظف
                </span>
                <User className="w-5 h-5 text-info" />
              </div>
              <span className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                {payment.user?.name ?? '—'}
              </span>
            </div>
          </SpatialCard>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  تاريخ السداد
                </span>
                <Calendar className="w-5 h-5 text-warning" />
              </div>
              <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr text-right">
                {formatDateTime(payment.created_at)}
              </span>
            </div>
          </SpatialCard>
        </div>

        {/* Details Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 modern:gap-4">
          {/* Customer Info */}
          <SpatialCard
            headerDot={false}
            title="بيانات العميل"
            icon={<User className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {payment.customer ? (
                <>
                  <InfoRow label="اسم العميل">
                    <Link
                      href={`/payments?filter[customer_id]=${payment.customer.id}`}
                      className="text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors"
                      title="عرض جميع دفعات هذا العميل"
                    >
                      {payment.customer.name}
                    </Link>
                  </InfoRow>

                  {payment.customer.phone && (
                    <InfoRow label="رقم الهاتف">
                      <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr inline-block">
                        {payment.customer.phone}
                      </span>
                    </InfoRow>
                  )}

                  <InfoRow label="إجمالي ديون العميل الحالية">
                    <span
                      className={cn(
                        'text-lg sm:text-xl modern:text-lg font-number font-black',
                        customerDebt > 0
                          ? 'text-warning'
                          : customerDebt < 0
                            ? 'text-info'
                            : 'text-success'
                      )}
                    >
                      {formatMoney(payment.customer.total_debt ?? '0')} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : (
                <div className="p-6 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-control bg-primary/10 text-primary flex items-center justify-center">
                    <User className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">زبون نقدي</h3>
                  <p className="text-sm font-bold text-muted-foreground">
                    هذه الدفعة مسجلة لزبون نقدي غير مسجل بالنظام.
                  </p>
                </div>
              )}
            </div>
          </SpatialCard>

          {/* Linked Invoice or Independent Status */}
          <SpatialCard
            headerDot={false}
            title="ربط الفاتورة"
            icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {payment.invoice ? (
                <>
                  <InfoRow label="رقم الفاتورة">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoices/${payment.invoice.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-primary hover:underline"
                      >
                        #{invoiceDisplayNumber}
                      </Link>
                      {payment.invoice.deleted_at && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                          ملغية
                        </span>
                      )}
                    </div>
                  </InfoRow>

                  {invoiceStatus && (
                    <InfoRow label="حالة الفاتورة">
                      <span
                        className={cn(
                          'text-xs sm:text-sm font-black px-2.5 py-1 rounded-badge border',
                          invoiceStatus.cls
                        )}
                      >
                        {invoiceStatus.label}
                      </span>
                    </InfoRow>
                  )}

                  <InfoRow label="إجمالي قيمة الفاتورة">
                    <span className="text-lg sm:text-xl modern:text-lg font-number font-black text-foreground">
                      {formatMoney(payment.invoice.total)} {CURRENCY_LABEL}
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
                    هذه الدفعة سُجلت كدفعة عامة لحساب العميل وغير مرتبطة برقم فاتورة محددة.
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
