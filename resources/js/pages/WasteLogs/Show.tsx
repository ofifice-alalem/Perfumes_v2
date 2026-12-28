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
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 lg:gap-4">
            <div className="flex items-center gap-2.5 w-full lg:w-auto pb-2 lg:pb-0">
              <Link
                href={backUrl}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'flex-1 lg:flex-none !h-9 !px-3 gap-1.5 justify-center lg:w-9 lg:px-0 shrink-0 modern:rounded-none modern:shadow-none modern:bg-transparent'
                )}
                title="رجوع لسجلات التالف"
                aria-label="رجوع لسجلات التالف"
              >
                <ArrowRight className="w-4 h-4 shrink-0" />
                <span className="lg:hidden text-xs font-bold">رجوع</span>
              </Link>

              <span className="h-9 px-3.5 inline-flex items-center rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-base sm:text-lg shadow-sm modern:shadow-none shrink-0">
                #{wasteLog.id}
              </span>
              <span className="h-9 px-3 inline-flex items-center text-xs sm:text-sm font-black rounded-badge modern:rounded-none bg-destructive/12 text-destructive border border-destructive/25 shrink-0">
                تالف وخسائر
              </span>
            </div>

            {canManageWasteLogs && (
              <div className="flex items-center gap-2 flex-wrap">
                <DeleteModal
                  title={`حذف سجل التالف #${wasteLog.id}`}
                  badge={`#${wasteLog.id}`}
                  subtitle="سيتم استعادة كميات الأصناف تلقائياً"
                  description={`سيتم حذف هذا السجل واستعادة المخزون لجميع المواد المسجلة (${wasteLog.items.length} صنف). لا يمكن التراجع عن هذا الإجراء.`}
                  onConfirm={handleDelete}
                  wrapperClassName="w-full sm:w-auto"
                  trigger={
                    <button
                      type="button"
                      disabled={deleting}
                      className={cn(
                        buttonVariants({
                          variant: 'dashboard-destructive',
                          size: 'dashboard',
                        }),
                        'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                      )}
                    >
                      <Trash2 className="w-4 h-4" />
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 md:gap-4 pb-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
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
            </div>

            {/* Summary Metrics — unified flat KPI strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent">
              <div className="p-3.5 sm:p-4 border-b sm:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                  إجمالي بنود التلف
                </span>
                <span className="text-lg sm:text-2xl font-number font-extrabold text-rose-600 dark:text-rose-400 modern:text-destructive leading-none">
                  {wasteLog.items.length}{' '}
                  <span className="text-[11px] font-bold text-muted-foreground">بند</span>
                </span>
              </div>

              <div className="p-3.5 sm:p-4 border-b sm:border-b-0 sm:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                  الأصناف المتأثرة
                </span>
                <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground leading-none">
                  {distinctProductsCount}{' '}
                  <span className="text-[11px] font-bold text-muted-foreground">منتج</span>
                </span>
              </div>

              <div className="col-span-2 sm:col-span-1 p-3.5 sm:p-4">
                <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                  تصنيف الأسباب
                </span>
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {reasonCounts.map(([reason, count]) => {
                    const meta = getWasteReasonMeta(reason);
                    return (
                      <span
                        key={reason}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-badge modern:rounded-none font-black text-[11px]',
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
          headerDot={false}
          title={`المنتجات التالفة (${wasteLog.items.length})`}
          icon={<Package className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
        >
          <WasteItemsList items={wasteLog.items} />
        </SpatialCard>

        {/* General Notes below recorded items */}
        {wasteLog.notes && (
          <SpatialCard
            headerDot={false}
            title="ملاحظات عامة"
            icon={<StickyNote className="w-5 h-5 modern:w-4 modern:h-4 text-warning" />}
          >
            <p className="text-sm sm:text-base font-bold text-foreground leading-relaxed">
              {wasteLog.notes}
            </p>
          </SpatialCard>
        )}
      </div>
    </AppShell>
  );
}
