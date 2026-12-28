import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Head, router, Link, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { PrinterAlertModal } from '@/components/ui/PrinterAlertModal';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    X,
    ShoppingCart,
    CreditCard,
    ChevronLeft,
    User,
    AlertCircle,
    Clock,
    Pause,
    Trash2,
    ChevronUp,
    Wallet,
    CheckCircle2,
    History,
    RefreshCw,
    Printer,
} from 'lucide-react';
import { ProductSelector } from './components/ProductSelector';
import { Cart } from './components/Cart';
import { PaymentDrawer } from './components/PaymentDrawer';
import { HoldInvoices } from './components/HoldInvoices';
import { RecentInvoicesDrawer } from './components/RecentInvoicesDrawer';
import { PosMobileView } from './components/PosMobileView';
import { PosPageProps, Product } from '@/types/pos';
import { usePosCart } from '@/hooks/usePosCart';
import { fmt, resolveQuantity, resolveLineTotal } from '@/lib/posMath';

export default function InvoicesCreate({
    customers = [],
    products = [],
    sizes = [],
    paymentMethods = [],
    flash: propFlash,
    editInvoice,
    recentInvoices = [],
}: PosPageProps) {
    const pageProps = usePage().props as {
        flash?: PosPageProps['flash'];
        errors?: Record<string, string>;
    };
    const flash = propFlash ?? pageProps.flash;
    const firstServerError = Object.values(pageProps.errors ?? {})[0];
    const [resetKey, setResetKey] = useState(0);
    const triggerResetKey = useCallback(() => setResetKey(k => k + 1), []);

    // ── Cart & POS State (Custom Hook) ──────────────────────────────────────────
    const pos = usePosCart({
        customers,
        paymentMethods,
        editInvoice,
        onResetKey: triggerResetKey,
    });

    const {
        isEditMode,
        activePaymentMethods,
        customerId,
        setCustomerId,
        customerType,
        notes,
        setNotes,
        cart,
        setCart,
        payments,
        setPayments,
        debtPayment,
        setDebtPayment,
        paymentManuallySet,
        setPaymentManuallySet,
        selMethod,
        setSelMethod,
        selAmount,
        setSelAmount,
        holdInvoices,
        setHoldInvoices,
        holdCurrentInvoice,
        restoreHoldInvoice,
        deleteHoldInvoice,
        selectedCustomer,
        isCashCustomer,
        originalDebt,
        total,
        grandTotal,
        totalPaid,
        remaining,
        getCartConsumed,
        getOriginalInvoiceQty,
        handleAddToCart,
        handleSelectPaymentMethod,
        addPayment,
        clearForm,
    } = pos;

    // ── Products List & Dynamic Stock Sync ──────────────────────────────────────
    const [productsList, setProductsList] = useState<Product[]>(products);
    const [productSelectorKey, setProductSelectorKey] = useState(0);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        setProductsList(products);
    }, [products]);

    // Server-Authoritative Delta Stock Sync
    useEffect(() => {
        if (flash?.updated_stocks && typeof flash.updated_stocks === 'object') {
            const delta = flash.updated_stocks as Record<string, string | number>;
            const deltaKeys = Object.keys(delta);
            if (deltaKeys.length > 0) {
                setProductsList(prev =>
                    prev.map(p => {
                        const updatedVal = delta[p.id] ?? delta[String(p.id)];
                        if (updatedVal !== undefined) {
                            return { ...p, stock: String(updatedVal) };
                        }
                        return p;
                    })
                );
                setProductSelectorKey(k => k + 1);
            }
        }
    }, [flash?.updated_stocks]);

    const refreshProductsCatalog = async () => {
        setIsRefreshing(true);
        try {
            const token =
                (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content ||
                (window as any).csrfToken ||
                '';
            const res = await fetch('/invoices/refresh-catalog', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': token,
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
            const data = await res.json();
            if (data.success && Array.isArray(data.products)) {
                setProductsList(data.products);
                setProductSelectorKey(k => k + 1);
                setToastMessage(`تم تحديث قائمة المنتجات والمخزون بنجاح (${data.products.length} منتج متوفر)`);
                setTimeout(() => setToastMessage(null), 4000);
            } else {
                router.reload({ only: ['products'] });
            }
        } catch (e) {
            console.error('Failed to refresh catalog:', e);
            router.reload({ only: ['products'] });
        } finally {
            setIsRefreshing(false);
        }
    };

    // ── Toast Notifications & Thermal Print ─────────────────────────────────────
    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [createdInvId, setCreatedInvId] = useState<number | null>(null);
    const [reprintingToast, setReprintingToast] = useState(false);
    const [printerAlertOpen, setPrinterAlertOpen] = useState(false);

    useEffect(() => {
        if (flash?.success) {
            setToastMessage(flash.success);
            setCreatedInvId(flash.created_invoice_id ?? null);
            const timer = setTimeout(() => {
                setToastMessage(null);
            }, 6000);
            return () => clearTimeout(timer);
        }
    }, [flash?.success, flash?.created_invoice_id]);

    const triggerNodePrint = async (invId: number | string) => {
        if (!invId) return;
        setReprintingToast(true);
        try {
            const res = await fetch('/settings/node-printer/print', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN':
                        (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
                body: JSON.stringify({ invoice_id: invId, multi: true }),
            });
            const resData = await res.json();
            if (!resData.success) {
                setPrinterAlertOpen(true);
            }
        } catch (err) {
            console.error('Node print error:', err);
            setPrinterAlertOpen(true);
        } finally {
            setReprintingToast(false);
        }
    };

    // ── Auto-print Toggle ───────────────────────────────────────────────────────
    const [autoPrintNode, setAutoPrintNodeState] = useState<boolean>(() => {
        try {
            return localStorage.getItem('pos_auto_print_node') !== 'false';
        } catch {
            return true;
        }
    });

    const setAutoPrintNode = (val: boolean) => {
        setAutoPrintNodeState(val);
        try {
            localStorage.setItem('pos_auto_print_node', val ? 'true' : 'false');
        } catch {}
    };

    // ── Modals & Drawers States ─────────────────────────────────────────────────
    const [showPaymentDrawer, setShowPaymentDrawer] = useState(false);
    const [showRecentDrawer, setShowRecentDrawer] = useState(false);
    const [showHoldList, setShowHoldList] = useState(false);
    const [showCreditConfirm, setShowCreditConfirm] = useState(false);
    const [processing, setProcessing] = useState(false);

    // NumberPad Modal
    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

    const openPad = (title: string, initial: string, cb: (v: string) => void, max?: number) => {
        setPadTitle(title);
        setPadInitial(initial);
        setPadMax(max);
        setPadCallback(() => cb);
        setShowPad(true);
    };

    // F10 Shortcut for Payment Drawer
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'F10') {
                e.preventDefault();
                if (!showPaymentDrawer && cart.length > 0) {
                    setShowPaymentDrawer(true);
                }
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showPaymentDrawer, cart.length]);

    // ── Invoice Submission ──────────────────────────────────────────────────────
    const submit = () => {
        if (processing) return;
        if (cart.length === 0 || (isCashCustomer && Math.abs(remaining) > 0.01)) return;
        if (!isCashCustomer && remaining > 0.01) {
            setShowCreditConfirm(true);
            return;
        }
        executeSubmit();
    };

    const executeSubmit = () => {
        if (processing) return;
        setShowCreditConfirm(false);
        setShowPaymentDrawer(false);
        setProcessing(true);

        const payload = {
            customer_id: customerId || null,
            customer_type: customerType,
            notes,
            items: cart.map(i => ({
                product_id: i.product_id,
                size_id: i.size_id && !i.size_id.startsWith('-custom-') ? i.size_id : null,
                sale_type: i.sale_type,
                quantity: i.quantity,
                unit_price: i.unit_price,
                line_total: i.line_total,
            })),
            payments: payments.map(p => ({
                payment_method_id: p.payment_method_id,
                amount: p.amount,
                notes: null,
            })),
            ...(isEditMode
                ? {}
                : {
                      debt_payment: debtPayment
                          ? {
                                payment_method_id: debtPayment.payment_method_id,
                                amount: debtPayment.amount,
                            }
                          : null,
                  }),
            auto_print_node: autoPrintNode,
        };

        const options = {
            preserveScroll: true,
            preserveState: true,
            only: ['flash', 'recentInvoices'],
            onSuccess: () => {
                clearForm();
            },
            onFinish: () => setProcessing(false),
        };

        if (isEditMode) {
            router.put(`/invoices/${editInvoice!.id}`, payload, options);
        } else {
            router.post('/invoices', payload, options);
        }
    };

    // ── Customer Select Options ─────────────────────────────────────────────────
    const customerOptions = useMemo(() => {
        return [
            { label: 'زبون نقدي', badge: 'نقدي' },
            ...customers.filter(c => c.id !== 1).map(c => ({ label: c.name, badge: '' })),
        ];
    }, [customers]);

    const selectedCustomerName = selectedCustomer?.name ?? 'زبون نقدي';

    const pageTitle = isEditMode ? `تعديل فاتورة #${editInvoice!.id}` : 'فاتورة بيع جديدة';

    return (
        <>
            <Head title={pageTitle} />
            <AppShell pageTitle={pageTitle}>
                {/* Compact Floating Spatial Toast */}
                {toastMessage && (
                    <div className="fixed top-5 left-5 z-[99999] animate-in fade-in slide-in-from-left-4 duration-300">
                        <div className="backdrop-blur-2xl bg-card/95 text-foreground px-3.5 py-2.5 rounded-card shadow-2xl border border-success/30 flex items-center gap-3 max-w-md">
                            <div className="w-7 h-7 rounded-full bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/30">
                                <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-black text-xs sm:text-sm text-foreground leading-tight">
                                    {toastMessage}
                                </p>
                            </div>
                            {createdInvId && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                        type="button"
                                        disabled={reprintingToast}
                                        onClick={() => triggerNodePrint(createdInvId)}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' }),
                                            'h-7 px-2.5 text-xs cursor-pointer gap-1'
                                        )}
                                        title="إعادة طباعة نسخة إضافية من الإيصال الحراري"
                                    >
                                        <Printer className="w-3.5 h-3.5" />
                                        <span>{reprintingToast ? 'جاري...' : 'طباعة'}</span>
                                    </button>
                                    <Link
                                        href={`/invoices/${createdInvId}`}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard-xs' }),
                                            'h-7 px-2.5 text-xs'
                                        )}
                                    >
                                        عرض
                                    </Link>
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => setToastMessage(null)}
                                className="w-6 h-6 rounded-full hover:bg-surface-subtle text-muted-foreground hover:text-foreground flex items-center justify-center transition-all shrink-0 cursor-pointer"
                                title="إغلاق"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Desktop Layout */}
                <div className="hidden lg:flex flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 h-[calc(100dvh-95px)] overflow-hidden" dir="rtl">
                    {/* Catalog & Product Selector */}
                    <div className="flex-1 flex flex-col overflow-hidden border-l border-borderSubtle bg-card/40 modern:bg-transparent dark:modern:bg-transparent">
                        {/* Top bar */}
                        <div className="flex items-center justify-between px-3 sm:px-5 py-2 sm:py-3 border-b border-borderSubtle bg-surface-subtle/60 shrink-0">
                            <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                                <Link
                                    href={isEditMode ? `/invoices/${editInvoice!.id}` : '/invoices'}
                                    className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-all font-bold text-xs sm:text-sm shrink-0"
                                >
                                    <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                    <span className="hidden sm:inline">
                                        {isEditMode ? 'عرض الفاتورة' : 'فواتير البيع'}
                                    </span>
                                    <span className="sm:hidden">رجوع</span>
                                </Link>
                                <span className="text-muted-foreground/40 hidden sm:inline">/</span>
                                <span className="font-black text-foreground text-xs sm:text-sm truncate">
                                    {isEditMode ? `تعديل فاتورة #${editInvoice!.id}` : 'فاتورة جديدة'}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={refreshProductsCatalog}
                                    disabled={isRefreshing}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                                        'h-11 modern:h-11 px-3.5 rounded-control gap-2 cursor-pointer'
                                    )}
                                    title="تحديث قائمة المنتجات ومزامنة المخزون اللحظي"
                                >
                                    <RefreshCw
                                        className={`w-4 h-4 text-primary ${
                                            isRefreshing ? 'animate-spin' : ''
                                        }`}
                                    />
                                    <span className="text-xs sm:text-sm font-black hidden md:inline">
                                        تحديث المنتجات
                                    </span>
                                    <span className="font-number text-[10px] sm:text-xs font-black bg-primary/15 text-primary px-2 py-0.5 rounded-badge">
                                        {productsList.length}
                                    </span>
                                </button>

                                {!isEditMode && (
                                    <button
                                        type="button"
                                        onClick={() => setShowHoldList(!showHoldList)}
                                        className="relative h-11 modern:h-11 px-3.5 rounded-control bg-warning/15 hover:bg-warning/25 border border-warning/40 text-warning font-black flex items-center justify-center gap-1.5 transition-all shadow-xs active:scale-95 shrink-0 cursor-pointer"
                                        title="الفواتير المعلقة"
                                    >
                                        <Clock className="w-4 h-4" />
                                        <span className="text-xs sm:text-sm font-black leading-none">معلقة</span>
                                        {holdInvoices.length > 0 && (
                                            <span className="min-w-[20px] h-5 px-1.5 rounded-badge bg-warning text-warning-foreground font-number font-black text-[11px] flex items-center justify-center shadow-xs">
                                                {holdInvoices.length}
                                            </span>
                                        )}
                                    </button>
                                )}
                            </div>
                        </div>

                        {(flash?.error || firstServerError) && (
                            <div className="px-4 pt-3 shrink-0">
                                <AdminFlashAlert
                                    flash={{
                                        ...flash,
                                        error: flash?.error || firstServerError,
                                    }}
                                />
                            </div>
                        )}

                        {/* Product Selector Form */}
                        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-5 py-3 sm:py-4 border-b border-borderSubtle">
                            <ProductSelector
                                key={`desktop-ps-${productSelectorKey}`}
                                products={productsList}
                                sizes={sizes}
                                customerType={customerType}
                                isEditMode={isEditMode}
                                editInvoiceQtyForProduct={getOriginalInvoiceQty}
                                getCartConsumed={getCartConsumed}
                                onAddToCart={handleAddToCart}
                                openPad={openPad}
                                onRefreshCatalog={refreshProductsCatalog}
                                isRefreshing={isRefreshing}
                            />
                        </div>

                        {/* Submit Action Bar */}
                        <div className="px-4 py-3.5 border-t border-borderSubtle bg-surface-subtle/60 shrink-0 flex items-stretch gap-3">
                            <div className="flex flex-col gap-2 shrink-0 w-40">
                                <Link
                                    href={isEditMode ? `/invoices/${editInvoice!.id}` : '/invoices'}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                                        'h-14 modern:h-14 flex-1 w-full cursor-pointer gap-2 rounded-control legacy:rounded-control text-sm font-black'
                                    )}
                                >
                                    <X className="w-4 h-4" />
                                    <span>إلغاء</span>
                                </Link>
                                {!isEditMode && (
                                    <button
                                        type="button"
                                        onClick={clearForm}
                                        disabled={cart.length === 0}
                                        className={cn(
                                            buttonVariants({ variant: 'destructive', size: 'dashboard' }),
                                            'h-14 modern:h-14 flex-1 w-full cursor-pointer gap-2 rounded-control legacy:rounded-control text-sm font-black'
                                        )}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                        <span>مسح السلة</span>
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPaymentDrawer(true)}
                                disabled={cart.length === 0}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                    'flex-1 h-auto modern:h-auto min-h-[120px] flex items-center justify-between px-7 rounded-card legacy:rounded-card text-xl font-black shadow-lg cursor-pointer'
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <Wallet className="w-7 h-7 shrink-0" />
                                    <span>
                                        {isEditMode ? 'تأكيد الفاتورة والسداد' : 'تأكيد الفاتورة والانتقال للدفع'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-number text-xs font-black bg-primary-foreground/20 px-3 py-1.5 rounded-badge">
                                        {cart.length} أصناف
                                    </span>
                                    <span className="font-number text-2xl font-black">
                                        {formatMoney(grandTotal)} {CURRENCY_LABEL}
                                    </span>
                                    <ChevronUp className="w-6 h-6 animate-bounce" />
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Customer Bar & Cart */}
                    <div className="w-full lg:w-[560px] xl:w-[600px] flex flex-col overflow-hidden bg-surface-subtle/50 shrink-0">
                        {/* Customer bar */}
                        <div className="flex flex-col border-b border-borderSubtle bg-card/60 modern:bg-transparent dark:modern:bg-transparent shrink-0">
                            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 px-3 sm:px-4 py-2.5 sm:py-3">
                                <div className="flex items-center gap-2 flex-1 min-w-[160px]">
                                    <div className="w-9 h-9 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <ModernSelect
                                            compact
                                            key={`customer-${resetKey}`}
                                            label=""
                                            options={customerOptions}
                                            defaultValue={
                                                customerId
                                                    ? customers.find(c => c.id === +customerId)?.name ?? 'زبون نقدي'
                                                    : 'زبون نقدي'
                                            }
                                            placeholder="اختر العميل"
                                            onSelect={val => {
                                                const c = customers.find(cust => cust.name === val);
                                                setCustomerId(c && c.id !== 1 ? String(c.id) : '');
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Debt warning */}
                            {customerId && originalDebt > 0 && (
                                <div className="mx-3 sm:mx-4 mb-2.5 px-3 sm:px-4 py-2.5 rounded-control bg-destructive/10 border border-destructive/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3">
                                    <div className="flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
                                        <span className="font-number text-xs sm:text-sm font-black text-destructive">
                                            الدين السابق: {formatMoney(originalDebt)} {CURRENCY_LABEL}
                                        </span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const m = activePaymentMethods[0];
                                            if (!m) return;
                                            setDebtPayment({
                                                payment_method_id: String(m.id),
                                                method_name: m.name,
                                                amount: originalDebt.toFixed(2),
                                            });
                                        }}
                                        className={cn(
                                            buttonVariants({ variant: 'destructive', size: 'dashboard-xs' }),
                                            'w-full sm:w-auto h-8 px-3 rounded-control cursor-pointer gap-1.5'
                                        )}
                                    >
                                        <CreditCard className="w-3.5 h-3.5" />
                                        <span>سداد الدين</span>
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Cart Header */}
                        <div className="flex items-center justify-between px-4 py-3 border-b border-borderSubtle bg-card/40 modern:bg-transparent dark:modern:bg-transparent shrink-0">
                            <div className="flex items-center gap-2">
                                <ShoppingCart className="w-4 h-4 text-primary" />
                                <span className="font-black text-foreground text-sm">عناصر الفاتورة</span>
                                {cart.length > 0 && (
                                    <span className="px-2 py-0.5 rounded-badge font-number text-xs font-black bg-primary/15 text-primary border border-primary/25">
                                        {cart.length}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Cart Items */}
                        <div className="flex-1 min-h-0 overflow-y-auto px-3 sm:px-4 py-2.5 sm:py-3">
                            <Cart
                                cart={cart}
                                products={productsList}
                                sizes={sizes}
                                paymentMethods={activePaymentMethods}
                                payments={payments}
                                paymentManuallySet={paymentManuallySet}
                                setCart={setCart}
                                setPayments={setPayments}
                                openPad={openPad}
                                resolveQuantity={resolveQuantity}
                                resolveLineTotal={resolveLineTotal}
                            />
                        </div>

                        {/* Action Bar: Hold Invoice + Recent Invoices Quick Print */}
                        <div className="px-3 sm:px-4 pb-3 border-t border-borderSubtle bg-card/40 modern:bg-transparent dark:modern:bg-transparent shrink-0 pt-2.5">
                            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                                {!isEditMode && cart.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={holdCurrentInvoice}
                                        className="flex-1 sm:flex-none sm:w-52 flex flex-col items-center justify-center gap-1 rounded-card bg-warning/15 hover:bg-warning/25 border border-warning/40 text-warning font-black transition-all shrink-0 shadow-xs active:scale-[0.98] min-h-[84px] px-4 cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2">
                                            <Pause className="w-5 h-5" />
                                            <span className="text-base font-black">تعليق الفاتورة</span>
                                        </div>
                                        <span className="text-xs opacity-85 font-bold">حفظ مؤقت واسترجاع لاحقاً</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowRecentDrawer(true)}
                                    className="flex-1 flex flex-col items-center justify-center gap-1 rounded-card bg-info/12 hover:bg-info/20 border border-info/35 text-foreground font-black transition-all shadow-xs active:scale-[0.98] min-h-[84px] px-5 group cursor-pointer"
                                >
                                    <div className="flex items-center gap-2">
                                        <History className="w-5 h-5 text-info group-hover:-rotate-12 transition-transform" />
                                        <span className="text-base font-black">آخر 4 فواتير</span>
                                        <span className="px-2 py-0.5 rounded-badge bg-info text-info-foreground font-number text-xs font-black">
                                            {recentInvoices?.length || 0}
                                        </span>
                                    </div>
                                    <span className="text-xs text-muted-foreground font-bold">
                                        عرض الفواتير السابقة وإعادة طباعتها فورياً
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ══ Mobile Layout (Tabs) ══ */}
                <PosMobileView
                    isEditMode={isEditMode}
                    editInvoice={editInvoice}
                    customerId={customerId}
                    setCustomerId={setCustomerId}
                    customerType={customerType}
                    notes={notes}
                    setNotes={setNotes}
                    customers={customers}
                    customerOptions={customerOptions}
                    selectedCustomerName={selectedCustomerName}
                    originalDebt={originalDebt}
                    productsList={productsList}
                    sizes={sizes}
                    activePaymentMethods={activePaymentMethods}
                    cart={cart}
                    setCart={setCart}
                    payments={payments}
                    setPayments={setPayments}
                    debtPayment={debtPayment}
                    setDebtPayment={setDebtPayment}
                    total={total}
                    grandTotal={grandTotal}
                    totalPaid={totalPaid}
                    remaining={remaining}
                    isCashCustomer={isCashCustomer}
                    productSelectorKey={productSelectorKey}
                    resetKey={resetKey}
                    refreshProductsCatalog={refreshProductsCatalog}
                    isRefreshing={isRefreshing}
                    holdInvoices={holdInvoices}
                    showHoldList={showHoldList}
                    setShowHoldList={setShowHoldList}
                    holdCurrentInvoice={holdCurrentInvoice}
                    getOriginalInvoiceQty={getOriginalInvoiceQty}
                    getCartConsumed={getCartConsumed}
                    handleAddToCart={handleAddToCart}
                    openPad={openPad}
                    paymentManuallySet={paymentManuallySet}
                    setPaymentManuallySet={setPaymentManuallySet}
                    selMethod={selMethod}
                    selAmount={selAmount}
                    setSelAmount={setSelAmount}
                    handleSelectPaymentMethod={handleSelectPaymentMethod}
                    addPayment={addPayment}
                    processing={processing}
                    submit={submit}
                    clearForm={clearForm}
                />

                {/* ══ Drawers & Modals ══ */}
                <HoldInvoices
                    showHoldList={showHoldList}
                    setShowHoldList={setShowHoldList}
                    holdInvoices={holdInvoices}
                    setHoldInvoices={setHoldInvoices}
                    restoreHoldInvoice={restoreHoldInvoice}
                    deleteHoldInvoice={deleteHoldInvoice}
                />

                <NumberPadModal
                    isOpen={showPad}
                    title={padTitle}
                    initialValue={padInitial}
                    maxValue={padMax}
                    onClose={() => setShowPad(false)}
                    onConfirm={v => {
                        padCallback?.(v);
                        setShowPad(false);
                    }}
                />

                <ConfirmModal
                    isOpen={showCreditConfirm}
                    title="إتمام العملية بالآجل"
                    description={`يوجد مبلغ متبقي (${fmt(remaining)})، هل أنت متأكد من حفظ المعاملة بالآجل؟`}
                    confirmText="تأكيد وحفظ"
                    onConfirm={executeSubmit}
                    onCancel={() => setShowCreditConfirm(false)}
                />

                <PaymentDrawer
                    showPaymentDrawer={showPaymentDrawer}
                    setShowPaymentDrawer={setShowPaymentDrawer}
                    cart={cart}
                    payments={payments}
                    debtPayment={debtPayment}
                    paymentMethods={activePaymentMethods}
                    customerId={customerId}
                    selectedCustomer={selectedCustomer ?? null}
                    originalDebt={originalDebt}
                    isCashCustomer={isCashCustomer}
                    customerType={customerType}
                    isEditMode={isEditMode}
                    editInvoice={editInvoice}
                    total={total}
                    grandTotal={grandTotal}
                    totalPaid={totalPaid}
                    remaining={remaining}
                    processing={processing}
                    selMethod={selMethod}
                    selAmount={selAmount}
                    autoPrintNode={autoPrintNode}
                    setAutoPrintNode={setAutoPrintNode}
                    setSelMethod={setSelMethod}
                    setSelAmount={setSelAmount}
                    setPayments={setPayments}
                    setDebtPayment={setDebtPayment}
                    setPaymentManuallySet={setPaymentManuallySet}
                    handleSelectPaymentMethod={handleSelectPaymentMethod}
                    addPayment={addPayment}
                    submit={submit}
                    openPad={openPad}
                />

                <RecentInvoicesDrawer
                    isOpen={showRecentDrawer}
                    onClose={() => setShowRecentDrawer(false)}
                    recentInvoices={recentInvoices || []}
                    onPrintNode={triggerNodePrint}
                />

                <PrinterAlertModal
                    isOpen={printerAlertOpen}
                    onClose={() => setPrinterAlertOpen(false)}
                    message="قم بفحص سيرفر الطباعة"
                />
            </AppShell>
        </>
    );
}
