import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Wallet, X, Plus, Edit, Trash2, Check, Printer, ChevronDown, RefreshCw } from 'lucide-react';
import { CartItem, Customer, EditInvoice, PaymentEntry, PaymentMethod } from '@/types/pos';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PaymentDrawerProps {
    showPaymentDrawer: boolean;
    setShowPaymentDrawer: (v: boolean) => void;
    cart: CartItem[];
    payments: PaymentEntry[];
    debtPayment: PaymentEntry | null;
    paymentMethods: PaymentMethod[];
    customerId: string;
    selectedCustomer: Customer | null;
    originalDebt: number;
    isCashCustomer: boolean;
    customerType: string;
    isEditMode: boolean;
    editInvoice?: EditInvoice;
    total: number;
    grandTotal: number;
    totalPaid: number;
    remaining: number;
    processing: boolean;
    selMethod: string;
    selAmount: string;
    autoPrintNode?: boolean;
    setAutoPrintNode?: (v: boolean) => void;
    setSelMethod: (v: string) => void;
    setSelAmount: (v: string) => void;
    setPayments: React.Dispatch<React.SetStateAction<PaymentEntry[]>>;
    setDebtPayment: React.Dispatch<React.SetStateAction<PaymentEntry | null>>;
    setPaymentManuallySet: (v: boolean) => void;
    handleSelectPaymentMethod: (id: string) => void;
    addPayment: () => void;
    submit: () => void;
    openPad: (title: string, initial: string, cb: (v: string) => void, max?: number) => void;
}

