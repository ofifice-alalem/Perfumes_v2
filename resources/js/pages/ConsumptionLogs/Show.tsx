import { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { buttonVariants } from '@/components/ui/button';
import { formatDateTime, formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Package,
  Trash2,
  UserCheck,
  Clock,
  StickyNote,
} from 'lucide-react';
import {
  ConsumptionItemsList,
  type ConsumptionItemRecord,
} from './components/ConsumptionItemsList';

interface ConsumptionLogDetail {
  id: number;
  notes: string | null;
  created_at: string;
  user: { id: number; name: string } | null;
  items: ConsumptionItemRecord[];
}

interface Props {
  log: ConsumptionLogDetail;
  canManageConsumptionLogs?: boolean;
  flash?: { success?: string; error?: string };
}

const SUMMARY_BOX_CLS =
  'p-4 modern:p-3.5 rounded-control bg-surface-subtle border border-borderSubtle flex flex-col gap-1';

export default function ConsumptionLogsShow({
  log,
  canManageConsumptionLogs = false,
  flash,
}: Props) {
  const [deleting, setDeleting] = useState(false);

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('consumption_log_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/consumption-logs\/(\d+|create)$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return '/consumption-logs';
  })();

  const distinctProductsCount = useMemo(() => {
    const ids = new Set((log.items ?? []).map((item) => item.product?.id).filter(Boolean));
    return ids.size;
  }, [log.items]);

  const totalsByUnit = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of log.items ?? []) {
      const unit = item.product?.category?.unit?.trim() || 'unit';
      map.set(unit, (map.get(unit) ?? 0) + (parseFloat(item.quantity) || 0));
    }
    return Array.from(map.entries());
  }, [log.items]);

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/consumption-logs/${log.id}`, {
      onFinish: () => setDeleting(false),
    });
  }

  return (
    <AppShell pageTitle={`سجل استهلاك #${log.id}`}>
      <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 dir-rtl">
        {/* Header Top Bar */}
        <SpatialCard hideHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                href={backUrl}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                )}
                title="رجوع لسجل الاستهلاك"
                aria-label="رجوع لسجل الاستهلاك"
              >
                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
              </Link>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-4 py-1.5 modern:px-3.5 modern:py-1.5 rounded-control bg-primary text-primary-foreground font-number font-black text-lg sm:text-xl modern:text-lg shadow-sm">
                  #{log.id}
                </span>
                <span className="text-sm sm:text-base modern:text-sm font-black px-3.5 py-1.5 modern:px-3 modern:py-1 rounded-badge bg-warning/15 text-warning border border-warning/30">
                  استهلاك تشغيلي
                </span>
              </div>
            </div>

            {canManageConsumptionLogs && (
              <div className="flex items-center gap-2.5 flex-wrap">
                <DeleteModal
                  title={`حذف سجل الاستهلاك #${log.id}`}
                  badge={`#${log.id}`}
                  subtitle="سيتم استعادة كميات المواد التشغيلية للمخزون"
                  description={`سيتم حذف هذا السجل واستعادة المخزون لجميع المواد المسجلة (${log.items.length} مادة). لا يمكن التراجع عن هذا الإجراء.`}
                  onConfirm={handleDelete}
                  trigger={
                    <button
                      type="button"
                      disabled={deleting}
                      className={cn(
                        buttonVariants({
                          variant: 'dashboard-destructive-solid',
                          size: 'dashboard',
                        }),
                        'flex-1 sm:flex-none justify-center modern:h-11 modern:px-4 modern:text-sm'
                      )}
                    >
                      <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
                      <span>{deleting ? 'جاري الحذف...' : 'حذف السجل'}</span>
                    </button>
                  }
                />
              </div>
            )}
          </div>
        </SpatialCard>

        {flash?.success && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-xs">
            {flash.success}
          </div>
        )}
        {flash?.error && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-xs">
            {flash.error}
          </div>
        )}

        {/* Unified Metadata & Summary Card */}
        <SpatialCard hideHeader>
          <div className="flex flex-col gap-5 modern:gap-4">
            {/* Metadata Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 modern:gap-3 pb-4 modern:pb-3.5 border-b border-borderSubtle">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                  <UserCheck className="w-5 h-5 modern:w-4 modern:h-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-muted-foreground">المسؤول</span>
                  <span className="block text-base sm:text-lg modern:text-base font-black text-foreground truncate">
                    {log.user?.name ?? '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-success/10 text-success border border-success/20 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 modern:w-4 modern:h-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-muted-foreground">تاريخ الإنشاء</span>
                  <span
                    className="block text-base sm:text-lg modern:text-base font-number font-bold text-foreground truncate"
                    dir="ltr"
                  >
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-warning/10 text-warning border border-warning/20 flex items-center justify-center shrink-0">
                  <StickyNote className="w-5 h-5 modern:w-4 modern:h-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-muted-foreground">ملاحظات عامة</span>
                  <span className="block text-sm sm:text-base font-bold text-foreground truncate">
                    {log.notes || 'لا توجد ملاحظات'}
                  </span>
                </div>
              </div>
            </div>

            {/* Summary Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 modern:gap-3">
              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">
                  عدد بنود الاستهلاك المسجلة
                </span>
                <span className="text-xl sm:text-2xl modern:text-xl font-number font-black text-warning">
                  {log.items.length}{' '}
                  <span className="text-xs font-bold text-muted-foreground">بند</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">
                  المواد التشغيلية المتأثرة
                </span>
                <span className="text-xl sm:text-2xl modern:text-xl font-number font-black text-foreground">
                  {distinctProductsCount}{' '}
                  <span className="text-xs font-bold text-muted-foreground">مادة</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">
                  الكمية حسب وحدة القياس
                </span>
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {totalsByUnit.map(([unit, qty]) => {
                    const unitLabel = formatQuantityUnitLabel(qty, unit === 'unit' ? '' : unit);
                    return (
                      <span
                        key={unit}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-badge bg-warning/15 text-warning border border-warning/30 font-number font-black text-xs"
                      >
                        <span>{formatQuantity(qty)}</span>
                        {unitLabel && <span>{unitLabel}</span>}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </SpatialCard>

        {/* Consumed Items Card */}
        <SpatialCard
          title={`الأصناف المستهلكة (${log.items.length})`}
          icon={<Package className="w-5 h-5 text-primary" />}
        >
          <ConsumptionItemsList items={log.items} />
        </SpatialCard>
      </div>
    </AppShell>
  );
}
