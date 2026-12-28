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
            <div className="hidden lg:grid grid-cols-[60px_2fr_82px_82px_92px_52px] gap-2 px-3.5 py-2 text-xs font-black text-muted-foreground bg-surface-subtle modern:bg-transparent rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15">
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
                        <div className="hidden lg:grid grid-cols-[60px_2fr_82px_82px_92px_52px] gap-2 px-3.5 py-3 rounded-card modern:rounded-none legacy:bg-white/90 dark:legacy:bg-white/[0.05] legacy:border legacy:border-slate-300/75 dark:legacy:border-white/15 modern:bg-transparent dark:modern:bg-transparent modern:border modern:border-black/15 dark:modern:border-white/15 hover:border-primary/40 transition-all shadow-xs modern:shadow-none items-center">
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
                                    className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/70 bg-rose-500/5 dark:bg-rose-500/10 transition-colors cursor-pointer shrink-0 active:scale-95"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        {/* Mobile view - Clean KPI strip Card */}
                        <div className="lg:hidden rounded-2xl modern:rounded-none bg-white/90 dark:bg-white/[0.05] modern:bg-transparent dark:modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden shadow-none">
                            {/* Top row: Product name + type/size + delete button */}
                            <div className="px-3.5 py-2.5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between gap-2.5">
                                <div className="flex-1 min-w-0">
                                    <h3 className="font-black text-foreground text-sm truncate">{g.product_name}</h3>
                                    <p className="text-[11px] font-bold text-muted-foreground mt-0.5 flex items-center gap-1.5 truncate">
                                        <span>{saleTypeLabels[g.sale_type] ?? g.sale_type}</span>
                                        {g.size_label && (
                                            <>
                                                <span>·</span>
                                                <span className="font-number text-foreground/80">{g.size_label}</span>
                                            </>
                                        )}
                                        {!g.size_label && g.sale_type === 'full_bottle' && (
                                            <>
                                                <span>·</span>
                                                <span className="font-number text-foreground/80">
                                                    {products.find(p => p.id === g.product_id)?.original_perfume_detail?.bottle_volume} مل
                                                </span>
                                            </>
                                        )}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => removeGroup(g.indices)}
                                    title="حذف العنصر"
                                    className="w-8 h-8 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/70 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 cursor-pointer active:scale-95"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            {/* Bottom row: unified 3-column KPI strip (Qty | Price | Total) */}
                            <div className="grid grid-cols-3">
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
                                    className="px-3.5 py-2.5 text-start border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 hover:bg-primary/5 transition-colors cursor-pointer"
                                    title="اضغط لتعديل العدد"
                                >
                                    <span className="block text-[10px] font-bold text-muted-foreground mb-1">العدد</span>
                                    <span className="font-number font-extrabold text-sm text-foreground underline decoration-dotted decoration-primary/50 underline-offset-4 leading-none">
                                        {displayCount}
                                    </span>
                                </button>

                                <div className="px-3.5 py-2.5 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                                    <span className="block text-[10px] font-bold text-muted-foreground mb-1">السعر</span>
                                    <span className="font-number font-extrabold text-sm text-foreground leading-none">
                                        {g.unit_price}
                                    </span>
                                </div>

                                <div className="px-3.5 py-2.5">
                                    <span className="block text-[10px] font-bold text-muted-foreground mb-1">الإجمالي</span>
                                    <span className="font-number font-extrabold text-sm text-[#0270ab] dark:text-[#2ab4f5] leading-none">
                                        {formatMoney(g.totalAmount)}{' '}
                                        <span className="text-[10px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