export const PaymentDrawer: React.FC<PaymentDrawerProps> = ({
    showPaymentDrawer,
    setShowPaymentDrawer,
    cart,
    payments,
    debtPayment,
    paymentMethods,
    customerId,
    selectedCustomer,
    originalDebt,
    isCashCustomer,
    customerType,
    isEditMode,
    editInvoice,
    total,
    grandTotal,
    totalPaid,
    remaining,
    processing,
    selMethod,
    selAmount,
    autoPrintNode = true,
    setAutoPrintNode,
    setSelMethod,
    setSelAmount,
    setPayments,
    setDebtPayment,
    setPaymentManuallySet,
    handleSelectPaymentMethod,
    addPayment,
    submit,
    openPad,
}) => {
    if (!showPaymentDrawer) return null;

    const selectedCustomerName = selectedCustomer?.name ?? 'زبون نقدي';
    const [showDebtMethodModal, setShowDebtMethodModal] = useState<boolean>(false);

    return createPortal(
        <div className="fixed inset-0 z-[99999] flex flex-col justify-end bg-black/65 backdrop-blur-md animate-in fade-in duration-200">
            <div onClick={() => setShowPaymentDrawer(false)} className="absolute inset-0 cursor-pointer" />

            <div className="relative z-10 w-full max-w-5xl mx-auto bg-white/95 dark:bg-[#1c202c] modal-surface-glow border-x border-t border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 rounded-t-card modern:rounded-none shadow-2xl overflow-hidden flex flex-col max-h-[90vh] sm:max-h-[85vh] animate-in slide-in-from-bottom duration-300">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-8 py-3.5 sm:py-5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent">
                    <div className="flex items-center justify-between gap-3 min-w-0">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-control modern:rounded-none bg-primary/15 text-primary flex items-center justify-center font-black shrink-0 border border-primary/25">
                                <Wallet className="w-5 h-5 sm:w-6 sm:h-6" />
                            </div>
                            <div className="flex flex-col min-w-0">
                                <h3 className="font-black text-foreground text-base sm:text-2xl truncate">إتمام عملية السداد والحساب</h3>
                                <p className="text-xs sm:text-sm font-bold text-muted-foreground truncate">
                                    العميل: <span className="text-primary font-black">{selectedCustomerName}</span> ({isCashCustomer ? 'زبون نقدي' : (customerType === 'vip' ? 'زبون VIP' : 'زبون آجل')})
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowPaymentDrawer(false)}
                            title="إغلاق"
                            className="sm:hidden w-9 h-9 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        {/* Auto Print Toggle inside Title Bar Header */}
                        {setAutoPrintNode && (
                            <button
                                type="button"
                                onClick={() => setAutoPrintNode(!autoPrintNode)}
                                className={cn(
                                    'flex-1 sm:flex-none h-10 sm:h-11 px-3.5 rounded-control modern:rounded-none border transition-all flex items-center justify-between gap-3 cursor-pointer active:scale-95 touch-manipulation',
                                    autoPrintNode
                                        ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-700 dark:text-emerald-400'
                                        : 'bg-transparent border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle text-muted-foreground hover:border-primary/40'
                                )}
                                title="تفعيل أو إلغاء الطباعة التلقائية للفاتورة"
                            >
                                <div className="flex items-center gap-2">
                                    <Printer className={cn('w-4 h-4', autoPrintNode ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')} />
                                    <span className="text-xs sm:text-sm font-black whitespace-nowrap">طباعة تلقائية</span>
                                </div>
                                <div
                                    className={cn(
                                        'w-10 h-5 rounded-full modern:rounded-none p-0.5 transition-all flex items-center shrink-0',
                                        autoPrintNode ? 'bg-emerald-500 justify-start' : 'bg-muted-foreground/35 justify-end'
                                    )}
                                >
                                    <div className="w-4 h-4 rounded-full modern:rounded-none bg-white shadow-xs transition-all duration-200" />
                                </div>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => setShowPaymentDrawer(false)}
                            title="إغلاق"
                            className="hidden sm:flex w-10 h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 items-center justify-center cursor-pointer shrink-0 transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Totals Summary Strip */}
                <div className="px-4 sm:px-8 py-3.5 bg-surface-subtle modern:bg-transparent border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 grid grid-cols-2 sm:flex sm:items-center justify-between gap-3 text-center sm:text-right">
                    <div className="flex flex-col">
                        <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">إجمالي الفاتورة</span>
                        <span className="font-number text-base sm:text-lg font-black text-foreground">{formatMoney(total)} {CURRENCY_LABEL}</span>
                    </div>
                    {debtPayment && (
                        <div className="flex flex-col">
                            <span className="text-[10px] sm:text-xs font-black text-destructive uppercase tracking-widest">الدين السابق</span>
                            <span className="font-number text-base sm:text-lg font-black text-destructive">{formatMoney(originalDebt)} {CURRENCY_LABEL}</span>
                        </div>
                    )}
                    <div className="flex flex-col">
                        <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">الإجمالي النهائي</span>
                        <span className="font-number text-xl sm:text-2xl font-black text-foreground">{formatMoney(grandTotal)} {CURRENCY_LABEL}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] sm:text-xs font-black text-success-text uppercase tracking-widest">المدفوع</span>
                        <span className="font-number text-xl sm:text-2xl font-black text-success">{formatMoney(totalPaid)} {CURRENCY_LABEL}</span>
                    </div>
                    <div className="flex flex-col">
                        <span className="text-[10px] sm:text-xs font-black text-muted-foreground uppercase tracking-widest">المتبقي</span>
                        <span className={`font-number text-xl sm:text-2xl font-black ${remaining > 0.01 ? 'text-destructive' : 'text-muted-foreground'}`}>{formatMoney(remaining)} {CURRENCY_LABEL}</span>
                    </div>
                </div>

                {/* Body Grid */}
                <div className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col lg:flex-row gap-6">
                    {/* Left Col — Select Payment Method */}
                    <div className="flex flex-col gap-4 w-full lg:w-1/2">
                        <label className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider">اختر طريقة الدفع والمبلغ</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            {paymentMethods.map(m => (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => handleSelectPaymentMethod(String(m.id))}
                                    className={cn(
                                        'h-14 sm:h-16 rounded-control font-black text-sm sm:text-base transition-all border-2 flex items-center justify-center cursor-pointer active:scale-95',
                                        selMethod === String(m.id)
                                            ? 'bg-primary border-primary text-primary-foreground shadow-md'
                                            : 'bg-surface-subtle border-borderSubtle text-foreground hover:border-primary/50'
                                    )}
                                >
                                    {m.name}
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-2.5 mt-1">
                            <button
                                type="button"
                                onClick={() => openPad('المبلغ', selAmount || remaining.toFixed(2), v => setSelAmount(v), remaining)}
                                className="spatial-input flex-1 h-14 sm:h-16 rounded-control px-4 font-number text-xl sm:text-2xl font-black text-center cursor-pointer hover:border-primary/60 border-2 transition-all active:scale-95 shadow-xs"
                            >
                                {selAmount || remaining.toFixed(2)}
                            </button>
                            <button
                                type="button"
                                onClick={addPayment}
                                disabled={!selMethod || !selAmount}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                    'h-14 sm:h-16 modern:h-14 sm:modern:h-16 px-6 rounded-control legacy:rounded-control text-base font-black shrink-0 cursor-pointer gap-2'
                                )}
                            >
                                <Plus className="w-5 h-5" />
                                <span>إضافة دفعة</span>
                            </button>
                        </div>
                    </div>

                    {/* Right Col — Payments Cards List */}
                    <div className="flex flex-col gap-3 w-full lg:w-1/2">
                        <label className="text-xs sm:text-sm font-black text-foreground uppercase tracking-wider">الدفعات المسجلة في الفاتورة</label>

                        {/* Debt Settlement Card in Right Column */}
                        {debtPayment && (
                            <div className="flex flex-col gap-2.5 p-4 rounded-card bg-destructive/10 border border-destructive/30 shadow-xs">
                                <div className="flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <button
                                            type="button"
                                            onClick={() => openPad('مبلغ سداد الدين', debtPayment.amount, v => {
                                                setDebtPayment(prev => prev ? { ...prev, amount: v } : null);
                                            }, originalDebt)}
                                            className="w-10 h-10 rounded-control bg-warning/15 text-warning hover:bg-warning hover:text-warning-foreground flex items-center justify-center transition-all shrink-0 active:scale-95 cursor-pointer border border-warning/30"
                                            title="تعديل القيمة"
                                        >
                                            <Edit className="w-4 h-4" />
                                        </button>
                                        <div className="flex flex-col min-w-0">
                                            <span className="font-black text-destructive text-xs sm:text-sm">سداد الدين السابق</span>
                                            <span className="font-number font-black text-foreground text-lg sm:text-xl">{debtPayment.amount} {CURRENCY_LABEL}</span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDebtPayment(null)}
                                        className={cn(
                                            buttonVariants({ variant: 'destructive', size: 'icon' }),
                                            'w-10 h-10 rounded-control shrink-0 cursor-pointer'
                                        )}
                                        title="إلغاء سداد الدين"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Active Debt Payment Method Display & Modal Trigger Button */}
                                <div className="flex items-center justify-between pt-2.5 border-t border-destructive/20">
                                    <span className="text-xs sm:text-sm font-black text-muted-foreground">طريقة سداد الدين:</span>
                                    <button
                                        type="button"
                                        onClick={() => setShowDebtMethodModal(true)}
                                        className={cn(
                                            buttonVariants({ variant: 'destructive', size: 'dashboard-xs' }),
                                            'h-9 px-4 rounded-control cursor-pointer gap-2 min-w-[140px] justify-between'
                                        )}
                                    >
                                        <span>{debtPayment.method_name}</span>
                                        <ChevronDown className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        )}
                        {payments.length === 0 && !debtPayment ? (
                            <div className="flex-1 flex items-center justify-center min-h-[140px] text-muted-foreground font-black text-sm sm:text-base border-2 border-dashed border-borderSubtle bg-surface-subtle rounded-card">
                                لم يتم إضافة أي دفعات بعد
                            </div>
                        ) : (
                            payments.map((p, idx) => (
                                <div key={idx} className="flex items-center gap-3 px-4 py-3 rounded-2xl modern:rounded-none bg-emerald-500/10 modern:bg-transparent border border-emerald-500/30 shadow-none">
                                    <button
                                        type="button"
                                        onClick={() => openPad(`تعديل مبلغ (${p.method_name})`, p.amount, v => {
                                            setPayments(prev => prev.map((pay, i) => i === idx ? { ...pay, amount: v } : pay));
                                            setPaymentManuallySet(true);
                                        })}
                                        className="w-9 h-9 rounded-control modern:rounded-none bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center transition-colors shrink-0 active:scale-95 cursor-pointer"
                                        title="تعديل القيمة"
                                    >
                                        <Edit className="w-4 h-4" />
                                    </button>
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <span className="font-black text-emerald-700 dark:text-emerald-400 text-xs sm:text-sm truncate">{p.method_name}</span>
                                        <span className="font-number font-black text-foreground text-base sm:text-lg truncate">{formatMoney(p.amount)} {CURRENCY_LABEL}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setPayments(prev => prev.filter((_, i) => i !== idx));
                                            setPaymentManuallySet(true);
                                        }}
                                        className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/70 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 cursor-pointer active:scale-95"
                                        title="حذف"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Drawer Footer / Submit */}
                <div className="px-4 sm:px-8 py-3.5 sm:py-5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent flex flex-col gap-3 shrink-0">

                    {isCashCustomer && remaining > 0.01 && (
                        <div className="px-4 py-3 rounded-control bg-warning/15 border border-warning/30 text-warning font-black text-sm text-center font-number">
                            ⚠️ زبون نقدي — يجب الدفع الكامل واستيفاء المبلغ المتبقي ({formatMoney(remaining)} {CURRENCY_LABEL}) قبل التأكيد
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={submit}
                        disabled={processing || cart.length === 0 || (isCashCustomer && remaining > 0.01)}
                        className={cn(
                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                            'h-16 sm:h-20 modern:h-16 sm:modern:h-20 rounded-card legacy:rounded-card text-lg sm:text-xl font-black w-full gap-3 shadow-xl cursor-pointer'
                        )}
                    >
                        {processing ? (
                            <RefreshCw className="w-6 h-6 animate-spin" />
                        ) : (
                            <Check className="w-6 h-6" />
                        )}
                        <span>
                            {processing
                                ? 'جاري حفظ الفاتورة...'
                                : (isEditMode ? 'حفظ التعديلات النهائية للفاتورة' : 'تأكيد البيع وطباعة الفاتورة')
                            }
                        </span>
                    </button>
                </div>
            </div>

            {/* Modal Choice for Debt Payment Method (Supports Light & Dark Modes) */}
            {showDebtMethodModal && debtPayment && (
                <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 dir-rtl touch-manipulation">
                    <div
                        className="absolute inset-0 bg-black/60 dark:bg-black/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
                        onClick={() => setShowDebtMethodModal(false)}
                    />
                    <div className="relative w-full max-w-md bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white rounded-[32px] p-6 shadow-2xl space-y-5 z-10 animate-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-4">
                            <h4 className="text-xl font-black text-slate-900 dark:text-white">اختر طريقة سداد الدين</h4>
                            <button
                                type="button"
                                onClick={() => setShowDebtMethodModal(false)}
                                className="p-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-white transition-all active:scale-90 cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            {paymentMethods.map(m => (
                                <button
                                    key={m.id}
                                    type="button"
                                    onClick={() => {
                                        setDebtPayment(prev => prev ? { ...prev, payment_method_id: String(m.id), method_name: m.name } : null);
                                        setShowDebtMethodModal(false);
                                    }}
                                    className={`h-20 rounded-2xl font-black text-lg transition-all border-2 flex items-center justify-center cursor-pointer active:scale-95 ${
                                        String(debtPayment.payment_method_id) === String(m.id)
                                            ? 'bg-red-600 border-red-500 text-white shadow-xl shadow-red-600/30'
                                            : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-red-500/60'
                                    }`}
                                >
                                    {m.name}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>,
        document.body
    );
};
