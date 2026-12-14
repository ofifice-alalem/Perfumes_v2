import { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    AlertTriangle,
    Check,
    ChevronLeft,
    ChevronUp,
    CreditCard,
    Package,
    Plus,
    ShoppingCart,
    Trash2,
    Truck,
    Wallet,
    X,
} from 'lucide-react';
import { PurchasePaymentDrawer } from './components/PurchasePaymentDrawer';
import {
    toAsciiDigits,
    type CartItem,
    type PaymentEntry,
    type PaymentMethod,
    type Product,
    type Supplier,
} from './createTypes';

interface Props {
    suppliers: Supplier[];
    products: Product[];
    paymentMethods: PaymentMethod[];
    flash?: { success?: string; error?: string };
}

export default function PurchasesCreate({ suppliers, products, paymentMethods, flash: propFlash }: Props) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
        errors?: Record<string, string>;
    };
    const flash = propFlash ?? pageProps.flash;
    const serverErrors = pageProps.errors ?? {};
    const firstServerError = Object.values(serverErrors)[0];

    const [supplierId, setSupplierId] = useState('1');
    const [notes, setNotes] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [payments, setPayments] = useState<PaymentEntry[]>([]);
    const [processing, setProcessing] = useState(false);
    const [showCreditConfirm, setShowCreditConfirm] = useState(false);
    const [showPaymentDrawer, setShowPaymentDrawer] = useState(false);
    const [paymentManuallySet, setPaymentManuallySet] = useState(false);

    // Add product form
    const [selProduct, setSelProduct] = useState('');
    const [selQty, setSelQty] = useState('');
    const [selTotalPrice, setSelTotalPrice] = useState('');
    const [productKey, setProductKey] = useState(0);

    // NumberPad
    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

    // Mobile tabs
    const [activeTab, setActiveTab] = useState<'products' | 'payment' | 'confirm'>('products');

    // Default Payment Method & Drawer inputs
    const [defaultPaymentMethodId, setDefaultPaymentMethodId] = useState<string>('');
    const [selMethod, setSelMethod] = useState('');
    const [selAmount, setSelAmount] = useState('');

    const selectedProduct = products.find((p) => p.id === +selProduct);
    const total = cart.reduce((s, i) => s + i.line_total, 0);
    const totalPaid = payments.reduce((s, p) => s + (+p.amount || 0), 0);
    const remaining = total - totalPaid;
    const unitCostPreview = selQty && selTotalPrice && +selQty > 0 ? +selTotalPrice / +selQty : null;
    const canAdd = Boolean(selectedProduct && selQty && +selQty > 0 && selTotalPrice && +selTotalPrice >= 0);
    const selectedSupplierName =
        supplierId === '1' ? 'مورد نقدي' : (suppliers.find((s) => s.id === +supplierId)?.name ?? '');

    useEffect(() => {
        const loadDefaultPayment = () => {
            const saved = localStorage.getItem('defaultPaymentMethodId');
            if (saved && paymentMethods.find((m) => String(m.id) === saved)) {
                setDefaultPaymentMethodId(saved);
            } else if (paymentMethods.length > 0) {
                setDefaultPaymentMethodId(String(paymentMethods[0].id));
            }
        };

        loadDefaultPayment();
        window.addEventListener('defaultPaymentMethodChanged', loadDefaultPayment);
        return () => window.removeEventListener('defaultPaymentMethodChanged', loadDefaultPayment);
    }, [paymentMethods]);

    useEffect(() => {
        if (!showPaymentDrawer) return;
        const rem = Math.max(0, total - totalPaid);
        if (!selMethod && paymentMethods.length > 0) {
            const defId = defaultPaymentMethodId || String(paymentMethods[0].id);
            setSelMethod(defId);
            setSelAmount(rem > 0 ? rem.toFixed(2) : '');
        } else if (!selAmount && rem > 0) {
            setSelAmount(rem.toFixed(2));
        }
    }, [showPaymentDrawer, total, totalPaid, paymentMethods, defaultPaymentMethodId]);

    // Barcode Scanner Listener (ignores active INPUT / TEXTAREA typing)
    useEffect(() => {
        let buffer = '';
        let lastTime = Date.now();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
                return;
            }

            const now = Date.now();
            if (now - lastTime > 150) {
                buffer = '';
            }
            lastTime = now;

            if (e.key === 'Enter') {
                const cleanBuffer = toAsciiDigits(buffer).toLowerCase();
                if (cleanBuffer.length > 3) {
                    const scanned = products.find((p) => {
                        if (!p.qrcode) return false;
                        const cleanQr = toAsciiDigits(p.qrcode).toLowerCase();
                        return cleanQr === cleanBuffer || cleanBuffer.includes(cleanQr) || cleanQr.includes(cleanBuffer);
                    });
                    if (scanned) {
                        e.preventDefault();
                        e.stopPropagation();
                        setSelProduct(String(scanned.id));
                        setSelQty('1');
                        setSelTotalPrice('');
                        setProductKey((k) => k + 1);
                        setActiveTab('products');
                    }
                }
                buffer = '';
            } else if (e.key.length === 1) {
                buffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [products]);

    function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
        setPadTitle(title);
        setPadInitial(initial);
        setPadCallback(() => cb);
        setPadMax(max);
        setShowPad(true);
    }

    function clearSelectedProduct() {
        setSelProduct('');
        setSelQty('');
        setSelTotalPrice('');
        setProductKey((k) => k + 1);
    }

    function addToCart() {
        if (!selectedProduct || !selQty || !selTotalPrice) return;
        const qty = +selQty;
        const lineTotal = +selTotalPrice;
        if (qty <= 0 || lineTotal < 0) return;
        const unitCost = lineTotal / qty;

        const newCart: CartItem[] = [
            ...cart,
            {
                product_id: selectedProduct.id,
                product_name: selectedProduct.name,
                category_name: selectedProduct.category?.name ?? '—',
                unit: selectedProduct.category?.unit ?? '',
                quantity: String(qty),
                unit_cost: unitCost.toFixed(4),
                line_total: lineTotal,
            },
        ];
        setCart(newCart);

        const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);
        if (!paymentManuallySet) {
            if (payments.length === 0 && paymentMethods.length > 0) {
                const defId = defaultPaymentMethodId || String(paymentMethods[0].id);
                const def = paymentMethods.find((m) => String(m.id) === defId) || paymentMethods[0];
                setPayments([{ payment_method_id: String(def.id), method_name: def.name, amount: newTotal.toFixed(2) }]);
            } else if (payments.length === 1) {
                setPayments((prev) => [{ ...prev[0], amount: newTotal.toFixed(2) }]);
            }
        }

        clearSelectedProduct();
    }

    function removeFromCart(idx: number) {
        const newCart = cart.filter((_, i) => i !== idx);
        setCart(newCart);
        const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);

        if (newTotal <= 0) {
            setPayments([]);
            setPaymentManuallySet(false);
            return;
        }

        if (!paymentManuallySet && payments.length === 1) {
            setPayments((prev) => [{ ...prev[0], amount: newTotal.toFixed(2) }]);
        } else if (totalPaid > newTotal + 0.01 && payments.length === 1) {
            setPayments((prev) => [{ ...prev[0], amount: newTotal.toFixed(2) }]);
        }
    }

    function addPayment() {
        if (!selMethod || !selAmount || +selAmount <= 0) return;
        if (+selAmount > remaining + 0.001) return;
        const method = paymentMethods.find((m) => m.id === +selMethod);
        if (!method) return;

        const clampedAmount = Math.min(+selAmount, Math.max(0, remaining));
        setPayments((prev) => {
            const existing = prev.findIndex((p) => p.payment_method_id === selMethod);
            if (existing !== -1) {
                return prev.map((p, i) =>
                    i === existing ? { ...p, amount: (+p.amount + clampedAmount).toFixed(2) } : p
                );
            }
            return [...prev, { payment_method_id: selMethod, method_name: method.name, amount: clampedAmount.toFixed(2) }];
        });

        setPaymentManuallySet(true);
        setSelMethod('');
        setSelAmount('');
    }

    function removePayment(idx: number) {
        setPayments((prev) => prev.filter((_, i) => i !== idx));
        setPaymentManuallySet(true);
    }

    function handleSelectSupplier(val: string) {
        if (val === 'مورد نقدي') {
            setSupplierId('1');
            return;
        }
        const s = suppliers.find((sup) => sup.name === val);
        setSupplierId(s ? String(s.id) : '1');
    }

    function submit() {
        if (!supplierId || cart.length === 0) return;
        if (supplierId === '1' && remaining > 0.01) return;
        if (supplierId !== '1' && remaining > 0.01) {
            setShowCreditConfirm(true);
            return;
        }
        executeSubmit();
    }

    function executeSubmit() {
        setShowCreditConfirm(false);
        setProcessing(true);
        router.post(
            '/purchases',
            {
                supplier_id: supplierId,
                notes,
                items: cart.map((i) => ({
                    product_id: i.product_id,
                    quantity: i.quantity,
                    line_total: i.line_total,
                })),
                payments: payments.map((p) => ({
                    payment_method_id: p.payment_method_id,
                    amount: p.amount,
                    notes: null,
                })),
            },
            {
                onSuccess: () => {
                    setCart([]);
                    setPayments([]);
                    setNotes('');
                    setPaymentManuallySet(false);
                },
                onFinish: () => setProcessing(false),
            }
        );
    }

    const supplierOptions = [
        { label: 'مورد نقدي', badge: 'نقدي' },
        ...suppliers.map((s) => ({ label: s.name, meta: s.phone })),
    ];

    const productOptions = products.map((p) => ({
        label: p.name,
        badge: p.category?.name ?? '—',
        meta: `مخزون: ${p.stock}`,
        searchKey: p.qrcode ?? undefined,
    }));

    return (
        <>
            <Head title="فاتورة شراء جديدة" />
            <AppShell pageTitle="فاتورة شراء جديدة">
                {/* Desktop Split POS Layout */}
                <div
                    className="hidden lg:flex flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 h-[calc(100dvh-95px)] overflow-hidden"
                    dir="rtl"
                >
                    {/* ══ RIGHT/MAIN PANEL: SUPPLIER + PRODUCT ENTRY + SUBMIT BAR ══ */}
                    <div className="flex-1 flex flex-col overflow-hidden border-l border-borderSubtle bg-card/40">
                        {/* Top Bar */}
                        <div className="flex items-center justify-between px-5 py-3 border-b border-borderSubtle bg-surface-subtle/60 shrink-0">
                            <div className="flex items-center gap-2.5 text-sm">
                                <Link
                                    href="/purchases"
                                    className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors font-bold"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                    <span>المشتريات</span>
                                </Link>
                                <span className="text-muted-foreground/40">/</span>
                                <span className="font-black text-foreground">فاتورة شراء جديدة</span>
                            </div>

                            {firstServerError && (
                                <span className="text-xs font-bold text-destructive-text">{firstServerError}</span>
                            )}
                        </div>

                        {(flash?.success || flash?.error) && (
                            <div className="px-5 pt-3 shrink-0">
                                <AdminFlashAlert flash={flash} />
                            </div>
                        )}

                        {/* Supplier Bar */}
                        <div className="flex items-center gap-3 px-5 py-3 border-b border-borderSubtle bg-surface-subtle/40 shrink-0">
                            <div className="w-9 h-9 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Truck className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <ModernSelect
                                    compact
                                    label=""
                                    placeholder="مورد نقدي"
                                    options={supplierOptions}
                                    defaultValue="مورد نقدي"
                                    onSelect={handleSelectSupplier}
                                />
                            </div>
                        </div>

                        {/* Add Product Form */}
                        <div className="px-5 py-4 flex-1 overflow-y-auto">
                            <div className="flex items-center gap-2 mb-3">
                                <Package className="w-4 h-4 text-primary" />
                                <span className="text-xs font-black text-muted-foreground uppercase tracking-wider">
                                    إضافة منتج للفاتورة
                                </span>
                            </div>

                            <div className="flex items-center gap-2.5 w-full">
                                <div className="flex-1 min-w-0">
                                    <ModernSelect
                                        compact
                                        key={productKey}
                                        label=""
                                        placeholder="اختر المنتج أو امسح الباركود / QR..."
                                        options={productOptions}
                                        defaultValue={selectedProduct?.name ?? ''}
                                        onSelect={(val) => {
                                            const p = products.find((prod) => prod.name === val);
                                            setSelProduct(p ? String(p.id) : '');
                                            setSelQty('1');
                                            setSelTotalPrice('');
                                        }}
                                    />
                                </div>
                                {selectedProduct && (
                                    <button
                                        type="button"
                                        onClick={clearSelectedProduct}
                                        title="إلغاء الاختيار وتفريغ الحقول"
                                        className={cn(
                                            buttonVariants({ variant: 'destructive', size: 'icon' }),
                                            'h-16 w-16 rounded-card shrink-0 cursor-pointer'
                                        )}
                                    >
                                        <X className="w-6 h-6" />
                                    </button>
                                )}
                            </div>

                            {selectedProduct && (
                                <div className="flex flex-col gap-4 w-full pt-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                        <div className="flex flex-col gap-1.5">
                                            <label className="text-xs font-black text-foreground">
                                                الكمية ({selectedProduct.category?.unit ?? 'وحدة'})
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openPad(
                                                        `الكمية (${selectedProduct.category?.unit ?? 'وحدة'})`,
                                                        selQty,
                                                        setSelQty
                                                    )
                                                }
                                                className="spatial-input h-16 rounded-card px-5 font-number text-2xl font-black text-center cursor-pointer hover:border-primary/50 transition-all border-2 active:scale-[0.99] shadow-xs"
                                            >
                                                {selQty || '0'}
                                            </button>
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <label className="text-xs font-black text-foreground">السعر الإجمالي</label>
                                            <button
                                                type="button"
                                                onClick={() => openPad('السعر الإجمالي', selTotalPrice, setSelTotalPrice)}
                                                className="spatial-input h-16 rounded-card px-5 font-number text-2xl font-black text-center cursor-pointer hover:border-primary/50 transition-all border-2 active:scale-[0.99] shadow-xs"
                                            >
                                                {selTotalPrice || '0.00'}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
                                        {unitCostPreview !== null && (
                                            <div className="flex-1 flex items-center justify-between px-5 h-16 rounded-card bg-primary/10 border border-primary/25">
                                                <span className="text-xs font-black text-foreground">سعر الوحدة</span>
                                                <span className="font-number font-black text-primary text-xl">
                                                    {unitCostPreview.toFixed(3)}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </span>
                                            </div>
                                        )}

                                        <div className="flex items-center gap-2.5">
                                            <button
                                                type="button"
                                                onClick={clearSelectedProduct}
                                                className={cn(
                                                    buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                                                    'h-16 modern:h-16 px-6 rounded-card cursor-pointer gap-2 text-base font-black'
                                                )}
                                            >
                                                <X className="w-5 h-5" />
                                                <span>إلغاء</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={addToCart}
                                                disabled={!canAdd}
                                                className={cn(
                                                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                                    'h-16 modern:h-16 min-w-[190px] flex-1 sm:flex-initial px-8 rounded-card cursor-pointer gap-2.5 text-lg font-black'
                                                )}
                                            >
                                                <Plus className="w-6 h-6" />
                                                <span>إضافة للسلة</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Fixed Bottom Submit Bar */}
                        <div className="px-4 py-3.5 border-t border-borderSubtle bg-surface-subtle/60 shrink-0 flex items-stretch gap-3">
                            <div className="flex flex-col gap-2 shrink-0 w-40">
                                <Link
                                    href="/purchases"
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                                        'h-14 modern:h-14 flex-1 w-full cursor-pointer gap-2 rounded-control legacy:rounded-control text-sm font-black'
                                    )}
                                >
                                    <X className="w-4 h-4" />
                                    <span>إلغاء</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCart([]);
                                        setPayments([]);
                                        setPaymentManuallySet(false);
                                    }}
                                    disabled={cart.length === 0}
                                    className={cn(
                                        buttonVariants({ variant: 'destructive', size: 'dashboard' }),
                                        'h-14 modern:h-14 flex-1 w-full cursor-pointer gap-2 rounded-control legacy:rounded-control text-sm font-black'
                                    )}
                                >
                                    <Trash2 className="w-4 h-4" />
                                    <span>مسح السلة</span>
                                </button>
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
                                    <span>تأكيد الشراء والانتقال للدفع</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-number text-xs font-black bg-primary-foreground/20 px-3 py-1.5 rounded-badge">
                                        {cart.length} أصناف
                                    </span>
                                    <span className="font-number text-2xl font-black">
                                        {formatMoney(total)} {CURRENCY_LABEL}
                                    </span>
                                    <ChevronUp className="w-6 h-6 animate-bounce" />
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* ══ LEFT PANEL: CART ITEMS + NOTES ══ */}
                    <div className="w-full lg:w-[560px] xl:w-[600px] flex flex-col overflow-hidden bg-surface-subtle/50 shrink-0">
                        <div className="flex items-center justify-between px-5 py-3.5 border-b border-borderSubtle bg-card/60 shrink-0">
                            <div className="flex items-center gap-2">
                                <ShoppingCart className="w-5 h-5 text-primary" />
                                <span className="font-black text-foreground text-base">عناصر الفاتورة</span>
                                {cart.length > 0 && (
                                    <span className="px-2.5 py-0.5 rounded-badge font-number text-xs font-black bg-primary/15 text-primary border border-primary/25">
                                        {cart.length}
                                    </span>
                                )}
                            </div>
                            <span className="text-xs sm:text-sm font-black text-muted-foreground">{selectedSupplierName}</span>
                        </div>

                        <div className="flex-1 overflow-y-auto px-4 py-4">
                            {cart.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full gap-2.5 text-muted-foreground/60">
                                    <Package className="w-14 h-14" />
                                    <span className="font-black text-base text-foreground/70">السلة فارغة</span>
                                    <span className="text-xs font-bold">اختر منتجاً من اليمين لإضافته للفاتورة</span>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2.5">
                                    <div className="grid grid-cols-[2fr_84px_96px_100px_52px] gap-2 px-3.5 py-2 text-xs font-black text-muted-foreground bg-surface-subtle rounded-control border border-borderSubtle">
                                        <span>المنتج</span>
                                        <span className="text-center">الكمية</span>
                                        <span className="text-center">سعر الوحدة</span>
                                        <span className="text-center">الإجمالي</span>
                                        <span className="text-center">حذف</span>
                                    </div>
                                    {cart.map((item, idx) => (
                                        <div
                                            key={idx}
                                            className="grid grid-cols-[2fr_84px_96px_100px_52px] gap-2 px-3.5 py-3 rounded-card legacy:bg-white/90 dark:legacy:bg-white/[0.05] legacy:border-2 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-card modern:border modern:border-borderSubtle hover:border-primary/40 transition-all shadow-xs items-center"
                                        >
                                            <div className="min-w-0 flex flex-col justify-center">
                                                <span className="font-black text-foreground text-sm truncate">
                                                    {item.product_name}
                                                </span>
                                                <span className="text-xs font-semibold text-muted-foreground mt-0.5 truncate">
                                                    {item.category_name}
                                                </span>
                                            </div>
                                            <div className="h-11 rounded-control bg-surface-subtle border border-borderSubtle font-number font-black text-xs text-foreground flex items-center justify-center">
                                                {item.quantity} {item.unit}
                                            </div>
                                            <div className="h-11 rounded-control bg-surface-subtle border border-borderSubtle font-number font-black text-xs text-foreground flex items-center justify-center">
                                                {item.unit_cost}
                                            </div>
                                            <div className="flex items-center justify-center font-number font-black text-primary text-base">
                                                {formatMoney(item.line_total)}
                                            </div>
                                            <div className="flex items-center justify-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeFromCart(idx)}
                                                    title="حذف المنتج من الفاتورة"
                                                    className={cn(
                                                        buttonVariants({ variant: 'destructive', size: 'icon' }),
                                                        'w-10 h-10 rounded-control cursor-pointer shrink-0'
                                                    )}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="px-4 pb-4 pt-3 border-t border-borderSubtle bg-card/40 shrink-0">
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                rows={2}
                                placeholder="ملاحظات على فاتورة الشراء... (اختياري)"
                                className="w-full spatial-input rounded-control px-3.5 py-2.5 text-sm font-bold resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* ══ MOBILE LAYOUT WITH TABS ══ */}
                <div className="lg:hidden flex flex-col -m-3 md:-m-4 h-[calc(100dvh-80px)] overflow-hidden" dir="rtl">
                    {/* Top Bar & Supplier */}
                    <div className="flex flex-col border-b border-borderSubtle bg-surface-subtle/60 shrink-0">
                        <div className="flex items-center justify-between px-3 py-2 border-b border-borderSubtle">
                            <Link
                                href="/purchases"
                                className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors font-bold text-xs"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" />
                                <span>رجوع</span>
                            </Link>
                            <span className="font-black text-foreground text-xs">فاتورة شراء جديدة</span>
                            <div className="w-8" />
                        </div>

                        {(flash?.success || flash?.error || firstServerError) && (
                            <div className="px-3 pt-2">
                                <AdminFlashAlert
                                    flash={
                                        firstServerError && !flash?.error
                                            ? { ...flash, error: firstServerError }
                                            : flash
                                    }
                                />
                            </div>
                        )}

                        <div className="flex items-center gap-2 px-3 py-2">
                            <div className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Truck className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <ModernSelect
                                    compact
                                    label=""
                                    placeholder="مورد نقدي"
                                    options={supplierOptions}
                                    defaultValue="مورد نقدي"
                                    onSelect={handleSelectSupplier}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tabs Navigation */}
                    <div className="flex border-b border-borderSubtle bg-card shrink-0">
                        {[
                            { id: 'products' as const, label: 'المنتجات', icon: Package, badge: cart.length },
                            { id: 'payment' as const, label: 'الدفع', icon: CreditCard, badge: 0 },
                            { id: 'confirm' as const, label: 'تأكيد', icon: Check, badge: 0 },
                        ].map((t) => {
                            const Icon = t.icon;
                            const isActive = activeTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setActiveTab(t.id)}
                                    className={cn(
                                        'flex-1 flex items-center justify-center gap-1.5 h-12 font-black text-xs sm:text-sm transition-colors relative cursor-pointer',
                                        isActive ? 'text-primary' : 'text-muted-foreground'
                                    )}
                                >
                                    <Icon className="w-4 h-4" />
                                    <span>{t.label}</span>
                                    {t.badge > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-[10px] font-black">
                                            {t.badge}
                                        </span>
                                    )}
                                    {isActive && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                                </button>
                            );
                        })}
                    </div>

                    {/* Mobile Tab Content */}
                    <div className="flex-1 overflow-hidden">
                        {/* Products Tab */}
                        {activeTab === 'products' && (
                            <div className="h-full flex flex-col overflow-hidden">
                                <div className="px-3 py-3 border-b border-borderSubtle shrink-0 overflow-y-auto">
                                    <div className="flex flex-col gap-2.5">
                                        <div>
                                            <label className="text-[11px] font-black text-muted-foreground mb-1 block">
                                                المنتج
                                            </label>
                                            <div className="flex items-center gap-2 w-full">
                                                <div className="flex-1 min-w-0">
                                                    <ModernSelect
                                                        compact
                                                        key={productKey}
                                                        label=""
                                                        placeholder="اختر المنتج أو امسح الباركود / QR..."
                                                        options={productOptions}
                                                        defaultValue={selectedProduct?.name ?? ''}
                                                        onSelect={(val) => {
                                                            const p = products.find((prod) => prod.name === val);
                                                            setSelProduct(p ? String(p.id) : '');
                                                            setSelQty('1');
                                                            setSelTotalPrice('');
                                                        }}
                                                    />
                                                </div>
                                                {selectedProduct && (
                                                    <button
                                                        type="button"
                                                        onClick={clearSelectedProduct}
                                                        className={cn(
                                                            buttonVariants({ variant: 'destructive', size: 'icon' }),
                                                            'h-11 w-11 rounded-control shrink-0 cursor-pointer'
                                                        )}
                                                    >
                                                        <X className="w-4 h-4" />
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {selectedProduct && (
                                            <>
                                                <div className="grid grid-cols-2 gap-2">
                                                    <div>
                                                        <label className="text-[11px] font-black text-muted-foreground mb-1 block">
                                                            الكمية ({selectedProduct.category?.unit ?? 'وحدة'})
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openPad(
                                                                    `الكمية (${selectedProduct.category?.unit ?? 'وحدة'})`,
                                                                    selQty,
                                                                    setSelQty
                                                                )
                                                            }
                                                            className="spatial-input h-12 rounded-control px-3 font-number text-base font-black w-full text-center cursor-pointer"
                                                        >
                                                            {selQty || '0'}
                                                        </button>
                                                    </div>
                                                    <div>
                                                        <label className="text-[11px] font-black text-muted-foreground mb-1 block">
                                                            السعر الإجمالي
                                                        </label>
                                                        <button
                                                            type="button"
                                                            onClick={() => openPad('السعر الإجمالي', selTotalPrice, setSelTotalPrice)}
                                                            className="spatial-input h-12 rounded-control px-3 font-number text-base font-black w-full text-center cursor-pointer"
                                                        >
                                                            {selTotalPrice || '0.00'}
                                                        </button>
                                                    </div>
                                                </div>

                                                {unitCostPreview !== null && (
                                                    <div className="h-10 rounded-control bg-primary/10 border border-primary/25 flex items-center justify-between px-3">
                                                        <span className="text-xs font-black text-foreground">سعر الوحدة</span>
                                                        <span className="font-number font-black text-primary text-base">
                                                            {unitCostPreview.toFixed(3)} {CURRENCY_LABEL}
                                                        </span>
                                                    </div>
                                                )}

                                                <button
                                                    type="button"
                                                    onClick={addToCart}
                                                    disabled={!canAdd}
                                                    className={cn(
                                                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                                        'w-full h-12 gap-2 cursor-pointer'
                                                    )}
                                                >
                                                    <Plus className="w-4 h-4" />
                                                    <span>إضافة للسلة</span>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-3 py-3">
                                    {cart.length === 0 ? (
                                        <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground/60">
                                            <ShoppingCart className="w-10 h-10" />
                                            <span className="font-black text-sm">السلة فارغة</span>
                                            <span className="text-xs">أضف منتجات من الأعلى</span>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-2">
                                            {cart.map((item, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex flex-col gap-2 p-3 rounded-card bg-card border border-borderSubtle shadow-xs"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="flex-1 min-w-0">
                                                            <h3 className="font-black text-foreground text-sm truncate">
                                                                {item.product_name}
                                                            </h3>
                                                            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
                                                                {item.category_name}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeFromCart(idx)}
                                                            className={cn(
                                                                buttonVariants({ variant: 'destructive', size: 'icon' }),
                                                                'w-8 h-8 rounded-control shrink-0 cursor-pointer'
                                                            )}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <div className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-surface-subtle border border-borderSubtle text-xs">
                                                            <span className="font-bold text-muted-foreground">كمية:</span>
                                                            <span className="font-number font-black text-foreground">
                                                                {item.quantity} {item.unit}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-surface-subtle border border-borderSubtle text-xs">
                                                            <span className="font-bold text-muted-foreground">الوحدة:</span>
                                                            <span className="font-number font-black text-foreground">{item.unit_cost}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-primary/10 border border-primary/25 text-xs">
                                                            <span className="font-bold text-primary">إجمالي:</span>
                                                            <span className="font-number font-black text-primary">
                                                                {formatMoney(item.line_total)}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Payment Tab */}
                        {activeTab === 'payment' && (
                            <div className="h-full flex flex-col overflow-hidden">
                                <div className="px-3 py-3 border-b border-borderSubtle shrink-0 bg-surface-subtle/50">
                                    <div className="flex flex-col gap-2 p-3 rounded-card bg-card border border-borderSubtle">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-muted-foreground">الإجمالي</span>
                                            <span className="font-number text-xl font-black text-primary">
                                                {formatMoney(total)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-black text-success-text">المدفوع</span>
                                            <span className="font-number text-lg font-black text-success">
                                                {formatMoney(totalPaid)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between pt-2 border-t border-borderSubtle">
                                            <span className="text-xs font-black text-muted-foreground">المتبقي</span>
                                            <span
                                                className={cn(
                                                    'font-number text-xl font-black',
                                                    remaining > 0.01 ? 'text-destructive' : 'text-muted-foreground'
                                                )}
                                            >
                                                {formatMoney(remaining)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1 overflow-y-auto px-3 py-3">
                                    <div className="flex flex-col gap-3">
                                        {cart.length > 0 && (
                                            <div className="flex flex-col gap-2.5">
                                                <label className="text-xs font-black text-muted-foreground">إضافة دفعة</label>
                                                <div className="grid grid-cols-2 gap-2">
                                                    {paymentMethods.map((m) => (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() =>
                                                                setSelMethod(selMethod === String(m.id) ? '' : String(m.id))
                                                            }
                                                            className={cn(
                                                                'h-12 rounded-control font-black text-xs sm:text-sm transition-all border-2 cursor-pointer',
                                                                selMethod === String(m.id)
                                                                    ? 'bg-primary border-primary text-primary-foreground'
                                                                    : 'bg-surface-subtle border-borderSubtle text-foreground hover:border-primary/40'
                                                            )}
                                                        >
                                                            {m.name}
                                                        </button>
                                                    ))}
                                                </div>
                                                <div className="flex gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openPad('المبلغ', selAmount || remaining.toFixed(2), setSelAmount, remaining)
                                                        }
                                                        className="spatial-input flex-1 h-12 rounded-control px-3 font-number text-base font-black text-center cursor-pointer"
                                                    >
                                                        {selAmount || remaining.toFixed(2)}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={addPayment}
                                                        disabled={!selMethod || !selAmount || +selAmount <= 0 || +selAmount > remaining + 0.001}
                                                        className={cn(
                                                            buttonVariants({ variant: 'dashboard-primary', size: 'icon' }),
                                                            'w-14 h-12 rounded-control cursor-pointer'
                                                        )}
                                                    >
                                                        <Plus className="w-5 h-5" />
                                                    </button>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex flex-col gap-2">
                                            <label className="text-xs font-black text-muted-foreground">الدفعات</label>
                                            {payments.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center py-8 text-muted-foreground/60">
                                                    <CreditCard className="w-10 h-10 mb-1.5" />
                                                    <span className="font-bold text-xs">لا توجد دفعات</span>
                                                </div>
                                            ) : (
                                                payments.map((p, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="flex items-center gap-2 px-3 h-14 rounded-control bg-success/10 border border-success/30"
                                                    >
                                                        <CreditCard className="w-4 h-4 text-success shrink-0" />
                                                        <div className="flex flex-col min-w-0 flex-1">
                                                            <span className="font-bold text-success-text text-[11px] truncate">
                                                                {p.method_name}
                                                            </span>
                                                            <span className="font-number font-black text-foreground text-sm truncate">
                                                                {formatMoney(p.amount)} {CURRENCY_LABEL}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() => removePayment(idx)}
                                                            className={cn(
                                                                buttonVariants({ variant: 'destructive', size: 'icon' }),
                                                                'w-9 h-9 rounded-control shrink-0 cursor-pointer'
                                                            )}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Confirm Tab */}
                        {activeTab === 'confirm' && (
                            <div className="h-full flex flex-col overflow-hidden">
                                <div className="flex-1 overflow-y-auto px-3 py-3">
                                    <div className="flex flex-col gap-3">
                                        <div className="p-3 rounded-card bg-card border border-borderSubtle">
                                            <div className="flex items-center gap-2 mb-1">
                                                <Truck className="w-4 h-4 text-primary" />
                                                <span className="text-xs font-black text-muted-foreground">المورد</span>
                                            </div>
                                            <span className="font-black text-foreground text-sm">{selectedSupplierName}</span>
                                        </div>

                                        <div className="p-3 rounded-card bg-card border border-borderSubtle">
                                            <div className="flex items-center gap-2 mb-1">
                                                <ShoppingCart className="w-4 h-4 text-primary" />
                                                <span className="text-xs font-black text-muted-foreground">المنتجات</span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="font-black text-foreground text-sm font-number">
                                                    {cart.length} منتج
                                                </span>
                                                <span className="font-number text-base font-black text-primary">
                                                    {formatMoney(total)} {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="p-3 rounded-card bg-card border border-borderSubtle">
                                            <div className="flex items-center gap-2 mb-2">
                                                <CreditCard className="w-4 h-4 text-primary" />
                                                <span className="text-xs font-black text-muted-foreground">الدفع</span>
                                            </div>
                                            <div className="flex flex-col gap-1.5">
                                                {payments.map((p, idx) => (
                                                    <div key={idx} className="flex items-center justify-between text-xs">
                                                        <span className="text-muted-foreground font-bold">{p.method_name}</span>
                                                        <span className="font-number font-black text-foreground">
                                                            {formatMoney(p.amount)} {CURRENCY_LABEL}
                                                        </span>
                                                    </div>
                                                ))}
                                                <div className="flex items-center justify-between pt-2 border-t border-borderSubtle text-xs">
                                                    <span className="font-black text-muted-foreground">المجموع</span>
                                                    <span className="font-number text-base font-black text-success">
                                                        {formatMoney(totalPaid)} {CURRENCY_LABEL}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-card bg-primary/10 border border-primary/25">
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="text-xs font-black text-muted-foreground">الإجمالي</span>
                                                <span className="font-number text-xl font-black text-primary">
                                                    {formatMoney(total)} {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-black text-muted-foreground">المتبقي</span>
                                                <span
                                                    className={cn(
                                                        'font-number text-lg font-black',
                                                        remaining > 0.01 ? 'text-destructive' : 'text-success'
                                                    )}
                                                >
                                                    {formatMoney(remaining)} {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="text-xs font-black text-muted-foreground mb-1.5 block">
                                                ملاحظات
                                            </label>
                                            <textarea
                                                value={notes}
                                                onChange={(e) => setNotes(e.target.value)}
                                                rows={3}
                                                placeholder="ملاحظات على الفاتورة... (اختياري)"
                                                className="w-full spatial-input rounded-control px-3 py-2 text-xs font-bold resize-none"
                                            />
                                        </div>

                                        {supplierId === '1' && remaining > 0.01 && (
                                            <div className="px-3 py-2.5 rounded-control bg-warning/15 border border-warning/30 flex items-start gap-2">
                                                <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                                                <span className="text-xs font-bold text-warning">
                                                    مورد نقدي — يجب الدفع الكامل قبل التأكيد
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="px-3 py-3 border-t border-borderSubtle shrink-0 bg-card flex flex-col gap-2">
                                    <button
                                        type="button"
                                        onClick={submit}
                                        disabled={processing || cart.length === 0 || (supplierId === '1' && remaining > 0.01)}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                            'w-full h-12 gap-2 cursor-pointer'
                                        )}
                                    >
                                        <Check className="w-4 h-4" />
                                        <span className="font-number">
                                            تأكيد الشراء — {formatMoney(total)} {CURRENCY_LABEL}
                                        </span>
                                    </button>
                                    <div className="grid grid-cols-2 gap-2">
                                        {cart.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCart([]);
                                                    setPayments([]);
                                                    setPaymentManuallySet(false);
                                                }}
                                                className={cn(
                                                    buttonVariants({ variant: 'destructive', size: 'dashboard-sm' }),
                                                    'h-10 gap-1.5 cursor-pointer'
                                                )}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                                <span>مسح</span>
                                            </button>
                                        )}
                                        <Link
                                            href="/purchases"
                                            className={cn(
                                                buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                                                'h-10 gap-1.5 cursor-pointer',
                                                cart.length === 0 && 'col-span-2'
                                            )}
                                        >
                                            <X className="w-4 h-4" />
                                            <span>إلغاء</span>
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </AppShell>

            <NumberPadModal
                isOpen={showPad}
                title={padTitle}
                initialValue={padInitial}
                maxValue={padMax}
                onClose={() => setShowPad(false)}
                onConfirm={(v) => {
                    padCallback?.(v);
                    setShowPad(false);
                }}
            />

            <ConfirmModal
                isOpen={showCreditConfirm}
                title="إتمام العملية بالآجل"
                description={`يوجد مبلغ متبقي (${formatMoney(remaining)} ${CURRENCY_LABEL})، هل أنت متأكد من حفظ المعاملة بالآجل؟`}
                confirmText="تأكيد وحفظ"
                onConfirm={executeSubmit}
                onCancel={() => setShowCreditConfirm(false)}
            />

            <PurchasePaymentDrawer
                isOpen={showPaymentDrawer}
                selectedSupplierName={selectedSupplierName}
                supplierId={supplierId}
                total={total}
                totalPaid={totalPaid}
                remaining={remaining}
                cartLength={cart.length}
                processing={processing}
                paymentMethods={paymentMethods}
                payments={payments}
                selMethod={selMethod}
                selAmount={selAmount}
                onClose={() => setShowPaymentDrawer(false)}
                onSelectMethod={(methodId) => {
                    if (selMethod === methodId) {
                        setSelMethod('');
                        setSelAmount('');
                    } else {
                        setSelMethod(methodId);
                        setSelAmount(remaining > 0 ? remaining.toFixed(2) : '');
                    }
                }}
                onOpenAmountPad={() =>
                    openPad('المبلغ', selAmount || remaining.toFixed(2), (v) => setSelAmount(v), remaining)
                }
                onAddPayment={addPayment}
                onRemovePayment={removePayment}
                onConfirmSubmit={() => {
                    setShowPaymentDrawer(false);
                    submit();
                }}
            />
        </>
    );
}
