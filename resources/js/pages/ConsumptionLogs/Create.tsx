import { useState, useEffect } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import {
    Plus,
    Trash2,
    Check,
    X,
    Package,
    ShoppingCart,
    ChevronLeft,
    FileText,
    ChevronUp,
} from 'lucide-react';

interface Category { id: number; name: string; unit: string; }
interface Product { id: number; name: string; stock: string; category: Category; qrcode?: string | null; }

interface Props {
    products: Product[];
    flash?: { success?: string; error?: string };
}

interface CartItem {
    product_id: number;
    product_name: string;
    category_name: string;
    unit: string;
    stock: number;
    quantity: string;
    notes: string;
}

export default function ConsumptionLogsCreate({ products, flash }: Props) {
    const [notes, setNotes] = useState('');
    const [cart, setCart] = useState<CartItem[]>([]);
    const [processing, setProcessing] = useState(false);

    // Add product form (matching Purchases/Create.tsx)
    const [selProduct, setSelProduct] = useState('');
    const [selQty, setSelQty] = useState('');
    const [selItemNotes, setSelItemNotes] = useState('');
    const [productKey, setProductKey] = useState(0);

    // NumberPad
    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

    function openPad(title: string, initial: string, cb: (v: string) => void, max?: number) {
        setPadTitle(title);
        setPadInitial(initial);
        setPadMax(max);
        setPadCallback(() => cb);
        setShowPad(true);
    }

    // Barcode Scanner Listener
    useEffect(() => {
        let buffer = '';
        let lastTime = Date.now();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.ctrlKey || e.altKey || e.metaKey) return;
            const now = Date.now();
            if (now - lastTime > 100) buffer = '';
            lastTime = now;

            if (e.key === 'Enter' && buffer.length > 2) {
                const matched = products.find((p) => p.qrcode === buffer.trim());
                if (matched) {
                    setSelProduct(String(matched.id));
                    setSelQty('1');
                    setProductKey((k) => k + 1);
                }
                buffer = '';
            } else if (e.key.length === 1) {
                buffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [products]);

    const selectedProduct = products.find((p) => String(p.id) === selProduct);
    const availableStock = selectedProduct ? Math.floor(Math.max(0, Number(selectedProduct.stock) || 0)) : 0;
    const parsedQty = Math.floor(Number(selQty) || 0);
    const canAdd = Boolean(selectedProduct && parsedQty > 0 && parsedQty <= availableStock);

    function handleQtyChange(val: string) {
        if (!val) {
            setSelQty('');
            return;
        }
        let num = Math.floor(Number(val));
        if (selectedProduct && num > availableStock) {
            num = availableStock;
        }
        setSelQty(String(Math.max(0, num)));
    }

    function addToCart() {
        if (!selectedProduct || !canAdd) return;

        setCart((prev) => {
            const existingIdx = prev.findIndex((i) => i.product_id === selectedProduct.id);
            if (existingIdx !== -1) {
                const updated = [...prev];
                const newQty = Math.min(availableStock, (Number(updated[existingIdx].quantity) || 0) + parsedQty);
                updated[existingIdx] = {
                    ...updated[existingIdx],
                    quantity: String(newQty),
                    notes: selItemNotes || updated[existingIdx].notes,
                };
                return updated;
            }
            return [
                ...prev,
                {
                    product_id: selectedProduct.id,
                    product_name: selectedProduct.name,
                    category_name: selectedProduct.category.name,
                    unit: selectedProduct.category.unit,
                    stock: availableStock,
                    quantity: String(parsedQty),
                    notes: selItemNotes,
                },
            ];
        });

        setSelProduct('');
        setSelQty('');
        setSelItemNotes('');
        setProductKey((k) => k + 1);
    }

    function removeFromCart(idx: number) {
        setCart((prev) => prev.filter((_, i) => i !== idx));
    }

    function submit() {
        if (cart.length === 0) return;

        setProcessing(true);
        router.post('/consumption-logs', {
            notes: notes || null,
            items: cart.map((i) => ({
                product_id: i.product_id,
                quantity: i.quantity,
                notes: i.notes || null,
            })),
        }, {
            onSuccess: () => {
                setCart([]);
                setNotes('');
            },
            onFinish: () => setProcessing(false),
        });
    }

    return (
        <>
            <AppShell pageTitle="تسجيل استهلاك جديد">
                {/* Desktop Layout (matching Purchases/Create.tsx) */}
                <div className="hidden lg:flex flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 h-[calc(100dvh-95px)] overflow-hidden dir-rtl">

                    {/* ══ RIGHT/MAIN PANEL (Add Product Form + Bottom Action Bar) ══ */}
                    <div className="flex-1 flex flex-col overflow-hidden border-l border-black/5 dark:border-white/5">

                        {/* Top bar */}
                        <div className="flex items-center justify-between px-5 py-3 border-b border-black/5 dark:border-white/5 shrink-0">
                            <div className="flex items-center gap-3">
                                <Link href="/consumption-logs" className="flex items-center gap-1 text-slate-400 dark:text-white/40 hover:text-primary transition-all font-bold text-sm">
                                    <ChevronLeft className="w-4 h-4 rotate-180" /> سجل الاستهلاك
                                </Link>
                                <span className="text-slate-300 dark:text-white/10">/</span>
                                <span className="font-black text-slate-800 dark:text-white text-sm">تسجيل استهلاك جديد</span>
                            </div>
                            {flash?.error && <span className="text-xs font-bold text-red-500">{flash.error}</span>}
                        </div>

                        {/* Notes bar (matching Supplier bar in Purchases/Create.tsx) */}
                        <div className="flex items-center gap-3 px-5 py-3 border-b border-black/5 dark:border-white/5 bg-black/2 dark:bg-white/2 shrink-0">
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                                <FileText className="w-4 h-4 text-primary" />
                            </div>
                            <input
                                type="text"
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="ملاحظات عامة على عملية الاستهلاك (اختياري)..."
                                className="flex-1 h-11 px-4 rounded-[14px] bg-white/70 dark:bg-slate-900/60 border border-black/10 dark:border-white/10 text-sm font-bold text-slate-800 dark:text-white focus:border-primary focus:outline-none"
                            />
                        </div>

                        {/* Add product form */}
                        <div className="px-5 py-4 flex-1 overflow-y-auto">
                            <div className="flex items-center gap-2 mb-3">
                                <Package className="w-4 h-4 text-primary" />
                                <span className="text-xs font-black text-slate-500 dark:text-white/50 uppercase tracking-widest">إضافة مادة تشغيلية للقائمة</span>
                            </div>
                            <div className="flex items-center gap-2 w-full">
                                <div className="flex-1 min-w-0">
                                    <ModernSelect
                                        key={productKey}
                                        label=""
                                        placeholder="اختر المادة التشغيلية أو امسح الباركود / QR..."
                                        options={products.map((p) => ({
                                            label: p.name,
                                            badge: p.category.name,
                                            meta: `مخزون: ${p.stock} ${p.category.unit}`,
                                            searchKey: p.qrcode ?? undefined,
                                        }))}
                                        defaultValue={selectedProduct?.name ?? ''}
                                        onSelect={(val) => {
                                            const p = products.find((pr) => pr.name === val);
                                            setSelProduct(p ? String(p.id) : '');
                                            setSelQty(p && Number(p.stock) >= 1 ? '1' : '');
                                            setSelItemNotes('');
                                        }}
                                    />
                                </div>
                                {selectedProduct && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelProduct('');
                                            setSelQty('');
                                            setSelItemNotes('');
                                            setProductKey((k) => k + 1);
                                        }}
                                        title="إلغاء الاختيار وتفريغ الحقول"
                                        className="h-16 sm:h-20 w-16 sm:w-20 rounded-[22px] bg-red-500/15 hover:bg-red-500/30 border-2 border-red-500/30 text-red-500 flex items-center justify-center transition-all active:scale-95 shrink-0 cursor-pointer shadow-sm"
                                    >
                                        <X className="w-6 h-6 stroke-[2.5]" />
                                    </button>
                                )}
                            </div>

                            {selectedProduct && (
                                <div className="flex flex-col gap-4 w-full pt-6">
                                    <div className="flex flex-col gap-1.5">
                                        <label className="text-xs font-black text-slate-800 dark:text-white uppercase tracking-widest">
                                            الكمية المستهلكة ({selectedProduct.category.unit}) — متاح: {availableStock}
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => openPad(`الكمية المستهلكة (${selectedProduct.category.unit})`, selQty, handleQtyChange, availableStock)}
                                            className="spatial-input h-16 sm:h-20 rounded-[22px] px-5 sm:px-6 text-2xl sm:text-[28px] font-black text-center cursor-pointer hover:border-primary/40 transition-all border-2 active:scale-95 shadow-sm"
                                        >
                                            {selQty || '0'}
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-3">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelProduct('');
                                                setSelQty('');
                                                setSelItemNotes('');
                                                setProductKey((k) => k + 1);
                                            }}
                                            className="h-16 sm:h-20 px-6 rounded-[22px] bg-red-500/15 hover:bg-red-500/30 border-2 border-red-500/30 text-red-500 font-black text-base sm:text-lg flex items-center justify-center gap-2 transition-all shrink-0 active:scale-95 cursor-pointer shadow-sm"
                                        >
                                            <X className="w-6 h-6 stroke-[2.5]" />
                                            <span>إلغاء</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={addToCart}
                                            disabled={!canAdd}
                                            className="spatial-button flex-1 flex items-center justify-center gap-2.5 px-8 h-16 sm:h-20 rounded-[22px] text-xl font-black disabled:opacity-40 active:scale-95 hover:scale-[1.01] shadow-lg"
                                        >
                                            <Plus className="w-6 h-6" /> إضافة للقائمة
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Fixed Bottom Submit Action Bar (matching Purchases/Create.tsx) */}
                        <div className="px-3 sm:px-5 pt-2.5 sm:pt-3 pb-2 sm:pb-2.5 border-t border-black/5 dark:border-white/5 shrink-0 flex items-stretch gap-2 sm:gap-3">
                            <div className="flex flex-col gap-2 shrink-0">
                                <Link
                                    href="/consumption-logs"
                                    className="h-16 sm:h-20 w-36 sm:w-48 flex items-center justify-center gap-2.5 rounded-[22px] bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/20 text-slate-600 dark:text-white/70 font-black text-base sm:text-lg transition-all border border-black/10 dark:border-white/20 shrink-0 shadow-sm active:scale-95"
                                >
                                    <X className="w-6 h-6" /> إلغاء
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setCart([])}
                                    disabled={cart.length === 0}
                                    className="h-16 sm:h-20 w-36 sm:w-48 flex items-center justify-center gap-2.5 rounded-[22px] bg-red-500/15 hover:bg-red-500/30 border border-red-500/30 text-red-500 font-black text-base sm:text-lg transition-all shrink-0 shadow-sm active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
                                >
                                    <Trash2 className="w-6 h-6" /> مسح
                                </button>
                            </div>
                            <button
                                type="button"
                                onClick={submit}
                                disabled={cart.length === 0 || processing}
                                className="spatial-button flex-1 flex items-center justify-between px-6 sm:px-10 rounded-[28px] text-xl sm:text-[24px] font-black shadow-2xl disabled:opacity-40 hover:scale-[1.01] active:scale-95 transition-all"
                            >
                                <div className="flex items-center gap-3.5">
                                    <Check className="w-8 h-8 sm:w-10 sm:h-10" />
                                    <span>{processing ? 'جاري الحفظ...' : 'تأكيد تسجيل الاستهلاك'}</span>
                                </div>
                                <div className="flex items-center gap-3.5">
                                    <span className="text-xs sm:text-sm font-black bg-white/20 dark:bg-black/20 px-3.5 py-2 rounded-full">
                                        {cart.length} مواد
                                    </span>
                                    <ChevronUp className="w-7 h-7 sm:w-8 sm:h-8" />
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* ══ LEFT/CART PANEL (matching Purchases/Create.tsx) ══ */}
                    <div className="w-full lg:w-[560px] flex flex-col overflow-hidden bg-black/2 dark:bg-white/[0.02] shrink-0">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-black/5 dark:border-white/5 shrink-0">
                            <div className="flex items-center gap-2">
                                <ShoppingCart className="w-5 h-5 text-primary" />
                                <span className="font-black text-slate-800 dark:text-white text-base">
                                    عناصر الاستهلاك
                                    {cart.length > 0 && (
                                        <span className="mr-2 text-xs font-black text-primary bg-primary/10 px-2.5 py-1 rounded-full">
                                            {cart.length}
                                        </span>
                                    )}
                                </span>
                            </div>
                            <span className="text-xs sm:text-sm font-black text-slate-500 dark:text-white/40">المواد التشغيلية</span>
                        </div>

                        <div className="flex-1 overflow-y-auto px-4 py-4">
                            {cart.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full gap-3 text-slate-300 dark:text-white/20">
                                    <Package className="w-16 h-16" />
                                    <span className="font-black text-lg">القائمة فارغة</span>
                                    <span className="text-sm font-bold">اختر مادة تشغيلية من اليمين لإضافتها</span>
                                </div>
                            ) : (
                                <div className="flex flex-col gap-3">
                                    <div className="grid grid-cols-[2fr_120px_72px] gap-2.5 px-4 py-2.5 text-xs font-black text-slate-500 dark:text-white/40 bg-slate-100/70 dark:bg-slate-800/70 rounded-[14px] border border-black/5 dark:border-white/10">
                                        <span>المادة</span>
                                        <span className="text-center">الكمية</span>
                                        <span className="text-center">حذف</span>
                                    </div>
                                    {cart.map((item, idx) => (
                                        <div
                                            key={item.product_id}
                                            className="grid grid-cols-[2fr_120px_72px] gap-2.5 px-4 py-3.5 rounded-[20px] bg-white dark:bg-slate-800 border-2 border-black/5 dark:border-white/10 hover:border-primary/40 transition-all shadow-sm items-center"
                                        >
                                            <div className="min-w-0 flex flex-col justify-center">
                                                <span className="font-black text-slate-900 dark:text-white text-base truncate">{item.product_name}</span>
                                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-0.5">{item.category_name}</span>
                                            </div>
                                            <div className="flex items-center justify-center">
                                                <div className="w-full h-14 rounded-[14px] bg-black/5 dark:bg-white/10 border border-black/10 dark:border-white/20 font-black text-sm text-slate-800 dark:text-white flex items-center justify-center">
                                                    {item.quantity} {item.unit}
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-center">
                                                <button
                                                    type="button"
                                                    onClick={() => removeFromCart(idx)}
                                                    className="w-12 h-12 rounded-[14px] bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white flex items-center justify-center transition-all"
                                                >
                                                    <Trash2 className="w-5 h-5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Mobile Layout */}
                <div className="flex flex-col gap-4 pb-32 lg:hidden dir-rtl">
                    <div className="flex items-center justify-between">
                        <Link href="/consumption-logs" className="text-sm font-black text-primary flex items-center gap-1">
                            <ChevronLeft className="w-4 h-4 rotate-180" /> رجوع
                        </Link>
                        <h1 className="text-lg font-black text-slate-800 dark:text-white">تسجيل استهلاك جديد</h1>
                    </div>

                    <ModernSelect
                        key={productKey}
                        label="المادة التشغيلية"
                        placeholder="اختر المادة التشغيلية..."
                        options={products.map((p) => ({
                            label: p.name,
                            badge: p.category.name,
                            meta: `مخزون: ${p.stock} ${p.category.unit}`,
                            searchKey: p.qrcode ?? undefined,
                        }))}
                        defaultValue={selectedProduct?.name ?? ''}
                        onSelect={(val) => {
                            const p = products.find((pr) => pr.name === val);
                            setSelProduct(p ? String(p.id) : '');
                            setSelQty(p && Number(p.stock) >= 1 ? '1' : '');
                        }}
                    />

                    {selectedProduct && (
                        <div className="flex flex-col gap-3">
                            <button
                                type="button"
                                onClick={() => openPad(`الكمية (${selectedProduct.category.unit})`, selQty, handleQtyChange, availableStock)}
                                className="spatial-input h-16 rounded-[18px] text-2xl font-black text-center border-2"
                            >
                                {selQty || '0'} {selectedProduct.category.unit}
                            </button>
                            <button
                                type="button"
                                onClick={addToCart}
                                disabled={!canAdd}
                                className="spatial-button h-14 rounded-[18px] font-black text-base flex items-center justify-center gap-2 disabled:opacity-40"
                            >
                                <Plus className="w-5 h-5" /> إضافة للقائمة
                            </button>
                        </div>
                    )}

                    {cart.map((item, idx) => (
                        <div key={item.product_id} className="p-4 rounded-[18px] bg-white dark:bg-slate-800 border-2 flex items-center justify-between">
                            <div>
                                <div className="font-black text-slate-900 dark:text-white">{item.product_name}</div>
                                <div className="text-xs font-bold text-slate-400">{item.quantity} {item.unit}</div>
                            </div>
                            <button type="button" onClick={() => removeFromCart(idx)} className="w-10 h-10 rounded-[12px] bg-red-500/10 text-red-500 flex items-center justify-center">
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    ))}

                    <button
                        type="button"
                        onClick={submit}
                        disabled={cart.length === 0 || processing}
                        className="spatial-button h-14 rounded-[18px] font-black text-base flex items-center justify-center gap-2 disabled:opacity-40"
                    >
                        <Check className="w-5 h-5" /> {processing ? 'جاري الحفظ...' : `تأكيد تسجيل الاستهلاك (${cart.length})`}
                    </button>
                </div>
            </AppShell>

            {showPad && padCallback && (
                <NumberPadModal
                    isOpen={showPad}
                    onClose={() => setShowPad(false)}
                    title={padTitle}
                    initialValue={padInitial}
                    max={padMax}
                    onConfirm={(val) => {
                        padCallback(val);
                        setShowPad(false);
                    }}
                />
            )}
        </>
    );
}
