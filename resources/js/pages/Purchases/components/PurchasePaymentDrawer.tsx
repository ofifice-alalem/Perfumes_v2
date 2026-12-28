import { createPortal } from 'react-dom';
import { Check, CreditCard, Plus, Trash2, Wallet, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { PaymentEntry, PaymentMethod } from '../createTypes';

interface PurchasePaymentDrawerProps {
    isOpen: boolean;
    selectedSupplierName: string;
    supplierId: string;
    total: number;
    totalPaid: number;
    remaining: number;
    cartLength: number;
    processing: boolean;
    paymentMethods: PaymentMethod[];
    payments: PaymentEntry[];
    selMethod: string;
    selAmount: string;
    onClose: () => void;
    onSelectMethod: (methodId: string) => void;
    onOpenAmountPad: () => void;
    onAddPayment: () => void;
    onRemovePayment: (idx: number) => void;
    onConfirmSubmit: () => void;
}

export function PurchasePaymentDrawer({
    isOpen,
    selectedSupplierName,
    supplierId,
    total,
    totalPaid,
    remaining,
    cartLength,
    processing,
    paymentMethods,
    payments,
    selMethod,
    selAmount,
    onClose,
    onSelectMethod,
    onOpenAmountPad,
    onAddPayment,
    onRemovePayment,
    onConfirmSubmit,
}: PurchasePaymentDrawerProps) {
    if (!isOpen || typeof document === 'undefined') return null;

    const isCashBlocked = supplierId === '1' && remaining > 0.01;
    const canAddPayment = Boolean(selMethod && selAmount && +selAmount > 0 && +selAmount <= remaining + 0.001);

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] flex flex-col items-center justify-end bg-black/65 px-2 backdrop-blur-md animate-in fade-in duration-200 sm:px-6"
            onClick={onClose}
            dir="rtl"
        >
            <div
                className="flex max-h-[90vh] sm:max-h-[85vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-card modern:rounded-none border-x border-t border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-white/95 dark:bg-[#1c202c] modal-surface-glow shadow-2xl animate-in slide-in-from-bottom duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Drawer Header */}
                <div className="flex items-center justify-between gap-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent px-4 py-3.5 sm:px-8 sm:py-5">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-control modern:rounded-none border border-primary/25 bg-primary/15 text-primary shadow-xs">
                            <Wallet className="h-5 w-5 sm:h-6 sm:w-6" />
                        </div>
                        <div className="flex flex-col min-w-0">
                            <h2 className="text-base font-black text-foreground sm:text-2xl truncate">
                                إتمام تسوية فاتورة الشراء والسداد
                            </h2>
                            <p className="text-xs font-bold text-muted-foreground sm:text-sm truncate">
                                المورد: <span className="font-black text-primary">{selectedSupplierName}</span>
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        title="إغلاق"
                        className="w-10 h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Top Totals Strip */}
                <div className="grid grid-cols-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent text-center divide-x divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10">
                    <div className="px-3 py-3 sm:px-6 sm:py-3.5">
                        <span className="block text-[10px] sm:text-xs font-black text-muted-foreground mb-0.5">إجمالي الشراء</span>
                        <span className="font-number text-lg sm:text-2xl font-black text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                            {formatMoney(total)}{' '}
                            <span className="text-[10px] sm:text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                        </span>
                    </div>

                    <div className="px-3 py-3 sm:px-6 sm:py-3.5">
                        <span className="block text-[10px] sm:text-xs font-black text-emerald-600 dark:text-emerald-400 mb-0.5">المدفوع للمورد</span>
                        <span className="font-number text-lg sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">
                            {formatMoney(totalPaid)}{' '}
                            <span className="text-[10px] sm:text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                        </span>
                    </div>

                    <div className="px-3 py-3 sm:px-6 sm:py-3.5">
                        <span className="block text-[10px] sm:text-xs font-black text-muted-foreground mb-0.5">المتبقي (آجل)</span>
                        <span
                            className={cn(
                                'font-number text-lg sm:text-2xl font-black',
                                remaining > 0.01 ? 'text-destructive' : 'text-muted-foreground'
                            )}
                        >
                            {formatMoney(remaining)}{' '}
                            <span className="text-[10px] sm:text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                        </span>
                    </div>
                </div>

                {/* Drawer Content */}
                <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-5 sm:p-6">
                    {/* Middle Content */}
                    <div className="flex flex-col gap-6 lg:flex-row">
                        {/* Select Payment Method */}
                        <div className="flex w-full flex-col gap-4 lg:w-1/2">
                            <label className="text-xs font-black uppercase tracking-wider text-foreground sm:text-sm">
                                اختر طريقة التسوية والمبلغ
                            </label>
                            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                                {paymentMethods.map((m) => {
                                    const methodId = String(m.id);
                                    const isSelected = selMethod === methodId;
                                    return (
                                        <button
                                            key={m.id}
                                            type="button"
                                            onClick={() => onSelectMethod(methodId)}
                                            className={cn(
                                                'flex h-14 cursor-pointer items-center justify-center rounded-control modern:rounded-none border-2 px-3 text-sm font-black transition-all active:scale-95 sm:h-16 sm:text-base',
                                                isSelected
                                                    ? 'border-primary bg-primary text-primary-foreground shadow-md'
                                                    : 'border-borderSubtle bg-surface-subtle modern:bg-transparent text-foreground hover:border-primary/50'
                                            )}
                                        >
                                            {m.name}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-1 flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={onOpenAmountPad}
                                    className="spatial-input h-14 flex-1 cursor-pointer rounded-control modern:rounded-none border-2 px-4 text-center font-number text-xl font-black transition-all hover:border-primary/60 active:scale-95 sm:h-16 sm:text-2xl"
                                >
                                    {selAmount ? formatMoney(selAmount) : formatMoney(remaining)}
                                </button>
                                <button
                                    type="button"
                                    onClick={onAddPayment}
                                    disabled={!canAddPayment}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                        'h-14 sm:h-16 modern:h-14 sm:modern:h-16 shrink-0 cursor-pointer gap-2 px-6 text-base font-black sm:px-8 sm:text-lg modern:rounded-none'
                                    )}
                                >
                                    <Plus className="h-5 w-5" />
                                    <span>إضافة تسوية</span>
                                </button>
                            </div>
                        </div>

                        {/* Payments List */}
                        <div className="flex w-full flex-col gap-3 lg:w-1/2">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-black uppercase tracking-wider text-foreground sm:text-sm">
                                    الدفعات المسجلة
                                </span>
                                {payments.length > 0 && (
                                    <span className="rounded-badge modern:rounded-none border border-success/30 bg-success/15 px-3 py-0.5 font-number text-xs font-black text-success-text">
                                        {payments.length} دفعة
                                    </span>
                                )}
                            </div>

                            {payments.length === 0 ? (
                                <div className="flex min-h-[150px] flex-1 items-center justify-center rounded-card modern:rounded-none border-2 border-dashed border-borderSubtle bg-surface-subtle modern:bg-transparent text-sm font-black text-muted-foreground sm:text-base">
                                    لم يتم إضافة أي دفعات بعد
                                </div>
                            ) : (
                                <div className="flex max-h-[280px] flex-col gap-2.5 overflow-y-auto pl-1">
                                    {payments.map((p, idx) => (
                                        <div
                                            key={idx}
                                            className="flex min-h-[68px] items-center justify-between rounded-2xl modern:rounded-none border border-emerald-500/30 bg-emerald-500/10 modern:bg-transparent px-4 py-3"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-control modern:rounded-none border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                                                    <CreditCard className="h-5 w-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-400 sm:text-sm">
                                                        {p.method_name}
                                                    </span>
                                                    <span className="font-number text-lg font-black text-foreground sm:text-xl">
                                                        {formatMoney(p.amount)}{' '}
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            {CURRENCY_LABEL}
                                                        </span>
                                                    </span>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => onRemovePayment(idx)}
                                                title="حذف الدفعة"
                                                className="w-9 h-9 inline-flex items-center justify-center rounded-control modern:rounded-none border border-rose-500/35 dark:border-rose-400/50 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15 bg-rose-500/5 dark:bg-rose-500/10 transition-colors shrink-0 cursor-pointer active:scale-95"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer Submit */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent px-4 py-3.5 sm:px-8 sm:py-5">
                    <button
                        type="button"
                        onClick={onClose}
                        className="h-16 sm:h-20 px-6 sm:px-8 rounded-card modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 bg-black/[0.03] dark:bg-white/[0.04] text-foreground font-black text-sm sm:text-base shrink-0 cursor-pointer active:scale-95"
                    >
                        رجوع للتعديل
                    </button>
                    <button
                        type="button"
                        onClick={onConfirmSubmit}
                        disabled={processing || cartLength === 0 || isCashBlocked}
                        className={cn(
                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                            'h-16 sm:h-20 modern:h-16 sm:modern:h-20 flex-1 cursor-pointer gap-2.5 text-lg font-black sm:text-xl modern:rounded-none'
                        )}
                    >
                        <Check className="h-5 w-5" />
                        <span className="font-number">
                            تأكيد وحفظ فاتورة الشراء ({formatMoney(total)} {CURRENCY_LABEL})
                        </span>
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}
