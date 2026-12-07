import React, { useEffect, useRef, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, DraggableOnScreenKeyboard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    Plus,
    Pencil,
    Trash2,
    X,
    Check,
    CreditCard,
    Wallet,
    Banknote,
    ArrowLeftRight,
    Keyboard,
} from 'lucide-react';

interface PaymentMethod {
    id: number;
    name: string;
    is_active: boolean;
    has_related?: boolean;
}

interface Props {
    paymentMethods: PaymentMethod[];
    flash?: { success?: string; error?: string };
}

const emptyForm = { name: '', is_active: true };

function getMethodTheme(name: string) {
    const n = name.toLowerCase();
    if (n.includes('كاش') || n.includes('نقدي') || n.includes('نقد') || n.includes('cash')) {
        return {
            icon: Banknote,
            iconCls: 'bg-success/15 text-success border-success/35',
            cardCls:
                'bg-gradient-to-br from-success/[0.08] via-success/[0.02] to-transparent border-success/45 dark:border-success/50 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
        };
    }
    if (
        n.includes('شبكة') ||
        n.includes('بطاقة') ||
        n.includes('مدى') ||
        n.includes('فيزا') ||
        n.includes('ماستر') ||
        n.includes('card')
    ) {
        return {
            icon: CreditCard,
            iconCls: 'bg-info/15 text-info border-info/35',
            cardCls:
                'bg-gradient-to-br from-info/[0.08] via-info/[0.02] to-transparent border-info/45 dark:border-info/50 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
        };
    }
    if (
        n.includes('تحويل') ||
        n.includes('بنك') ||
        n.includes('حساب') ||
        n.includes('bank') ||
        n.includes('transfer')
    ) {
        return {
            icon: ArrowLeftRight,
            iconCls: 'bg-warning/15 text-warning border-warning/35',
            cardCls:
                'bg-gradient-to-br from-warning/[0.08] via-warning/[0.02] to-transparent border-warning/45 dark:border-warning/50 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
        };
    }
    return {
        icon: Wallet,
        iconCls: 'bg-primary/15 text-primary border-primary/35',
        cardCls:
            'bg-gradient-to-br from-primary/[0.08] via-primary/[0.02] to-transparent border-primary/40 dark:border-primary/45 legacy:bg-white/80 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle',
    };
}

