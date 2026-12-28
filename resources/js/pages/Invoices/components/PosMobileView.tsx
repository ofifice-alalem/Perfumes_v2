import React, { useState } from 'react';
import { Link } from '@inertiajs/react';
import {
    ChevronLeft,
    RefreshCw,
    Clock,
    User,
    AlertCircle,
    CreditCard,
    Package,
    Check,
    ShoppingCart,
    Plus,
    Edit,
    Trash2,
    Pause,
    X,
} from 'lucide-react';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { ProductSelector } from './ProductSelector';
import { Cart } from './Cart';
import {
    CartItem,
    Customer,
    EditInvoice,
    HoldInvoice,
    PaymentEntry,
    PaymentMethod,
    Product,
    Size,
} from '@/types/pos';
import { resolveQuantity, resolveLineTotal } from '@/lib/posMath';

interface PosMobileViewProps {
    isEditMode: boolean;
    editInvoice?: EditInvoice;
    customerId: string;
    setCustomerId: (id: string) => void;
    customerType: 'regular' | 'vip';
    notes: string;
    setNotes: (n: string) => void;
    customers: Customer[];
    customerOptions: { label: string; badge: string }[];
    selectedCustomerName: string;
    originalDebt: number;
    productsList: Product[];
    sizes: Size[];
    activePaymentMethods: PaymentMethod[];
    cart: CartItem[];
    setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
    payments: PaymentEntry[];
    setPayments: React.Dispatch<React.SetStateAction<PaymentEntry[]>>;
    debtPayment: PaymentEntry | null;
    setDebtPayment: React.Dispatch<React.SetStateAction<PaymentEntry | null>>;
    total: number;
    grandTotal: number;
    totalPaid: number;
    remaining: number;
    isCashCustomer: boolean;
    productSelectorKey: number;
    resetKey: number;
    refreshProductsCatalog: () => void;
    isRefreshing: boolean;
    holdInvoices: HoldInvoice[];
    showHoldList: boolean;
    setShowHoldList: (v: boolean) => void;
    holdCurrentInvoice: () => void;
    getOriginalInvoiceQty: (id: number) => number;
    getCartConsumed: (id: number) => number;
    handleAddToCart: (item: CartItem) => void;
    openPad: (title: string, initial: string, cb: (v: string) => void, max?: number) => void;
    paymentManuallySet: boolean;
    setPaymentManuallySet: (v: boolean) => void;
    selMethod: string;
    selAmount: string;
    setSelAmount: (v: string) => void;
    handleSelectPaymentMethod: (id: string) => void;
    addPayment: () => void;
    processing: boolean;
    submit: () => void;
    clearForm: () => void;
}

