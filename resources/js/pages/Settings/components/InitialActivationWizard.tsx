import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Copy,
    KeyRound,
    Loader2,
    Phone,
    RefreshCw,
    RotateCcw,
    Send,
    ShieldCheck,
    Store,
    WifiOff,
} from 'lucide-react';

export interface ActivationStatusSnapshot {
    id: number;
    status: 'pending' | 'code_issued' | 'completed' | 'expired' | 'rejected';
    domain: string | null;
    expiresAt: string | null;
    clientId?: number | null;
    subscriptionId?: number | null;
}

interface InitialActivationWizardProps {
    deviceLast4: string;
    defaultStoreName?: string;
    pendingRequestId: number | null;
    pendingPhone: string | null;
    pendingClientName: string | null;
    hasPublicKey: boolean;
}

const POLL_INTERVAL_MS = 5000;
const MAX_WAIT_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
const MAX_CONSECUTIVE_POLL_ERRORS = 3;

function formatRemaining(seconds: number): string {
    const safe = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(safe / 60);
    const secs = safe % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function InitialActivationWizard({
    deviceLast4,
    defaultStoreName = '',
    pendingRequestId,
    pendingPhone,
    pendingClientName,
    hasPublicKey,
}: InitialActivationWizardProps) {
    const [copiedCode, setCopiedCode] = useState(false);
    const [statusData, setStatusData] = useState<ActivationStatusSnapshot | null>(null);
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [pollError, setPollError] = useState<string | null>(null);
    const [pollTimedOut, setPollTimedOut] = useState(false);
    const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
    const [terminalFailure, setTerminalFailure] = useState<'expired' | 'rejected' | null>(null);
    const [isResetting, setIsResetting] = useState(false);

    const waitStartedAtRef = useRef<number>(Date.now());
    const consecutiveErrorsRef = useRef<number>(0);

    const requestForm = useForm({
        phone: pendingPhone || '',
        client_name: pendingClientName || defaultStoreName || '',
    });

    const verifyForm = useForm({
        pairing_code: '',
    });

    const getCsrfToken = () =>
        document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '';

    const handleCopyDeviceCode = () => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
            void navigator.clipboard.writeText(deviceLast4);
            setCopiedCode(true);
            window.setTimeout(() => setCopiedCode(false), 2000);
        }
    };

    const checkStatus = useCallback(
        async (isManual = false) => {
            if (!pendingRequestId) return;
            if (isManual) {
                setPollTimedOut(false);
                consecutiveErrorsRef.current = 0;
                waitStartedAtRef.current = Date.now();
            }

            setIsCheckingStatus(true);
            setPollError(null);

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
                    consecutiveErrorsRef.current = 0;
                    const next = json.data as ActivationStatusSnapshot;
                    setStatusData(next);

                    if (next.status === 'expired' || next.status === 'rejected') {
                        setTerminalFailure(next.status);
                    } else if (next.status === 'completed') {
                        // Refresh Inertia props so the page transitions to the activated state
                        router.reload({ only: ['subscription', 'recentCommands', 'justActivated'] });
                    }
                } else {
                    consecutiveErrorsRef.current += 1;
                    setPollError(json.message || 'تعذر التحقق من حالة الطلب حالياً.');
                    if (json.error_code === 'NOT_FOUND' || json.error_code === 'NO_PENDING_REQUEST') {
                        setTerminalFailure('expired');
                    }
                }
            } catch {
                consecutiveErrorsRef.current += 1;
                setPollError('تعذر الاتصال بخادم التفعيل. يستمر عمل المنظومة محلياً بشكل طبيعي.');
            } finally {
                setIsCheckingStatus(false);
            }
        },
        [pendingRequestId]
    );

    // Reset tracking when a new pending request starts or clears
    useEffect(() => {
        if (pendingRequestId) {
            waitStartedAtRef.current = Date.now();
            consecutiveErrorsRef.current = 0;
            setPollTimedOut(false);
            setTerminalFailure(null);
            setPollError(null);
            void checkStatus(false);
        } else {
            setStatusData(null);
            setRemainingSeconds(null);
        }
    }, [pendingRequestId, checkStatus]);

    // Auto-poll while waiting for admin to issue the verification code
    useEffect(() => {
        if (!pendingRequestId || terminalFailure || pollTimedOut) return;
        const currentStatus = statusData?.status ?? 'pending';
        if (currentStatus !== 'pending') return;

        const timer = window.setInterval(() => {
            const elapsed = Date.now() - waitStartedAtRef.current;
            if (elapsed >= MAX_WAIT_TIMEOUT_MS || consecutiveErrorsRef.current >= MAX_CONSECUTIVE_POLL_ERRORS) {
                setPollTimedOut(true);
                return;
            }
            void checkStatus(false);
        }, POLL_INTERVAL_MS);

        return () => window.clearInterval(timer);
    }, [pendingRequestId, statusData?.status, terminalFailure, pollTimedOut, checkStatus]);

    // Live countdown for temporary verification code expiration
    useEffect(() => {
        if (statusData?.status !== 'code_issued' || !statusData.expiresAt) {
            setRemainingSeconds(null);
            return;
        }

        const updateCountdown = () => {
            const diffSec = Math.floor((new Date(statusData.expiresAt!).getTime() - Date.now()) / 1000);
            if (diffSec <= 0) {
                setRemainingSeconds(0);
                setTerminalFailure('expired');
            } else {
                setRemainingSeconds(diffSec);
            }
        };

        updateCountdown();
        const interval = window.setInterval(updateCountdown, 1000);
        return () => window.clearInterval(interval);
    }, [statusData?.status, statusData?.expiresAt]);

    const handleSubmitRequest = (e: FormEvent) => {
        e.preventDefault();
        setTerminalFailure(null);
        setPollError(null);
        requestForm.post('/settings/subscription/onboarding/submit', {
            preserveScroll: true,
        });
    };

    const handleConfirmCode = (e: FormEvent) => {
        e.preventDefault();
        const cleaned = verifyForm.data.pairing_code.trim().toUpperCase();
        if (!cleaned) return;
        verifyForm.setData('pairing_code', cleaned);
        verifyForm.post('/settings/subscription/onboarding/confirm', {
            preserveScroll: true,
            onSuccess: () => {
                verifyForm.reset();
            },
        });
    };

    const handleResetAndRetry = () => {
        setIsResetting(true);
        setTerminalFailure(null);
        setStatusData(null);
        setPollError(null);
        setPollTimedOut(false);
        verifyForm.reset();

        if (!pendingRequestId) {
            setIsResetting(false);
            return;
        }

        router.post(
            '/settings/subscription/onboarding/reset',
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsResetting(false),
            }
        );
    };

    const activeStep: 1 | 2 | 3 = !pendingRequestId || terminalFailure
        ? 1
        : statusData?.status === 'code_issued'
            ? 3
            : 2;

    return (
        <div className="space-y-5" dir="rtl">
            {/* Simple 3-Step Visual Progress Bar */}
            <SpatialCard hideHeader>
                <div className="grid grid-cols-3 gap-3">
                    {[
                        { num: 1, title: '1. طلب التفعيل', desc: 'إرسال رقم الهاتف واسم المحل' },
                        { num: 2, title: '2. مراجعة الطلب', desc: 'إصدار رمز التحقق من الدعم' },
                        { num: 3, title: '3. تأكيد الرمز', desc: 'إدخال الرمز وتفعيل الخدمة' },
                    ].map((step) => {
                        const isDone = activeStep > step.num;
                        const isCurrent = activeStep === step.num;
                        return (
                            <div
                                key={step.num}
                                className={`rounded-control border p-3 transition-colors ${
                                    isCurrent
                                        ? 'border-primary bg-primary/10'
                                        : isDone
                                            ? 'border-success/40 bg-success/10'
                                            : 'border-borderSubtle bg-muted/20 opacity-70'
                                }`}
                            >
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                                            isDone
                                                ? 'bg-success text-white'
                                                : isCurrent
                                                    ? 'bg-primary text-primary-foreground'
                                                    : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        {isDone ? '✓' : step.num}
                                    </span>
                                    <span className="text-xs sm:text-sm font-black text-foreground">
                                        {step.title}
                                    </span>
                                </div>
                                <p className="text-[11px] text-muted-foreground mt-1 pr-8 hidden sm:block">
                                    {step.desc}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </SpatialCard>

            {!hasPublicKey && (
                <div className="rounded-control border border-warning/40 bg-warning/10 p-4 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                    <div className="text-xs sm:text-sm">
                        <p className="font-bold text-foreground">تنبيه قبل التفعيل</p>
                        <p className="text-muted-foreground mt-0.5">
                            إعداد مفتاح التحقق الأمني غير مكتمل على هذا الجهاز. يرجى التواصل مع الدعم الفني لإكماله قبل متابعة التفعيل.
                        </p>
                    </div>
                </div>
            )}

            {/* Terminal Expired / Rejected Failure State with Clean Retry */}
            {terminalFailure ? (
                <SpatialCard hideHeader>
                    <div className="max-w-lg mx-auto py-4 text-center space-y-4">
                        <div className="w-14 h-14 rounded-full bg-destructive/15 text-destructive flex items-center justify-center mx-auto">
                            <AlertTriangle className="w-7 h-7" />
                        </div>
                        <div>
                            <h2 className="text-lg font-black text-foreground">
                                {terminalFailure === 'rejected'
                                    ? 'تم رفض طلب التفعيل'
                                    : 'انتهت صلاحية رمز التحقق المؤقت'}
                            </h2>
                            <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                                {terminalFailure === 'rejected'
                                    ? 'لم تتم الموافقة على طلب التفعيل السابق. يرجى التواصل مع الشركة أو إرسال طلب جديد ببيانات صحيحة.'
                                    : 'انتهت المهلة المحددة لإدخال رمز التحقق المؤقت. يمكنك إرسال طلب تفعيل جديد الآن بسهولة.'}
                            </p>
                        </div>
                        <button
                            type="button"
                            disabled={isResetting}
                            onClick={handleResetAndRetry}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-control bg-primary text-primary-foreground text-sm font-black disabled:opacity-50"
                        >
                            <RotateCcw className="w-4 h-4" />
                            <span>إرسال طلب تفعيل جديد</span>
                        </button>
                    </div>
                </SpatialCard>
            ) : !pendingRequestId ? (
                /* STEP 1: Initiate New Customer Activation Request */
                <SpatialCard hideHeader>
                    <div className="max-w-xl mx-auto space-y-5">
                        <div className="text-center space-y-1.5">
                            <div className="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto">
                                <ShieldCheck className="w-7 h-7" />
                            </div>
                            <h2 className="text-xl font-black text-foreground">
                                تفعيل الاشتراك السحابي لأول مرة
                            </h2>
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                أدخل رقم هاتفك واسم متجرك لإرسال طلب تفعيل الخدمة. يستمر عمل نقاط البيع محلياً دون أي انقطاع.
                            </p>
                        </div>

                        {/* Device Verification Suffix Card (for out-of-band phone verification) */}
                        <div className="rounded-control border border-primary/25 bg-primary/5 p-3.5 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="text-xs font-bold text-foreground">رمز التحقق الخاص بجهازك (آخر 4 خانات)</p>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                    قد يطلبه منك فريق الدعم هاتفياً للتأكد من هوية جهازك
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span
                                    dir="ltr"
                                    className="px-3 py-1.5 rounded-control bg-background border border-borderSubtle font-mono text-base font-black tracking-widest text-foreground"
                                >
                                    {deviceLast4}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleCopyDeviceCode}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-control border border-borderSubtle bg-background text-xs font-bold hover:bg-muted/50"
                                    title="نسخ الرمز"
                                >
                                    {copiedCode ? (
                                        <>
                                            <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                                            <span className="text-success">تم النسخ</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="w-3.5 h-3.5" />
                                            <span>نسخ</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <form onSubmit={handleSubmitRequest} className="space-y-4">
                            <div>
                                <label htmlFor="activation-phone" className="block text-xs font-black mb-1.5">
                                    رقم الهاتف للتواصل *
                                </label>
                                <div className="relative">
                                    <Phone className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        id="activation-phone"
                                        type="tel"
                                        dir="ltr"
                                        required
                                        placeholder="0915555532"
                                        value={requestForm.data.phone}
                                        onChange={(e) => requestForm.setData('phone', e.target.value)}
                                        className="w-full rounded-control border border-borderSubtle bg-background pr-10 pl-3 py-2.5 text-sm font-bold text-end focus:border-primary outline-none"
                                    />
                                </div>
                                {requestForm.errors.phone && (
                                    <p className="text-xs text-destructive font-bold mt-1">{requestForm.errors.phone}</p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="activation-store-name" className="block text-xs font-black mb-1.5">
                                    اسم المتجر / المحل (اختياري)
                                </label>
                                <div className="relative">
                                    <Store className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                    <input
                                        id="activation-store-name"
                                        type="text"
                                        placeholder="مثال: عطور السحابة"
                                        value={requestForm.data.client_name}
                                        onChange={(e) => requestForm.setData('client_name', e.target.value)}
                                        className="w-full rounded-control border border-borderSubtle bg-background pr-10 pl-3 py-2.5 text-sm font-bold focus:border-primary outline-none"
                                    />
                                </div>
                                {requestForm.errors.client_name && (
                                    <p className="text-xs text-destructive font-bold mt-1">
                                        {requestForm.errors.client_name}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={requestForm.processing || !requestForm.data.phone.trim()}
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-control bg-primary text-primary-foreground text-sm font-black hover:bg-primary/90 disabled:opacity-50 transition-colors"
                            >
                                {requestForm.processing ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>جاري إرسال طلب التفعيل...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="w-4 h-4" />
                                        <span>إرسال طلب التفعيل</span>
                                    </>
                                )}
                            </button>
                        </form>
                    </div>
                </SpatialCard>
            ) : statusData?.status === 'code_issued' ? (
                /* STEP 3: Verification Code Issued — User Enters Out-of-Band Pairing Code */
                <SpatialCard hideHeader>
                    <div className="max-w-xl mx-auto space-y-5">
                        <div className="text-center space-y-1.5">
                            <div className="w-14 h-14 rounded-full bg-success/15 text-success flex items-center justify-center mx-auto">
                                <KeyRound className="w-7 h-7" />
                            </div>
                            <h2 className="text-xl font-black text-foreground">
                                تمت الموافقة — أدخل رمز التحقق المؤقت
                            </h2>
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                قام فريق الدعم بإصدار رمز التحقق المؤقت لطلبك رقم <strong>#{pendingRequestId}</strong>.
                                تواصل مع الدعم الفني لاستلام الرمز ثم أدخله أدناه لإكمال التفعيل.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {statusData.domain && (
                                <div className="rounded-control border border-borderSubtle bg-muted/30 p-3 text-center">
                                    <p className="text-[11px] text-muted-foreground">رابط متجرك المخصص</p>
                                    <p dir="ltr" className="font-mono text-sm font-black text-foreground mt-0.5 break-all">
                                        {statusData.domain}
                                    </p>
                                </div>
                            )}

                            <div className="rounded-control border border-warning/30 bg-warning/10 p-3 text-center">
                                <p className="text-[11px] text-muted-foreground flex items-center justify-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-warning" />
                                    <span>الوقت المتبقي لصلاحية الرمز</span>
                                </p>
                                <p dir="ltr" className="font-mono text-lg font-black text-foreground mt-0.5">
                                    {remainingSeconds !== null ? formatRemaining(remainingSeconds) : '—'}
                                </p>
                            </div>
                        </div>

                        <form onSubmit={handleConfirmCode} className="space-y-4">
                            <div>
                                <label htmlFor="pairing-code-input" className="block text-xs font-black mb-1.5 text-center">
                                    أدخل رمز التحقق المؤقت المستلَم من الدعم
                                </label>
                                <input
                                    id="pairing-code-input"
                                    type="text"
                                    dir="ltr"
                                    required
                                    autoFocus
                                    placeholder="PAIR-XXXX-XXXX"
                                    value={verifyForm.data.pairing_code}
                                    onChange={(e) =>
                                        verifyForm.setData('pairing_code', e.target.value.toUpperCase())
                                    }
                                    className="w-full h-14 rounded-control border-2 border-primary/40 bg-background px-4 font-mono text-lg font-black tracking-widest text-center uppercase focus:border-primary outline-none"
                                />
                                {verifyForm.errors.pairing_code && (
                                    <p className="text-xs text-destructive font-bold mt-1 text-center">
                                        {verifyForm.errors.pairing_code}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={verifyForm.processing || !verifyForm.data.pairing_code.trim()}
                                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-control bg-success text-white text-sm font-black hover:bg-success/90 disabled:opacity-50 transition-colors"
                            >
                                {verifyForm.processing ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>جاري التحقق وتفعيل الاشتراك...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>تأكيد وتفعيل الاشتراك</span>
                                    </>
                                )}
                            </button>
                        </form>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-borderSubtle text-xs">
                            <button
                                type="button"
                                disabled={isCheckingStatus}
                                onClick={() => void checkStatus(true)}
                                className="inline-flex items-center gap-1.5 font-bold text-muted-foreground hover:text-foreground"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                                <span>تحديث حالة الطلب</span>
                            </button>
                            <button
                                type="button"
                                disabled={isResetting}
                                onClick={handleResetAndRetry}
                                className="inline-flex items-center gap-1.5 font-bold text-destructive hover:underline"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>إلغاء وإرسال طلب جديد</span>
                            </button>
                        </div>
                    </div>
                </SpatialCard>
            ) : (
                /* STEP 2: Waiting for Admin Approval & Verification Code Issuance */
                <SpatialCard hideHeader>
                    <div className="max-w-xl mx-auto space-y-5 text-center">
                        <div className="w-14 h-14 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto">
                            {pollTimedOut ? (
                                <Clock className="w-7 h-7 text-warning" />
                            ) : (
                                <Loader2 className="w-7 h-7 animate-spin" />
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <h2 className="text-xl font-black text-foreground">
                                {pollTimedOut
                                    ? 'استغرق انتظار الموافقة وقتاً أطول من المعتاد'
                                    : 'تم إرسال طلبك — بانتظار موافقة فريق الدعم'}
                            </h2>
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                                {pollTimedOut
                                    ? 'توقف التحديث التلقائي مؤقتاً. يمكنك إعادة التحقق من حالة الطلب الآن أو التواصل مع الدعم الفني.'
                                    : 'يتم التحقق تلقائياً من حالة طلبك كل بضع ثوانٍ. بمجرد موافقة الدعم وإصدار رمز التحقق، ستظهر لك خانة إدخال الرمز فوراً.'}
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-3 text-center">
                            <div className="rounded-control border border-borderSubtle bg-muted/30 p-3">
                                <p className="text-[11px] text-muted-foreground">رقم الطلب</p>
                                <p dir="ltr" className="font-mono text-base font-black text-foreground mt-0.5">
                                    #{pendingRequestId}
                                </p>
                            </div>
                            <div className="rounded-control border border-primary/25 bg-primary/5 p-3">
                                <p className="text-[11px] text-muted-foreground">رمز تأكيد الجهاز (آخر 4 خانات)</p>
                                <p dir="ltr" className="font-mono text-base font-black text-primary mt-0.5">
                                    {deviceLast4}
                                </p>
                            </div>
                        </div>

                        {pollError && (
                            <div className="rounded-control border border-warning/40 bg-warning/10 p-3 text-xs font-bold text-foreground flex items-center justify-center gap-2">
                                <WifiOff className="w-4 h-4 text-warning shrink-0" />
                                <span>{pollError}</span>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                            <button
                                type="button"
                                disabled={isCheckingStatus}
                                onClick={() => void checkStatus(true)}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-control bg-primary text-primary-foreground text-xs font-black disabled:opacity-50"
                            >
                                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                                <span>{isCheckingStatus ? 'جاري التحقق...' : 'تحديث الحالة الآن'}</span>
                            </button>

                            <button
                                type="button"
                                disabled={isResetting}
                                onClick={handleResetAndRetry}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50 disabled:opacity-50"
                            >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>إلغاء وإرسال طلب جديد</span>
                            </button>
                        </div>
                    </div>
                </SpatialCard>
            )}
        </div>
    );
}
