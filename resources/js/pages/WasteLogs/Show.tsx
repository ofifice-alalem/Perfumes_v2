import { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { buttonVariants } from '@/components/ui/button';
import { formatDateTime } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  Trash2,
  Package,
  User,
  Clock,
  StickyNote,
} from 'lucide-react';
import { WasteItemsList, type WasteItemRecord } from './components/WasteItemsList';
import { getWasteReasonMeta } from './components/wasteReasons';

interface WasteLog {
  id: number;
  user: { id: number; name: string } | null;
  notes: string | null;
  created_at: string;
  items: WasteItemRecord[];
}

interface Props {
  wasteLog: WasteLog;
  canManageWasteLogs?: boolean;
  flash?: { success?: string; error?: string };
}

const SUMMARY_BOX_CLS =
  'p-4 modern:p-3.5 rounded-control bg-surface-subtle border border-borderSubtle flex flex-col gap-1';

export default function WasteLogsShow({
  wasteLog,
  canManageWasteLogs = false,
  flash,
}: Props) {
  const [deleting, setDeleting] = useState(false);

  const backUrl = (() => {
    try {
      const saved = sessionStorage.getItem('waste_log_show_return_url');
      if (
        saved &&
        saved.startsWith('/') &&
        !/^\/waste-logs\/(\d+|create)$/.test(saved.split('?')[0])
      ) {
        return saved;
      }
    } catch {
      // Ignore storage errors
    }
    return '/waste-logs';
  })();

  const reasonCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of wasteLog.items ?? []) {
      map.set(item.reason, (map.get(item.reason) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [wasteLog.items]);

  const distinctProductsCount = useMemo(() => {
    const ids = new Set(
      (wasteLog.items ?? []).map((item) => item.product?.id).filter(Boolean)
    );
    return ids.size;
  }, [wasteLog.items]);

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/waste-logs/${wasteLog.id}`, {
      onFinish: () => setDeleting(false),
    });
  }

  return (
    <AppShell pageTitle={`تفاصيل سجل التالف #${wasteLog.id}`}>
      <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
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
                title="رجوع لسجلات التالف"
                aria-label="رجوع لسجلات التالف"
              >
                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
              </Link>

              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-4 py-1.5 modern:px-3.5 modern:py-1.5 rounded-control bg-primary text-primary-foreground font-number font-black text-lg sm:text-xl modern:text-lg shadow-sm">
                  #{wasteLog.id}
                </span>
                <span className="text-sm sm:text-base modern:text-sm font-black px-3.5 py-1.5 modern:px-3 modern:py-1 rounded-badge bg-destructive/12 text-destructive border border-destructive/25">
                  سجل تالف وخسائر
                </span>
              </div>
            </div>

            {canManageWasteLogs && (
              <div className="flex items-center gap-2.5 flex-wrap">
                <DeleteModal
                  title={`حذف سجل التالف #${wasteLog.id}`}
                  badge={`#${wasteLog.id}`}
                  subtitle="سيتم استعادة كميات الأصناف تلقائياً"
                  description={`سيتم حذف هذا السجل واستعادة المخزون لجميع المواد المسجلة (${wasteLog.items.length} صنف). لا يمكن التراجع عن هذا الإجراء.`}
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
                  <User className="w-5 h-5 modern:w-4 modern:h-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-muted-foreground">المسجِّل</span>
                  <span className="block text-base sm:text-lg modern:text-base font-black text-foreground truncate">
                    {wasteLog.user?.name ?? '—'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <span className="w-10 h-10 modern:w-9 modern:h-9 rounded-control bg-success/10 text-success border border-success/20 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5 modern:w-4 modern:h-4" />
                </span>
                <div className="min-w-0">
                  <span className="block text-xs font-bold text-muted-foreground">تاريخ التسجيل</span>
                  <span
                    className="block text-base sm:text-lg modern:text-base font-number font-bold text-foreground truncate"
                    dir="ltr"
                  >
                    {formatDateTime(wasteLog.created_at)}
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
                    {wasteLog.notes || 'لا توجد ملاحظات'}
                  </span>
                </div>
              </div>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 modern:gap-3">
              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">إجمالي بنود التلف</span>
                <span className="text-xl sm:text-2xl modern:text-xl font-number font-black text-destructive">
                  {wasteLog.items.length}{' '}
                  <span className="text-xs font-bold text-muted-foreground">بند</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">الأصناف المتأثرة</span>
                <span className="text-xl sm:text-2xl modern:text-xl font-number font-black text-foreground">
                  {distinctProductsCount}{' '}
                  <span className="text-xs font-bold text-muted-foreground">منتج</span>
                </span>
              </div>

              <div className={SUMMARY_BOX_CLS}>
                <span className="text-xs font-bold text-muted-foreground">تصنيف الأسباب</span>
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {reasonCounts.map(([reason, count]) => {
                    const meta = getWasteReasonMeta(reason);
                    return (
                      <span
                        key={reason}
                        className={cn(
                          'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-badge font-black text-xs',
                          meta.badgeClass
                        )}
                      >
                        <span>{meta.label}</span>
                        <span className="font-number">({count})</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </SpatialCard>

        {/* Recorded Waste Items */}
        <SpatialCard
          title={`المنتجات التالفة (${wasteLog.items.length})`}
          icon={<Package className="w-5 h-5 text-primary" />}
        >
          <WasteItemsList items={wasteLog.items} />
        </SpatialCard>
      </div>
    </AppShell>
  );
}