export const PosMobileView: React.FC<PosMobileViewProps> = ({
    isEditMode,
    editInvoice,
    customerId,
    setCustomerId,
    customerType,
    notes,
    setNotes,
    customers,
    customerOptions,
    selectedCustomerName,
    originalDebt,
    productsList,
    sizes,
    activePaymentMethods,
    cart,
    setCart,
    payments,
    setPayments,
    debtPayment,
    setDebtPayment,
    total,
    grandTotal,
    totalPaid,
    remaining,
    isCashCustomer,
    productSelectorKey,
    resetKey,
    refreshProductsCatalog,
    isRefreshing,
    holdInvoices,
    showHoldList,
    setShowHoldList,
    holdCurrentInvoice,
    getOriginalInvoiceQty,
    getCartConsumed,
    handleAddToCart,
    openPad,
    paymentManuallySet,
    setPaymentManuallySet,
    selMethod,
    selAmount,
    setSelAmount,
    handleSelectPaymentMethod,
    addPayment,
    processing,
    submit,
    clearForm,
}) => {
    const [activeTab, setActiveTab] = useState<'products' | 'payment' | 'confirm'>('products');

    return (
        <div className="lg:hidden flex flex-col flex-1 min-h-0 -mx-3 -mb-6 md:-mx-4 md:-mb-8 overflow-hidden">
            {/* Top Bar - Customer Selection */}
            <div className="flex flex-col border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 bg-transparent shrink-0">
                <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-300/75 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                    <Link
                        href={isEditMode ? `/invoices/${editInvoice!.id}` : '/invoices'}
                        className="h-9 px-2.5 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent inline-flex items-center gap-1 text-foreground hover:text-primary hover:border-primary/50 transition-colors font-bold text-xs shrink-0"
                    >
                        <ChevronLeft className="w-3.5 h-3.5 rotate-180" /> رجوع
                    </Link>
                    <span className="font-black text-foreground text-xs sm:text-sm truncate">
                        {isEditMode ? `تعديل فاتورة #${editInvoice!.id}` : 'فاتورة جديدة'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={refreshProductsCatalog}
                            disabled={isRefreshing}
                            className="h-9 px-2.5 rounded-control modern:rounded-none bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle text-foreground font-bold flex items-center gap-1.5 transition-colors active:scale-95 disabled:opacity-50"
                            title="تحديث المنتجات والمخزون"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 text-primary ${isRefreshing ? 'animate-spin' : ''}`} />
                            <span className="text-[11px] font-number font-black">{productsList.length}</span>
                        </button>

                        {!isEditMode && (
                            <button
                                onClick={() => setShowHoldList(!showHoldList)}
                                className="relative h-9 px-2.5 rounded-control modern:rounded-none bg-amber-500/10 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-black flex items-center gap-1 transition-colors active:scale-95 shrink-0 cursor-pointer"
                                title="الفواتير المعلقة"
                            >
                                <Clock className="w-3.5 h-3.5" />
                                <span className="text-[11px] font-black leading-none">معلقة</span>
                                {holdInvoices.length > 0 && (
                                    <span className="min-w-[18px] h-[18px] px-1 rounded-full modern:rounded-none bg-amber-500 text-white font-number font-black text-[10px] flex items-center justify-center">
                                        {holdInvoices.length}
                                    </span>
                                )}
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 px-3 py-2">
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <ModernSelect
                            key={`customer-mobile-${resetKey}`}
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

                {customerId && originalDebt > 0 && (
                    <div className="mx-3 mb-2 px-3 py-2 rounded-[12px] bg-red-500/10 border border-red-500/20 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                            <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
                            <span className="text-xs font-bold text-red-600 dark:text-red-400 truncate">
                                دين: {originalDebt.toFixed(2)}
                            </span>
                        </div>
                        <button
                            onClick={() => {
                                const m = activePaymentMethods[0];
                                if (!m) return;
                                setDebtPayment({
                                    payment_method_id: String(m.id),
                                    method_name: m.name,
                                    amount: originalDebt.toFixed(2),
                                });
                                setActiveTab('payment');
                            }}
                            className="flex items-center gap-1 px-2.5 h-7 rounded-[8px] bg-red-500/20 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white font-bold text-[10px] transition-all shrink-0 whitespace-nowrap"
                        >
                            <CreditCard className="w-3 h-3" /> سداد
                        </button>
                    </div>
                )}
            </div>

            {/* Tabs Navigation */}
            <div className="flex border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 bg-white/90 dark:bg-slate-900/90 modern:bg-transparent dark:modern:bg-transparent shrink-0">
                <button
                    onClick={() => setActiveTab('products')}
                    className={`flex-1 flex items-center justify-center gap-1.5 h-12 font-bold text-sm transition-all relative ${
                        activeTab === 'products' ? 'text-primary' : 'text-slate-400 dark:text-white/40'
                    }`}
                >
                    <Package className="w-4 h-4 shrink-0" />
                    <span>المنتجات</span>
                    {cart.length > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full modern:rounded-none bg-primary text-primary-foreground text-[10px] font-number font-black inline-flex items-center justify-center shrink-0">
                            {cart.reduce((s, i) => s + (i.sale_type === 'unit_based' ? +i.quantity : 1), 0)}
                        </span>
                    )}
                    {activeTab === 'products' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                </button>
                <button
                    onClick={() => setActiveTab('payment')}
                    className={`flex-1 flex items-center justify-center gap-2 h-12 font-bold text-sm transition-all relative ${
                        activeTab === 'payment' ? 'text-primary' : 'text-slate-400 dark:text-white/40'
                    }`}
                >
                    <CreditCard className="w-4 h-4" />
                    <span>الدفع</span>
                    {activeTab === 'payment' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                </button>
                <button
                    onClick={() => setActiveTab('confirm')}
                    className={`flex-1 flex items-center justify-center gap-2 h-12 font-bold text-sm transition-all relative ${
                        activeTab === 'confirm' ? 'text-primary' : 'text-slate-400 dark:text-white/40'
                    }`}
                >
                    <Check className="w-4 h-4" />
                    <span>تأكيد</span>
                    {activeTab === 'confirm' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
                </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto">
                {/* Products Tab */}
                {activeTab === 'products' && (
                    <div className="flex flex-col">
                        <div className="px-3 py-3 border-b border-black/5 dark:border-white/5">
                            <ProductSelector
                                key={`mobile-ps-${productSelectorKey}`}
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
                        <div className="flex-1 overflow-y-auto px-3 py-3">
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
                    </div>
                )}

                {/* Payment Tab */}
                {activeTab === 'payment' && (
                    <div className="flex flex-col">
                        <div className="px-3 py-3 border-b border-slate-300/75 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                            <div className="flex flex-col gap-2 p-3.5 rounded-2xl modern:rounded-none bg-white/90 dark:bg-white/[0.05] modern:bg-transparent dark:modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15">
                                <div className="flex items-center justify-between pb-2 border-b border-slate-300/75 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                                    <span className="text-xs font-bold text-muted-foreground">الفاتورة</span>
                                    <span className="text-base font-number font-black text-foreground">{total.toFixed(2)}</span>
                                </div>
                                {debtPayment && (
                                    <div className="flex items-center justify-between pb-2 border-b border-slate-300/75 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                                        <span className="text-xs font-bold text-rose-500">الدين السابق</span>
                                        <span className="text-base font-number font-black text-rose-600 dark:text-rose-400">{originalDebt.toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-foreground">الإجمالي</span>
                                    <span className="text-xl font-number font-black text-primary">{grandTotal.toFixed(2)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">المدفوع</span>
                                    <span className="text-lg font-number font-black text-emerald-600 dark:text-emerald-400">{totalPaid.toFixed(2)}</span>
                                </div>
                                <div className="flex items-center justify-between pt-2 border-t border-slate-300/75 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                                    <span className="text-sm font-bold text-muted-foreground">المتبقي</span>
                                    <span className={`text-xl font-number font-black ${remaining > 0.01 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground/50'}`}>
                                        {remaining.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="px-3 py-3">
                            <div className="flex flex-col gap-3">
                                {cart.length > 0 && (
                                    <div className="flex flex-col gap-2.5">
                                        <label className="text-[11px] font-bold text-muted-foreground">
                                            إضافة دفعة
                                        </label>
                                        <div className="grid grid-cols-2 gap-2">
                                            {activePaymentMethods.map(m => (
                                                <button
                                                    key={m.id}
                                                    onClick={() => handleSelectPaymentMethod(String(m.id))}
                                                    className={`h-12 rounded-control modern:rounded-none font-bold text-sm transition-colors border ${
                                                        selMethod === String(m.id)
                                                            ? 'bg-primary border-primary text-primary-foreground'
                                                            : 'bg-transparent border-slate-300/75 dark:border-white/[0.14] modern:border-borderSubtle text-foreground hover:border-primary/50 active:scale-95'
                                                    }`}
                                                >
                                                    {m.name}
                                                </button>
                                            ))}
                                        </div>
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() =>
                                                    openPad(
                                                        'المبلغ',
                                                        selAmount || (remaining > 0 ? remaining.toFixed(2) : ''),
                                                        v => setSelAmount(v),
                                                        remaining > 0 ? remaining : undefined
                                                    )
                                                }
                                                className="spatial-input flex-1 h-12 rounded-control modern:rounded-none px-3 font-number text-base font-black text-center cursor-pointer hover:border-primary/40 transition-colors active:scale-95"
                                            >
                                                {selAmount || (remaining > 0 ? remaining.toFixed(2) : '0.00')}
                                            </button>
                                            <button
                                                onClick={addPayment}
                                                disabled={!selMethod || (selAmount ? +selAmount <= 0 : remaining <= 0)}
                                                className="spatial-button flex items-center justify-center w-12 h-12 rounded-control modern:rounded-none disabled:opacity-40 active:scale-95"
                                            >
                                                <Plus className="w-5 h-5" />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col gap-2">
                                    <label className="text-[10px] font-bold text-slate-500 dark:text-white/50 uppercase tracking-widest">
                                        الدفعات
                                    </label>
                                    {debtPayment && (
                                        <div className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl modern:rounded-none bg-rose-500/8 modern:bg-transparent border border-rose-500/30">
                                            <button
                                                onClick={() =>
                                                    openPad('مبلغ سداد الدين', debtPayment.amount, v => {
                                                        setDebtPayment(prev => (prev ? { ...prev, amount: v } : null));
                                                    }, originalDebt)
                                                }
                                                className="w-9 h-9 rounded-control modern:rounded-none bg-amber-500/12 text-amber-700 dark:text-amber-400 border border-amber-500/35 hover:bg-amber-500/20 flex items-center justify-center transition-colors shrink-0 active:scale-95"
                                                title="تعديل القيمة"
                                            >
                                                <Edit className="w-4 h-4" />
                                            </button>
                                            <div className="flex flex-col min-w-0 flex-1">
                                                <span className="font-bold text-rose-600 dark:text-rose-400 text-[10px] truncate">
                                                    سداد الدين — {debtPayment.method_name}
                                                </span>
                                                <span className="font-number font-black text-foreground text-base truncate">
                                                    {debtPayment.amount}
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => setDebtPayment(null)}
                                                className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 active:scale-95"
                                                title="حذف"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}
                                    {payments.length === 0 && !debtPayment ? (
                                        <div className="flex flex-col items-center justify-center py-8 border border-dashed border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 rounded-2xl modern:rounded-none text-muted-foreground/60">
                                            <CreditCard className="w-10 h-10 mb-2 opacity-60" />
                                            <span className="font-bold text-xs">لا توجد دفعات</span>
                                            <span className="text-[11px] mt-0.5">أضف دفعة من الأعلى</span>
                                        </div>
                                    ) : (
                                        payments.map((p, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl modern:rounded-none bg-emerald-500/8 modern:bg-transparent border border-emerald-500/30"
                                            >
                                                <button
                                                    onClick={() =>
                                                        openPad(`تعديل مبلغ (${p.method_name})`, p.amount, v => {
                                                            setPayments(prev =>
                                                                prev.map((pay, i) => (i === idx ? { ...pay, amount: v } : pay))
                                                            );
                                                            setPaymentManuallySet(true);
                                                        })
                                                    }
                                                    className="w-9 h-9 rounded-control modern:rounded-none bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 border border-emerald-500/35 hover:bg-emerald-500/20 flex items-center justify-center transition-colors shrink-0 active:scale-95"
                                                    title="تعديل القيمة"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                                <div className="flex flex-col min-w-0 flex-1">
                                                    <span className="font-bold text-emerald-700 dark:text-emerald-400 text-[10px] truncate">
                                                        {p.method_name}
                                                    </span>
                                                    <span className="font-number font-black text-foreground text-base truncate">
                                                        {p.amount}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={() => {
                                                        setPayments(prev => prev.filter((_, i) => i !== idx));
                                                        setPaymentManuallySet(false);
                                                    }}
                                                    className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 active:scale-95"
                                                    title="حذف"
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
                    <div className="flex flex-col">
                        <div className="px-3 py-3 flex flex-col gap-3">
                            {/* Unified Confirm Summary Card (KPI strip + details) */}
                            <div className="rounded-2xl modern:rounded-none bg-white/90 dark:bg-white/[0.05] modern:bg-transparent dark:modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden">
                                {/* Totals 3-col KPI strip */}
                                <div className="grid grid-cols-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                                    <div className="p-3 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">الإجمالي</span>
                                        <span className="font-number font-extrabold text-sm text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5] leading-none">
                                            {grandTotal.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="p-3 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">المدفوع</span>
                                        <span className="font-number font-extrabold text-sm text-emerald-600 dark:text-emerald-400 leading-none">
                                            {totalPaid.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="p-3">
                                        <span className="block text-[10px] font-bold text-muted-foreground mb-1">المتبقي</span>
                                        <span className={`font-number font-extrabold text-sm leading-none ${remaining > 0.01 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground/60'}`}>
                                            {remaining.toFixed(2)}
                                        </span>
                                    </div>
                                </div>

                                {/* Compact details list */}
                                <div className="flex flex-col divide-y divide-slate-300/75 dark:divide-white/[0.08] modern:divide-black/10 dark:modern:divide-white/10 px-4 text-xs">
                                    <div className="flex items-center justify-between py-2.5 gap-2">
                                        <span className="font-bold text-muted-foreground flex items-center gap-1.5">
                                            <User className="w-3.5 h-3.5 text-primary" /> العميل
                                        </span>
                                        <span className="font-black text-foreground flex items-center gap-1.5">
                                            {selectedCustomerName}
                                            <span className="text-[10px] font-bold text-muted-foreground">
                                                ({customerType === 'vip' ? 'VIP' : 'عادي'})
                                            </span>
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between py-2.5 gap-2">
                                        <span className="font-bold text-muted-foreground flex items-center gap-1.5">
                                            <ShoppingCart className="w-3.5 h-3.5 text-primary" /> المنتجات
                                        </span>
                                        <span className="font-number font-black text-foreground">
                                            {cart.reduce((s, i) => s + (i.sale_type === 'unit_based' ? +i.quantity : 1), 0)} قطعة · {total.toFixed(2)}
                                        </span>
                                    </div>
                                    {debtPayment && (
                                        <div className="flex items-center justify-between py-2.5 gap-2">
                                            <span className="font-bold text-rose-600 dark:text-rose-400">سداد الدين</span>
                                            <span className="font-number font-black text-rose-600 dark:text-rose-400">{debtPayment.amount}</span>
                                        </div>
                                    )}
                                    {payments.map((p, idx) => (
                                        <div key={idx} className="flex items-center justify-between py-2.5 gap-2">
                                            <span className="font-bold text-muted-foreground">{p.method_name}</span>
                                            <span className="font-number font-black text-foreground">{p.amount}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Notes */}
                            <div>
                                <label className="text-[11px] font-bold text-muted-foreground mb-1.5 block">
                                    ملاحظات
                                </label>
                                <textarea
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    rows={2}
                                    placeholder="ملاحظات على الفاتورة... (اختياري)"
                                    className="w-full spatial-input rounded-control modern:rounded-none px-3 py-2 text-xs font-bold resize-none"
                                />
                            </div>

                            {/* Warnings */}
                            {isCashCustomer && remaining > 0.01 && (
                                <div className="px-3 py-2.5 rounded-control modern:rounded-none bg-amber-500/10 border border-amber-500/30 flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                                        زبون نقدي — يجب الدفع الكامل قبل التأكيد
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Action Buttons */}
                        <div className="px-3 py-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 bg-transparent">
                            <div className="flex flex-col gap-2">
                                <button
                                    onClick={submit}
                                    disabled={processing || cart.length === 0 || (isCashCustomer && remaining > 0.01)}
                                    className="spatial-button w-full flex items-center justify-center gap-2 h-12 rounded-control modern:rounded-none text-sm font-black disabled:opacity-40 active:scale-95 transition-transform cursor-pointer"
                                >
                                    {processing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                    <span>
                                        {processing
                                            ? 'جاري الحفظ والطباعة...'
                                            : isEditMode
                                            ? `حفظ التعديلات — ${grandTotal.toFixed(2)}`
                                            : `تأكيد البيع — ${grandTotal.toFixed(2)}`}
                                    </span>
                                </button>

                                {!isEditMode && cart.length > 0 && (
                                    <button
                                        onClick={holdCurrentInvoice}
                                        className="w-full flex items-center justify-center gap-2 h-11 rounded-control modern:rounded-none bg-amber-500/12 hover:bg-amber-500/20 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-bold text-xs transition-colors active:scale-95 cursor-pointer"
                                    >
                                        <Pause className="w-4 h-4" />
                                        <span>تعليق الفاتورة (حفظ مؤقت)</span>
                                    </button>
                                )}
                                <div className="grid grid-cols-2 gap-2">
                                    {!isEditMode && cart.length > 0 && (
                                        <button
                                            onClick={clearForm}
                                            className="flex flex-row items-center justify-center gap-1.5 h-10 rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 font-bold text-xs transition-colors active:scale-95 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>مسح</span>
                                        </button>
                                    )}
                                    <Link
                                        href={isEditMode ? `/invoices/${editInvoice!.id}` : '/invoices'}
                                        className={`flex flex-row items-center justify-center gap-1.5 h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.14] modern:border-borderSubtle bg-transparent text-foreground hover:border-primary/50 hover:text-primary font-bold text-xs transition-colors ${
                                            !isEditMode && cart.length > 0 ? '' : 'col-span-2'
                                        }`}
                                    >
                                        <X className="w-3.5 h-3.5" />
                                        <span>إلغاء</span>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
