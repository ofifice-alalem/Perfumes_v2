import { FormEvent, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { InitialActivationWizard } from './components/InitialActivationWizard';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Mail,
  Network,
  Package,
  Phone,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  Terminal,
  User,
} from 'lucide-react';

interface ClientProfile {
  id: number | null;
  name: string | null;
  phone: string | null;
  email: string | null;
  status: string | null;
}

interface LanStats {
  active: number;
  total: number;
}

interface SubscriptionData {
  id: number;
  cloud_subscription_id?: number | null;
  package_name?: string | null;
  domain: string | null;
  masked_activation_code: string | null;
  activation_code?: string | null;
  has_credentials: boolean;
  binding_status: string;
  status: string;
  lan_enabled: boolean;
  lan_max_devices: number;
  wan_enabled: boolean;
  check_interval_minutes: number;
  ai_assistant_enabled?: boolean;
  ai_assistant_expires_at?: string | null;
  starts_at: string | null;
  expires_at: string | null;
  valid_until: string | null;
  next_check_at: string | null;
  last_checked_at: string | null;
  last_wan_denial_reason: string | null;
  last_kill_switch_reason: string | null;
  pending_activation_request_id: number | null;
  pending_activation_phone: string | null;
  pending_activation_client_name: string | null;
}

interface ExecutedCommandItem {
  command_id: number;
  type: string;
  local_status: string;
  delivered_ack_sent: boolean;
  synced_to_cloud: boolean;
  result: { success?: boolean; message?: string; errorCode?: string } | null;
  received_at: string | null;
  executed_at: string | null;
}

