import { useState, useEffect } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { Plus, Trash2, Check, Package, ChevronRight, Hash } from 'lucide-react';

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
    quantity: string;
    notes: string;
}

export default function ConsumptionLogsCreate({ products }: Props) {
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState<ConsumptionItem[]>([]);
    const [processing, setProcessing] = useState(false);

    const [selProduct, setSelProduct] = useState('');
    const [selQty, setSelQty] = useState('');
    const [selNotes, setSelNotes] = useState('');
    const [productKey, setProductKey] = useState(0);

    const [showPad, setShowPad] = useState(false);
    const [padTitle, setPadTitle] = useState('');
    const [padInitial, setPadInitial] = useState('');
    const [padMax, setPadMax] = useState<number | undefined>(undefined);
    const [padCallback, setPadCallback] = useState<((v: string) => void) | null>(null);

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

    const selectedProductObj = products.find((p) => String(p.id) === selProduct);

    function openNumberPad() {
        if (!selectedProductObj) return;
        setPadTitle(`الكمية المستهلكة (${selectedProductObj.name})`);
        setPadInitial(selQty);
        setPadMax(Number(selectedProductObj.stock));
        setPadCallback(() => (val: string) => setSelQty(val));
        setShowPad(true);
    }

    function addItem() {
        if (!selectedProductObj) return;
        const qty = Number(selQty);
        if (!qty || qty <= 0) {
            alert('يرجى إدخال كمية صحيحة أكبر من صفر');
            return;
        }
        if (qty > Number(selectedProductObj.stock)) {
            alert(`الكمية المدخلة (${qty}) أكبر من الرصيد المتاح (${selectedProductObj.stock})`);
            return;
        }

        setItems((prev) => [
            ...prev,
            {
                product_id: selectedProductObj.id,
                product_name: selectedProductObj.name,
                category_name: selectedProductObj.category.name,
                unit: selectedProductObj.category.unit,
                quantity: String(qty),
                notes: selNotes,
            },
        ]);

        setSelProduct('');
        setSelQty('');
        setSelNotes('');
        setProductKey((k) => k + 1);
    }

    function removeItem(idx: number) {
        setItems((prev) => prev.filter((_, i) => i !== idx));
    }

    function submit() {
        if (items.length === 0) {
            alert('يجب إضافة مادة تشغيلية واحدة على الأقل');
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
            <div className="flex flex-col gap-6 pb-32 lg:pb-6 select-none dir-rtl">

                {/* Touch Header */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Link
                            href="/consumption-logs"
                            className="w-14 h-14 sm:w-16 sm:h-16 rounded-[22px] bg-black/5 dark:bg-white/10 hover:bg-black/10 text-slate-700 dark:text-white flex items-center justify-center transition-all active:scale-90 border-2 border-black/5 dark:border-white/5 shadow-sm"
                        >
                            <ChevronRight className="w-7 h-7 sm:w-8 sm:h-8" />
                        </Link>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">تسجيل استهلاك جديد</h1>
                            <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                                اختيار المواد التشغيلية المستهلكة وتأكيد خصمها من المخزون
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        disabled={items.length === 0 || processing}
                        onClick={submit}
                        className="spatial-button h-14 px-8 rounded-[20px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-base flex items-center gap-2.5 transition-all active:scale-95 shadow-lg"
                    >
                        <Check className="w-6 h-6" />
                        <span>{processing ? 'جاري الحفظ...' : `تأكيد التسجيل (${items.length})`}</span>
                    </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left: Product Selector (5 cols) */}
                    <div className="lg:col-span-5 flex flex-col gap-6">
                        <SpatialCard headerDot={false} title="إضافة مادة تشغيلية" icon={<Package className="w-6 h-6 text-primary" />}>
                            <div className="flex flex-col gap-4">
                                <div>
                                    <label className="block text-xs font-black text-slate-500 dark:text-white/50 uppercase tracking-widest mb-2">المادة التشغيلية *</label>
                                    <ModernSelect
                                        key={productKey}
                                        label=""
                                        placeholder="اختر المادة التشغيلية أو امسح الباركود..."
                                        options={products.map((p) => ({
                                            label: `${p.name} (${p.stock} ${p.category.unit})`,
                                            searchKey: p.qrcode ?? undefined,
                                        }))}
                                        defaultValue={selectedProductObj ? `${selectedProductObj.name} (${selectedProductObj.stock} ${selectedProductObj.category.unit})` : ''}
                                        onSelect={(val) => {
                                            const p = products.find((pr) => `${pr.name} (${pr.stock} ${pr.category.unit})` === val);
                                            setSelProduct(p ? String(p.id) : '');
                                        }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">
                                        الكمية المستهلكة {selectedProductObj ? `(${selectedProductObj.category.unit})` : ''}
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            step="0.01"
                                            min="0.01"
                                            value={selQty}
                                            onChange={(e) => setSelQty(e.target.value)}
                                            placeholder="0.00"
                                            className="flex-1 h-12 px-4 rounded-[16px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-base font-black text-slate-900 dark:text-white focus:border-primary focus:outline-none"
                                        />
                                        <button
                                            type="button"
                                            disabled={!selectedProductObj}
                                            onClick={openNumberPad}
                                            className="h-12 w-12 rounded-[16px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40"
                                            title="لوحة الأرقام"
                                        >
                                            <Hash className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-black text-slate-500 dark:text-slate-400 mb-2">ملاحظات الصنف (اختياري)</label>
                                    <input
                                        type="text"
                                        value={selNotes}
                                        onChange={(e) => setSelNotes(e.target.value)}
                                        placeholder="سبب أو تفاصيل الاستهلاك..."
                                        className="w-full h-12 px-4 rounded-[16px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-primary focus:outline-none"
                                    />
                                </div>

                                <button
                                    type="button"
                                    disabled={!selectedProductObj || !selQty}
                                    onClick={addItem}
                                    className="spatial-button h-12 w-full rounded-[16px] bg-primary text-white font-black text-sm flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-40 transition-all active:scale-95"
                                >
                                    <Plus className="w-5 h-5" />
                                    <span>إضافة للقائمة</span>
                                </button>
                            </div>
                        </SpatialCard>

                        <SpatialCard headerDot={false} title="ملاحظات عامة">
                            <textarea
                                rows={3}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                placeholder="ملاحظات عامة على عملية الاستهلاك..."
                                className="w-full p-4 rounded-[16px] bg-slate-50 dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-primary focus:outline-none"
                            />
                        </SpatialCard>
                    </div>

                    {/* Right: Selected Items Cart (7 cols) */}
                    <div className="lg:col-span-7">
                        <SpatialCard
                            headerDot={false}
                            title={`المواد المحددة (${items.length})`}
                            icon={<Package className="w-6 h-6 text-primary" />}
                            className="h-full"
                        >
                            {items.length === 0 ? (
                                <div className="py-16 text-center text-slate-400 font-bold">
                                    لم يتم إضافة أي مواد تشغيلية بعد. اختر مادة من القائمة الجانبية لإضافتها.
                                </div>
                            ) : (
                                <div className="flex flex-col gap-3">
                                    {items.map((item, idx) => (
                                        <div
                                            key={idx}
                                            className="p-4 rounded-[20px] bg-slate-50 dark:bg-slate-800/60 border-2 border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-4"
                                        >
                                            <div className="flex flex-col gap-1">
                                                <span className="text-base font-black text-slate-900 dark:text-white">{item.product_name}</span>
                                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                                                    {item.category_name} {item.notes ? `• ${item.notes}` : ''}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <span className="px-3.5 py-1.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black text-sm">
                                                    {item.quantity} {item.unit}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() => removeItem(idx)}
                                                    className="w-10 h-10 rounded-[14px] bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center hover:bg-rose-500 hover:text-white transition-all"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SpatialCard>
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
