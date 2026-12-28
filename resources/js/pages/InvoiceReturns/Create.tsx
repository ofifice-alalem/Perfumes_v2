import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { ConfirmModal } from '@/components/ui/ConfirmModal';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { SizeSelect } from '@/components/ui/SizeSelect';
import { SaleTypeModal } from '@/components/ui/SaleTypeModal';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { getProductDisplayPrice } from '@/lib/posMath';
import { cn } from '@/lib/utils';
import {
    Plus,
    Trash2,
    Check,
    X,
    Package,
    ShoppingCart,
    CreditCard,
    ChevronLeft,
    User,
    AlertCircle,
    Wallet,
    ChevronUp,
} from 'lucide-react';

interface Customer {
    id: number;
    name: string;
    total_debt: string;
}
interface Size {
    id: number;
    label: string;
    value: string;
}
interface Category {
    id: number;
    name: string;
    unit: string;
}
interface ProductPrice {
    price_per_unit_regular: string;
    price_per_unit_vip: string;
    full_bottle_regular: string | null;
    full_bottle_vip: string | null;
}
interface OriginalDetail {
    bottle_volume: string;
}
interface TierPrice {
    size_id: number;
    price_regular: string;
    price_vip: string;
}
interface PriceTier {
    id: number;
    name: string;
    tier_prices?: TierPrice[];
}
interface Product {
    id: number;
    name: string;
    stock: string;
    selling_type: string;
    qrcode?: string | null;
    category: Category;
    price_tier: PriceTier | null;
    product_price: ProductPrice | null;
    original_perfume_detail: OriginalDetail | null;
}
interface PaymentMethod {
    id: number;
    name: string;
}

interface InvoiceItem {
    id: number;
    product_id: number;
    product_name: string;
    sale_type: string;
    size_id: number | null;
    size_label: string | null;
    quantity: string;
    unit_price: string;
    line_total: string;
}

interface Props {
    customers: Customer[];
    products: Product[];
    sizes: Size[];
    paymentMethods: PaymentMethod[];
    selected_customer_id?: number;
    selected_invoice_id?: number | null;
    invoice_items?: InvoiceItem[];
    flash?: { success?: string; error?: string };
}

interface ItemRow {
    product_id: string;
    product_name: string;
    sale_type: string;
    size_id: number | null;
    size_label: string;
    quantity: string;
    unit_price: string;
    line_total: string;
}
interface SettlementRow {
    payment_method_id: string;
    amount: string;
    notes: string;
}

interface GroupedItemRow extends ItemRow {
    count: number;
    quantityNum: number;
    totalAmount: number;
    indices: number[];
}

const saleTypeLabels: Record<string, string> = {
    tier_decant: 'زيتي',
    unit_decant: 'أصلي - تقسيم',
    full_bottle: 'عبوة كاملة',
    unit_based: 'بالوحدة',
};

const SURFACE_CLS =
    'rounded-2xl bg-white/90 dark:bg-white/[0.04] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15';

const DIVIDER_CLS =
    'border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15';

const DELETE_BTN_CLS =
    'border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 rounded-xl modern:rounded-none';

function resolveQuantity(
    product: Product,
    saleType: string,
    sizeId: string,
    manualQty: string,
    sizes: Size[]
): number {
    switch (saleType) {
        case 'tier_decant':
        case 'unit_decant':
            if (sizeId.startsWith('-custom-')) return +sizeId.replace('-custom-', '') || 0;
            return +(sizes.find((s) => s.id === +sizeId)?.value ?? 0);
        case 'full_bottle':
            return product.original_perfume_detail ? +product.original_perfume_detail.bottle_volume : 0;
        case 'unit_based':
            return +manualQty || 0;
        default:
            return 0;
    }
}

function resolveLineTotal(saleType: string, price: number, quantity: number): number {
    return saleType === 'full_bottle' || saleType === 'tier_decant' ? price : price * quantity;
}

function groupItems(items: ItemRow[]): GroupedItemRow[] {
    const map = items.reduce<Record<string, GroupedItemRow>>((acc, item, idx) => {
        const key = `${item.product_id}-${item.size_id ?? 'null'}-${item.sale_type}-${item.unit_price}`;
        if (!acc[key]) {
            acc[key] = {
                ...item,
                count: 1,
                quantityNum: parseFloat(item.quantity),
                totalAmount: parseFloat(item.line_total),
                indices: [idx],
            };
        } else {
            acc[key].count++;
            acc[key].quantityNum += parseFloat(item.quantity);
            acc[key].totalAmount += parseFloat(item.line_total);
            acc[key].indices.push(idx);
        }
        return acc;
    }, {});
    return Object.values(map);
}