export default function PaymentMethodsIndex({ paymentMethods, flash: propFlash }: Props) {
    const pageProps = usePage().props as { flash?: { success?: string; error?: string } };
    const flash = propFlash ?? pageProps.flash;

    const [showCreate, setShowCreate] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [keyboardTarget, setKeyboardTarget] = useState<'create' | 'edit' | null>(null);
    const editCardRef = useRef<HTMLFormElement | null>(null);

    const createForm = useForm({ ...emptyForm });
    const editForm = useForm({ name: '', is_active: true });

    const [defaultPaymentId, setDefaultPaymentId] = useState<string>('');

    useEffect(() => {
        const syncDefault = () => {
            const saved = localStorage.getItem('defaultPaymentMethodId');
            const activeMethods = paymentMethods.filter((m) => m.is_active);
            if (saved && activeMethods.find((m) => String(m.id) === saved)) {
                setDefaultPaymentId(saved);
            } else if (activeMethods.length > 0) {
                const firstId = String(activeMethods[0].id);
                setDefaultPaymentId(firstId);
                localStorage.setItem('defaultPaymentMethodId', firstId);
                window.dispatchEvent(new Event('defaultPaymentMethodChanged'));
            } else {
                setDefaultPaymentId('');
                localStorage.removeItem('defaultPaymentMethodId');
            }
        };

        syncDefault();
        window.addEventListener('defaultPaymentMethodChanged', syncDefault);
        return () => window.removeEventListener('defaultPaymentMethodChanged', syncDefault);
    }, [paymentMethods]);

    function handleSetDefault(id: number) {
        const idStr = String(id);
        setDefaultPaymentId(idStr);
        localStorage.setItem('defaultPaymentMethodId', idStr);
        window.dispatchEvent(new Event('defaultPaymentMethodChanged'));
    }

    function startEdit(pm: PaymentMethod) {
        setShowCreate(false);
        setEditingId(pm.id);
        editForm.clearErrors();
        editForm.setData({ name: pm.name, is_active: pm.is_active });
        setTimeout(() => {
            editCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
    }

    function submitCreate(e?: React.FormEvent) {
        e?.preventDefault();
        createForm.post('/payment-methods', {
            preserveScroll: true,
            onSuccess: () => {
                createForm.reset();
                setShowCreate(false);
                setShowKeyboard(false);
            },
        });
    }

    function submitEdit(id: number, e?: React.FormEvent) {
        e?.preventDefault();
        editForm.put(`/payment-methods/${id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setEditingId(null);
                setShowKeyboard(false);
            },
        });
    }

    function toggleStatus(pm: PaymentMethod) {
        if (pm.is_active && defaultPaymentId === String(pm.id)) {
            const nextActive = paymentMethods.find((m) => m.id !== pm.id && m.is_active);
            if (nextActive) {
                localStorage.setItem('defaultPaymentMethodId', String(nextActive.id));
            } else {
                localStorage.removeItem('defaultPaymentMethodId');
            }
            window.dispatchEvent(new Event('defaultPaymentMethodChanged'));
        }
        router.put(
            `/payment-methods/${pm.id}`,
            {
                name: pm.name,
                is_active: !pm.is_active,
            },
            { preserveScroll: true }
        );
    }

    return (
        <AppShell pageTitle="وسائل الدفع">
            <Head title="وسائل الدفع" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                {/* Top Action Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-14 h-14 modern:w-10 modern:h-10 rounded-control bg-primary/15 border legacy:border-2 border-primary/30 text-primary flex items-center justify-center shrink-0 shadow-sm modern:shadow-none">
                                <CreditCard className="w-7 h-7 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                        وسائل الدفع
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(paymentMethods.length)} وسيلة
                                    </span>
                                </div>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    إضافة وتعديل وسائل الدفع وتحديد الوسيلة الافتراضية لنقاط البيع
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setShowCreate(!showCreate);
                                if (editingId) setEditingId(null);
                                createForm.clearErrors();
                            }}
                            className={cn(
                                buttonVariants({
                                    variant: showCreate ? 'dashboard-secondary' : 'dashboard-primary',
                                    size: 'dashboard',
                                }),
                                'cursor-pointer whitespace-nowrap gap-2 shrink-0 self-start sm:self-center'
                            )}
                        >
                            {showCreate ? (
                                <>
                                    <X className="w-4 h-4 shrink-0" />
                                    <span>إغلاق النموذج</span>
                                </>
                            ) : (
                                <>
                                    <Plus className="w-4 h-4 shrink-0" />
                                    <span>إضافة وسيلة دفع جديدة</span>
                                </>
                            )}
                        </button>
                    </div>
                </SpatialCard>

                {/* Create Form Section */}
                {showCreate && (
                    <SpatialCard hideHeader>
                        <form onSubmit={submitCreate} className="flex flex-col gap-5">
                            <div className="flex items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                                <div className="flex items-center gap-2.5">
                                    <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                        <Plus className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-black text-foreground">
                                            إضافة وسيلة دفع جديدة
                                        </h2>
                                        <p className="text-xs font-semibold text-muted-foreground">
                                            أدخل اسم الوسيلة وحدد ما إذا كانت مفعلة في شاشة المبيعات
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setKeyboardTarget('create');
                                        setShowKeyboard(!showKeyboard || keyboardTarget !== 'create');
                                    }}
                                    className={cn(
                                        buttonVariants({
                                            variant:
                                                showKeyboard && keyboardTarget === 'create'
                                                    ? 'dashboard-primary'
                                                    : 'dashboard-warning',
                                            size: 'dashboard-xs',
                                        }),
                                        'cursor-pointer gap-1.5 shrink-0'
                                    )}
                                >
                                    <Keyboard className="w-4 h-4" />
                                    <span>لوحة المفاتيح</span>
                                </button>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                                <div className="lg:col-span-2 flex flex-col gap-1.5">
                                    <label className="text-sm font-bold text-foreground">
                                        اسم وسيلة الدفع
                                    </label>
                                    <input
                                        type="text"
                                        value={createForm.data.name}
                                        onChange={(e) => createForm.setData('name', e.target.value)}
                                        placeholder="مثال: نقدي / بطاقة / تحويل بنكي"
                                        className="spatial-input h-12 rounded-control px-4 text-base font-black w-full"
                                    />
                                    {createForm.errors.name && (
                                        <p className="text-xs text-destructive font-black mt-0.5">
                                            {createForm.errors.name}
                                        </p>
                                    )}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label className="text-sm font-bold text-foreground">
                                        حالة الوسيلة
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            createForm.setData('is_active', !createForm.data.is_active)
                                        }
                                        className={cn(
                                            'h-12 px-4 rounded-control border legacy:border-2 flex items-center justify-between font-black text-sm transition-all cursor-pointer',
                                            createForm.data.is_active
                                                ? 'bg-success/15 text-success border-success/40'
                                                : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                                        )}
                                    >
                                        <span>
                                            {createForm.data.is_active
                                                ? 'نشطة (متاحة)'
                                                : 'موقوفة'}
                                        </span>
                                        {createForm.data.is_active && (
                                            <Check className="w-4 h-4 shrink-0" />
                                        )}
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 pt-2 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                <button
                                    type="submit"
                                    disabled={createForm.processing}
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-primary',
                                            size: 'dashboard-sm',
                                        }),
                                        'cursor-pointer gap-2 flex-1 sm:flex-initial sm:min-w-[180px]'
                                    )}
                                >
                                    <Check className="w-4 h-4" />
                                    <span>
                                        {createForm.processing ? 'جاري الحفظ...' : 'حفظ الوسيلة'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowCreate(false);
                                        createForm.reset();
                                        createForm.clearErrors();
                                        setShowKeyboard(false);
                                    }}
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-secondary',
                                            size: 'dashboard-sm',
                                        }),
                                        'cursor-pointer'
                                    )}
                                >
                                    إلغاء
                                </button>
                            </div>
                        </form>
                    </SpatialCard>
                )}

                {/* Existing Payment Methods List */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                            <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                    <CreditCard className="w-4 h-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-black text-foreground">
                                        وسائل الدفع المسجلة
                                    </h2>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        اختر الوسيلة الافتراضية أو قم بتعديلها أو حذف غير المرتبطة بعمليات
                                    </p>
                                </div>
                            </div>
                        </div>

                        {paymentMethods.length === 0 ? (
                            <div className="py-12 text-center flex flex-col items-center gap-2">
                                <CreditCard className="w-10 h-10 text-muted-foreground/50" />
                                <p className="text-base font-black text-foreground">
                                    لا توجد وسائل دفع مسجلة حتى الآن
                                </p>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    اضغط على «إضافة وسيلة دفع جديدة» للبدء
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {paymentMethods.map((method) => {
                                    const theme = getMethodTheme(method.name);
                                    const IconComponent = theme.icon;
                                    const isEditing = editingId === method.id;
                                    const isDefault = defaultPaymentId === String(method.id);

                                    if (isEditing) {
                                        return (
                                            <form
                                                key={method.id}
                                                ref={editCardRef}
                                                onSubmit={(e) => submitEdit(method.id, e)}
                                                className="p-4 sm:p-5 rounded-control bg-surface-subtle legacy:bg-white/85 dark:legacy:bg-white/[0.06] border-2 border-primary shadow-sm flex flex-col justify-between gap-4"
                                            >
                                                <div className="flex items-center justify-between gap-2 border-b border-borderSubtle pb-3">
                                                    <span className="font-black text-foreground text-base">
                                                        تعديل الوسيلة #{method.id}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setKeyboardTarget('edit');
                                                            setShowKeyboard(
                                                                !showKeyboard ||
                                                                    keyboardTarget !== 'edit'
                                                            );
                                                        }}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant:
                                                                    showKeyboard &&
                                                                    keyboardTarget === 'edit'
                                                                        ? 'dashboard-primary'
                                                                        : 'dashboard-warning',
                                                                size: 'dashboard-xs',
                                                            }),
                                                            'cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <Keyboard className="w-3.5 h-3.5" />
                                                        <span>لوحة</span>
                                                    </button>
                                                </div>

                                                <div className="flex flex-col gap-3">
                                                    <div className="flex flex-col gap-1">
                                                        <label className="text-xs font-bold text-muted-foreground">
                                                            اسم وسيلة الدفع
                                                        </label>
                                                        <input
                                                            type="text"
                                                            value={editForm.data.name}
                                                            onChange={(e) =>
                                                                editForm.setData(
                                                                    'name',
                                                                    e.target.value
                                                                )
                                                            }
                                                            className="spatial-input h-11 rounded-control px-3.5 text-sm font-black w-full"
                                                        />
                                                        {editForm.errors.name && (
                                                            <p className="text-xs text-destructive font-black">
                                                                {editForm.errors.name}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            editForm.setData(
                                                                'is_active',
                                                                !editForm.data.is_active
                                                            )
                                                        }
                                                        className={cn(
                                                            'h-11 px-3.5 rounded-control border legacy:border-2 flex items-center justify-between font-black text-xs transition-all cursor-pointer',
                                                            editForm.data.is_active
                                                                ? 'bg-success/15 text-success border-success/40'
                                                                : 'bg-card text-muted-foreground border-borderSubtle'
                                                        )}
                                                    >
                                                        <span>
                                                            {editForm.data.is_active
                                                                ? 'نشطة (متاحة في نقاط البيع)'
                                                                : 'موقوفة'}
                                                        </span>
                                                        {editForm.data.is_active && (
                                                            <Check className="w-4 h-4 shrink-0" />
                                                        )}
                                                    </button>
                                                </div>

                                                <div className="flex items-center gap-2 pt-2 border-t border-borderSubtle">
                                                    <button
                                                        type="submit"
                                                        disabled={editForm.processing}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-primary',
                                                                size: 'dashboard-xs',
                                                            }),
                                                            'flex-1 cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <Check className="w-4 h-4" />
                                                        <span>
                                                            {editForm.processing
                                                                ? 'جاري الحفظ...'
                                                                : 'حفظ'}
                                                        </span>
                                                    </button>

                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setEditingId(null);
                                                            editForm.clearErrors();
                                                            setShowKeyboard(false);
                                                        }}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-secondary',
                                                                size: 'dashboard-xs',
                                                            }),
                                                            'cursor-pointer'
                                                        )}
                                                    >
                                                        إلغاء
                                                    </button>
                                                </div>
                                            </form>
                                        );
                                    }

                                    return (
                                        <div
                                            key={method.id}
                                            className={cn(
                                                'p-5 sm:p-6 modern:p-4 rounded-control border-2 modern:border transition-all flex flex-col justify-between gap-4 shadow-md modern:shadow-sm hover:shadow-lg modern:hover:shadow-md',
                                                !method.is_active
                                                    ? 'opacity-80 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.03] modern:bg-surface-subtle legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle'
                                                    : theme.cardCls,
                                                isDefault &&
                                                    method.is_active &&
                                                    'ring-2 ring-primary/25 border-primary shadow-lg modern:shadow-sm'
                                            )}
                                        >
                                            {/* Header: Icon + Name + Active Toggle */}
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3.5 min-w-0">
                                                    <div
                                                        className={cn(
                                                            'w-14 h-14 modern:w-11 modern:h-11 rounded-control border legacy:border-2 flex items-center justify-center shrink-0 shadow-sm modern:shadow-none',
                                                            theme.iconCls
                                                        )}
                                                    >
                                                        <IconComponent className="w-6 h-6 modern:w-5 modern:h-5" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="font-black text-foreground text-lg sm:text-xl modern:text-base truncate">
                                                            {method.name}
                                                        </h3>
                                                        <span className="text-xs font-bold text-muted-foreground font-number">
                                                            معرف #{method.id}
                                                        </span>
                                                    </div>
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() => toggleStatus(method)}
                                                    className={cn(
                                                        'px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge border legacy:border-2 text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1.5',
                                                        method.is_active
                                                            ? 'bg-success/15 text-success border-success/40 hover:bg-success/25'
                                                            : 'bg-card text-muted-foreground border-borderSubtle hover:border-foreground/30'
                                                    )}
                                                    title="اضغط لتغيير الحالة"
                                                >
                                                    <span
                                                        className={cn(
                                                            'w-2 h-2 rounded-badge shrink-0',
                                                            method.is_active
                                                                ? 'bg-success'
                                                                : 'bg-muted-foreground'
                                                        )}
                                                    />
                                                    <span>
                                                        {method.is_active ? 'نشطة' : 'موقوفة'}
                                                    </span>
                                                </button>
                                            </div>

                                            {/* Default Selection Row */}
                                            <div>
                                                {isDefault ? (
                                                    <div className="w-full h-11 modern:h-9 px-3.5 rounded-control bg-primary text-primary-foreground text-sm modern:text-xs font-black flex items-center justify-center gap-2 shadow-sm">
                                                        <Check className="w-4 h-4 shrink-0" />
                                                        <span>وسيلة الدفع الافتراضية حالياً</span>
                                                    </div>
                                                ) : method.is_active ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSetDefault(method.id)}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-soft',
                                                                size: 'dashboard-sm',
                                                            }),
                                                            'w-full h-11 modern:h-9 cursor-pointer gap-2 text-sm modern:text-xs'
                                                        )}
                                                    >
                                                        <Wallet className="w-4 h-4 modern:w-3.5 modern:h-3.5 shrink-0" />
                                                        <span>تحديد كوسيلة افتراضية</span>
                                                    </button>
                                                ) : (
                                                    <div className="w-full h-11 modern:h-9 px-3 rounded-control border legacy:border-2 border-dashed border-borderSubtle text-xs font-bold text-muted-foreground flex items-center justify-center">
                                                        غير متاحة للتحديد (موقوفة)
                                                    </div>
                                                )}
                                            </div>

                                            {/* Actions Row */}
                                            <div className="flex items-center gap-2.5 pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(method)}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: 'dashboard-secondary',
                                                            size: 'dashboard-sm',
                                                        }),
                                                        'flex-1 cursor-pointer gap-2'
                                                    )}
                                                >
                                                    <Pencil className="w-4 h-4 shrink-0" />
                                                    <span>تعديل</span>
                                                </button>

                                                <DeleteModal
                                                    onConfirm={() =>
                                                        router.delete(
                                                            `/payment-methods/${method.id}`,
                                                            { preserveScroll: true }
                                                        )
                                                    }
                                                    wrapperClassName="flex-1"
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            className={cn(
                                                                buttonVariants({
                                                                    variant: 'dashboard-destructive',
                                                                    size: 'dashboard-sm',
                                                                }),
                                                                'w-full cursor-pointer gap-2'
                                                            )}
                                                            title={
                                                                method.has_related
                                                                    ? 'وسيلة مرتبطة بسجلات سابقة'
                                                                    : 'حذف الوسيلة'
                                                            }
                                                        >
                                                            <Trash2 className="w-4 h-4 shrink-0" />
                                                            <span>حذف</span>
                                                        </button>
                                                    }
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </SpatialCard>

                {/* Virtual Touch Keyboard Portal */}
                {showKeyboard && (
                    <DraggableOnScreenKeyboard
                        value={
                            keyboardTarget === 'create'
                                ? createForm.data.name
                                : editForm.data.name
                        }
                        onKeyPress={(char) => {
                            if (keyboardTarget === 'create') {
                                createForm.setData('name', createForm.data.name + char);
                            } else if (keyboardTarget === 'edit') {
                                editForm.setData('name', editForm.data.name + char);
                            }
                        }}
                        onBackspace={() => {
                            if (keyboardTarget === 'create') {
                                createForm.setData('name', createForm.data.name.slice(0, -1));
                            } else if (keyboardTarget === 'edit') {
                                editForm.setData('name', editForm.data.name.slice(0, -1));
                            }
                        }}
                        onClear={() => {
                            if (keyboardTarget === 'create') {
                                createForm.setData('name', '');
                            } else if (keyboardTarget === 'edit') {
                                editForm.setData('name', '');
                            }
                        }}
                        onSpace={() => {
                            if (keyboardTarget === 'create') {
                                createForm.setData('name', createForm.data.name + ' ');
                            } else if (keyboardTarget === 'edit') {
                                editForm.setData('name', editForm.data.name + ' ');
                            }
                        }}
                        onClose={() => setShowKeyboard(false)}
                    />
                )}
            </div>
        </AppShell>
    );
}
