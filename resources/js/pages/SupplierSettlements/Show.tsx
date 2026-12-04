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
interface PurchaseReturn {
  id: number;
  total: string;
  recovery_status?: string;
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

interface SupplierSettlement {
  id: number;
  supplier: Supplier | null;
  purchase: Purchase | null;
  purchase_return: PurchaseReturn | null;
  payment_method: PaymentMethod | null;
  user: SettlementUser | null;
  amount: string;
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
}

interface Props {
  settlement: SupplierSettlement;
  canManageSettlements?: boolean;
  flash?: { success?: string; error?: string };
}

const PURCHASE_STATUS_META: Record<string, { label: string; cls: string }> = {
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

export default function SupplierSettlementsShow({
  settlement,
  canManageSettlements = false,
  flash,
}: Props) {
  const isSoftDeleted = !!settlement.deleted_at;
  const supplierDebt = parseFloat(settlement.supplier?.total_debt ?? '0');

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('supplier_settlement_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/supplier-settlements\/\d+$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage access errors
    }
    return '/supplier-settlements';
  })();

  const purchaseStatus = settlement.purchase
    ? PURCHASE_STATUS_META[settlement.purchase.payment_status]
    : null;

  return (
    <AppShell pageTitle={`تسوية مورد #${settlement.id}`}>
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
                    تفاصيل تسوية المورد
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
                  {settlement.supplier?.name ?? 'مورد غير معروف'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {settlement.purchase_return && (
                <Link
                  href={`/purchase-returns/${settlement.purchase_return.id}`}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                    'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm font-number'
                  )}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>عرض مرتجع #{settlement.purchase_return.id}</span>
                </Link>
              )}

              {settlement.purchase && (
                <Link
                  href={`/purchases/${settlement.purchase.id}`}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                    'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm font-number'
                  )}
                >
                  <FileText className="w-4 h-4" />
                  <span>عرض فاتورة الشراء #{settlement.purchase.id}</span>
                </Link>
              )}

              {canManageSettlements &&
                (isSoftDeleted ? (
                  <RestoreModal
                    title="استعادة التسوية"
                    description="هل أنت متأكد من استعادة هذه التسوية؟ سيتم إعادة احتساب رصيد المورد والمستند المرتبط تلقائياً."
                    onConfirm={() => router.post(`/supplier-settlements/${settlement.id}/restore`)}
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
                    title="حذف تسوية المورد"
                    subtitle="تأكيد حذف التسوية وإعادة احتساب الأرصدة"
                    badge={`#${settlement.id}`}
                    description="هل أنت متأكد من حذف هذه التسوية؟ سيتم إعادة احتساب رصيد المورد والمستند المرتبط تلقائياً."
                    onConfirm={() => router.delete(`/supplier-settlements/${settlement.id}`)}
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
                <User className="w-5 h-5 text-info" />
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
          {/* Supplier Info */}
          <SpatialCard
            headerDot={false}
            title="بيانات المورد"
            icon={<User className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {settlement.supplier ? (
                <>
                  <InfoRow label="اسم المورد">
                    <Link
                      href={`/supplier-settlements?filter[supplier_id]=${settlement.supplier.id}`}
                      className="text-base sm:text-lg modern:text-base font-black text-foreground hover:text-primary transition-colors"
                      title="عرض جميع تسويات هذا المورد"
                    >
                      {settlement.supplier.name}
                    </Link>
                  </InfoRow>

                  {settlement.supplier.phone && (
                    <InfoRow label="رقم الهاتف">
                      <span className="text-base sm:text-lg modern:text-base font-number font-black text-foreground dir-ltr inline-block">
                        {settlement.supplier.phone}
                      </span>
                    </InfoRow>
                  )}

                  <InfoRow label="إجمالي ديون المورد الحالية">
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
                      {formatMoney(settlement.supplier.total_debt ?? '0')} {CURRENCY_LABEL}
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

          {/* Linked Purchase Return, Purchase, or Independent Status */}
          <SpatialCard
            headerDot={false}
            title="ربط المستند"
            icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            <div className="flex flex-col gap-3">
              {settlement.purchase_return ? (
                <>
                  <InfoRow label="رقم مرتجع الشراء">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/purchase-returns/${settlement.purchase_return.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-warning hover:underline"
                      >
                        #{settlement.purchase_return.id}
                      </Link>
                      {settlement.purchase_return.deleted_at && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/30">
                          ملغي
                        </span>
                      )}
                    </div>
                  </InfoRow>

                  <InfoRow label="إجمالي قيمة المرتجع">
                    <span className="text-lg sm:text-xl modern:text-lg font-number font-black text-foreground">
                      {formatMoney(settlement.purchase_return.total)} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : settlement.purchase ? (
                <>
                  <InfoRow label="رقم فاتورة الشراء">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/purchases/${settlement.purchase.id}`}
                        className="text-lg sm:text-xl modern:text-lg font-number font-black text-primary hover:underline"
                      >
                        #{settlement.purchase.id}
                      </Link>
                      {settlement.purchase.deleted_at && (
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
                      {formatMoney(settlement.purchase.total)} {CURRENCY_LABEL}
                    </span>
                  </InfoRow>
                </>
              ) : (
                <div className="p-6 rounded-control bg-info/5 border border-info/25 flex flex-col items-center justify-center text-center gap-2.5">
                  <div className="w-12 h-12 rounded-control bg-info/15 text-info flex items-center justify-center">
                    <Link2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-lg font-black text-foreground">تسوية مستقلة</h3>
                  <p className="text-sm font-bold text-muted-foreground">
                    هذه التسوية مسجلة كتسوية نقدية مستردة مباشرة من المورد وغير مرتبطة بفاتورة أو مرتجع محدد.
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
