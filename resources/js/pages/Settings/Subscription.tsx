import { FormEvent, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import {
    ArrowRight,
    CheckCircle2,
    Cloud,
    Globe,
    KeyRound,
    Network,
    RefreshCw,
    Send,
    ShieldAlert,
    ShieldCheck,
    Terminal,
} from 'lucide-react';

interface SubscriptionData {
    id: number;
    cloud_subscription_id: number | null;
    cloud_client_id: number | null;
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
    last_trusted_server_at: string | null;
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

interface OnboardingStatusData {
    id: number;
    status: string;
    domain: string | null;
    expiresAt: string | null;
}

interface Props {
    deviceId: string;
    deviceLast4: string;
    apiUrl: string;
    hasPublicKey: boolean;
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

function statusLabel(status: string): { label: string; cls: string } {
    switch (status) {
        case 'active':
            return { label: 'نشط', cls: 'bg-success/15 text-success border-success/30' };
        case 'expired':
            return { label: 'منتهي', cls: 'bg-warning/15 text-warning border-warning/30' };
        case 'suspended':
            return { label: 'موقوف', cls: 'bg-destructive/15 text-destructive border-destructive/30' };
        default:
            return { label: status, cls: 'bg-muted text-muted-foreground border-border' };
    }
}

export default function SubscriptionSettings({
    deviceId,
    deviceLast4,
    apiUrl,
    hasPublicKey,
    subscription,
    recentCommands,
}: Props) {
    const { props } = usePage<{ flash?: { success?: string; error?: string } }>();
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [onboardingStatus, setOnboardingStatus] = useState<OnboardingStatusData | null>(null);
    const [onboardingCheckError, setOnboardingCheckError] = useState<string | null>(null);

    const onboardingForm = useForm({
        phone: subscription?.pending_activation_phone || '',
        client_name: subscription?.pending_activation_client_name || '',
    });

    const confirmForm = useForm({
        pairing_code: '',
    });

    const credentialsForm = useForm({
        domain: subscription?.domain || '',
        activation_code: '',
    });

    const getCsrfToken = () =>
        document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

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

    const handleSubmitOnboarding = (e: FormEvent) => {
        e.preventDefault();
        onboardingForm.post('/settings/subscription/onboarding/submit', {
            preserveScroll: true,
        });
    };

    const handleCheckOnboardingStatus = async () => {
        setBusyAction('check_onboarding');
        setOnboardingCheckError(null);
        try {
            const res = await fetch('/settings/subscription/onboarding/status', {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': getCsrfToken(),
                },
            });
            const json = await res.json();
            if (res.ok && json.ok && json.data) {
                setOnboardingStatus(json.data as OnboardingStatusData);
            } else {
                setOnboardingCheckError(json.message || 'تعذر التحقق من حالة الطلب.');
            }
        } catch {
            setOnboardingCheckError('تعذر الاتصال بالخادم المحلي.');
        } finally {
            setBusyAction(null);
        }
    };

    const handleConfirmOnboarding = (e: FormEvent) => {
        e.preventDefault();
        confirmForm.post('/settings/subscription/onboarding/confirm', {
            preserveScroll: true,
            onSuccess: () => {
                confirmForm.reset();
                setOnboardingStatus(null);
            },
        });
    };

    const handleSaveCredentials = (e: FormEvent) => {
        e.preventDefault();
        credentialsForm.post('/settings/subscription/credentials', {
            preserveScroll: true,
            onSuccess: () => credentialsForm.setData('activation_code', ''),
        });
    };

    const subStatus = statusLabel(subscription?.status || 'suspended');

    return (
        <AppShell pageTitle="الاشتراك السحابي والوصول الخارجي">
            <Head title="الاشتراك السحابي والوصول الخارجي" />

            <div className="flex flex-col gap-5 pb-16 lg:pb-6" dir="rtl">
                <AdminFlashAlert flash={props.flash} />

                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Cloud className="w-6 h-6" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl font-black text-foreground">
                                        الاشتراك السحابي والوصول الخارجي (WAN)
                                    </h1>
                                    {subscription?.has_credentials && (
                                        <span className={`px-2.5 py-0.5 rounded-badge border text-xs font-bold ${subStatus.cls}`}>
                                            {subStatus.label}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    ربط المنظومة بنظام الاشتراكات، مزامنة الباقة الموقّعة رقمياً (Ed25519)، ومراقبة الأوامر عن بُعد
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <Link
                                href="/settings/lan-devices"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                            >
                                <Network className="w-4 h-4" />
                                <span>أجهزة الشبكة المحلية</span>
                            </Link>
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

                {!hasPublicKey && (
                    <div className="rounded-control border border-warning/40 bg-warning/10 p-4 flex items-start gap-3">
                        <ShieldAlert className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                        <div className="text-sm">
                            <p className="font-bold text-foreground">المفتاح العام للسحابة (Ed25519) غير مهيأ</p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                يرجى ضبط <code dir="ltr">SUBSCRIPTION_PUBLIC_KEY</code> أو <code dir="ltr">SUBSCRIPTION_PUBLIC_KEYS</code> في ملف البيئة حتى يتمكن النظام من التحقق من توقيعات السحابة.
                            </p>
                        </div>
                    </div>
                )}

                {/* Identity & Status Summary */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <SpatialCard hideHeader>
                        <p className="text-xs text-muted-foreground">معرّف الجهاز المحلي (HWID)</p>
                        <p dir="ltr" className="font-mono text-sm font-black mt-1 text-end">
                            {deviceId}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            آخر 4 محارف للتحقق: <span dir="ltr" className="font-mono font-bold text-foreground">{deviceLast4}</span>
                        </p>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <p className="text-xs text-muted-foreground">خادم الاشتراكات السحابي</p>
                        <p dir="ltr" className="font-mono text-xs font-bold mt-1 text-end break-all">
                            {apiUrl}
                        </p>
                        <p className="text-xs mt-1 flex items-center gap-1">
                            {hasPublicKey ? (
                                <>
                                    <ShieldCheck className="w-3.5 h-3.5 text-success" />
                                    <span className="text-success font-bold">المفتاح العام مهيأ</span>
                                </>
                            ) : (
                                <>
                                    <ShieldAlert className="w-3.5 h-3.5 text-warning" />
                                    <span className="text-warning font-bold">المفتاح العام مفقود</span>
                                </>
                            )}
                        </p>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <p className="text-xs text-muted-foreground">الوصول الخارجي (WAN)</p>
                        <p className="text-sm font-black mt-1">
                            {subscription?.wan_enabled && subscription?.status === 'active'
                                ? 'مفعّل'
                                : subscription?.status === 'suspended'
                                    ? 'موقوف'
                                    : subscription?.status === 'expired'
                                        ? 'منتهي الصلاحية'
                                        : 'معطّل'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            الدومين: <span dir="ltr" className="font-mono">{subscription?.domain || '—'}</span>
                        </p>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <p className="text-xs text-muted-foreground">الشبكة المحلية (LAN)</p>
                        <p className="text-sm font-black mt-1">
                            {subscription ? (subscription.lan_enabled ? `مفعّلة (حد ${subscription.lan_max_devices} جهاز)` : 'معطّلة') : 'تعمل محلياً (localhost)'}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                            تنتهي الباقة: {formatDateTime(subscription?.expires_at)}
                        </p>
                    </SpatialCard>
                </div>

                {/* Live Subscription Status & Quick Sync Actions */}
                {subscription?.has_credentials && (
                    <SpatialCard hideHeader>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="space-y-1 text-xs sm:text-sm">
                                <p className="font-bold text-foreground">
                                    الاعتماد المحفوظ:{' '}
                                    <span dir="ltr" className="font-mono">{subscription.masked_activation_code}</span>
                                    {' · '}
                                    الربط: <span className="font-bold">{subscription.binding_status}</span>
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    آخر فحص: {formatDateTime(subscription.last_checked_at)}
                                    {' · '}
                                    صالح حتى: {formatDateTime(subscription.valid_until)}
                                    {' · '}
                                    الفحص القادم: {formatDateTime(subscription.next_check_at)}
                                </p>
                                {subscription.last_kill_switch_reason && (
                                    <p className="text-xs font-bold text-destructive">
                                        سبب الإيقاف الفوري (Kill Switch): {subscription.last_kill_switch_reason}
                                    </p>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() => runAction('sync', '/settings/subscription/sync')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync' ? 'animate-spin' : ''}`} />
                                    <span>مزامنة الباقة</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() => runAction('wan', '/settings/subscription/wan-check')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50 disabled:opacity-50"
                                >
                                    <Globe className="w-3.5 h-3.5" />
                                    <span>فحص WAN الآن</span>
                                </button>
                                <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() => runAction('poll', '/settings/subscription/poll-commands')}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50 disabled:opacity-50"
                                >
                                    <Terminal className="w-3.5 h-3.5" />
                                    <span>جلب الأوامر المعلقة</span>
                                </button>
                            </div>
                        </div>
                    </SpatialCard>
                )}

                {/* Onboarding & Manual Credentials */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <SpatialCard hideHeader>
                        <div className="flex items-center gap-2 mb-3">
                            <Send className="w-4 h-4 text-primary" />
                            <h2 className="text-base font-black text-foreground">1. طلب الربط والتفعيل الأولي</h2>
                        </div>
                        <p className="text-xs text-muted-foreground mb-4">
                            للمحلات الجديدة: أرسل طلب ربط إلى منظومة الاشتراكات، ثم استلم رمز الاقتران المؤقت (PAIR) من الإدارة لتأكيد الربط.
                        </p>

                        <form onSubmit={handleSubmitOnboarding} className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold mb-1">رقم هاتف العميل *</label>
                                <input
                                    type="text"
                                    dir="ltr"
                                    required
                                    placeholder="0915555532"
                                    value={onboardingForm.data.phone}
                                    onChange={(e) => onboardingForm.setData('phone', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm text-end"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold mb-1">اسم المحل / العميل (اختياري)</label>
                                <input
                                    type="text"
                                    placeholder="متجر العطور"
                                    value={onboardingForm.data.client_name}
                                    onChange={(e) => onboardingForm.setData('client_name', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={onboardingForm.processing}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>إرسال طلب الربط</span>
                            </button>
                        </form>

                        {subscription?.pending_activation_request_id && (
                            <div className="mt-5 pt-4 border-t border-borderSubtle space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold">
                                        طلب ربط قيد المتابعة #{subscription.pending_activation_request_id}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={busyAction !== null}
                                        onClick={() => void handleCheckOnboardingStatus()}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                                    >
                                        <RefreshCw className={`w-3 h-3 ${busyAction === 'check_onboarding' ? 'animate-spin' : ''}`} />
                                        <span>تحديث الحالة</span>
                                    </button>
                                </div>

                                {onboardingCheckError && (
                                    <p className="text-xs text-destructive font-bold">{onboardingCheckError}</p>
                                )}

                                {onboardingStatus && (
                                    <div className="rounded-control bg-muted/40 border border-borderSubtle p-3 text-xs space-y-1">
                                        <p>
                                            الحالة: <span className="font-bold">{onboardingStatus.status}</span>
                                        </p>
                                        {onboardingStatus.domain && (
                                            <p>
                                                الدومين المخصص: <span dir="ltr" className="font-mono font-bold">{onboardingStatus.domain}</span>
                                            </p>
                                        )}
                                        {onboardingStatus.expiresAt && (
                                            <p>ينتهي الرمز في: {formatDateTime(onboardingStatus.expiresAt)}</p>
                                        )}
                                    </div>
                                )}

                                <form onSubmit={handleConfirmOnboarding} className="space-y-2.5">
                                    <label className="block text-xs font-bold">رمز الاقتران المؤقت (Pairing Code)</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            dir="ltr"
                                            required
                                            placeholder="PAIR-XXXX-XXXX"
                                            value={confirmForm.data.pairing_code}
                                            onChange={(e) => confirmForm.setData('pairing_code', e.target.value)}
                                            className="flex-1 rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm font-mono text-end"
                                        />
                                        <button
                                            type="submit"
                                            disabled={confirmForm.processing}
                                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-success text-white text-xs font-bold disabled:opacity-50"
                                        >
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>تأكيد الربط</span>
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <div className="flex items-center gap-2 mb-3">
                            <KeyRound className="w-4 h-4 text-primary" />
                            <h2 className="text-base font-black text-foreground">2. الربط المباشر / تدوير الاعتمادات</h2>
                        </div>
                        <p className="text-xs text-muted-foreground mb-4">
                            إذا أنشأ المسؤول الاشتراك مسبقاً أو قام بتدوير الدومين أو كود التفعيل، أدخل البيانات هنا لحفظها مشفّرة ومزامنة الباقة فوراً.
                        </p>

                        <form onSubmit={handleSaveCredentials} className="space-y-3">
                            <div>
                                <label className="block text-xs font-bold mb-1">الدومين المخصص (X-Domain) *</label>
                                <input
                                    type="text"
                                    dir="ltr"
                                    required
                                    placeholder="u1.agent.com.ly"
                                    value={credentialsForm.data.domain}
                                    onChange={(e) => credentialsForm.setData('domain', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm font-mono text-end"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold mb-1">كود التفعيل (X-Activation-Code) *</label>
                                <input
                                    type="password"
                                    dir="ltr"
                                    required
                                    placeholder="ACT-..."
                                    value={credentialsForm.data.activation_code}
                                    onChange={(e) => credentialsForm.setData('activation_code', e.target.value)}
                                    className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm font-mono text-end"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={credentialsForm.processing}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                <span>حفظ الاعتماد ومزامنة الباقة</span>
                            </button>
                        </form>
                    </SpatialCard>
                </div>

                {/* Recent Executed Remote Commands */}
                <SpatialCard hideHeader>
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <Terminal className="w-4 h-4 text-primary" />
                            <h2 className="text-base font-black text-foreground">سجل الأوامر عن بُعد المنفّذة محلياً</h2>
                        </div>
                        <span className="text-xs text-muted-foreground">آخر {recentCommands.length} أمر</span>
                    </div>

                    {recentCommands.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-6 text-center">
                            لم يتم استلام أو تنفيذ أي أوامر عن بُعد حتى الآن.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-xs text-right border-collapse">
                                <thead>
                                    <tr className="border-b border-borderSubtle text-muted-foreground">
                                        <th className="py-2 px-2">المعرّف</th>
                                        <th className="py-2 px-2">النوع</th>
                                        <th className="py-2 px-2">الحالة المحلية</th>
                                        <th className="py-2 px-2">تأكيد للسحابة</th>
                                        <th className="py-2 px-2">التفاصيل</th>
                                        <th className="py-2 px-2">وقت التنفيذ</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-borderSubtle">
                                    {recentCommands.map((cmd) => (
                                        <tr key={cmd.command_id}>
                                            <td className="py-2 px-2 font-mono font-bold">#{cmd.command_id}</td>
                                            <td className="py-2 px-2 font-mono">{cmd.type}</td>
                                            <td className="py-2 px-2 font-bold">{cmd.local_status}</td>
                                            <td className="py-2 px-2">
                                                {cmd.synced_to_cloud ? (
                                                    <span className="text-success font-bold">تم التأكيد</span>
                                                ) : (
                                                    <span className="text-warning font-bold">بانتظار الإرسال</span>
                                                )}
                                            </td>
                                            <td className="py-2 px-2 text-muted-foreground">
                                                {cmd.result?.message || '—'}
                                            </td>
                                            <td className="py-2 px-2 whitespace-nowrap">
                                                {formatDateTime(cmd.executed_at || cmd.received_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </SpatialCard>
            </div>
        </AppShell>
    );
}