export default function InvoiceReturnsCreate({
    customers,
    products,
    sizes,
    paymentMethods,
    selected_customer_id,
    selected_invoice_id,
    invoice_items,
    flash,
}: Props) {
    const [items, setItems] = useState<ItemRow[]>([]);
    const [settlements, setSettlements] = useState<SettlementRow[]>([]);
    const [resetKey, setResetKey] = useState(0);

    // product selection state
    const [selProduct, setSelProduct] = useState('');
    const [selSaleType, setSelSaleType] = useState('');
    const [selSize, setSelSize] = useState('');
    const [selQty, setSelQty] = useState('1');
    const [selUnitPrice, setSelUnitPrice] = useState('');
    const [selMinPrice, setSelMinPrice] = useState(0);

    // modals
    const [showSaleTypeModal, setShowSaleTypeModal] = useState(false);
    const [showPaymentDrawer, setShowPaymentDrawer] = useState(false);
    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

    // payment state
    const [selMethod, setSelMethod] = useState('');
    const [selAmount, setSelAmount] = useState('');
    const [defaultPaymentMethodId, setDefaultPaymentMethodId] = useState<string>('');

    // Mobile tabs state
    const [activeTab, setActiveTab] = useState<'products' | 'payment' | 'confirm'>('products');
    const [showCreditConfirm, setShowCreditConfirm] = useState(false);

    useEffect(() => {
        if (showPaymentDrawer) {
            const rem = grandTotal - totalRecovered;
            if (!selMethod && paymentMethods.length > 0) {
                setSelMethod(String(paymentMethods[0].id));
                setSelAmount(rem > 0 ? rem.toFixed(2) : '');
            } else if (!selAmount && rem > 0) {
                setSelAmount(rem.toFixed(2));
            }
        }
    }, [showPaymentDrawer]);

    const form = useForm({
        customer_id: String(selected_customer_id ?? 1),
        invoice_id: selected_invoice_id ? String(selected_invoice_id) : '',
        notes: '',
    });

    function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
        setPadTitle(title);
        setPadInitial(initial);
        setPadMax(max);
        setPadCallback(() => cb);
        setShowPad(true);
    }

    // تحميل عناصر الفاتورة الأصلية عند وجودها
    useEffect(() => {
        if (invoice_items && invoice_items.length > 0) {
            const rows: ItemRow[] = invoice_items.map((item) => ({
                product_id: String(item.product_id),
                product_name: item.product_name,
                sale_type: item.sale_type,
                size_id: item.size_id ?? null,
                size_label: item.size_label ?? '',
                quantity: item.quantity,
                unit_price: item.unit_price,
                line_total: item.line_total,
            }));
            setItems(rows);
        }
    }, [invoice_items]);

    // ── derived ──────────────────────────────────────────────────────────────
    const selectedProduct = products.find((p) => p.id === +selProduct);
    const isTier = selectedProduct?.selling_type === 'tier_based';
    const isOriginal = selectedProduct?.category?.unit === 'ml' && !isTier;
    const needsSize = isTier || selSaleType === 'unit_decant';
    const needsQty = selSaleType === 'unit_based';
    const effectiveST = isTier ? 'tier_decant' : selSaleType;

    function saleTypeOptions() {
        if (!selectedProduct || isTier) return [];
        if (isOriginal)
            return [
                {
                    label: 'أصلي - تقسيم',
                    badge: 'unit_decant',
                    description: 'بيع بالمليلتر حسب الحجم المطلوب',
                    icon: '📊',
                },
                {
                    label: 'عبوة كاملة',
                    badge: 'full_bottle',
                    description: 'بيع العبوة بالكامل بحجمها الأصلي',
                    icon: '🎁',
                },
            ];
        return [
            {
                label: 'بالوحدة',
                badge: 'unit_based',
                description: 'بيع بالقطعة أو بالجرام',
                icon: '⚖️',
            },
        ];
    }

    // auto-select sale type
    useEffect(() => {
        if (selectedProduct && !isTier && !selSaleType) {
            const opts = saleTypeOptions();
            if (opts.length === 1) {
                setSelSaleType(opts[0].badge);
            } else if (isOriginal) {
                setSelSaleType('unit_decant');
            } else {
                setShowSaleTypeModal(true);
            }
        }
    }, [selectedProduct, isTier, selSaleType]);

    function resolveDefaultAndMin(): { defaultPrice: number; minPrice: number } {
        if (!selectedProduct || !effectiveST) return { defaultPrice: 0, minPrice: 0 };
        const pp = selectedProduct.product_price;
        const pt = selectedProduct.price_tier;
        switch (effectiveST) {
            case 'tier_decant': {
                if (!selSize) return { defaultPrice: 0, minPrice: 0 };
                if (selSize.startsWith('-custom-'))
                    return {
                        defaultPrice: pp ? +pp.price_per_unit_regular : 0,
                        minPrice: pp ? +pp.price_per_unit_vip : 0,
                    };
                const tp = pt?.tier_prices?.find((t) => t.size_id === +selSize);
                return tp
                    ? { defaultPrice: +tp.price_regular, minPrice: +tp.price_vip }
                    : { defaultPrice: 0, minPrice: 0 };
            }
            case 'unit_decant':
            case 'unit_based':
                return pp
                    ? { defaultPrice: +pp.price_per_unit_regular, minPrice: +pp.price_per_unit_vip }
                    : { defaultPrice: 0, minPrice: 0 };
            case 'full_bottle':
                return pp
                    ? {
                          defaultPrice: +(pp.full_bottle_regular ?? 0),
                          minPrice: +(pp.full_bottle_vip ?? 0),
                      }
                    : { defaultPrice: 0, minPrice: 0 };
            default:
                return { defaultPrice: 0, minPrice: 0 };
        }
    }

    const showPriceField = !!(selectedProduct && effectiveST && (!needsSize || selSize));

    useEffect(() => {
        if (showPriceField) {
            const { defaultPrice, minPrice } = resolveDefaultAndMin();
            setSelUnitPrice(defaultPrice > 0 ? defaultPrice.toFixed(2) : '');
            setSelMinPrice(minPrice);
        }
    }, [selProduct, selSaleType, selSize]);

    const previewQty =
        selectedProduct && (isTier ? selSize : selSaleType)
            ? resolveQuantity(selectedProduct, effectiveST, selSize, selQty, sizes)
            : null;
    const previewCount = effectiveST === 'unit_based' ? +selQty || 1 : parseInt(selQty) || 1;
    const previewPrice = selUnitPrice && +selUnitPrice > 0 ? +selUnitPrice : null;
    const previewTotal =
        previewPrice !== null && previewQty !== null && previewQty > 0
            ? resolveLineTotal(effectiveST, previewPrice, previewQty) *
              (effectiveST === 'unit_based' ? 1 : previewCount)
            : null;

    const canAdd = !!(
        selectedProduct &&
        (isTier ? !needsSize || selSize : selSaleType) &&
        (!needsSize || selSize) &&
        (!needsQty || selQty) &&
        selUnitPrice &&
        +selUnitPrice > 0
    );

    function resetSelection() {
        setSelProduct('');
        setSelSaleType('');
        setSelSize('');
        setSelQty('1');
        setSelUnitPrice('');
        setSelMinPrice(0);
        setResetKey((k) => k + 1);
    }

    function addToCart() {
        if (!selectedProduct || (!isTier && !selSaleType)) return;
        const unitPrice = +selUnitPrice;
        if (!unitPrice) return;

        if (effectiveST === 'unit_based') {
            const qty = +selQty || 0;
            if (!qty) return;
            setItems((prev) => [
                ...prev,
                {
                    product_id: String(selectedProduct.id),
                    product_name: selectedProduct.name,
                    sale_type: effectiveST,
                    size_id: null,
                    size_label: '',
                    quantity: String(qty),
                    unit_price: unitPrice.toFixed(2),
                    line_total: resolveLineTotal(effectiveST, unitPrice, qty).toFixed(2),
                },
            ]);
        } else {
            const qty = resolveQuantity(selectedProduct, effectiveST, selSize, selQty, sizes);
            if (!qty) return;
            const sizeLabel = selSize.startsWith('-custom-')
                ? `${selSize.replace('-custom-', '')} مل`
                : (sizes.find((s) => s.id === +selSize)?.label ?? '');
            const count = parseInt(selQty) || 1;
            const newRows: ItemRow[] = Array.from({ length: count }, () => ({
                product_id: String(selectedProduct.id),
                product_name: selectedProduct.name,
                sale_type: effectiveST,
                size_id: selSize && !selSize.startsWith('-custom-') ? +selSize : null,
                size_label: sizeLabel,
                quantity: String(qty),
                unit_price: unitPrice.toFixed(2),
                line_total: resolveLineTotal(effectiveST, unitPrice, qty).toFixed(2),
            }));
            setItems((prev) => [...prev, ...newRows]);
        }

        resetSelection();
    }

    const isCash = form.data.customer_id === '1';
    const customer = customers.find((c) => String(c.id) === form.data.customer_id);
    const grandTotal = items.reduce((s, r) => s + (parseFloat(r.line_total) || 0), 0);
    const totalRecovered = settlements.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
    const remaining = grandTotal - totalRecovered;
    const originalDebt = customer ? parseFloat(customer.total_debt) || 0 : 0;
    const debtAfterReturn = !isCash ? originalDebt - grandTotal + totalRecovered : 0;
    const activeSettlements = settlements.filter(
        (s) => s.payment_method_id && parseFloat(s.amount || '0') > 0
    );
    const grouped = groupItems(items);
    const totalPieceCount = items.reduce(
        (s, i) => s + (i.sale_type === 'unit_based' ? +i.quantity : 1),
        0
    );

    // Default payment method logic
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

    // تحديث قيمة التسوية تلقائياً
    useEffect(() => {
        if (grandTotal <= 0) {
            setSettlements([]);
            return;
        }
        setSettlements((prev) => {
            if (prev.length === 0) {
                const defId =
                    defaultPaymentMethodId ||
                    (paymentMethods[0] ? String(paymentMethods[0].id) : '');
                return defId
                    ? [{ payment_method_id: defId, amount: grandTotal.toFixed(2), notes: '' }]
                    : [];
            }
            return prev.map((s, i) => (i === 0 ? { ...s, amount: grandTotal.toFixed(2) } : s));
        });
    }, [grandTotal, defaultPaymentMethodId, paymentMethods]);

    const customerOptions = customers.map((c) => ({
        label: c.name,
        badge: c.id === 1 ? 'نقدي' : undefined,
        meta:
            c.id !== 1 && c.total_debt
                ? `دين: ${formatMoney(c.total_debt)}`
                : undefined,
    }));
    const productOptions = products.map((p) => ({
        label: p.name,
        badge: p.category.name,
        price: getProductDisplayPrice(p as never, false),
        meta: `المخزون: ${p.stock}`,
        searchKey: p.qrcode ?? undefined,
    }));

    function addSettlementEntry() {
        if (!selMethod || !selAmount || +selAmount <= 0) return;
        if (+selAmount > remaining + 0.001) {
            alert(`المبلغ يتجاوز المتبقي (${formatMoney(remaining)})`);
            return;
        }
        const method = paymentMethods.find((m) => m.id === +selMethod);
        if (!method) return;
        setSettlements((prev) => {
            const existing = prev.findIndex((p) => p.payment_method_id === selMethod);
            if (existing !== -1) {
                return prev.map((p, i) =>
                    i === existing ? { ...p, amount: (+p.amount + +selAmount).toFixed(2) } : p
                );
            }
            return [
                ...prev.filter((p) => p.payment_method_id),
                { payment_method_id: selMethod, amount: selAmount, notes: '' },
            ];
        });
        setSelMethod('');
        setSelAmount('');
    }

    function submit() {
        if (!isCash && remaining > 0.01) {
            setShowCreditConfirm(true);
            return;
        }
        executeSubmit();
    }

    function executeSubmit() {
        setShowCreditConfirm(false);
        const validSettlements = settlements.filter(
            (r) => r.payment_method_id && parseFloat(r.amount) > 0
        );
        form.transform((data) => ({
            ...data,
            items: items.map((item) => ({
                product_id: item.product_id,
                size_id: item.size_id ?? null,
                count: 1,
                quantity: item.quantity,
                unit_price: item.unit_price,
                line_total: item.line_total,
            })),
            settlements: validSettlements,
        }));
        form.post('/invoice-returns', { preserveScroll: true });
    }

    const selectedCustomerLabel =
        form.data.customer_id === '1'
            ? 'زبون نقدي'
            : (customers.find((c) => String(c.id) === form.data.customer_id)?.name ?? 'زبون نقدي');

    const cannotSubmit =
        form.processing ||
        items.every((i) => !i.product_id) ||
        !form.data.customer_id ||
        (isCash && grandTotal > 0 && activeSettlements.length === 0);

    return (
        <>
            <AppShell pageTitle="مرتجع جديد">
                {/* ══ DESKTOP LAYOUT ══ */}
                <div className="hidden lg:flex flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 h-[calc(100dvh-95px)] overflow-hidden">
                    {/* ══ LEFT PANEL ══ */}
                    <div className={cn('flex-1 flex flex-col overflow-hidden border-l', DIVIDER_CLS)}>
                        {/* Top bar */}
                        <div
                            className={cn(
                                'flex items-center justify-between px-5 py-3 border-b shrink-0',
                                DIVIDER_CLS
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <Link
                                    href="/invoice-returns"
                                    className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-all font-bold text-sm"
                                >
                                    <ChevronLeft className="w-4 h-4" /> مرتجعات الفواتير
                                </Link>
                                <span className="text-muted-foreground/40">/</span>
                                <span className="font-black text-foreground text-sm">مرتجع جديد</span>
                            </div>
                            {flash?.error && (
                                <span className="text-xs font-bold text-rose-600 dark:text-rose-400">
                                    {flash.error}
                                </span>
                            )}
                        </div>

                        {/* Customer & Invoice bar */}
                        <div className={cn('border-b shrink-0 px-4 py-3', DIVIDER_CLS)}>
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                                    <div className="w-9 h-9 rounded-xl modern:rounded-none bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <User className="w-4 h-4" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <ModernSelect
                                            label=""
                                            options={customerOptions}
                                            defaultValue={selectedCustomerLabel}
                                            onSelect={(val) => {
                                                const c = customers.find((c) => c.name === val);
                                                const id = c ? String(c.id) : '1';
                                                router.get(
                                                    '/invoice-returns/create',
                                                    { customer_id: id },
                                                    { preserveScroll: true, replace: true }
                                                );
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="w-56 shrink-0">
                                    <input
                                        type="number"
                                        min="1"
                                        value={form.data.invoice_id}
                                        onChange={(e) => form.setData('invoice_id', e.target.value)}
                                        placeholder="رقم الفاتورة (اختياري)"
                                        className="spatial-input h-11 rounded-xl modern:rounded-none px-4 text-sm font-bold font-number w-full"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Add product form */}
                        <div
                            className={cn(
                                'flex-1 min-h-0 overflow-y-auto px-5 py-4 border-b',
                                DIVIDER_CLS
                            )}
                        >
                            <div className="flex flex-col gap-2.5 sm:gap-3">
                                {/* Row 1: product + sale type + cancel item button */}
                                <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 items-stretch sm:items-center">
                                    <div className="flex-1 min-w-0">
                                        <ModernSelect
                                            compact
                                            key={`p-${resetKey}`}
                                            label=""
                                            placeholder="اختر المنتج..."
                                            options={productOptions}
                                            defaultValue={selectedProduct?.name ?? ''}
                                            onSelect={(val) => {
                                                const p = products.find((p) => p.name === val);
                                                setSelProduct(p ? String(p.id) : '');
                                                setSelSaleType('');
                                                setSelSize('');
                                                setSelQty('1');
                                            }}
                                        />
                                    </div>

                                    {selectedProduct &&
                                        !isTier &&
                                        saleTypeOptions().length > 1 &&
                                        selSaleType && (
                                            <button
                                                type="button"
                                                onClick={() => setShowSaleTypeModal(true)}
                                                className="spatial-input h-12 rounded-control modern:rounded-none px-4 text-sm font-black w-full sm:w-44 cursor-pointer hover:border-primary/40 border-2 transition-all flex items-center justify-between shadow-xs shrink-0"
                                            >
                                                <span className="truncate">
                                                    {saleTypeOptions().find(
                                                        (o) => o.badge === selSaleType
                                                    )?.label ?? 'نوع البيع'}
                                                </span>
                                                <svg
                                                    className="w-4 h-4 text-muted-foreground shrink-0"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    viewBox="0 0 24 24"
                                                >
                                                    <path
                                                        strokeLinecap="round"
                                                        strokeLinejoin="round"
                                                        strokeWidth={2}
                                                        d="M19 9l-7 7-7-7"
                                                    />
                                                </svg>
                                            </button>
                                        )}

                                    {selectedProduct && (
                                        <button
                                            type="button"
                                            onClick={resetSelection}
                                            title="إلغاء اختيار هذا العنصر"
                                            className={cn(
                                                DELETE_BTN_CLS,
                                                'h-12 px-4 rounded-control modern:rounded-none cursor-pointer gap-1.5 font-black text-sm shrink-0'
                                            )}
                                        >
                                            <X className="w-4 h-4" />
                                            <span>إلغاء</span>
                                        </button>
                                    )}
                                </div>

                                {/* Row 2: sizes */}
                                {needsSize && selectedProduct && (
                                    <div className="w-full">
                                        <SizeSelect
                                            sizes={sizes}
                                            selectedSizeId={selSize}
                                            onSizeSelect={(id) => {
                                                setSelSize(id);
                                                setSelUnitPrice('');
                                            }}
                                            onPriceResolved={(def, min) => {
                                                setSelUnitPrice(def.toFixed(2));
                                                setSelMinPrice(min);
                                            }}
                                            product={selectedProduct}
                                            isVip={false}
                                        />
                                    </div>
                                )}

                                {/* Row 3: Unit price field, Quantity & add button inside one box */}
                                {showPriceField && (
                                    <div
                                        className={cn(
                                            SURFACE_CLS,
                                            'flex flex-col sm:flex-row gap-3 items-stretch sm:items-end p-3.5 sm:p-4 bg-surface-subtle modern:bg-transparent'
                                        )}
                                    >
                                        {/* سعر الوحدة */}
                                        <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider">
                                                    سعر الوحدة
                                                </span>
                                                {selMinPrice > 0 && (
                                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-badge modern:rounded-none bg-warning/15 text-warning border border-warning/35 font-number text-xs font-black">
                                                        <span>الحد الأدنى:</span>
                                                        <span>{formatMoney(selMinPrice)}</span>
                                                        <span>{CURRENCY_LABEL}</span>
                                                    </div>
                                                )}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openPad('سعر الوحدة', selUnitPrice, (v) =>
                                                        setSelUnitPrice(v)
                                                    )
                                                }
                                                className="h-12 sm:h-14 rounded-control modern:rounded-none px-4 font-number text-xl sm:text-2xl font-black w-full text-center cursor-pointer transition-all border spatial-input active:scale-95 shadow-none hover:border-primary/40"
                                            >
                                                {selUnitPrice ? formatMoney(selUnitPrice) : '0'}
                                            </button>
                                        </div>

                                        {/* العدد / الكمية */}
                                        {selectedProduct && (isTier || selSaleType) && (
                                            <div className="flex flex-col gap-1.5 shrink-0 w-full sm:w-28">
                                                <span className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider text-center">
                                                    {needsQty ? 'الكمية' : 'العدد'}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openPad(
                                                            needsQty ? 'الكمية' : 'العدد',
                                                            selQty || '1',
                                                            (v) => setSelQty(v)
                                                        )
                                                    }
                                                    className="spatial-input h-12 sm:h-14 rounded-control modern:rounded-none px-4 font-number text-xl sm:text-2xl font-black w-full text-center cursor-pointer hover:border-primary/40 border transition-all active:scale-95 shadow-none"
                                                >
                                                    {selQty || '1'}
                                                </button>
                                            </div>
                                        )}

                                        {/* زر الإضافة */}
                                        <div className="flex flex-col gap-1.5 shrink-0 w-full sm:w-auto">
                                            <span className="text-xs sm:text-sm font-black opacity-0 select-none hidden sm:block">
                                                إضافة
                                            </span>
                                            <button
                                                type="button"
                                                onClick={addToCart}
                                                disabled={!canAdd}
                                                className="spatial-button h-12 sm:h-14 min-w-[140px] sm:min-w-[150px] px-6 rounded-control modern:rounded-none text-base font-black flex items-center justify-center gap-2 shrink-0 cursor-pointer disabled:opacity-40 active:scale-95 transition-all shadow-none"
                                            >
                                                <Plus className="w-5 h-5" />
                                                <span>إضافة</span>
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Row 4: Dedicated Item Total preview row */}
                                {previewTotal !== null && previewQty !== null && previewQty > 0 && (
                                    <div className="flex items-center justify-between px-4 sm:px-5 py-3 rounded-2xl modern:rounded-none bg-primary/10 modern:bg-transparent border border-primary/30 shadow-none">
                                        <span className="text-sm sm:text-base font-black text-foreground uppercase tracking-wider">
                                            الإجمالي
                                        </span>
                                        <div className="flex items-baseline gap-1.5">
                                            <span className="font-number text-2xl sm:text-3xl font-black text-primary tracking-tight">
                                                {formatMoney(previewTotal)}
                                            </span>
                                            <span className="text-xs sm:text-sm font-black text-primary">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Submit Action Bar */}
                        <div className="px-5 py-3 shrink-0 flex items-stretch gap-3">
                            <div className="flex flex-col gap-2 shrink-0 w-36">
                                <Link
                                    href="/invoice-returns"
                                    className="h-14 flex items-center justify-center gap-2 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-white/70 dark:bg-white/[0.04] modern:bg-transparent hover:bg-black/5 dark:hover:bg-white/10 text-foreground font-black text-sm transition-all shrink-0 active:scale-95"
                                >
                                    <X className="w-4 h-4" /> إلغاء
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setItems([])}
                                    disabled={items.length === 0}
                                    className={cn(
                                        DELETE_BTN_CLS,
                                        'h-14 gap-2 font-black text-sm rounded-control modern:rounded-none disabled:opacity-40 disabled:pointer-events-none'
                                    )}
                                >
                                    <Trash2 className="w-4 h-4" /> مسح
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowPaymentDrawer(true)}
                                disabled={items.length === 0}
                                className="spatial-button flex-1 h-auto min-h-[120px] flex items-center justify-between px-7 rounded-card modern:rounded-none text-xl font-black shadow-lg disabled:opacity-40 active:scale-[0.99] transition-all cursor-pointer"
                            >
                                <div className="flex items-center gap-3">
                                    <Wallet className="w-7 h-7 shrink-0" />
                                    <span>تأكيد المرتجع والانتقال للتسوية</span>
                                </div>
                                <div className="flex items-center gap-3">
                                    <span className="font-number text-xs font-black bg-white/20 px-3 py-1.5 rounded-badge modern:rounded-none">
                                        {totalPieceCount} أصناف
                                    </span>
                                    <span className="text-2xl font-number font-extrabold">
                                        {formatMoney(grandTotal)} {CURRENCY_LABEL}
                                    </span>
                                    <ChevronUp className="w-6 h-6 shrink-0" />
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* ══ RIGHT PANEL (Cart Items) ══ */}
                    <div className="w-[540px] xl:w-[580px] flex flex-col overflow-hidden bg-transparent shrink-0">
                        <div
                            className={cn(
                                'flex items-center justify-between px-5 py-3 border-b shrink-0',
                                DIVIDER_CLS
                            )}
                        >
                            <div className="flex items-center gap-2">
                                <ShoppingCart className="w-4 h-4 text-primary" />
                                <span className="font-black text-foreground text-sm">
                                    عناصر المرتجع
                                </span>
                                {items.length > 0 && (
                                    <span className="text-xs font-number font-black text-primary bg-primary/10 px-2 py-0.5 rounded-full modern:rounded-none">
                                        {totalPieceCount}
                                    </span>
                                )}
                            </div>
                            <span className="text-xs font-bold text-muted-foreground">
                                {selectedCustomerLabel}
                            </span>
                        </div>

                        <div className="flex-1 overflow-y-auto px-4 py-3">
                            {grouped.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full gap-2 text-muted-foreground/50">
                                    <Package className="w-10 h-10" />
                                    <span className="font-bold text-sm">لا توجد منتجات</span>
                                    <span className="text-xs">أضف منتجات للمرتجع</span>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-2">
                                    <div
                                        className={cn(
                                            'grid grid-cols-[62px_2fr_76px_84px_92px_48px] gap-2 px-3 py-2 text-xs font-bold text-muted-foreground border-b',
                                            DIVIDER_CLS
                                        )}
                                    >
                                        <span className="text-center">عدد</span>
                                        <span>المنتج</span>
                                        <span className="text-center">حجم</span>
                                        <span className="text-center">سعر</span>
                                        <span className="text-center">الإجمالي</span>
                                        <span className="text-center">حذف</span>
                                    </div>
                                    {grouped.map((g, idx) => {
                                        const displayCount =
                                            g.sale_type === 'unit_based' ? g.quantityNum : g.count;
                                        return (
                                            <div
                                                key={idx}
                                                className={cn(
                                                    SURFACE_CLS,
                                                    'grid grid-cols-[62px_2fr_76px_84px_92px_48px] gap-2 px-3 py-2.5 items-center hover:border-primary/40 transition-colors'
                                                )}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const p = products.find(
                                                            (p) => p.id === +g.product_id
                                                        );
                                                        const cartMax =
                                                            g.sale_type === 'unit_based'
                                                                ? undefined
                                                                : (() => {
                                                                      const consumed = items
                                                                          .filter(
                                                                              (_, i) =>
                                                                                  !g.indices.includes(
                                                                                      i
                                                                                  )
                                                                          )
                                                                          .filter(
                                                                              (i) =>
                                                                                  i.product_id ===
                                                                                  g.product_id
                                                                          )
                                                                          .reduce(
                                                                              (s, i) =>
                                                                                  s + +i.quantity,
                                                                              0
                                                                          );
                                                                      const stock = p
                                                                          ? +p.stock +
                                                                            consumed +
                                                                            parseFloat(g.quantity) *
                                                                                g.count
                                                                          : 0;
                                                                      return parseFloat(
                                                                          g.quantity
                                                                      ) > 0
                                                                          ? Math.floor(
                                                                                stock /
                                                                                    parseFloat(
                                                                                        g.quantity
                                                                                    )
                                                                            )
                                                                          : 0;
                                                                  })();
                                                        openPad(
                                                            g.sale_type === 'unit_based'
                                                                ? 'الكمية'
                                                                : 'العدد',
                                                            String(displayCount),
                                                            (newVal) => {
                                                                const newCount =
                                                                    parseInt(newVal) || 1;
                                                                setItems((prev) => {
                                                                    const without = prev.filter(
                                                                        (_, i) =>
                                                                            !g.indices.includes(i)
                                                                    );
                                                                    const template =
                                                                        prev[g.indices[0]];
                                                                    if (
                                                                        g.sale_type === 'unit_based'
                                                                    ) {
                                                                        return [
                                                                            ...without,
                                                                            {
                                                                                ...template,
                                                                                quantity:
                                                                                    String(
                                                                                        newCount
                                                                                    ),
                                                                                line_total: (
                                                                                    parseFloat(
                                                                                        template.unit_price
                                                                                    ) * newCount
                                                                                ).toFixed(2),
                                                                            },
                                                                        ];
                                                                    }
                                                                    return [
                                                                        ...without,
                                                                        ...Array.from(
                                                                            { length: newCount },
                                                                            () => ({ ...template })
                                                                        ),
                                                                    ];
                                                                });
                                                            },
                                                            cartMax
                                                        );
                                                    }}
                                                    className="h-10 rounded-lg modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] hover:border-primary/50 font-number font-black text-sm text-foreground cursor-pointer flex items-center justify-center"
                                                >
                                                    {displayCount}
                                                </button>

                                                <div className="min-w-0 flex flex-col">
                                                    <span className="font-black text-foreground text-sm truncate">
                                                        {g.product_name}
                                                    </span>
                                                    <span className="text-[11px] font-bold text-muted-foreground">
                                                        {saleTypeLabels[g.sale_type] ?? g.sale_type}
                                                    </span>
                                                </div>

                                                <div className="flex items-center justify-center">
                                                    {g.size_label ? (
                                                        <span className="text-[11px] font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-badge modern:rounded-none">
                                                            {g.size_label}
                                                        </span>
                                                    ) : g.sale_type === 'full_bottle' ? (
                                                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-badge modern:rounded-none">
                                                            {
                                                                products.find(
                                                                    (p) => p.id === +g.product_id
                                                                )?.original_perfume_detail
                                                                    ?.bottle_volume
                                                            }{' '}
                                                            مل
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground text-xs font-bold">
                                                            —
                                                        </span>
                                                    )}
                                                </div>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openPad('السعر', g.unit_price, (newVal) => {
                                                            const p = products.find(
                                                                (p) => p.id === +g.product_id
                                                            );
                                                            const newPrice = parseFloat(newVal);
                                                            if (!p || newPrice <= 0) return;
                                                            setItems((prev) =>
                                                                prev.map((item, i) =>
                                                                    g.indices.includes(i)
                                                                        ? {
                                                                              ...item,
                                                                              unit_price:
                                                                                  newPrice.toFixed(
                                                                                      2
                                                                                  ),
                                                                              line_total:
                                                                                  resolveLineTotal(
                                                                                      item.sale_type,
                                                                                      newPrice,
                                                                                      parseFloat(
                                                                                          item.quantity
                                                                                      )
                                                                                  ).toFixed(2),
                                                                          }
                                                                        : item
                                                                )
                                                            );
                                                        })
                                                    }
                                                    className="h-10 rounded-lg modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] hover:border-primary/50 font-number font-bold text-sm text-foreground cursor-pointer flex items-center justify-center"
                                                >
                                                    {formatMoney(g.unit_price)}
                                                </button>

                                                <span className="text-center font-number font-extrabold text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5] text-sm">
                                                    {formatMoney(g.totalAmount)}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setItems((prev) =>
                                                            prev.filter(
                                                                (_, i) => !g.indices.includes(i)
                                                            )
                                                        )
                                                    }
                                                    title="حذف العنصر"
                                                    className={cn(DELETE_BTN_CLS, 'w-10 h-10')}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className={cn('px-4 py-3 border-t shrink-0', DIVIDER_CLS)}>
                            <textarea
                                value={form.data.notes}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                rows={2}
                                placeholder="ملاحظات على المرتجع... (اختياري)"
                                className="w-full spatial-input rounded-xl modern:rounded-none px-3.5 py-2.5 text-sm font-bold resize-none"
                            />
                        </div>
                    </div>
                </div>

                {/* ══ MOBILE LAYOUT WITH TABS ══ */}
                <div className="lg:hidden flex flex-col flex-1 min-h-0 -mx-3 -mb-6 md:-mx-4 md:-mb-8 overflow-hidden">
                    {/* Top Bar */}
                    <div className={cn('flex flex-col border-b bg-transparent shrink-0', DIVIDER_CLS)}>
                        <div
                            className={cn(
                                'flex items-center justify-between gap-2 px-3 py-2 border-b',
                                DIVIDER_CLS
                            )}
                        >
                            <Link
                                href="/invoice-returns"
                                className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-all font-bold text-xs"
                            >
                                <ChevronLeft className="w-3.5 h-3.5" /> رجوع
                            </Link>
                            <span className="font-black text-foreground text-xs">مرتجع جديد</span>
                            <div className="w-10" />
                        </div>
                        <div className="flex items-center gap-2 px-3 py-2">
                            <div className="w-8 h-8 rounded-lg modern:rounded-none bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <User className="w-4 h-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <ModernSelect
                                    label=""
                                    options={customerOptions}
                                    defaultValue={selectedCustomerLabel}
                                    onSelect={(val) => {
                                        const c = customers.find((c) => c.name === val);
                                        const id = c ? String(c.id) : '1';
                                        router.get(
                                            '/invoice-returns/create',
                                            { customer_id: id },
                                            { preserveScroll: true, replace: true }
                                        );
                                    }}
                                />
                            </div>
                            <div className="w-28 shrink-0">
                                <input
                                    type="number"
                                    min="1"
                                    value={form.data.invoice_id}
                                    onChange={(e) => form.setData('invoice_id', e.target.value)}
                                    placeholder="رقم الفاتورة"
                                    className="spatial-input h-9 rounded-lg modern:rounded-none px-2.5 text-xs font-bold font-number w-full"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Tabs Navigation — inline badge (never overlaps label) */}
                    <div
                        className={cn(
                            'grid grid-cols-3 border-b bg-white/80 dark:bg-white/[0.03] modern:bg-transparent shrink-0',
                            DIVIDER_CLS
                        )}
                    >
                        {[
                            { id: 'products' as const, label: 'المنتجات', icon: Package, badge: totalPieceCount },
                            { id: 'payment' as const, label: 'التسوية', icon: CreditCard, badge: 0 },
                            { id: 'confirm' as const, label: 'تأكيد', icon: Check, badge: 0 },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setActiveTab(tab.id)}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 h-11 font-bold text-xs transition-all relative',
                                        isActive ? 'text-primary' : 'text-muted-foreground'
                                    )}
                                >
                                    <Icon className="w-3.5 h-3.5 shrink-0" />
                                    <span>{tab.label}</span>
                                    {tab.badge > 0 && (
                                        <span className="px-1.5 py-0.5 rounded-full modern:rounded-none bg-primary text-primary-foreground text-[10px] font-number font-black leading-none">
                                            {tab.badge}
                                        </span>
                                    )}
                                    {isActive && (
                                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    {/* Tab Content */}
                    <div className="flex-1 overflow-y-auto p-3 pb-24 flex flex-col gap-3">
                        {/* Products Tab */}
                        {activeTab === 'products' && (
                            <>
                                <div className={cn(SURFACE_CLS, 'p-3 flex flex-col gap-2.5')}>
                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <label className="text-[11px] font-bold text-muted-foreground">
                                                المنتج
                                            </label>
                                            {selectedProduct && (
                                                <button
                                                    type="button"
                                                    onClick={resetSelection}
                                                    className="text-[11px] font-bold text-rose-600 dark:text-rose-400 flex items-center gap-0.5"
                                                >
                                                    <X className="w-3 h-3" /> إلغاء
                                                </button>
                                            )}
                                        </div>
                                        <ModernSelect
                                            compact
                                            key={`p-mob-${resetKey}`}
                                            label=""
                                            placeholder="اختر المنتج..."
                                            options={productOptions}
                                            defaultValue={selectedProduct?.name ?? ''}
                                            onSelect={(val) => {
                                                const p = products.find((p) => p.name === val);
                                                setSelProduct(p ? String(p.id) : '');
                                                setSelSaleType('');
                                                setSelSize('');
                                                setSelQty('1');
                                            }}
                                        />
                                    </div>

                                    {selectedProduct &&
                                        !isTier &&
                                        saleTypeOptions().length > 1 &&
                                        selSaleType && (
                                            <div>
                                                <label className="text-[11px] font-bold text-muted-foreground mb-1 block">
                                                    نوع البيع
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() => setShowSaleTypeModal(true)}
                                                    className="spatial-input h-10 rounded-xl modern:rounded-none px-3 text-xs font-bold w-full flex items-center justify-between"
                                                >
                                                    <span>
                                                        {saleTypeOptions().find(
                                                            (o) => o.badge === selSaleType
                                                        )?.label ?? 'نوع البيع'}
                                                    </span>
                                                    <svg
                                                        className="w-4 h-4 text-muted-foreground"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M19 9l-7 7-7-7"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>
                                        )}

                                    {needsSize && (
                                        <div>
                                            <label className="text-[11px] font-bold text-muted-foreground mb-1 block">
                                                الحجم
                                            </label>
                                            <SizeSelect
                                                sizes={sizes}
                                                selectedSizeId={selSize}
                                                onSizeSelect={(id) => {
                                                    setSelSize(id);
                                                    setSelUnitPrice('');
                                                }}
                                                onPriceResolved={(def, min) => {
                                                    setSelUnitPrice(def.toFixed(2));
                                                    setSelMinPrice(min);
                                                }}
                                                product={selectedProduct}
                                                isVip={false}
                                            />
                                        </div>
                                    )}

                                    {selectedProduct && (isTier || selSaleType) && (
                                        <div className="grid grid-cols-2 gap-2">
                                            <div>
                                                <label className="text-[11px] font-bold text-muted-foreground mb-1 block">
                                                    {needsQty ? 'الكمية' : 'العدد'}
                                                </label>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openPad(
                                                            needsQty ? 'الكمية' : 'العدد',
                                                            selQty || '1',
                                                            (v) => setSelQty(v)
                                                        )
                                                    }
                                                    className="spatial-input h-10 rounded-xl modern:rounded-none px-3 text-sm font-number font-black w-full text-center"
                                                >
                                                    {selQty || '1'}
                                                </button>
                                            </div>
                                            {showPriceField && (
                                                <div>
                                                    <label className="text-[11px] font-bold text-muted-foreground mb-1 block">
                                                        سعر الوحدة
                                                        {selMinPrice > 0 && (
                                                            <span className="text-amber-600 dark:text-amber-400 mr-1 font-number">
                                                                (≥ {formatMoney(selMinPrice)})
                                                            </span>
                                                        )}
                                                    </label>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            openPad(
                                                                'سعر الوحدة',
                                                                selUnitPrice,
                                                                (v) => setSelUnitPrice(v)
                                                            )
                                                        }
                                                        className="spatial-input h-10 rounded-xl modern:rounded-none px-3 text-sm font-number font-black w-full text-center"
                                                    >
                                                        {selUnitPrice
                                                            ? formatMoney(selUnitPrice)
                                                            : '0'}
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {previewTotal !== null &&
                                        previewQty !== null &&
                                        previewQty > 0 && (
                                            <div className="flex items-center justify-between px-3 py-2 rounded-xl modern:rounded-none bg-primary/10 border border-primary/20">
                                                <span className="text-xs font-bold text-foreground">
                                                    الإجمالي
                                                </span>
                                                <span className="font-number font-extrabold text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5] text-base">
                                                    {formatMoney(previewTotal)} {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                        )}

                                    <button
                                        type="button"
                                        onClick={() => {
                                            addToCart();
                                        }}
                                        disabled={!canAdd}
                                        className="spatial-button w-full flex items-center justify-center gap-1.5 h-10 rounded-xl modern:rounded-none text-sm font-black disabled:opacity-40 active:scale-95"
                                    >
                                        <Plus className="w-4 h-4" /> إضافة للمرتجع
                                    </button>
                                </div>

                                {/* Mobile Cart Item Cards — KPI Style */}
                                {grouped.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-10 gap-2 text-muted-foreground/50">
                                        <ShoppingCart className="w-10 h-10" />
                                        <span className="font-bold text-xs">لا توجد منتجات</span>
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-2.5">
                                        {grouped.map((g, idx) => {
                                            const displayCount =
                                                g.sale_type === 'unit_based'
                                                    ? g.quantityNum
                                                    : g.count;
                                            return (
                                                <div
                                                    key={idx}
                                                    className={cn(
                                                        SURFACE_CLS,
                                                        'overflow-hidden flex flex-col'
                                                    )}
                                                >
                                                    <div className="flex items-start justify-between gap-2 px-3.5 py-3">
                                                        <div className="min-w-0 flex-1">
                                                            <h3 className="font-black text-foreground text-sm truncate">
                                                                {g.product_name}
                                                            </h3>
                                                            <p className="text-[11px] font-bold text-muted-foreground mt-0.5">
                                                                {saleTypeLabels[g.sale_type] ?? g.sale_type}
                                                                {g.size_label ? ` · ${g.size_label}` : ''}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setItems((prev) =>
                                                                    prev.filter(
                                                                        (_, i) =>
                                                                            !g.indices.includes(i)
                                                                    )
                                                                )
                                                            }
                                                            className={cn(
                                                                DELETE_BTN_CLS,
                                                                'w-8 h-8 rounded-lg'
                                                            )}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>

                                                    <div
                                                        className={cn(
                                                            'grid grid-cols-3 border-t divide-x divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10',
                                                            DIVIDER_CLS
                                                        )}
                                                    >
                                                        <div className="px-2.5 py-2 flex flex-col gap-0.5 items-center text-center">
                                                            <span className="text-[10px] font-bold text-muted-foreground">
                                                                العدد
                                                            </span>
                                                            <span className="font-number font-black text-sm text-foreground">
                                                                {displayCount}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                openPad(
                                                                    'السعر',
                                                                    g.unit_price,
                                                                    (newVal) => {
                                                                        const newPrice =
                                                                            parseFloat(newVal);
                                                                        if (newPrice <= 0)
                                                                            return;
                                                                        setItems((prev) =>
                                                                            prev.map((item, i) =>
                                                                                g.indices.includes(
                                                                                    i
                                                                                )
                                                                                    ? {
                                                                                          ...item,
                                                                                          unit_price:
                                                                                              newPrice.toFixed(
                                                                                                  2
                                                                                              ),
                                                                                          line_total:
                                                                                              resolveLineTotal(
                                                                                                  item.sale_type,
                                                                                                  newPrice,
                                                                                                  parseFloat(
                                                                                                      item.quantity
                                                                                                  )
                                                                                              ).toFixed(
                                                                                                  2
                                                                                              ),
                                                                                      }
                                                                                    : item
                                                                            )
                                                                        );
                                                                    }
                                                                )
                                                            }
                                                            className="px-2.5 py-2 flex flex-col gap-0.5 items-center text-center active:bg-black/5 dark:active:bg-white/5 cursor-pointer"
                                                        >
                                                            <span className="text-[10px] font-bold text-muted-foreground">
                                                                السعر
                                                            </span>
                                                            <span className="font-number font-black text-sm text-foreground">
                                                                {formatMoney(g.unit_price)}
                                                            </span>
                                                        </button>
                                                        <div className="px-2.5 py-2 flex flex-col gap-0.5 items-center text-center">
                                                            <span className="text-[10px] font-bold text-muted-foreground">
                                                                الإجمالي
                                                            </span>
                                                            <span className="font-number font-extrabold text-sm text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                                                                {formatMoney(g.totalAmount)}{' '}
                                                                <span className="text-[10px] font-bold text-muted-foreground">
                                                                    {CURRENCY_LABEL}
                                                                </span>
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </>
                        )}

                        {/* Payment Tab */}
                        {activeTab === 'payment' && (
                            <>
                                {/* Unified 3-column summary strip */}
                                <div
                                    className={cn(
                                        SURFACE_CLS,
                                        'grid grid-cols-3 overflow-hidden text-center'
                                    )}
                                >
                                    <div className={cn('p-3 border-e', DIVIDER_CLS)}>
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">
                                            إجمالي المرتجع
                                        </span>
                                        <span className="font-number font-extrabold text-base text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                                            {formatMoney(grandTotal)}
                                        </span>
                                    </div>
                                    <div className={cn('p-3 border-e', DIVIDER_CLS)}>
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">
                                            التسوية
                                        </span>
                                        <span className="font-number font-extrabold text-base text-emerald-600 dark:text-emerald-400">
                                            {formatMoney(totalRecovered)}
                                        </span>
                                    </div>
                                    <div className="p-3">
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">
                                            المتبقي
                                        </span>
                                        <span
                                            className={cn(
                                                'font-number font-extrabold text-base',
                                                remaining > 0.01
                                                    ? 'text-rose-600 dark:text-rose-400'
                                                    : 'text-emerald-600 dark:text-emerald-400'
                                            )}
                                        >
                                            {formatMoney(remaining)}
                                        </span>
                                    </div>
                                </div>

                                {grandTotal > 0 && (
                                    <div className={cn(SURFACE_CLS, 'p-3 flex flex-col gap-2.5')}>
                                        <label className="text-[11px] font-bold text-muted-foreground">
                                            إضافة تسوية
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {paymentMethods.map((m) => (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setSelMethod(
                                                            selMethod === String(m.id)
                                                                ? ''
                                                                : String(m.id)
                                                        )
                                                    }
                                                    className={cn(
                                                        'h-10 rounded-xl modern:rounded-none font-bold text-xs transition-all border',
                                                        selMethod === String(m.id)
                                                            ? 'bg-primary border-primary text-primary-foreground'
                                                            : cn(
                                                                  'bg-black/[0.03] dark:bg-white/[0.04] text-foreground',
                                                                  DIVIDER_CLS
                                                              )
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
                                                    openPad(
                                                        'المبلغ',
                                                        selAmount || remaining.toFixed(2),
                                                        (v) => setSelAmount(v),
                                                        remaining
                                                    )
                                                }
                                                className="spatial-input flex-1 h-10 rounded-xl modern:rounded-none px-3 text-sm font-number font-black text-center"
                                            >
                                                {selAmount
                                                    ? formatMoney(selAmount)
                                                    : formatMoney(remaining)}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={addSettlementEntry}
                                                disabled={!selMethod || !selAmount}
                                                className="spatial-button flex items-center justify-center px-4 h-10 rounded-xl modern:rounded-none disabled:opacity-40"
                                            >
                                                <Plus className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col gap-2">
                                    <label className="text-[11px] font-bold text-muted-foreground">
                                        التسويات المسجلة ({activeSettlements.length})
                                    </label>
                                    {activeSettlements.length === 0 ? (
                                        <div
                                            className={cn(
                                                SURFACE_CLS,
                                                'flex flex-col items-center justify-center py-8 text-muted-foreground/50'
                                            )}
                                        >
                                            <CreditCard className="w-8 h-8 mb-1.5" />
                                            <span className="font-bold text-xs">لا توجد تسويات</span>
                                        </div>
                                    ) : (
                                        activeSettlements.map((p, idx) => {
                                            const method = paymentMethods.find(
                                                (m) => String(m.id) === p.payment_method_id
                                            );
                                            const origIdx = settlements.findIndex((s) => s === p);
                                            return (
                                                <div
                                                    key={idx}
                                                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl modern:rounded-none bg-emerald-500/10 border border-emerald-500/25"
                                                >
                                                    <CreditCard className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                    <div className="flex flex-col min-w-0 flex-1">
                                                        <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[11px] truncate">
                                                            {method?.name}
                                                        </span>
                                                        <span className="font-number font-black text-foreground text-sm">
                                                            {formatMoney(p.amount)} {CURRENCY_LABEL}
                                                        </span>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setSettlements((prev) =>
                                                                prev.filter((_, i) => i !== origIdx)
                                                            )
                                                        }
                                                        className={cn(
                                                            DELETE_BTN_CLS,
                                                            'w-9 h-9 rounded-lg'
                                                        )}
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                            </>
                        )}

                        {/* Confirm Tab — single compact unified card */}
                        {activeTab === 'confirm' && (
                            <div className="flex flex-col gap-3">
                                <div className={cn(SURFACE_CLS, 'overflow-hidden divide-y', 'divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10')}>
                                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                                        <span className="font-bold text-muted-foreground">
                                            العميل
                                        </span>
                                        <span className="font-black text-foreground">
                                            {selectedCustomerLabel}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                                        <span className="font-bold text-muted-foreground">
                                            الأصناف ({totalPieceCount})
                                        </span>
                                        <span className="font-number font-extrabold text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                                            {formatMoney(grandTotal)} {CURRENCY_LABEL}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between px-4 py-3 text-sm">
                                        <span className="font-bold text-muted-foreground">
                                            التسوية
                                        </span>
                                        <span className="font-number font-extrabold text-emerald-600 dark:text-emerald-400">
                                            {formatMoney(totalRecovered)} {CURRENCY_LABEL}
                                        </span>
                                    </div>
                                    {!isCash && grandTotal > 0 && originalDebt > 0 && (
                                        <div className="flex items-center justify-between px-4 py-3 text-sm">
                                            <span className="font-bold text-muted-foreground">
                                                الدين بعد الإرجاع
                                            </span>
                                            <span
                                                className={cn(
                                                    'font-number font-extrabold',
                                                    debtAfterReturn < originalDebt
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-rose-600 dark:text-rose-400'
                                                )}
                                            >
                                                {formatMoney(debtAfterReturn)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div>
                                    <label className="text-[11px] font-bold text-muted-foreground mb-1 block">
                                        ملاحظات
                                    </label>
                                    <textarea
                                        value={form.data.notes}
                                        onChange={(e) => form.setData('notes', e.target.value)}
                                        rows={2}
                                        placeholder="ملاحظات... (اختياري)"
                                        className="w-full spatial-input rounded-xl modern:rounded-none px-3 py-2 text-xs font-bold resize-none"
                                    />
                                </div>

                                {isCash && grandTotal > 0 && activeSettlements.length === 0 && (
                                    <div className="px-3 py-2 rounded-xl modern:rounded-none bg-amber-500/10 border border-amber-500/25 flex items-center gap-2">
                                        <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                        <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                                            يجب إضافة تسوية قبل التأكيد
                                        </span>
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={submit}
                                    disabled={cannotSubmit}
                                    className="spatial-button w-full flex items-center justify-center gap-2 h-11 rounded-xl modern:rounded-none text-sm font-black disabled:opacity-40 active:scale-95"
                                >
                                    <Check className="w-4 h-4" />
                                    <span>
                                        {grandTotal > 0
                                            ? `تأكيد المرتجع (${formatMoney(grandTotal)} ${CURRENCY_LABEL})`
                                            : 'تأكيد المرتجع'}
                                    </span>
                                </button>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setItems([]);
                                            setSettlements([]);
                                            setActiveTab('products');
                                        }}
                                        className={cn(
                                            DELETE_BTN_CLS,
                                            'h-10 gap-1.5 font-bold text-xs'
                                        )}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        <span>مسح</span>
                                    </button>
                                    <Link
                                        href="/invoice-returns"
                                        className={cn(
                                            SURFACE_CLS,
                                            'flex items-center justify-center gap-1.5 h-10 text-foreground font-bold text-xs'
                                        )}
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        <span>إلغاء</span>
                                    </Link>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </AppShell>

            <SaleTypeModal
                isOpen={showSaleTypeModal}
                options={saleTypeOptions()}
                productName={selectedProduct?.name ?? ''}
                onSelect={(badge) => {
                    setSelSaleType(badge);
                    setShowSaleTypeModal(false);
                }}
                onClose={() => setShowSaleTypeModal(false)}
            />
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

            {/* ══ PAYMENT / SETTLEMENT DRAWER (BOTTOM SHEET) ══ */}
            {showPaymentDrawer &&
                createPortal(
                    <div className="fixed inset-0 z-[99999] flex flex-col justify-end bg-black/65 backdrop-blur-md animate-in fade-in duration-200">
                        <div
                            onClick={() => setShowPaymentDrawer(false)}
                            className="absolute inset-0 cursor-pointer"
                        />

                        <div className="relative z-10 w-full max-w-5xl mx-auto bg-white/95 dark:bg-[#1c202c] modal-surface-glow border-x border-t border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 rounded-t-card modern:rounded-none shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh] animate-in slide-in-from-bottom duration-300">
                            {/* Header */}
                            <div
                                className={cn(
                                    'flex items-center justify-between gap-3 px-4 sm:px-8 py-3.5 sm:py-5 border-b bg-surface-subtle modern:bg-transparent',
                                    DIVIDER_CLS
                                )}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-control modern:rounded-none bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                                        <Wallet className="w-5 h-5 sm:w-6 sm:h-6" />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="font-black text-foreground text-base sm:text-2xl truncate">
                                            إتمام تسوية المرتجع والسداد
                                        </h3>
                                        <p className="text-xs sm:text-sm font-bold text-muted-foreground truncate">
                                            العميل:{' '}
                                            <span className="text-primary font-black">
                                                {selectedCustomerLabel}
                                            </span>{' '}
                                            ({isCash ? 'زبون نقدي' : 'زبون آجل'})
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowPaymentDrawer(false)}
                                    title="إغلاق"
                                    className="w-10 h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            {/* Totals Summary Strip */}
                            <div
                                className={cn(
                                    'px-4 sm:px-8 py-3.5 bg-surface-subtle modern:bg-transparent border-b grid grid-cols-2 sm:flex sm:items-center justify-between gap-3 text-center sm:text-right',
                                    DIVIDER_CLS
                                )}
                            >
                                <div className="flex flex-col">
                                    <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">
                                        إجمالي المرتجع
                                    </span>
                                    <span className="font-number text-xl sm:text-2xl font-black text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                                        {formatMoney(grandTotal)} {CURRENCY_LABEL}
                                    </span>
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] sm:text-xs font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest">
                                        التسوية
                                    </span>
                                    <span className="font-number text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                        {formatMoney(totalRecovered)} {CURRENCY_LABEL}
                                    </span>
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">
                                        المتبقي
                                    </span>
                                    <span
                                        className={cn(
                                            'font-number text-xl sm:text-2xl font-black',
                                            remaining > 0.01
                                                ? 'text-destructive'
                                                : 'text-muted-foreground'
                                        )}
                                    >
                                        {formatMoney(remaining)} {CURRENCY_LABEL}
                                    </span>
                                </div>
                                <div className="flex flex-col">
                                    <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">
                                        الدين بعد الإرجاع
                                    </span>
                                    <span
                                        className={cn(
                                            'font-number text-xl sm:text-2xl font-black',
                                            !isCash && debtAfterReturn > originalDebt
                                                ? 'text-destructive'
                                                : 'text-emerald-600 dark:text-emerald-400'
                                        )}
                                    >
                                        {isCash ? '0' : formatMoney(debtAfterReturn)}{' '}
                                        {CURRENCY_LABEL}
                                    </span>
                                </div>
                            </div>

                            {/* Body Grid */}
                            <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col lg:flex-row gap-6">
                                {/* Select Method */}
                                <div className="flex flex-col gap-4 w-full lg:w-1/2">
                                    <label className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider">
                                        اختر طريقة التسوية والمبلغ
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                        {paymentMethods.map((m) => {
                                            const methodId = String(m.id);
                                            const isSelected = selMethod === methodId;
                                            return (
                                                <button
                                                    key={m.id}
                                                    type="button"
                                                    onClick={() => {
                                                        if (isSelected) {
                                                            setSelMethod('');
                                                            setSelAmount('');
                                                        } else {
                                                            setSelMethod(methodId);
                                                            setSelAmount(
                                                                remaining > 0
                                                                    ? remaining.toFixed(2)
                                                                    : ''
                                                            );
                                                        }
                                                    }}
                                                    className={cn(
                                                        'h-14 sm:h-16 rounded-control modern:rounded-none font-black text-sm sm:text-base transition-all border-2 flex items-center justify-center cursor-pointer active:scale-95',
                                                        isSelected
                                                            ? 'bg-primary border-primary text-primary-foreground shadow-md'
                                                            : 'bg-surface-subtle border-borderSubtle text-foreground hover:border-primary/50'
                                                    )}
                                                >
                                                    {m.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <div className="flex gap-2.5 mt-1">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openPad(
                                                    'المبلغ',
                                                    selAmount || remaining.toFixed(2),
                                                    (v) => setSelAmount(v),
                                                    remaining
                                                )
                                            }
                                            className="spatial-input flex-1 h-14 sm:h-16 rounded-control modern:rounded-none px-4 font-number text-xl sm:text-2xl font-black text-center cursor-pointer hover:border-primary/60 border-2 transition-all active:scale-95 shadow-xs"
                                        >
                                            {selAmount
                                                ? formatMoney(selAmount)
                                                : formatMoney(remaining)}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={addSettlementEntry}
                                            disabled={!selMethod || !selAmount}
                                            className="spatial-button flex items-center justify-center gap-2 px-6 h-14 sm:h-16 rounded-control modern:rounded-none text-base font-black disabled:opacity-40 shrink-0 cursor-pointer"
                                        >
                                            <Plus className="w-5 h-5" /> إضافة تسوية
                                        </button>
                                    </div>
                                </div>

                                {/* Settlements List */}
                                <div className="flex flex-col gap-3 w-full lg:w-1/2">
                                    <label className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider flex items-center justify-between">
                                        <span>التسويات المسجلة</span>
                                        {activeSettlements.length > 0 && (
                                            <span className="text-xs font-number font-bold px-2.5 py-0.5 rounded-full modern:rounded-none bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                                {activeSettlements.length}
                                            </span>
                                        )}
                                    </label>
                                    {activeSettlements.length === 0 ? (
                                        <div className="flex-1 flex items-center justify-center min-h-[140px] text-muted-foreground font-black text-sm sm:text-base border-2 border-dashed border-borderSubtle bg-surface-subtle rounded-card modern:rounded-none">
                                            لم يتم إضافة أي تسويات بعد
                                        </div>
                                    ) : (
                                        <div className="flex flex-col gap-2.5 max-h-[260px] overflow-y-auto">
                                            {activeSettlements.map((p, idx) => {
                                                const method = paymentMethods.find(
                                                    (m) => String(m.id) === p.payment_method_id
                                                );
                                                const originalIndex = settlements.findIndex(
                                                    (s) => s === p
                                                );
                                                return (
                                                    <div
                                                        key={idx}
                                                        className="flex items-center gap-3 px-4 py-3 rounded-2xl modern:rounded-none bg-emerald-500/10 modern:bg-transparent border border-emerald-500/30"
                                                    >
                                                        <CreditCard className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                                        <div className="flex flex-col min-w-0 flex-1">
                                                            <span className="font-black text-emerald-700 dark:text-emerald-400 text-xs sm:text-sm truncate">
                                                                {method?.name}
                                                            </span>
                                                            <span className="font-number font-black text-foreground text-base sm:text-lg truncate">
                                                                {formatMoney(p.amount)}{' '}
                                                                {CURRENCY_LABEL}
                                                            </span>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setSettlements((prev) =>
                                                                    prev.filter(
                                                                        (_, i) =>
                                                                            i !== originalIndex
                                                                    )
                                                                )
                                                            }
                                                            title="حذف التسوية"
                                                            className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 cursor-pointer active:scale-95"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Drawer Footer / Submit */}
                            <div
                                className={cn(
                                    'px-4 sm:px-8 py-3.5 sm:py-5 border-t bg-surface-subtle modern:bg-transparent flex items-center gap-3 shrink-0',
                                    DIVIDER_CLS
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => setShowPaymentDrawer(false)}
                                    className="h-16 sm:h-20 px-6 sm:px-8 rounded-card modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] text-foreground font-black text-sm sm:text-base shrink-0 cursor-pointer active:scale-95"
                                >
                                    رجوع
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowPaymentDrawer(false);
                                        submit();
                                    }}
                                    disabled={cannotSubmit}
                                    className="spatial-button flex-1 flex items-center justify-center gap-3 h-16 sm:h-20 rounded-card modern:rounded-none text-lg sm:text-xl font-black disabled:opacity-40 active:scale-95 shadow-xl cursor-pointer"
                                >
                                    <Check className="w-6 h-6" />
                                    <span>
                                        تأكيد وحفظ المرتجع ({formatMoney(grandTotal)}{' '}
                                        {CURRENCY_LABEL})
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </>
    );
}
