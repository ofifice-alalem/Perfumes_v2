import { useState, useEffect, useMemo } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import {
    Plus,
    Trash2,
    CheckCircle2,
    Package,
    ChevronLeft,
    Search,
    ShoppingCart,
    Hash,
} from 'lucide-react';

interface Category { id: number; name: string; unit: string; }
interface Product { id: number; name: string; stock: string; category: Category; qrcode?: string | null; }

interface Props {
    products: Product[];
}

interface ConsumptionItem {
    product_id: number;
    product_name: string;
    category_name: string;
    unit: string;
    stock: number;
    quantity: string;
    notes: string;
}

export default function ConsumptionLogsCreate({ products }: Props) {
    const [search, setSearch] = useState('');
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState<ConsumptionItem[]>([]);
    const [processing, setProcessing] = useState(false);

    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

    const filteredProducts = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return products;
        return products.filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.category.name.toLowerCase().includes(q) ||
                (p.qrcode && p.qrcode.toLowerCase().includes(q))
        );
    }, [products, search]);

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
                if (matched) addProductToCart(matched);
                buffer = '';
            } else if (e.key.length === 1) {
                buffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [products, items]);

    function addProductToCart(product: Product) {
        const available = Math.max(0, Number(product.stock) || 0);
        if (available <= 0) {
            alert(`المادة "${product.name}" رصيدها صفر ولا يمكن تسجيل استهلاك لها.`);
            return;
        }

        setItems((prev) => {
            const existingIdx = prev.findIndex((i) => i.product_id === product.id);
            if (existingIdx !== -1) {
                const updated = [...prev];
                const nextQty = Math.min(available, (Number(updated[existingIdx].quantity) || 0) + 1);
                updated[existingIdx] = { ...updated[existingIdx], quantity: String(nextQty) };
                return updated;
            }
            return [
                ...prev,
                {
                    product_id: product.id,
                    product_name: product.name,
                    category_name: product.category.name,
                    unit: product.category.unit,
                    stock: available,
                    quantity: '1',
                    notes: '',
                },
            ];
        });
    }

    function updateItemQty(idx: number, val: string) {
        setItems((prev) =>
            prev.map((item, i) => {
                if (i !== idx) return item;
                const num = Number(val);
                if (val !== '' && num > item.stock) {
                    return { ...item, quantity: String(item.stock) };
                }
                return { ...item, quantity: val };
            })
        );
    }

    function openPadForItem(idx: number) {
        const item = items[idx];
        if (!item) return;
        setPadTitle(`الكمية المستهلكة (${item.product_name})`);
        setPadInitial(item.quantity);
        setPadMax(item.stock);
        setPadCallback(() => (val: string) => updateItemQty(idx, val));
        setShowPad(true);
    }

    function removeItem(idx: number) {
        setItems((prev) => prev.filter((_, i) => i !== idx));
    }

    function submit() {
        if (items.length === 0) {
            alert('يجب إضافة مادة تشغيلية واحدة على الأقل');
            return;
        }
        const invalid = items.find((i) => !Number(i.quantity) || Number(i.quantity) <= 0);
        if (invalid) {
            alert(`يرجى إدخال كمية صحيحة للمادة "${invalid.product_name}"`);
            return;
        }

        setProcessing(true);
        router.post('/consumption-logs', {
            notes: notes || null,
            items: items.map((i) => ({
                product_id: i.product_id,
                quantity: i.quantity,
                notes: i.notes || null,
            })),
        }, {
            onFinish: () => setProcessing(false),
        });
    }

    return (
        <AppShell pageTitle="تسجيل استهلاك جديد">
            {/* POS-style Full-Height Split Layout (matching Invoices/Create.tsx) */}
            <div className="flex flex-col lg:flex-row gap-0 -m-3 lg:-mx-6 lg:-mb-4 lg:mt-0 lg:h-[calc(100dvh-95px)] overflow-hidden dir-rtl">

                {/* ══ RIGHT/MAIN PANEL: Operational Products Catalog ══ */}
                <div className="flex-1 flex flex-col overflow-hidden border-l border-black/5 dark:border-white/5">
                    {/* Top Bar */}
                    <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-black/5 dark:border-white/5 shrink-0 bg-white/40 dark:bg-slate-900/40">
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                            <Link
                                href="/consumption-logs"
                                className="flex items-center gap-1 text-slate-400 dark:text-white/40 hover:text-primary transition-all font-bold text-xs sm:text-sm shrink-0"
                            >
                                <ChevronLeft className="w-4 h-4 rotate-180" />
                                <span>سجل الاستهلاك</span>
                            </Link>
                            <span className="text-slate-300 dark:text-white/10">/</span>
                            <span className="font-black text-slate-800 dark:text-white text-sm truncate">
                                تسجيل استهلاك جديد
                            </span>
                        </div>
                        <span className="text-xs font-black bg-primary/10 text-primary px-3 py-1 rounded-full">
                            {products.length} مادة تشغيلية
                        </span>
                    </div>

                    {/* Search Bar */}
                    <div className="p-4 border-b border-black/5 dark:border-white/5 shrink-0">
                        <div className="relative">
                            <Search className="w-5 h-5 text-slate-400 absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="ابحث عن مادة تشغيلية بالاسم أو التصنيف أو الباركود..."
                                className="spatial-input w-full h-12 pr-12 pl-4 rounded-[18px] text-sm font-bold text-slate-800 dark:text-white border-2"
                            />
                        </div>
                    </div>

                    {/* Product Grid */}
                    <div className="flex-1 overflow-y-auto p-4">
                        {filteredProducts.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 font-bold py-16">
                                <Package className="w-12 h-12 mb-3 opacity-30" />
                                <span>لا توجد مواد تشغيلية مطابقة</span>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                                {filteredProducts.map((p) => {
                                    const inCart = items.find((i) => i.product_id === p.id);
                                    const stockNum = Math.max(0, Number(p.stock) || 0);
                                    return (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => addProductToCart(p)}
                                            disabled={stockNum <= 0}
                                            className={`relative p-4 rounded-[22px] border-2 text-right flex flex-col justify-between gap-3 transition-all active:scale-95 cursor-pointer ${
                                                inCart
                                                    ? 'bg-primary/10 border-primary/50 shadow-md'
                                                    : 'bg-white/70 dark:bg-slate-800/50 border-black/5 dark:border-white/10 hover:border-primary/40 shadow-sm'
                                            } ${stockNum <= 0 ? 'opacity-40 cursor-not-allowed' : ''}`}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="text-sm font-black text-slate-800 dark:text-white leading-snug line-clamp-2">
                                                    {p.name}
                                                </span>
                                                <div className="w-8 h-8 rounded-[12px] bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                    <Plus className="w-4 h-4" />
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between text-xs font-bold">
                                                <span className="text-slate-400 truncate">{p.category.name}</span>
                                                <span className={`px-2 py-0.5 rounded-full font-black ${stockNum > 0 ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-rose-500/15 text-rose-500'}`}>
                                                    {p.stock} {p.category.unit}
                                                </span>
                                            </div>
                                            {inCart && (
                                                <span className="absolute -top-2 -left-2 px-2.5 py-0.5 rounded-full bg-primary text-white text-xs font-black shadow">
                                                    {inCart.quantity} {inCart.unit}
                                                </span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>

                {/* ══ LEFT PANEL: Consumption Cart & Confirm (matching Invoices/Create.tsx) ══ */}
                <div className="w-full lg:w-[420px] xl:w-[460px] flex flex-col bg-white/60 dark:bg-slate-900/60 backdrop-blur-md shrink-0">
                    {/* Cart Header */}
                    <div className="px-5 py-4 border-b border-black/5 dark:border-white/5 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-[14px] bg-primary/10 text-primary flex items-center justify-center">
                                <ShoppingCart className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-slate-800 dark:text-white">قائمة الاستهلاك</h2>
                                <p className="text-xs font-bold text-slate-400">{items.length} مواد محددة</p>
                            </div>
                        </div>
                        {items.length > 0 && (
                            <button
                                type="button"
                                onClick={() => setItems([])}
                                className="text-xs font-black text-rose-500 hover:underline"
                            >
                                إفراغ القائمة
                            </button>
                        )}
                    </div>

                    {/* Cart Items */}
                    <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
                        {items.length === 0 ? (
                            <div className="h-full flex flex-col items-center justify-center text-slate-400 font-bold py-12 text-center">
                                <Package className="w-12 h-12 mb-3 opacity-25" />
                                <p className="text-sm">اضغط على أي مادة تشغيلية لإضافتها إلى قائمة الاستهلاك</p>
                            </div>
                        ) : (
                            items.map((item, idx) => (
                                <div
                                    key={item.product_id}
                                    className="p-4 rounded-[20px] bg-white dark:bg-slate-800/80 border-2 border-black/5 dark:border-white/10 flex flex-col gap-3 shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <div className="text-sm font-black text-slate-800 dark:text-white">{item.product_name}</div>
                                            <div className="text-xs font-bold text-slate-400">
                                                متاح: {item.stock} {item.unit}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => removeItem(idx)}
                                            className="w-8 h-8 rounded-[10px] bg-rose-500/10 text-rose-500 hover:bg-rose-500 hover:text-white flex items-center justify-center transition-all"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            max={item.stock}
                                            value={item.quantity}
                                            onChange={(e) => updateItemQty(idx, e.target.value)}
                                            className="spatial-input flex-1 h-11 px-3 rounded-[14px] text-base font-black text-center text-slate-800 dark:text-white border-2"
                                        />
                                        <span className="text-xs font-black text-slate-500 w-10 text-center">{item.unit}</span>
                                        <button
                                            type="button"
                                            onClick={() => openPadForItem(idx)}
                                            className="h-11 w-11 rounded-[14px] bg-black/5 dark:bg-white/10 text-slate-600 dark:text-white flex items-center justify-center hover:bg-black/10"
                                            title="لوحة الأرقام"
                                        >
                                            <Hash className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Cart Footer: Notes & Submit */}
                    <div className="p-4 border-t border-black/5 dark:border-white/5 flex flex-col gap-3 shrink-0 bg-white/80 dark:bg-slate-900/80">
                        <input
                            type="text"
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="ملاحظات عامة (اختياري)..."
                            className="spatial-input w-full h-11 px-4 rounded-[14px] text-sm font-bold text-slate-800 dark:text-white border-2"
                        />
                        <button
                            type="button"
                            disabled={items.length === 0 || processing}
                            onClick={submit}
                            className="spatial-button w-full h-14 rounded-[20px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-base flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-600/20 active:scale-95"
                        >
                            <CheckCircle2 className="w-6 h-6" />
                            <span>{processing ? 'جاري الحفظ...' : `تأكيد تسجيل الاستهلاك (${items.length})`}</span>
                        </button>
                    </div>
                </div>
            </div>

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
        </AppShell>
    );
}