interface Props {
  deviceId?: string;
  deviceLast4: string;
  hasPublicKey: boolean;
  justActivated: boolean;
  clientProfile?: ClientProfile;
  lanStats?: LanStats;
  subscription: SubscriptionData | null;
  recentCommands: ExecutedCommandItem[];
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString('ar-LY', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString('ar-LY', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function computeRemainingInfo(
  startsAt: string | null | undefined,
  expiresAt: string | null | undefined
): { daysLeft: number | null; elapsedPct: number | null } {
  if (!expiresAt) return { daysLeft: null, elapsedPct: null };
  const end = new Date(expiresAt).getTime();
  if (Number.isNaN(end)) return { daysLeft: null, elapsedPct: null };
  const now = Date.now();
  const daysLeft = Math.ceil((end - now) / 86_400_000);

  let elapsedPct: number | null = null;
  if (startsAt) {
    const start = new Date(startsAt).getTime();
    if (!Number.isNaN(start) && end > start) {
      const remainingRatio = Math.max(0, Math.min(1, (end - now) / (end - start)));
      elapsedPct = Math.round(remainingRatio * 100);
    }
  }

  return { daysLeft, elapsedPct };
}

function statusMeta(status: string): {
  label: string;
  heroLabel: string;
  badgeCls: string;
  dotCls: string;
} {
  switch (status) {
    case 'active':
      return {
        label: 'نشط',
        heroLabel: 'الاشتراك نشط ومفعّل',
        badgeCls: 'bg-success/15 text-success border-success/30',
        dotCls: 'bg-success',
      };
    case 'expired':
      return {
        label: 'منتهي الصلاحية',
        heroLabel: 'الاشتراك منتهي الصلاحية',
        badgeCls: 'bg-warning/15 text-warning border-warning/30',
        dotCls: 'bg-warning',
      };
    case 'suspended':
      return {
        label: 'موقوف مؤقتاً',
        heroLabel: 'الوصول الخارجي موقوف مؤقتاً',
        badgeCls: 'bg-destructive/15 text-destructive border-destructive/30',
        dotCls: 'bg-destructive',
      };
    default:
      return {
        label: 'غير مفعّل',
        heroLabel: 'بانتظار تفعيل الاشتراك',
        badgeCls: 'bg-surface-subtle text-muted-foreground border-borderSubtle',
        dotCls: 'bg-muted-foreground',
      };
  }
}

export default function SubscriptionSettings({
  deviceId,
  deviceLast4,
  hasPublicKey,
  justActivated,
  clientProfile,
  lanStats,
  subscription,
  recentCommands,
}: Props) {
  const { props } = usePage<{
    flash?: { success?: string; error?: string };
    storeBranding?: { name?: string };
  }>();
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showActivationCode, setShowActivationCode] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const handleCopy = (field: string, value?: string | null) => {
    if (!value) return;
    void navigator.clipboard?.writeText(value).then(() => {
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
    });
  };

  const credentialsForm = useForm({
    domain: subscription?.domain || '',
    activation_code: '',
  });

  const runAction = (actionKey: string, url: string) => {
    setBusyAction(actionKey);
    router.post(
      url,
      {},
      {
        preserveScroll: true,
        onFinish: () => setBusyAction(null),
      }
    );
  };

  const handleSaveCredentials = (e: FormEvent) => {
    e.preventDefault();
    credentialsForm.post('/settings/subscription/credentials', {
      preserveScroll: true,
      onSuccess: () => credentialsForm.setData('activation_code', ''),
    });
  };

  const isActivated = Boolean(subscription?.has_credentials);
  const badge = statusMeta(subscription?.status || 'inactive');
  const { daysLeft, elapsedPct } = computeRemainingInfo(
    subscription?.starts_at,
    subscription?.expires_at
  );

  const wanOperational = Boolean(subscription?.wan_enabled && subscription?.status === 'active');
  const lanActiveCount = lanStats?.active ?? 0;
  const lanMaxCount = subscription?.lan_max_devices ?? 0;
  const lanUsagePct =
    lanMaxCount > 0 ? Math.min(100, Math.round((lanActiveCount / lanMaxCount) * 100)) : 0;

  const displayClientName =
    clientProfile?.name || props.storeBranding?.name || 'غير مسجّل بعد';
  const displayClientPhone = clientProfile?.phone || null;
  const displayClientEmail = clientProfile?.email || null;
  const clientActive = clientProfile?.status !== 'suspended';

  return (
    <AppShell pageTitle="الاشتراك السحابي">
      <Head title={isActivated ? 'الاشتراك السحابي' : 'تفعيل الاشتراك السحابي'} />

      <div className="flex flex-col gap-5 modern:gap-4 pb-16 lg:pb-6" dir="rtl">
        <AdminFlashAlert flash={props.flash} />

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
                <Cloud className="w-6 h-6 modern:w-5 modern:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                    {isActivated ? 'إدارة الاشتراك السحابي' : 'تفعيل الاشتراك السحابي'}
                  </h1>
                  {isActivated && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-badge border text-xs font-black',
                        badge.badgeCls
                      )}
                    >
                      <span className={cn('w-1.5 h-1.5 rounded-full', badge.dotCls)} />
                      {badge.label}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                  {isActivated
                    ? 'بيانات العميل، حالة الباقة، الوصول الخارجي عبر الإنترنت، وسعة الشبكة المحلية'
                    : 'ربط منظومة متجرك بنظام الاشتراكات السحابي بخطوات بسيطة'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isActivated && (
                <>
                  <Link
                    href="/settings/lan-devices"
                    className={cn(
                      buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                      'cursor-pointer whitespace-nowrap'
                    )}
                  >
                    <Network className="w-4 h-4" />
                    <span>أجهزة الشبكة المحلية</span>
                  </Link>

                  <Link
                    href="/invoices/create"
                    className={cn(
                      buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                      'cursor-pointer whitespace-nowrap'
                    )}
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>نقطة البيع</span>
                  </Link>

                  <button
                    type="button"
                    disabled={busyAction !== null}
                    onClick={() => runAction('sync', '/settings/subscription/sync')}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                      'cursor-pointer whitespace-nowrap disabled:opacity-50'
                    )}
                  >
                    <RefreshCw className={cn('w-4 h-4', busyAction === 'sync' && 'animate-spin')} />
                    <span>{busyAction === 'sync' ? 'جاري التحديث...' : 'تحديث الباقة الآن'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </SpatialCard>

        {/* Primary View: Initial Activation Wizard OR Executive Subscription Overview */}
        {!isActivated ? (
          <InitialActivationWizard
            deviceLast4={deviceLast4}
            defaultStoreName={props.storeBranding?.name || ''}
            pendingRequestId={subscription?.pending_activation_request_id ?? null}
            pendingPhone={subscription?.pending_activation_phone ?? null}
            pendingClientName={subscription?.pending_activation_client_name ?? null}
            hasPublicKey={hasPublicKey}
          />
        ) : (
          <>
            {justActivated && (
              <SpatialCard hideHeader className="border-success/40 bg-success/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-6 h-6 text-success shrink-0 mt-0.5" />
                    <div>
                      <h2 className="text-base font-black text-foreground">
                        تم تفعيل اشتراكك السحابي بنجاح!
                      </h2>
                      <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5">
                        منظومتك مربوطة ومفعّلة الآن. يمكنك متابعة العمل في نقطة البيع أو إضافة أجهزة
                        الكاشير على الشبكة المحلية.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href="/invoices/create"
                      className={cn(
                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                        'cursor-pointer whitespace-nowrap'
                      )}
                    >
                      <ShoppingCart className="w-4 h-4" />
                      <span>الانتقال لنقطة البيع</span>
                    </Link>
                    <Link
                      href="/settings/lan-devices"
                      className={cn(
                        buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                        'cursor-pointer whitespace-nowrap'
                      )}
                    >
                      <Network className="w-4 h-4" />
                      <span>أجهزة LAN</span>
                    </Link>
                  </div>
                </div>
              </SpatialCard>
            )}

            {subscription?.last_kill_switch_reason && (
              <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-sm modern:text-xs shadow-sm flex items-center gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  تم إيقاف الوصول الخارجي مؤقتاً من قِبل الإدارة (
                  {subscription.last_kill_switch_reason}). يستمر البيع المحلي داخل المحل بلا توقف.
                </span>
              </div>
            )}

            {/* Executive 12-Column Top Section — matching Reports/Sales.tsx (7 + 5) */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
              {/* 7 Columns: Core Subscription & Package Summary */}
              <SpatialCard
                hideHeader
                className="xl:col-span-7 flex flex-col justify-between relative overflow-hidden"
              >
                <div className="flex flex-col justify-between h-full text-start">
                  {/* Top Header Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                    <div className="flex items-center gap-2">
                      <span className={cn('w-2.5 h-2.5 rounded-badge shrink-0', badge.dotCls)} />
                      <h2 className="text-sm font-black text-foreground">ملخص الاشتراك والباقة</h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {subscription?.package_name && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary bg-primary/10 border border-primary/25 px-2.5 py-1 rounded-badge">
                          <Package className="w-3.5 h-3.5" />
                          <span>{subscription.package_name}</span>
                        </span>
                      )}
                      {(subscription?.starts_at || subscription?.expires_at) && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge font-number">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>
                            {formatDateOnly(subscription?.starts_at)} —{' '}
                            {subscription?.expires_at
                              ? formatDateOnly(subscription.expires_at)
                              : 'مفتوح'}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Hero Status & Domain Block */}
                  <div className="mb-6">
                    <p className="text-xs font-bold text-muted-foreground mb-1">
                      الحالة الحالية والنطاق المربوط
                    </p>
                    <div className="flex items-baseline justify-between gap-3 flex-wrap">
                      <span className="text-2xl sm:text-3xl font-black text-foreground tracking-tight">
                        {badge.heroLabel}
                      </span>
                      {subscription?.domain && (
                        <span
                          dir="ltr"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-control legacy:bg-black/[0.04] dark:legacy:bg-white/[0.06] modern:bg-surface-subtle border border-borderSubtle font-mono font-black text-sm text-primary"
                        >
                          <Globe className="w-3.5 h-3.5 shrink-0" />
                          <span>{subscription.domain}</span>
                        </span>
                      )}
                    </div>

                    {daysLeft !== null && (
                      <div className="mt-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold">
                          <span className="text-muted-foreground">
                            {daysLeft > 0
                              ? `المتبقي حتى التجديد: ${daysLeft} يوم`
                              : 'انتهت مدة صلاحية الاشتراك'}
                          </span>
                          {elapsedPct !== null && (
                            <span className="font-number font-black text-foreground">
                              {elapsedPct}% متبقٍ
                            </span>
                          )}
                        </div>
                        {elapsedPct !== null && (
                          <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                            <div
                              className={cn(
                                'h-full legacy:rounded-full modern:rounded-badge transition-all duration-500',
                                daysLeft <= 0
                                  ? 'bg-destructive'
                                  : daysLeft <= 7
                                    ? 'bg-warning'
                                    : 'bg-success'
                              )}
                              style={{ width: `${Math.min(100, Math.max(4, elapsedPct))}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 2-Column Highlighted Accent Cards: WAN vs LAN (matching Sales Paid vs Due) */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                    <div
                      className={cn(
                        'p-4 rounded-control border-2 shadow-sm',
                        wanOperational
                          ? 'bg-success/[0.04] dark:bg-success/[0.06] border-success/60 dark:border-success/70'
                          : subscription?.status === 'suspended' || subscription?.status === 'expired'
                            ? 'bg-destructive/[0.04] dark:bg-destructive/[0.06] border-destructive/60 dark:border-destructive/70'
                            : 'bg-warning/[0.04] dark:bg-warning/[0.06] border-warning/60 dark:border-warning/70'
                      )}
                    >
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <span
                          className={cn(
                            'text-sm font-black',
                            wanOperational
                              ? 'text-success'
                              : subscription?.status === 'suspended' ||
                                  subscription?.status === 'expired'
                                ? 'text-destructive'
                                : 'text-warning'
                          )}
                        >
                          الوصول عبر الإنترنت (WAN)
                        </span>
                        <span
                          className={cn(
                            'text-xs font-black px-3 py-0.5 rounded-badge shadow-sm',
                            wanOperational
                              ? 'bg-success text-success-foreground'
                              : subscription?.status === 'suspended' ||
                                  subscription?.status === 'expired'
                                ? 'bg-destructive text-destructive-foreground'
                                : 'bg-warning text-warning-foreground'
                          )}
                        >
                          {wanOperational
                            ? 'مفعّل'
                            : subscription?.status === 'suspended'
                              ? 'موقوف'
                              : subscription?.status === 'expired'
                                ? 'منتهي'
                                : 'غير مشمول'}
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-foreground">
                        {wanOperational ? 'يعمل بشكل طبيعي' : 'محجوب حالياً'}
                      </div>
                      <p className="text-xs font-bold text-muted-foreground mt-1 font-number">
                        دورية التحقق: كل {subscription?.check_interval_minutes ?? 60} دقيقة
                      </p>
                    </div>

                    <div
                      className={cn(
                        'p-4 rounded-control border-2 shadow-sm',
                        subscription?.lan_enabled
                          ? 'bg-primary/[0.04] dark:bg-primary/[0.06] border-primary/60 dark:border-primary/70'
                          : 'bg-warning/[0.04] dark:bg-warning/[0.06] border-warning/60 dark:border-warning/70'
                      )}
                    >
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <span
                          className={cn(
                            'text-sm font-black',
                            subscription?.lan_enabled ? 'text-primary' : 'text-warning'
                          )}
                        >
                          الشبكة المحلية (LAN)
                        </span>
                        <span
                          className={cn(
                            'text-xs font-black px-3 py-0.5 rounded-badge font-number shadow-sm',
                            subscription?.lan_enabled
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-warning text-warning-foreground'
                          )}
                        >
                          {subscription?.lan_enabled
                            ? `${lanActiveCount} / ${lanMaxCount} (${lanUsagePct}%)`
                            : 'معطّلة'}
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-foreground">
                        {subscription?.lan_enabled
                          ? `حتى ${lanMaxCount} جهاز إضافي`
                          : 'الجهاز الرئيسي فقط'}
                      </div>
                      <p className="text-xs font-bold text-muted-foreground mt-1">
                        تعمل 100% أوفلاين دون الحاجة للإنترنت
                      </p>
                    </div>
                  </div>

                  {/* AI Assistant Subscription Status */}
                  <div
                    className={cn(
                      'p-4 rounded-control border-2 shadow-sm mb-5',
                      subscription?.ai_assistant_enabled && subscription?.status === 'active'
                        ? 'bg-primary/[0.04] dark:bg-primary/[0.06] border-primary/60 dark:border-primary/70'
                        : 'bg-muted/30 border-borderSubtle'
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-sm font-black text-foreground">
                        المساعد الذكي (AI Assistant)
                      </span>
                      <span
                        className={cn(
                          'text-xs font-black px-3 py-0.5 rounded-badge font-number shadow-sm',
                          subscription?.ai_assistant_enabled && subscription?.status === 'active'
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-warning text-warning-foreground'
                        )}
                      >
                        {subscription?.ai_assistant_enabled && subscription?.status === 'active'
                          ? 'مفعّل'
                          : 'غير مفعّل'}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-muted-foreground font-number">
                      {subscription?.ai_assistant_expires_at
                        ? `تاريخ انتهاء اشتراك المساعد: ${formatDateOnly(subscription.ai_assistant_expires_at)}`
                        : 'لا يوجد تاريخ صلاحية محدد للمساعد الذكي'}
                    </p>
                  </div>

                  {/* Bottom 3-Column Quick Insights Strip */}
                  <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                    <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                      <span className="text-xs font-bold text-muted-foreground block mb-1">
                        بداية الاشتراك
                      </span>
                      <span className="text-sm sm:text-base font-black text-foreground font-number">
                        {formatDateOnly(subscription?.starts_at)}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                      <span className="text-xs font-bold text-muted-foreground block mb-1">
                        تاريخ الانتهاء
                      </span>
                      <span className="text-sm sm:text-base font-black text-foreground font-number">
                        {subscription?.expires_at ? formatDateOnly(subscription.expires_at) : 'محلي'}
                      </span>
                    </div>
                    <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                      <span className="text-xs font-bold text-muted-foreground block mb-1">
                        آخر مزامنة
                      </span>
                      <span className="text-xs sm:text-sm font-black text-foreground font-number">
                        {formatDateTime(subscription?.last_checked_at)}
                      </span>
                    </div>
                  </div>
                </div>
              </SpatialCard>

              {/* 5 Columns: Registered Client Profile Card — matching Sales Payment Methods card */}
              <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
                <div className="flex flex-col justify-between h-full text-start gap-4">
                  <div className="flex-1 flex flex-col">
                    <div className="flex items-center justify-between mb-4 gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <h2 className="text-base font-black text-foreground truncate">
                          بيانات العميل المسجّل
                        </h2>
                      </div>
                      <span
                        className={cn(
                          'text-xs font-extrabold px-2.5 py-1 rounded-badge border shrink-0',
                          clientActive
                            ? 'bg-success/15 text-success border-success/25'
                            : 'bg-destructive/15 text-destructive border-destructive/25'
                        )}
                      >
                        {clientActive ? 'حساب نشط' : 'حساب موقوف'}
                      </span>
                    </div>

                    <div className="flex-1 flex flex-col justify-evenly gap-3">
                      {/* Client Name */}
                      <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-control bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-muted-foreground block">
                              اسم العميل / المتجر
                            </span>
                            <span className="font-black text-sm text-foreground truncate block">
                              {displayClientName}
                            </span>
                          </div>
                        </div>
                        {clientProfile?.id && (
                          <span className="px-2 py-0.5 rounded-badge bg-surface-subtle border border-borderSubtle font-number font-black text-xs text-muted-foreground shrink-0">
                            #{clientProfile.id}
                          </span>
                        )}
                      </div>

                      {/* Phone */}
                      <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-control bg-success/10 text-success flex items-center justify-center shrink-0">
                            <Phone className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-muted-foreground block">
                              رقم الهاتف
                            </span>
                            <span
                              dir="ltr"
                              className="font-number font-black text-sm text-foreground block text-end"
                            >
                              {displayClientPhone || 'غير مسجّل'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Email */}
                      <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-control bg-info/10 text-info flex items-center justify-center shrink-0">
                            <Mail className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-muted-foreground block">
                              البريد الإلكتروني
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-xs sm:text-sm text-foreground truncate block text-end"
                            >
                              {displayClientEmail || 'غير مسجّل'}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Security Binding Info */}
                      <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-control bg-warning/10 text-warning flex items-center justify-center shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-muted-foreground block">
                              رمز التفعيل ومعرّف الجهاز
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-xs text-foreground block text-end break-all"
                            >
                              {deviceId || `...${deviceLast4}`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopy('device', deviceId)}
                          title="نسخ معرّف الجهاز"
                          className="shrink-0 w-7 h-7 rounded-control border border-borderSubtle bg-surface-subtle hover:bg-primary/10 hover:text-primary flex items-center justify-center transition-colors"
                        >
                          {copiedField === 'device' ? (
                            <Check className="w-3.5 h-3.5 text-success" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      {/* Activation Code (Reveal + Copy) */}
                      <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-control bg-warning/10 text-warning flex items-center justify-center shrink-0">
                            <KeyRound className="w-4 h-4" />
                          </span>
                          <div className="min-w-0">
                            <span className="text-[11px] font-bold text-muted-foreground block">
                              رمز التفعيل
                            </span>
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-xs text-foreground block text-end break-all"
                            >
                              {showActivationCode
                                ? subscription?.activation_code || 'غير متوفر'
                                : subscription?.masked_activation_code || '••••••••'}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setShowActivationCode((v) => !v)}
                            title={showActivationCode ? 'إخفاء رمز التفعيل' : 'إظهار رمز التفعيل'}
                            className="w-7 h-7 rounded-control border border-borderSubtle bg-surface-subtle hover:bg-primary/10 hover:text-primary flex items-center justify-center transition-colors"
                          >
                            {showActivationCode ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopy('code', subscription?.activation_code)}
                            title="نسخ رمز التفعيل"
                            disabled={!subscription?.activation_code}
                            className="w-7 h-7 rounded-control border border-borderSubtle bg-surface-subtle hover:bg-primary/10 hover:text-primary flex items-center justify-center transition-colors disabled:opacity-40"
                          >
                            {copiedField === 'code' ? (
                              <Check className="w-3.5 h-3.5 text-success" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Footer Strip */}
                  <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between text-xs sm:text-sm font-bold text-muted-foreground">
                    <span>حالة الربط الأمني</span>
                    <span className="inline-flex items-center gap-1.5 font-black text-foreground">
                      <ShieldCheck className="w-4 h-4 text-success" />
                      <span>
                        {subscription?.binding_status === 'bound'
                          ? 'مربوط وموثّق'
                          : 'بانتظار الربط'}
                      </span>
                      {subscription?.cloud_subscription_id && (
                        <span className="font-number text-xs text-muted-foreground">
                          (#{subscription.cloud_subscription_id})
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </SpatialCard>
            </div>
          </>
        )}

        {/* Collapsible Advanced Section for Technical Support Only */}
        <SpatialCard hideHeader>
          <details>
            <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-black text-muted-foreground hover:text-foreground">
              <span className="inline-flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center">
                  <KeyRound className="w-4 h-4" />
                </span>
                <span>خيارات متقدمة وسجل الأوامر (للدعم الفني فقط)</span>
              </span>
              <ChevronDown className="w-4 h-4" />
            </summary>

            <div className="mt-5 pt-5 border-t border-borderSubtle space-y-6">
              <form onSubmit={handleSaveCredentials} className="space-y-4 max-w-xl">
                <p className="text-sm font-black text-foreground">
                  الربط اليدوي أو تحديث بيانات الاشتراك الجاهزة
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-black text-foreground">
                      النطاق المخصص (Domain)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      required
                      placeholder="u1.jree.com.ly"
                      value={credentialsForm.data.domain}
                      onChange={(e) => credentialsForm.setData('domain', e.target.value)}
                      className="spatial-input h-11 rounded-control px-3.5 text-sm font-mono font-bold text-end"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-black text-foreground">
                      رمز التفعيل الدائم
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      required
                      placeholder="ACT-..."
                      value={credentialsForm.data.activation_code}
                      onChange={(e) => credentialsForm.setData('activation_code', e.target.value)}
                      className="spatial-input h-11 rounded-control px-3.5 text-sm font-mono font-bold text-end"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={credentialsForm.processing}
                  className={cn(
                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-sm' }),
                    'cursor-pointer disabled:opacity-50'
                  )}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>حفظ ومزامنة</span>
                </button>
              </form>

              {isActivated && (
                <div className="space-y-4 pt-5 border-t border-borderSubtle">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => runAction('wan', '/settings/subscription/wan-check')}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                        'cursor-pointer disabled:opacity-50'
                      )}
                    >
                      <Globe className="w-4 h-4" />
                      <span>فحص الوصول الخارجي</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => runAction('poll', '/settings/subscription/poll-commands')}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                        'cursor-pointer disabled:opacity-50'
                      )}
                    >
                      <Terminal className="w-4 h-4" />
                      <span>فحص الأوامر المعلقة</span>
                    </button>
                  </div>

                  {recentCommands.length > 0 && (
                    <div className="rounded-card border border-borderSubtle overflow-hidden">
                      <DashboardDataTable
                        minWidthClass="min-w-full"
                        headerRow={
                          <>
                            <th className="p-3 text-center">#</th>
                            <th className="p-3 text-start">نوع الأمر</th>
                            <th className="p-3 text-center">الحالة المحلية</th>
                            <th className="p-3 text-center">تأكيد السحابة</th>
                            <th className="p-3 text-start">التوقيت</th>
                          </>
                        }
                      >
                        {recentCommands.map((cmd) => (
                          <tr
                            key={cmd.command_id}
                            className="hover:bg-primary/5 transition-colors border-b border-borderSubtle last:border-none"
                          >
                            <td className="p-3 text-center font-mono font-black text-xs text-muted-foreground">
                              #{cmd.command_id}
                            </td>
                            <td className="p-3 font-mono font-bold text-xs text-foreground">
                              {cmd.type}
                            </td>
                            <td className="p-3 text-center">
                              <span
                                className={cn(
                                  'inline-flex items-center px-2.5 py-0.5 rounded-badge border text-xs font-black',
                                  cmd.local_status === 'executed'
                                    ? 'bg-success/15 text-success border-success/25'
                                    : 'bg-warning/15 text-warning border-warning/25'
                                )}
                              >
                                {cmd.local_status}
                              </span>
                            </td>
                            <td className="p-3 text-center text-xs font-bold">
                              {cmd.synced_to_cloud ? (
                                <span className="text-success">مؤكد ✓</span>
                              ) : (
                                <span className="text-warning">معلق</span>
                              )}
                            </td>
                            <td className="p-3 text-xs font-bold text-muted-foreground whitespace-nowrap font-number">
                              {formatDateTime(cmd.executed_at || cmd.received_at)}
                            </td>
                          </tr>
                        ))}
                      </DashboardDataTable>
                    </div>
                  )}
                </div>
              )}
            </div>
          </details>
        </SpatialCard>
      </div>
    </AppShell>
  );
}
