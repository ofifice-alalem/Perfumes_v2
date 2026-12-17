import { FormEvent, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import { InitialActivationWizard } from './components/InitialActivationWizard';
import {
    ArrowRight,
    CheckCircle2,
    ChevronDown,
    Cloud,
    Globe,
    KeyRound,
    Network,
    RefreshCw,
    ShieldCheck,
    ShoppingCart,
    Terminal,
} from 'lucide-react';

interface SubscriptionData {
    id: number;
    domain: string | null;
    masked_activation_code: string | null;
    has_credentials: boolean;
    binding_status: string;
    status: string;
    lan_enabled: boolean;
    lan_max_devices: number;
    wan_enabled: boolean;
    check_interval_minutes: number;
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
    deviceLast4: string;
    hasPublicKey: boolean;
    justActivated: boolean;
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

function statusMeta(status: string): { label: string; cls: string } {
    switch (status) {
        case 'active':
            return { label: 'نشط', cls: 'bg-success/15 text-success border-success/30' };
        case 'expired':
            return { label: 'منتهي الصلاحية', cls: 'bg-warning/15 text-warning border-warning/30' };
        case 'suspended':
            return { label: 'موقوف مؤقتاً', cls: 'bg-destructive/15 text-destructive border-destructive/30' };
        default:
            return { label: 'غير مفعّل', cls: 'bg-muted text-muted-foreground border-border' };
    }
}

export default function SubscriptionSettings({
    deviceLast4,
    hasPublicKey,
    justActivated,
    subscription,
    recentCommands,
}: Props) {
    const { props } = usePage<{
        flash?: { success?: string; error?: string };
        storeBranding?: { name?: string };
    }>();
    const [busyAction, setBusyAction] = useState<string | null>(null);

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

    return (
        <AppShell pageTitle="الاشتراك السحابي">
            <Head title={isActivated ? 'الاشتراك السحابي' : 'تفعيل الاشتراك السحابي'} />

            <div className="flex flex-col gap-5 pb-16 lg:pb-6" dir="rtl">
                <AdminFlashAlert flash={props.flash} />

                {/* Clean Page Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Cloud className="w-6 h-6" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl font-black text-foreground">
                                        {isActivated ? 'الاشتراك السحابي والوصول الخارجي' : 'تفعيل الاشتراك السحابي'}
                                    </h1>
                                    {isActivated && (
                                        <span className={`px-2.5 py-0.5 rounded-badge border text-xs font-bold ${badge.cls}`}>
                                            {badge.label}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    {isActivated
                                        ? 'متابعة حالة باقتك، الوصول عبر الإنترنت، وأجهزة الشبكة المحلية'
                                        : 'ربط منظومة متجرك بنظام الاشتراكات السحابي بخطوات بسيطة'}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            {isActivated && (
                                <Link
                                    href="/settings/lan-devices"
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                                >
                                    <Network className="w-4 h-4" />
                                    <span>أجهزة الشبكة المحلية</span>
                                </Link>
                            )}
                            <Link
                                href="/settings"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                            >
                                <ArrowRight className="w-4 h-4" />
                                <span>رجوع للإعدادات</span>
                            </Link>
                        </div>
                    </div>
                </SpatialCard>

                {/* Primary View: Either Initial Activation Wizard OR Activated Subscription Overview */}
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
                            <SpatialCard hideHeader>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-control border border-success/40 bg-success/10 p-4">
                                    <div className="flex items-start gap-3">
                                        <CheckCircle2 className="w-6 h-6 text-success shrink-0 mt-0.5" />
                                        <div>
                                            <h2 className="text-base font-black text-foreground">
                                                تم تفعيل اشتراكك السحابي بنجاح!
                                            </h2>
                                            <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                                منظومتك مربوطة ومفعّلة الآن. يمكنك متابعة العمل في نقطة البيع أو إضافة أجهزة الكاشير على الشبكة المحلية.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <Link
                                            href="/invoices/create"
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-black"
                                        >
                                            <ShoppingCart className="w-3.5 h-3.5" />
                                            <span>الانتقال لنقطة البيع</span>
                                        </Link>
                                        <Link
                                            href="/settings/lan-devices"
                                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle bg-background text-xs font-bold"
                                        >
                                            <Network className="w-3.5 h-3.5" />
                                            <span>أجهزة LAN</span>
                                        </Link>
                                    </div>
                                </div>
                            </SpatialCard>
                        )}

                        {/* Customer-Friendly Subscription Overview */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <SpatialCard hideHeader>
                                <p className="text-xs text-muted-foreground">الوصول عبر الإنترنت (WAN)</p>
                                <p className="text-base font-black mt-1 text-foreground">
                                    {subscription?.wan_enabled && subscription?.status === 'active'
                                        ? 'مفعّل ويعمل'
                                        : subscription?.status === 'suspended'
                                            ? 'موقوف مؤقتاً'
                                            : subscription?.status === 'expired'
                                                ? 'منتهي الصلاحية'
                                                : 'غير مفعّل في الباقة'}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    رابط المتجر:{' '}
                                    <span dir="ltr" className="font-mono font-bold text-foreground">
                                        {subscription?.domain || '—'}
                                    </span>
                                </p>
                            </SpatialCard>

                            <SpatialCard hideHeader>
                                <p className="text-xs text-muted-foreground">الشبكة المحلية (LAN)</p>
                                <p className="text-base font-black mt-1 text-foreground">
                                    {subscription?.lan_enabled
                                        ? `مفعّلة — حتى ${subscription.lan_max_devices} جهاز إضافي`
                                        : 'الجهاز الرئيسي فقط'}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    تعمل المبيعات المحلية دائماً دون الحاجة للإنترنت
                                </p>
                            </SpatialCard>

                            <SpatialCard hideHeader>
                                <p className="text-xs text-muted-foreground">تاريخ انتهاء الاشتراك</p>
                                <p className="text-base font-black mt-1 text-foreground">
                                    {subscription?.expires_at ? formatDateTime(subscription.expires_at) : 'غير محدد (محلي)'}
                                </p>
                                <p className="text-xs text-muted-foreground mt-1">
                                    آخر تحديث للباقة: {formatDateTime(subscription?.last_checked_at)}
                                </p>
                            </SpatialCard>
                        </div>

                        {subscription?.last_kill_switch_reason && (
                            <div className="rounded-control border border-destructive/40 bg-destructive/10 p-4 text-xs sm:text-sm font-bold text-destructive">
                                تم إيقاف الوصول الخارجي مؤقتاً من قِبل الإدارة ({subscription.last_kill_switch_reason}). يستمر البيع المحلي داخل المحل بلا توقف.
                            </div>
                        )}

                        <SpatialCard hideHeader>
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="text-xs sm:text-sm">
                                    <p className="font-bold text-foreground">تحديث ومزامنة بيانات الباقة</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        اضغط بعد تجديد الاشتراك أو ترقية الباقة لجلب أحدث الإعدادات فوراً.
                                    </p>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={busyAction !== null}
                                        onClick={() => runAction('sync', '/settings/subscription/sync')}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-black disabled:opacity-50"
                                    >
                                        <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
                                        <span>تحديث بيانات الباقة الآن</span>
                                    </button>
                                    <Link
                                        href="/invoices/create"
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                                    >
                                        <ShoppingCart className="w-3.5 h-3.5" />
                                        <span>نقطة البيع</span>
                                    </Link>
                                </div>
                            </div>
                        </SpatialCard>
                    </>
                )}

                {/* Collapsible Advanced Section for Technical Support Only */}
                <details className="rounded-control border border-borderSubtle bg-card p-4">
                    <summary className="cursor-pointer list-none flex items-center justify-between text-xs font-bold text-muted-foreground hover:text-foreground">
                        <span className="inline-flex items-center gap-2">
                            <KeyRound className="w-4 h-4" />
                            <span>خيارات متقدمة (للدعم الفني فقط)</span>
                        </span>
                        <ChevronDown className="w-4 h-4" />
                    </summary>

                    <div className="mt-4 pt-4 border-t border-borderSubtle space-y-5">
                        <form onSubmit={handleSaveCredentials} className="space-y-3 max-w-lg">
                            <p className="text-xs font-bold text-foreground">
                                الربط اليدوي أو تحديث بيانات الاشتراك الجاهزة
                            </p>
                            <div>
                                <label className="block text-xs font-bold mb-1">النطاق المخصص (Domain)</label>
                                <input
                                    type="text"
                                    dir="ltr"
                                    required
                                    placeholder="u1.agent.com.ly"
                                    value={credentialsForm.data.domain}
                                    onChange={(e) => credentialsForm.setData('domain', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-xs font-mono text-end"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold mb-1">رمز التفعيل الدائم</label>
                                <input
                                    type="password"
                                    dir="ltr"
                                    required
                                    placeholder="ACT-..."
                                    value={credentialsForm.data.activation_code}
                                    onChange={(e) => credentialsForm.setData('activation_code', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-xs font-mono text-end"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={credentialsForm.processing}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>حفظ ومزامنة</span>
                            </button>
                        </form>

                        {isActivated && (
                            <div className="space-y-3 pt-4 border-t border-borderSubtle">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={busyAction !== null}
                                        onClick={() => runAction('wan', '/settings/subscription/wan-check')}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50 disabled:opacity-50"
                                    >
                                        <Globe className="w-3.5 h-3.5" />
                                        <span>فحص الوصول الخارجي</span>
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyAction !== null}
                                        onClick={() => runAction('poll', '/settings/subscription/poll-commands')}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50 disabled:opacity-50"
                                    >
                                        <Terminal className="w-3.5 h-3.5" />
                                        <span>فحص الأوامر المعلقة</span>
                                    </button>
                                </div>

                                {recentCommands.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs text-right border-collapse">
                                            <thead>
                                                <tr className="border-b border-borderSubtle text-muted-foreground">
                                                    <th className="py-1.5 px-2">#</th>
                                                    <th className="py-1.5 px-2">النوع</th>
                                                    <th className="py-1.5 px-2">الحالة</th>
                                                    <th className="py-1.5 px-2">المزامنة</th>
                                                    <th className="py-1.5 px-2">الوقت</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-borderSubtle">
                                                {recentCommands.map((cmd) => (
                                                    <tr key={cmd.command_id}>
                                                        <td className="py-1.5 px-2 font-mono">#{cmd.command_id}</td>
                                                        <td className="py-1.5 px-2 font-mono">{cmd.type}</td>
                                                        <td className="py-1.5 px-2 font-bold">{cmd.local_status}</td>
                                                        <td className="py-1.5 px-2">
                                                            {cmd.synced_to_cloud ? 'مؤكد' : 'معلق'}
                                                        </td>
                                                        <td className="py-1.5 px-2 whitespace-nowrap">
                                                            {formatDateTime(cmd.executed_at || cmd.received_at)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </details>
            </div>
        </AppShell>
    );
}
