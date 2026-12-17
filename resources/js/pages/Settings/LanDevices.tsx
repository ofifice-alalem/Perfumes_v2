import { useMemo, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  Cloud,
  Globe,
  Monitor,
  Network,
  Package,
  Pencil,
  Plus,
  Power,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { getRoleMeta } from '@/pages/Users/types';
import {
  LanDeviceFormDrawer,
  LanDeviceItem,
  RoleOption,
} from './components/LanDeviceFormDrawer';
import { RoleDevicesDrawer } from './components/RoleDevicesDrawer';

interface SubscriptionSummary {
  domain: string | null;
  status: string;
  package_name: string | null;
  client_name: string | null;
}

interface Props {
  devices: LanDeviceItem[];
  roles: RoleOption[];
  lanEnabled: boolean;
  lanMaxDevices: number;
  activeDevicesCount: number;
  hasSubscription: boolean;
  subscriptionSummary?: SubscriptionSummary | null;
}

type StatusFilter = 'all' | 'active' | 'inactive';

export default function LanDevicesSettings({
  devices,
  roles,
  lanEnabled,
  lanMaxDevices,
  activeDevicesCount,
  subscriptionSummary,
}: Props) {
  const { props } = usePage<{ flash?: { success?: string; error?: string } }>();

  const [showCreate, setShowCreate] = useState(false);
  const [editingDevice, setEditingDevice] = useState<LanDeviceItem | null>(null);
  const [selectedRoleForDrawer, setSelectedRoleForDrawer] = useState<RoleOption | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const remainingSlots = Math.max(0, lanMaxDevices - activeDevicesCount);
  const inactiveDevicesCount = Math.max(0, devices.length - activeDevicesCount);
  const usagePct =
    lanMaxDevices > 0 ? Math.min(100, Math.round((activeDevicesCount / lanMaxDevices) * 100)) : 0;

  // Build breakdown for ALL available system roles (even if 0 devices currently)
  const roleBreakdown = useMemo(() => {
    const activeDevices = devices.filter((d) => d.is_active);
    const totalActive = activeDevices.length;

    return roles.map((role) => {
      const activeForRole = activeDevices.filter(
        (d) => d.roles.length === 0 || d.roles.some((r) => r.id === role.id)
      );
      const dedicatedActive = activeDevices.filter((d) =>
        d.roles.some((r) => r.id === role.id)
      ).length;
      const totalMatching = devices.filter(
        (d) => d.roles.length === 0 || d.roles.some((r) => r.id === role.id)
      ).length;

      return {
        role,
        meta: getRoleMeta(role.name),
        activeCount: activeForRole.length,
        dedicatedActive,
        totalMatching,
        percentage:
          totalActive > 0 ? Math.round((activeForRole.length / totalActive) * 100) : 0,
      };
    });
  }, [devices, roles]);

  const filteredDevices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return devices.filter((device) => {
      if (statusFilter === 'active' && !device.is_active) return false;
      if (statusFilter === 'inactive' && device.is_active) return false;
      if (!q) return true;
      return (
        device.device_name.toLowerCase().includes(q) ||
        device.ip_address.toLowerCase().includes(q) ||
        device.roles.some(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            getRoleMeta(r.name).shortLabel.toLowerCase().includes(q)
        )
      );
    });
  }, [devices, searchQuery, statusFilter]);

  const hasActiveFilter = searchQuery.trim() !== '' || statusFilter !== 'all';

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
  };

  const handleToggleActive = (device: LanDeviceItem) => {
    setTogglingId(device.id);
    router.put(
      `/settings/lan-devices/${device.id}`,
      {
        device_name: device.device_name,
        ip_address: device.ip_address,
        is_active: !device.is_active,
        role_ids: device.roles.map((r) => r.id),
      },
      {
        preserveScroll: true,
        preserveState: true,
        onFinish: () => setTogglingId(null),
      }
    );
  };

  const handleDelete = (id: number) => {
    router.delete(`/settings/lan-devices/${id}`, {
      preserveScroll: true,
      preserveState: true,
    });
  };

  const renderActions = (device: LanDeviceItem, layout: 'table' | 'card') => {
    const isCard = layout === 'card';
    const actionSize = 'dashboard-xs' as const;
    const toggleDisabled =
      togglingId === device.id ||
      (!device.is_active && (!lanEnabled || activeDevicesCount >= lanMaxDevices));

    return (
      <div
        className={cn(
          isCard
            ? 'grid grid-cols-3 gap-2 w-full'
            : 'flex items-center justify-center gap-1.5'
        )}
      >
        <button
          type="button"
          onClick={() => handleToggleActive(device)}
          disabled={toggleDisabled}
          title={
            !device.is_active && !lanEnabled
              ? 'خدمة الشبكة المحلية معطّلة في باقتك'
              : !device.is_active && activeDevicesCount >= lanMaxDevices
                ? 'أطفئ جهازاً آخر أولاً لتفعيل هذا الجهاز ضمن حد الباقة'
                : device.is_active
                  ? 'تعطيل الجهاز مؤقتاً دون حذفه'
                  : 'تفعيل الجهاز على الشبكة'
          }
          className={cn(
            buttonVariants({
              variant: device.is_active ? 'dashboard-warning' : 'dashboard-soft',
              size: actionSize,
            }),
            'cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed',
            isCard && 'w-full justify-center'
          )}
        >
          <Power className="w-3.5 h-3.5" />
          <span>{device.is_active ? 'تعطيل' : 'تفعيل'}</span>
        </button>

        <button
          type="button"
          onClick={() => setEditingDevice(device)}
          className={cn(
            buttonVariants({ variant: 'dashboard-secondary', size: actionSize }),
            'cursor-pointer whitespace-nowrap',
            isCard && 'w-full justify-center'
          )}
        >
          <Pencil className="w-3.5 h-3.5" />
          <span>تعديل</span>
        </button>

        <DeleteModal
          title="تأكيد حذف جهاز LAN"
          subtitle={device.device_name}
          badge={device.ip_address}
          description="سيتم حذف هذا الجهاز من قائمة أجهزة الشبكة المحلية المصرح بها نهائياً ولن يتمكن من الدخول عبر الشبكة الداخلية حتى إعادة تسجيله."
          onConfirm={() => handleDelete(device.id)}
          wrapperClassName={isCard ? 'w-full' : undefined}
          trigger={
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: 'dashboard-destructive-solid', size: actionSize }),
                'cursor-pointer whitespace-nowrap shadow-sm',
                isCard && 'w-full justify-center'
              )}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>حذف</span>
            </button>
          }
        />
      </div>
    );
  };

  const statusChipCls = (active: boolean) =>
    cn(
      'flex items-center gap-1.5 px-3 py-1.5 rounded-badge text-xs font-black border cursor-pointer transition-colors whitespace-nowrap',
      active
        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
        : 'legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle text-foreground border-borderSubtle hover:border-primary/40'
    );

  return (
    <AppShell pageTitle="أجهزة الشبكة المحلية (LAN)">
      <Head title="أجهزة الشبكة المحلية (LAN)" />

      <div className="flex flex-col gap-5 modern:gap-4 pb-16 lg:pb-6" dir="rtl">
        {/* Flash Alerts */}
        <AdminFlashAlert flash={props.flash} />

        {/* Disabled LAN Banner */}
        {!lanEnabled && (
          <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-sm modern:text-xs shadow-sm flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              خدمة الشبكة المحلية (LAN) معطّلة في باقتك الحالية. يبقى الجهاز الرئيسي (localhost)
              عاملاً بلا قيود، وتبقى أجهزتك محفوظة لإعادة التشغيل فور التفعيل.
            </span>
          </div>
        )}

        {/* Unified Top Header — matching Reports/Sales.tsx */}
        <SpatialCard hideHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <Link
                href="/settings"
                title="العودة إلى الإعدادات"
                aria-label="العودة إلى الإعدادات"
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                )}
              >
                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
              </Link>
              <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                <Network className="w-6 h-6 modern:w-5 modern:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                    أجهزة الشبكة المحلية (LAN)
                  </h1>
                  <span
                    className={cn(
                      'px-2.5 py-0.5 rounded-badge border font-number font-black text-xs',
                      activeDevicesCount >= lanMaxDevices && lanMaxDevices > 0
                        ? 'bg-warning/15 text-warning border-warning/25'
                        : 'bg-primary/15 text-primary border-primary/25'
                    )}
                  >
                    {activeDevicesCount} / {lanMaxDevices} مفعّل
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                  إدارة عناوين الـ IP لأجهزة الكاشير ونقاط العمل والأدوار المصرح بها — تعمل 100% أوفلاين
                </p>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-2 shrink-0">
              <Link
                href="/settings/subscription"
                className={cn(
                  buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap'
                )}
              >
                <Cloud className="w-4 h-4" />
                <span>الاشتراك السحابي</span>
              </Link>

              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                  'cursor-pointer whitespace-nowrap'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>إضافة جهاز</span>
              </button>
            </div>
          </div>
        </SpatialCard>

        {/* Executive 12-Column Top Section — matching Reports/Sales.tsx (7 + 5) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
          {/* 7 Columns: LAN Capacity & Quota Summary */}
          <SpatialCard
            hideHeader
            className="xl:col-span-7 flex flex-col justify-between relative overflow-hidden"
          >
            <div className="flex flex-col justify-between h-full text-start">
              {/* Top Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'w-2.5 h-2.5 rounded-badge shrink-0',
                      lanEnabled ? 'bg-success' : 'bg-destructive'
                    )}
                  />
                  <h2 className="text-sm font-black text-foreground">ملخص سعة الشبكة المحلية</h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {subscriptionSummary?.package_name && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary bg-primary/10 border border-primary/25 px-2.5 py-1 rounded-badge">
                      <Package className="w-3.5 h-3.5" />
                      <span>{subscriptionSummary.package_name}</span>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded-badge bg-success/10 text-success border border-success/20">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تعمل 100% أوفلاين</span>
                  </span>
                </div>
              </div>

              {/* Hero Capacity Metric + Progress Bar */}
              <div className="mb-6">
                <p className="text-xs font-bold text-muted-foreground mb-1">
                  نسبة إشغال أجهزة الباقة المحلية
                </p>
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight font-number">
                    {activeDevicesCount}
                  </span>
                  <span className="text-lg font-extrabold text-muted-foreground font-number">
                    من أصل {lanMaxDevices} جهاز مفعّل
                  </span>
                </div>
                <div className="mt-3 space-y-1.5">
                  <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                    <div
                      className={cn(
                        'h-full legacy:rounded-full modern:rounded-badge transition-all duration-500',
                        usagePct >= 100 ? 'bg-warning' : 'bg-primary'
                      )}
                      style={{ width: `${Math.min(100, Math.max(0, usagePct))}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* 2-Column Highlighted Accent Cards (matching Sales Paid vs Due) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                <div className="p-4 rounded-control bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm">
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span className="text-sm font-black text-success">الأجهزة المفعّلة حالياً</span>
                    <span className="text-sm font-black bg-success text-success-foreground px-3 py-0.5 rounded-badge font-number shadow-sm">
                      {usagePct}%
                    </span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                    {activeDevicesCount}{' '}
                    <span className="text-xs font-bold text-muted-foreground">جهاز متصل</span>
                  </div>
                </div>

                <div
                  className={cn(
                    'p-4 rounded-control border-2 shadow-sm',
                    remainingSlots > 0
                      ? 'bg-primary/[0.04] dark:bg-primary/[0.06] border-primary/60 dark:border-primary/70'
                      : 'bg-warning/[0.04] dark:bg-warning/[0.06] border-warning/60 dark:border-warning/70'
                  )}
                >
                  <div className="flex items-center justify-between mb-2 gap-2">
                    <span
                      className={cn(
                        'text-sm font-black',
                        remainingSlots > 0 ? 'text-primary' : 'text-warning'
                      )}
                    >
                      المقاعد المتاحة للتفعيل
                    </span>
                    <span
                      className={cn(
                        'text-xs font-black px-3 py-0.5 rounded-badge shadow-sm',
                        remainingSlots > 0
                          ? 'bg-primary text-primary-foreground'
                          : 'bg-warning text-warning-foreground'
                      )}
                    >
                      {remainingSlots > 0 ? 'متاح' : 'مكتمل'}
                    </span>
                  </div>
                  <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                    {remainingSlots}{' '}
                    <span className="text-xs font-bold text-muted-foreground">
                      {remainingSlots > 0 ? 'مقعد فارغ' : '— عطّل جهازاً للتبديل'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Bottom 3-Column Quick Insights Strip */}
              <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                  <span className="text-xs font-bold text-muted-foreground block mb-1">
                    إجمالي المسجّل
                  </span>
                  <span className="text-lg font-black text-foreground font-number">
                    {devices.length}
                  </span>
                </div>
                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                  <span className="text-xs font-bold text-muted-foreground block mb-1">
                    معطّلة (محفوظة)
                  </span>
                  <span className="text-lg font-black text-foreground font-number">
                    {inactiveDevicesCount}
                  </span>
                </div>
                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                  <span className="text-xs font-bold text-muted-foreground block mb-1">
                    الجهاز الرئيسي
                  </span>
                  <span className="text-xs sm:text-sm font-black text-success">
                    localhost يعمل دائماً
                  </span>
                </div>
              </div>
            </div>
          </SpatialCard>

          {/* 5 Columns: All Available Roles Distribution + Quick Drawer Trigger */}
          <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
            <div className="flex flex-col justify-between h-full text-start gap-4">
              <div className="flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-4 gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-black text-foreground truncate">
                        توزيع الأدوار على الأجهزة المفعّلة
                      </h2>
                      <p className="text-[11px] font-bold text-muted-foreground">
                        اضغط على أي دور لعرض الأجهزة المصرح لها فوراً
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number shrink-0">
                    {roleBreakdown.length} أدوار
                  </span>
                </div>

                {roleBreakdown.length > 0 ? (
                  <div className="flex-1 flex flex-col justify-evenly gap-2.5 max-h-[340px] overflow-y-auto pl-1">
                    {roleBreakdown.map(({ role, meta, activeCount, totalMatching, percentage }) => {
                      const RoleIcon = meta.icon;
                      const hasActive = activeCount > 0;
                      const savedInactive = Math.max(0, totalMatching - activeCount);

                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => setSelectedRoleForDrawer(role)}
                          className="w-full text-start p-3.5 rounded-card bg-surface-subtle border border-borderSubtle shadow-xs hover:border-primary/50 transition-all space-y-2.5 cursor-pointer group"
                        >
                          {/* Top Row: Role Icon & Name | Active Count Pill + Percentage Pill */}
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-borderSubtle">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={cn(
                                  'w-8 h-8 rounded-control border flex items-center justify-center shrink-0',
                                  meta.iconCls
                                )}
                              >
                                <RoleIcon className="w-4 h-4" />
                              </span>
                              <span className="font-black text-sm text-foreground truncate">
                                {meta.shortLabel}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="px-2.5 py-0.5 rounded-control bg-card border border-borderSubtle font-number font-black text-xs text-foreground">
                                {activeCount} / {activeDevicesCount} مفعّل
                              </span>
                              <span
                                className={cn(
                                  'px-2.5 py-0.5 rounded-control border font-number font-black text-xs',
                                  hasActive
                                    ? 'bg-success/10 text-success border-success/25'
                                    : 'bg-card text-muted-foreground border-borderSubtle'
                                )}
                              >
                                {percentage}%
                              </span>
                            </div>
                          </div>

                          {/* Bottom Row: Progress Bar + Quick View Trigger */}
                          <div className="flex items-center gap-3">
                            <div className="flex-1 space-y-1">
                              <div className="h-2 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                                <div
                                  className={cn(
                                    'h-full legacy:rounded-full modern:rounded-badge transition-all duration-500',
                                    hasActive ? 'bg-primary' : 'bg-muted-foreground/30'
                                  )}
                                  style={{ width: `${Math.min(100, Math.max(0, percentage))}%` }}
                                />
                              </div>
                              {savedInactive > 0 && (
                                <span className="text-[11px] font-bold text-muted-foreground font-number block">
                                  + {savedInactive} جهاز معطّل محفوظ
                                </span>
                              )}
                            </div>

                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-control bg-primary/10 text-primary border border-primary/20 text-xs font-black shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                              <span>الأجهزة</span>
                              <ChevronLeft className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex-1 py-10 text-center flex flex-col items-center justify-center gap-2 text-muted-foreground">
                    <Monitor className="w-7 h-7 opacity-50" />
                    <p className="text-sm font-bold">لا توجد أدوار مسجّلة في النظام حالياً</p>
                  </div>
                )}
              </div>

              {/* Footer Strip: LAN Service Status + Linked Domain */}
              <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between gap-2 text-xs sm:text-sm font-bold text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 truncate">
                  {lanEnabled ? (
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-destructive shrink-0" />
                  )}
                  <span className={lanEnabled ? 'text-success font-black' : 'text-destructive font-black'}>
                    {lanEnabled ? 'خدمة LAN مفعّلة' : 'خدمة LAN معطّلة'}
                  </span>
                </span>
                {subscriptionSummary?.domain && (
                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1 font-mono text-xs font-black text-foreground shrink-0"
                  >
                    <Globe className="w-3.5 h-3.5 text-primary" />
                    {subscriptionSummary.domain}
                  </span>
                )}
              </div>
            </div>
          </SpatialCard>
        </div>

        {/* Search & Filter Bar — matching /products */}
        <SpatialCard hideHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 flex-wrap flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث باسم الجهاز أو عنوان IP أو الدور..."
                  className="spatial-input w-full h-10 rounded-control pr-10 pl-9 text-sm font-bold"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-badge text-muted-foreground hover:text-foreground cursor-pointer"
                    aria-label="مسح البحث"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={statusChipCls(statusFilter === 'all')}
                >
                  <span>الكل</span>
                  <span className="font-number opacity-80">({devices.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('active')}
                  className={statusChipCls(statusFilter === 'active')}
                >
                  <span>المفعّلة</span>
                  <span className="font-number opacity-80">({activeDevicesCount})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('inactive')}
                  className={statusChipCls(statusFilter === 'inactive')}
                >
                  <span>المعطّلة</span>
                  <span className="font-number opacity-80">({inactiveDevicesCount})</span>
                </button>
              </div>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-sm' }),
                    'cursor-pointer'
                  )}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>إعادة تعيين</span>
                </button>
              )}
            </div>

            <span className="text-xs sm:text-sm font-bold text-muted-foreground font-number shrink-0">
              عرض {filteredDevices.length} من أصل {devices.length} جهاز
            </span>
          </div>
        </SpatialCard>

        {/* Desktop Devices Table — matching /products DashboardDataTable */}
        <div className="hidden lg:block">
          <SpatialCard hideHeader className="p-0 overflow-hidden">
            {filteredDevices.length === 0 ? (
              <div className="py-16 text-center flex flex-col items-center gap-3">
                <div className="w-14 h-14 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <Network className="w-7 h-7" />
                </div>
                <p className="text-base font-black text-muted-foreground">
                  {hasActiveFilter
                    ? 'لا توجد أجهزة تطابق معايير البحث المحددة'
                    : 'لا توجد أجهزة شبكة محلية مسجّلة حتى الآن'}
                </p>
                {!hasActiveFilter && (
                  <p className="text-xs font-bold text-muted-foreground max-w-md">
                    الجهاز الرئيسي (localhost) يعمل دائماً بلا قيود. أضف أجهزة الكاشير الإضافية عبر
                    زر «إضافة جهاز» بالأعلى.
                  </p>
                )}
              </div>
            ) : (
              <DashboardDataTable
                minWidthClass="min-w-full"
                headerRow={
                  <>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-center w-14">#</th>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-start">اسم الجهاز</th>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                      عنوان IP الثابت
                    </th>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-start">الأدوار المسموحة</th>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-center whitespace-nowrap">
                      الحالة
                    </th>
                    <th className="p-3.5 modern:px-3 modern:py-3 text-center">الإجراءات</th>
                  </>
                }
              >
                {filteredDevices.map((device) => {
                  const slotNumber = devices.findIndex((d) => d.id === device.id) + 1;
                  return (
                    <tr
                      key={device.id}
                      className="hover:bg-primary/5 transition-colors border-b border-borderSubtle last:border-none"
                    >
                      <td className="p-3.5 modern:px-3 modern:py-3.5 text-center font-number font-black text-sm text-muted-foreground">
                        {slotNumber}
                      </td>

                      <td className="p-3.5 modern:px-3 modern:py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={cn(
                              'w-9 h-9 rounded-control border flex items-center justify-center shrink-0',
                              device.is_active
                                ? 'bg-primary/15 text-primary border-primary/25'
                                : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                            )}
                          >
                            <Monitor className="w-4 h-4" />
                          </span>
                          <span className="font-black text-foreground text-base">
                            {device.device_name}
                          </span>
                        </div>
                      </td>

                      <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                        <span
                          dir="ltr"
                          className="inline-flex items-center px-3 py-1 rounded-control legacy:bg-black/[0.04] dark:legacy:bg-white/[0.06] modern:bg-surface-subtle border border-borderSubtle font-mono font-black text-sm text-foreground"
                        >
                          {device.ip_address}
                        </span>
                      </td>

                      <td className="p-3.5 modern:px-3 modern:py-3.5">
                        {device.roles.length > 0 ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {device.roles.map((role) => {
                              const rMeta = getRoleMeta(role.name);
                              return (
                                <button
                                  key={role.id}
                                  type="button"
                                  onClick={() => setSelectedRoleForDrawer(role)}
                                  className={cn(
                                    'px-2.5 py-0.5 rounded-badge border text-xs font-black cursor-pointer hover:opacity-85 transition-opacity',
                                    rMeta.badgeCls
                                  )}
                                >
                                  {rMeta.shortLabel}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground text-xs font-bold">
                            جميع الأدوار
                          </span>
                        )}
                      </td>

                      <td className="p-3.5 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 px-3 py-1 rounded-badge border text-xs font-black',
                            device.is_active
                              ? 'bg-success/15 text-success border-success/25'
                              : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                          )}
                        >
                          <span
                            className={cn(
                              'w-1.5 h-1.5 rounded-full',
                              device.is_active ? 'bg-success' : 'bg-muted-foreground'
                            )}
                          />
                          <span>{device.is_active ? 'مفعّل' : 'معطّل'}</span>
                        </span>
                      </td>

                      <td className="p-3.5 modern:px-3 modern:py-3.5 text-center">
                        {renderActions(device, 'table')}
                      </td>
                    </tr>
                  );
                })}
              </DashboardDataTable>
            )}
          </SpatialCard>
        </div>

        {/* Mobile / Tablet Device Cards — matching /products */}
        <div className="lg:hidden grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredDevices.length === 0 ? (
            <div className="col-span-full">
              <SpatialCard hideHeader>
                <div className="py-12 text-center flex flex-col items-center gap-3">
                  <Network className="w-8 h-8 text-muted-foreground" />
                  <p className="text-base font-bold text-muted-foreground">
                    {hasActiveFilter
                      ? 'لا توجد أجهزة تطابق معايير البحث المحددة'
                      : 'لا توجد أجهزة شبكة محلية مسجّلة حتى الآن'}
                  </p>
                </div>
              </SpatialCard>
            </div>
          ) : (
            filteredDevices.map((device) => {
              const slotNumber = devices.findIndex((d) => d.id === device.id) + 1;
              return (
                <SpatialCard key={device.id} hideHeader>
                  <div className="flex flex-col gap-3.5">
                    <div className="flex items-start justify-between gap-2 pb-3 border-b border-borderSubtle">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-control bg-primary/15 text-primary border border-primary/25 font-number font-black text-xs flex items-center justify-center shrink-0">
                          #{slotNumber}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-base font-black text-foreground truncate">
                            {device.device_name}
                          </h3>
                          <span
                            dir="ltr"
                            className="inline-block font-mono text-xs font-bold text-muted-foreground mt-0.5"
                          >
                            {device.ip_address}
                          </span>
                        </div>
                      </div>

                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-badge border text-xs font-black shrink-0',
                          device.is_active
                            ? 'bg-success/15 text-success border-success/25'
                            : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                        )}
                      >
                        <span
                          className={cn(
                            'w-1.5 h-1.5 rounded-full',
                            device.is_active ? 'bg-success' : 'bg-muted-foreground'
                          )}
                        />
                        <span>{device.is_active ? 'مفعّل' : 'معطّل'}</span>
                      </span>
                    </div>

                    <div className="p-3.5 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border border-borderSubtle flex flex-col gap-2">
                      <span className="text-xs font-bold text-muted-foreground">
                        الأدوار المصرح بها
                      </span>
                      {device.roles.length > 0 ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {device.roles.map((role) => {
                            const rMeta = getRoleMeta(role.name);
                            return (
                              <button
                                key={role.id}
                                type="button"
                                onClick={() => setSelectedRoleForDrawer(role)}
                                className={cn(
                                  'px-2.5 py-0.5 rounded-badge border text-xs font-black cursor-pointer',
                                  rMeta.badgeCls
                                )}
                              >
                                {rMeta.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-sm font-black text-foreground">جميع الأدوار</span>
                      )}
                    </div>

                    {renderActions(device, 'card')}
                  </div>
                </SpatialCard>
              );
            })
          )}
        </div>
      </div>

      {/* Slide-Over Add/Edit Drawer */}
      <LanDeviceFormDrawer
        show={showCreate || editingDevice !== null}
        editingDevice={editingDevice}
        onClose={() => {
          setShowCreate(false);
          setEditingDevice(null);
        }}
        roles={roles}
        lanEnabled={lanEnabled}
        lanMaxDevices={lanMaxDevices}
        activeDevicesCount={activeDevicesCount}
      />

      {/* Quick-View Slide-Over Drawer for Devices by Role */}
      <RoleDevicesDrawer
        role={selectedRoleForDrawer}
        devices={devices}
        allDevices={devices}
        lanEnabled={lanEnabled}
        lanMaxDevices={lanMaxDevices}
        activeDevicesCount={activeDevicesCount}
        togglingId={togglingId}
        onClose={() => setSelectedRoleForDrawer(null)}
        onToggleActive={handleToggleActive}
        onEditDevice={(device) => setEditingDevice(device)}
        onAddDevice={() => setShowCreate(true)}
      />
    </AppShell>
  );
}
