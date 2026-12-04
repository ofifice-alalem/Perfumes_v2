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
  RefreshCw,
  User,
  FileText,
  Calendar,
  Wallet,
  StickyNote,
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
  payment_status: string;
  deleted_at?: string | null;
}
interface InvoiceReturn {
  id: number;
  total: string;
  deleted_at?: string | null;
}
interface PaymentMethod {
  id: number;
  name: string;
}
interface SettlementUser {
  id: number;
  name: string;
}

interface Settlement {
  id: number;
  customer: Customer | null;
  invoice: Invoice | null;
  invoice_return: InvoiceReturn | null;
  payment_method: PaymentMethod;
  user: SettlementUser | null;
  amount: string;
  notes: string | null;
  created_at: string;
  deleted_at?: string | null;
}

interface Props {
  settlement: Settlement;
  canManageSettlements?: boolean;
  flash?: { success?: string; error?: string };
}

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

export default function SettlementsShow({
  settlement,
  canManageSettlements = false,
  flash,
}: Props) {
  const isSoftDeleted = !!settlement.deleted_at;
  const customerDebt = parseFloat(settlement.customer?.total_debt ?? '0');

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('settlement_show_return_url');
      if (saved && saved.startsWith('/') && !/^\/settlements\/\d+$/.test(saved.split('?')[0])) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/settlements';
  })();

  const invoiceDisplayNumber = settlement.invoice
    ? settlement.invoice.invoice_number || settlement.invoice.id
    : null;

  return (
    <AppShell pageTitle={`تفاصيل تسوية الزبون #${settlement.id}`}>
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
                    تفاصيل تسوية الزبون
                  </h1>
                  <span className="px-3 py-1 rounded-control bg-primary text-primary-foreground font-number font-black text-base modern:text-sm">
                    #{settlement.id}
                  </span>
                  {isSoftDeleted && (
                    <span className="text-sm font-black px-3 py-1 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                      ملغية / محذوفة
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                  {settlement.customer?.name ?? 'زبون نقدي'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {settlement.invoice_return && (
                <Link
                  href={`/invoice-returns/${settlement.invoice_return.id}`}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-warning', size: 'dashboard' }),
                    'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm font-number'
                  )}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>عرض المرتجع #{settlement.invoice_return.id}</span>
                </Link>
              )}

              {!settlement.invoice_return && settlement.invoice && (
                <Link
                  href={`/invoices/${settlement.invoice.id}`}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                    'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm font-number'
                  )}
                >
                  <FileText className="w-4 h-4" />
                  <span>عرض الفاتورة #{invoiceDisplayNumber}</span>
                </Link>
              )}

              {canManageSettlements &&
                (isSoftDeleted ? (
                  <RestoreModal
                    title="استعادة التسوية"
                    description="هل أنت متأكد من استعادة هذه التسوية؟ سيتم تحديث رصيد العميل تلقائياً."
                    onConfirm={() => router.post(`/settlements/${settlement.id}/restore`)}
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
                    title="حذف تسوية العميل"
                    subtitle="تأكيد حذف التسوية وإعادة احتساب الأرصدة"
                    badge={`#${settlement.id}`}
                    description="هل أنت متأكد من حذف هذه التسوية؟ سيتم إعادة احتساب رصيد العميل والمرتجع المرتبط تلقائياً."
                    onConfirm={() => router.delete(`/settlements/${settlement.id}`)}
                    trigger={
                      <button
                        type="button"
                        className={cn(
                          buttonVariants({
                            variant: 'dashboard-destructive-solid',
                            size: 'dashboard',
                          }),
                          'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm modern:shadow-sm'
                        )}
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>حذف التسوية</span>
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
          <div className="p-5 modern:p-4 rounded-card bg-info/10 border border-info/30 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs modern:text-sm font-black text-info uppercase tracking-wider modern:tracking-normal">
                مبلغ التسوية المسترد
              </span>
              <Wallet className="w-5 h-5 text-info" />
            </div>
            <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-info">
              {formatMoney(settlement.amount)}{' '}
              <span className="text-sm font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
            </span>
          </div>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  وسيلة الرد
                </span>
                <RefreshCw className="w-5 h-5 text-primary" />
              </div>
              <span className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                {settlement.payment_method?.name ?? '—'}
              </span>
            </div>
          </SpatialCard>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  الموظف
                </span>
                <User className="w-5 h-5 text-success" />
              </div>
              <span className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                {settlement.user?.name ?? '—'}
              </span>
            </div>
          </SpatialCard>

          <SpatialCard hideHeader>
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs modern:text-sm font-bold text-muted-foreground">
                  تاريخ التسوية
                </span>
                <Calendar className="w-5 h-5 text-warning" />
              </div>
              <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr text-right">
                {formatDateTime(settlement.created_at)}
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
              {settlement.customer ? (
                <>
                  <InfoRow label="اسم العميل">
                    <Link
                      href={`/settlements?filter[customer_id]=${settlement.customer.id}`}
                      className="text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors"
                      title="عرض جميع تسويات هذا العميل"
                    >
                      {settlement.customer.name}
                    </Link>
                  </InfoRow>

                  {settlement.customer.phone && (
                    <InfoRow label="رقم الهاتف">
                      <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr inline-block">
                        {settlement.customer.phone}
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
                      {formatMoney(settlement.customer.total_debt ?? '0')} {CURRENCY_LABEL}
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
                    هذه التسوية مسجلة لزبون نقدي غير مسجل بالنظام.
                  </p>
                </div>
              )}
            </div>
          </SpatialCard>

          {/* Linked InvoiceReturn or Invoice */}
          <SpatialCard
            headerDot={false}
            title="ربط المستند"
            icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {settlement.invoice_return ? (
                <>
                  <InfoRow label="رقم مرتجع الفاتورة">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoice-returns/${settlement.invoice_return.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-warning hover:underline"
                      >
                        #{settlement.invoice_return.id}
                      </Link>
                      {settlement.invoice_return.deleted_at && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                          ملغي
                        </span>
                      )}
                    </div>
                  </InfoRow>

                  <InfoRow label="إجمالي قيمة المرتجع">
                    <span className="text-lg sm:text-xl modern:text-lg font-number font-black text-foreground">
                      {formatMoney(settlement.invoice_return.total)} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : settlement.invoice ? (
                <>
                  <InfoRow label="رقم الفاتورة">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/invoices/${settlement.invoice.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-primary hover:underline"
                      >
                        #{invoiceDisplayNumber}
                      </Link>
                      {settlement.invoice.deleted_at && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                          ملغية
                        </span>
                      )}
                    </div>
                  </InfoRow>

                  <InfoRow label="إجمالي قيمة الفاتورة">
                    <span className="text-lg sm:text-xl modern:text-lg font-number font-black text-foreground">
                      {formatMoney(settlement.invoice.total)} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : (
                <div className="p-6 rounded-control bg-info/5 border border-info/25 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-control bg-info/15 text-info flex items-center justify-center">
                    <RefreshCw className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">تسوية مستقلة</h3>
                  <p className="text-sm font-bold text-muted-foreground">
                    هذه التسوية مسجلة كتسوية نقدية مستردة مباشرة للزبون وغير مرتبطة بفاتورة أو مرتجع محدد.
                  </p>
                </div>
              )}
            </div>
          </SpatialCard>
        </div>

        {/* Notes Card */}
        {settlement.notes && (
          <SpatialCard
            headerDot={false}
            title="ملاحظات التسوية"
            icon={<StickyNote className="w-5 h-5 modern:w-4 modern:h-4 text-warning" />}
          >
            <p className="text-base sm:text-lg modern:text-[15px] font-bold text-foreground leading-relaxed">
              {settlement.notes}
            </p>
          </SpatialCard>
        )}
      </div>
    </AppShell>
  );
}
