import React from 'react';
import { Trash2, Package } from 'lucide-react';
import { CartItem, Product, Size, PaymentMethod, PaymentEntry } from '@/types/pos';
import { saleTypeLabels } from '@/lib/posMath';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CartProps {
    cart: CartItem[];
    products: Product[];
    sizes: Size[];
    paymentMethods: PaymentMethod[];
    payments: PaymentEntry[];
    paymentManuallySet: boolean;
    setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
    setPayments: React.Dispatch<React.SetStateAction<PaymentEntry[]>>;
    openPad: (title: string, initial: string, cb: (v: string) => void, max?: number) => void;
    resolveQuantity: (product: Product, saleType: string, sizeId: string, manualQty: string, sizes: Size[]) => number;
    resolveLineTotal: (saleType: string, price: number, quantity: number) => number;
}

export const Cart: React.FC<CartProps> = ({
    cart,
    products,
    sizes,
    paymentMethods,
    payments,
    paymentManuallySet,
    setCart,
    setPayments,
    openPad,
    resolveQuantity,
    resolveLineTotal,
}) => {
    function removeGroup(indices: number[]) {
        setCart(prev => {
            const newCart = prev.filter((_, i) => !indices.includes(i));
            const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);

            if (payments.length === 1) {
                if (newTotal > 0) {
                    setPayments(prevPay => [{ ...prevPay[0], amount: newTotal.toFixed(2) }]);
                } else {
                    setPayments([]);
                }
            }

            return newCart;
        });
    }

    if (cart.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-full gap-2.5 text-muted-foreground/60 py-12">
                <Package className="w-12 h-12" />
                <span className="font-black text-sm text-foreground/70">لا توجد منتجات</span>
                <span className="text-xs font-bold">أضف منتجاً لبدء الفاتورة</span>
            </div>
        );
    }

    // group identical items
    const groups = cart.reduce((acc, item, idx) => {
        const key = `${item.product_id}-${item.size_id}-${item.sale_type}-${item.unit_price}`;
        if (!acc[key]) {
            acc[key] = { ...item, count: 1, totalQty: +item.quantity, totalAmount: item.line_total, indices: [idx] };
        } else {
            acc[key].count++;
            acc[key].totalQty += +item.quantity;
            acc[key].totalAmount += item.line_total;
            acc[key].indices.push(idx);
        }
        return acc;
    }, {} as Record<string, any>);

    return (
        <div className="flex flex-col gap-2.5">
            {/* Desktop table header */}
            <div className="hidden lg:grid grid-cols-[60px_2fr_82px_82px_92px_52px] gap-2 px-3.5 py-2 text-xs font-black text-muted-foreground bg-surface-subtle rounded-control border border-borderSubtle">
                <span className="text-center">عدد</span>
                <span>المنتج</span>
                <span className="text-center">حجم</span>
                <span className="text-center">سعر</span>
                <span className="text-center">الإجمالي</span>
                <span className="text-center">حذف</span>
            </div>

            {Object.values(groups).map((g: any, idx) => {
                const product = products.find(p => p.id === g.product_id);
                const singleQty = g.sale_type !== 'unit_based' && product
                    ? resolveQuantity(product, g.sale_type, g.size_id || '', '1', sizes)
                    : 1;
                const displayCount = g.sale_type === 'unit_based' ? g.totalQty : (singleQty > 0 ? Math.round(g.totalQty / singleQty) : g.count);

                return (
                    <div key={idx}>
                        {/* Desktop view - Grid */}
                        <div className="hidden lg:grid grid-cols-[60px_2fr_82px_82px_92px_52px] gap-2 px-3.5 py-3 rounded-card legacy:bg-white/90 dark:legacy:bg-white/[0.05] legacy:border-2 legacy:border-black/10 dark:legacy:border-white/15 modern:bg-card modern:border modern:border-borderSubtle hover:border-primary/40 transition-all shadow-xs items-center">
                            {/* count — clickable to edit */}
                            <div className="flex items-center justify-center">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const p = products.find(pr => pr.id === g.product_id);
                                        const consumed = cart.filter((_, i) => !g.indices.includes(i)).filter(i => i.product_id === g.product_id).reduce((s, i) => s + +i.quantity, 0);
                                        const stockLeft = p ? +p.stock - consumed : 0;
                                        const cartMax = g.sale_type === 'unit_based' ? stockLeft : (singleQty > 0 ? Math.floor(stockLeft / singleQty) : 0);
                                        openPad(g.sale_type === 'unit_based' ? 'الكمية' : 'العدد', String(displayCount), newVal => {
                                            const newCount = parseInt(newVal) || 1;
                                            setCart(prev => {
                                                const without = prev.filter((_, i) => !g.indices.includes(i));
                                                const price = g.unit_price;
                                                if (g.sale_type === 'unit_based') {
                                                    const newCart = [...without, { ...prev[g.indices[0]], quantity: String(newCount), line_total: resolveLineTotal('unit_based', price, newCount) }];
                                                    const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);
                                                    if (!paymentManuallySet && payments.length === 1) setTimeout(() => setPayments(prevPay => [{ ...prevPay[0], amount: newTotal.toFixed(2) }]), 0);
                                                    return newCart;
                                                }
                                                const pr = products.find(p => p.id === g.product_id);
                                                if (!pr) return prev;
                                                const qty = resolveQuantity(pr, g.sale_type, g.size_id, '1', sizes);
                                                const singleLT = resolveLineTotal(g.sale_type, price, qty);
                                                const newCart = [...without, { ...prev[g.indices[0]], quantity: String(qty * newCount), line_total: singleLT * newCount }];
                                                const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);
                                                if (!paymentManuallySet && payments.length === 1) setTimeout(() => setPayments(prevPay => [{ ...prevPay[0], amount: newTotal.toFixed(2) }]), 0);
                                                return newCart;
                                            });
                                        }, cartMax);
                                    }}
                                    className="w-12 h-11 rounded-control bg-surface-subtle border border-borderSubtle hover:border-primary/50 font-number font-black text-sm text-foreground transition-all cursor-pointer active:scale-95 flex items-center justify-center"
                                >
                                    {displayCount}
                                </button>
                            </div>

                            <div className="min-w-0 flex flex-col justify-center gap-0.5">
                                <span className="font-black text-foreground text-sm truncate">{g.product_name}</span>
                                <span className="text-xs font-semibold text-muted-foreground truncate">{saleTypeLabels[g.sale_type] ?? g.sale_type}</span>
                            </div>

                            <div className="flex items-center justify-center">
                                {g.size_label ? (
                                    <span className="text-xs font-black text-primary bg-primary/15 border border-primary/25 px-2.5 py-1 rounded-badge font-number">{g.size_label}</span>
                                ) : g.sale_type === 'full_bottle' ? (
                                    <span className="text-xs font-black text-success bg-success/15 border border-success/25 px-2.5 py-1 rounded-badge font-number">
                                        {products.find(p => p.id === g.product_id)?.original_perfume_detail?.bottle_volume} مل
                                    </span>
                                ) : <span className="text-muted-foreground text-xs font-bold">—</span>}
                            </div>

                            <div className="flex items-center justify-center">
                                <span className="font-number font-bold text-foreground text-sm">{g.unit_price}</span>
                            </div>

                            <div className="flex items-center justify-center">
                                <span className="font-number font-black text-primary text-base">{formatMoney(g.totalAmount)}</span>
                            </div>

                            <div className="flex items-center justify-center">
                                <button
                                    type="button"
                                    onClick={() => removeGroup(g.indices)}
                                    title="حذف العنصر"
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-destructive-solid', size: 'icon' }),
                                        'w-10 h-10 rounded-control legacy:rounded-control cursor-pointer shrink-0 shadow-xs'
                                    )}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Mobile view - Card */}
                        <div className="lg:hidden flex flex-col gap-2.5 p-3.5 rounded-card bg-card border border-borderSubtle shadow-xs">
                            <div className="flex items-center justify-between gap-3">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-black text-foreground text-sm truncate">{g.product_name}</h3>
                                    <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">{saleTypeLabels[g.sale_type] ?? g.sale_type}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeGroup(g.indices)}
                                    title="حذف العنصر"
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-destructive-solid', size: 'icon' }),
                                        'w-9 h-9 rounded-control legacy:rounded-control shrink-0 cursor-pointer shadow-xs'
                                    )}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const p = products.find(pr => pr.id === g.product_id);
                                        const consumed = cart.filter((_, i) => !g.indices.includes(i)).filter(i => i.product_id === g.product_id).reduce((s, i) => s + +i.quantity, 0);
                                        const stockLeft = p ? +p.stock - consumed : 0;
                                        const cartMax = g.sale_type === 'unit_based' ? stockLeft : (singleQty > 0 ? Math.floor(stockLeft / singleQty) : 0);
                                        openPad(g.sale_type === 'unit_based' ? 'الكمية' : 'العدد', String(displayCount), newVal => {
                                            const newCount = parseInt(newVal) || 1;
                                            setCart(prev => {
                                                const without = prev.filter((_, i) => !g.indices.includes(i));
                                                const price = g.unit_price;
                                                if (g.sale_type === 'unit_based') {
                                                    const newCart = [...without, { ...prev[g.indices[0]], quantity: String(newCount), line_total: resolveLineTotal('unit_based', price, newCount) }];
                                                    const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);
                                                    if (!paymentManuallySet && payments.length === 1) setTimeout(() => setPayments(prevPay => [{ ...prevPay[0], amount: newTotal.toFixed(2) }]), 0);
                                                    return newCart;
                                                }
                                                const pr = products.find(p => p.id === g.product_id);
                                                if (!pr) return prev;
                                                const qty = resolveQuantity(pr, g.sale_type, g.size_id, '1', sizes);
                                                const singleLT = resolveLineTotal(g.sale_type, price, qty);
                                                const newCart = [...without, { ...prev[g.indices[0]], quantity: String(qty * newCount), line_total: singleLT * newCount }];
                                                const newTotal = newCart.reduce((s, i) => s + i.line_total, 0);
                                                if (!paymentManuallySet && payments.length === 1) setTimeout(() => setPayments(prevPay => [{ ...prevPay[0], amount: newTotal.toFixed(2) }]), 0);
                                                return newCart;
                                            });
                                        }, cartMax);
                                    }}
                                    className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-surface-subtle border border-borderSubtle hover:border-primary/50 transition-all active:scale-95 cursor-pointer"
                                >
                                    <span className="text-[10px] font-bold text-muted-foreground">عدد:</span>
                                    <span className="font-number font-black text-xs text-foreground">{displayCount}</span>
                                </button>

                                {g.size_label ? (
                                    <span className="text-[11px] font-black text-primary bg-primary/15 border border-primary/25 px-2 py-0.5 rounded-badge font-number">{g.size_label}</span>
                                ) : g.sale_type === 'full_bottle' ? (
                                    <span className="text-[11px] font-black text-success bg-success/15 border border-success/25 px-2 py-0.5 rounded-badge font-number">
                                        {products.find(p => p.id === g.product_id)?.original_perfume_detail?.bottle_volume} مل
                                    </span>
                                ) : null}

                                <div className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-surface-subtle border border-borderSubtle">
                                    <span className="text-[10px] font-bold text-muted-foreground">سعر:</span>
                                    <span className="font-number font-bold text-xs text-foreground">{g.unit_price}</span>
                                </div>

                                <div className="flex items-center gap-1 px-2.5 h-8 rounded-control bg-primary/10 border border-primary/25">
                                    <span className="text-[10px] font-bold text-primary">إجمالي:</span>
                                    <span className="font-number font-black text-xs text-primary">{formatMoney(g.totalAmount)} {CURRENCY_LABEL}</span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
