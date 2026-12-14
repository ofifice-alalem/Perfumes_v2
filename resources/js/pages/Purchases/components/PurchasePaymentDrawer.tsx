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
                className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-t-card border-x border-t border-borderSubtle bg-card shadow-2xl animate-in slide-in-from-bottom duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Drawer Header */}
                <div className="flex items-center justify-between border-b border-borderSubtle bg-surface-subtle px-6 py-4 sm:px-8 sm:py-5">
                    <div className="flex items-center gap-3.5">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-primary/25 bg-primary/15 text-primary shadow-xs">
                            <Wallet className="h-6 w-6" />
                        </div>
                        <div className="flex flex-col">
                            <h2 className="text-lg font-black text-foreground sm:text-xl">
                                إتمام تسوية فاتورة الشراء والسداد
                            </h2>
                            <p className="text-xs font-bold text-muted-foreground sm:text-sm">
                                المورد: <span className="font-black text-primary">{selectedSupplierName}</span>
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        title="إغلاق"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-soft', size: 'icon' }),
                            'h-10 w-10 cursor-pointer rounded-full'
                        )}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {/* Drawer Content */}
                <div className="flex flex-col gap-5 overflow-y-auto p-5 sm:p-6">
                    {/* Top Totals Strip */}
                    <div className="grid grid-cols-1 gap-3 rounded-card border border-borderSubtle bg-surface-subtle p-3.5 sm:grid-cols-3 sm:gap-4 sm:p-4">
                        <div className="flex flex-col items-center justify-center rounded-control border border-borderSubtle bg-card p-3.5 shadow-xs">
                            <span className="mb-1 text-xs font-black text-muted-foreground">إجمالي الشراء</span>
                            <span className="font-number text-2xl font-black text-foreground sm:text-3xl">
                                {formatMoney(total)}{' '}
                                <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                            </span>
                        </div>

                        <div className="flex flex-col items-center justify-center rounded-control border border-success/30 bg-success/10 p-3.5 shadow-xs">
                            <span className="mb-1 text-xs font-black text-success-text">المدفوع للمورد</span>
                            <span className="font-number text-2xl font-black text-success sm:text-3xl">
                                {formatMoney(totalPaid)}{' '}
                                <span className="text-xs font-bold">{CURRENCY_LABEL}</span>
                            </span>
                        </div>

                        <div
                            className={cn(
                                'flex flex-col items-center justify-center rounded-control border p-3.5 shadow-xs',
                                remaining > 0.01
                                    ? 'border-destructive/30 bg-destructive/10'
                                    : 'border-borderSubtle bg-card'
                            )}
                        >
                            <span className="mb-1 text-xs font-black text-muted-foreground">المتبقي (آجل)</span>
                            <span
                                className={cn(
                                    'font-number text-2xl font-black sm:text-3xl',
                                    remaining > 0.01 ? 'text-destructive' : 'text-muted-foreground'
                                )}
                            >
                                {formatMoney(remaining)}{' '}
                                <span className="text-xs font-bold">{CURRENCY_LABEL}</span>
                            </span>
                        </div>
                    </div>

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
                                                'flex h-14 cursor-pointer items-center justify-center rounded-control border-2 px-3 text-sm font-black transition-all active:scale-95 sm:h-16 sm:text-base',
                                                isSelected
                                                    ? 'border-primary bg-primary text-primary-foreground shadow-md'
                                                    : 'border-borderSubtle bg-surface-subtle text-foreground hover:border-primary/50'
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
                                    className="spatial-input h-14 flex-1 cursor-pointer rounded-control border-2 px-4 text-center font-number text-xl font-black transition-all hover:border-primary/60 active:scale-95 sm:h-16 sm:text-2xl"
                                >
                                    {selAmount || remaining.toFixed(2)}
                                </button>
                                <button
                                    type="button"
                                    onClick={onAddPayment}
                                    disabled={!canAddPayment}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                        'h-14 sm:h-16 modern:h-14 sm:modern:h-16 shrink-0 cursor-pointer gap-2 px-6 text-base font-black sm:px-8 sm:text-lg'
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
                                    <span className="rounded-badge border border-success/30 bg-success/15 px-3 py-0.5 font-number text-xs font-black text-success-text">
                                        {payments.length} دفعة
                                    </span>
                                )}
                            </div>

                            {payments.length === 0 ? (
                                <div className="flex min-h-[150px] flex-1 items-center justify-center rounded-card border-2 border-dashed border-borderSubtle bg-surface-subtle text-sm font-black text-muted-foreground sm:text-base">
                                    لم يتم إضافة أي دفعات بعد
                                </div>
                            ) : (
                                <div className="flex max-h-[280px] flex-col gap-2.5 overflow-y-auto pl-1">
                                    {payments.map((p, idx) => (
                                        <div
                                            key={idx}
                                            className="flex min-h-[72px] items-center justify-between rounded-card border border-success/30 bg-success/10 px-4 py-3 shadow-xs"
                                        >
                                            <div className="flex items-center gap-3.5">
                                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-success/30 bg-success/15 text-success">
                                                    <CreditCard className="h-5 w-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-xs font-black text-success-text sm:text-sm">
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
                                                className={cn(
                                                    buttonVariants({ variant: 'destructive', size: 'icon' }),
                                                    'h-10 w-10 shrink-0 cursor-pointer rounded-control'
                                                )}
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
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-borderSubtle bg-surface-subtle px-6 py-4 sm:px-8 sm:py-5">
                    <button
                        type="button"
                        onClick={onClose}
                        className={cn(
                            buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                            'h-16 sm:h-20 modern:h-16 sm:modern:h-20 cursor-pointer px-6 font-black'
                        )}
                    >
                        رجوع للتعديل
                    </button>
                    <button
                        type="button"
                        onClick={onConfirmSubmit}
                        disabled={processing || cartLength === 0 || isCashBlocked}
                        className={cn(
                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                            'h-16 sm:h-20 modern:h-16 sm:modern:h-20 flex-1 cursor-pointer gap-2.5 text-lg font-black sm:text-xl'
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
