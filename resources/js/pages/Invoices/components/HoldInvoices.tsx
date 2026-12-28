import React from 'react';
import { createPortal } from 'react-dom';
import { Clock, X, Play, Trash2 } from 'lucide-react';
import { HoldInvoice } from '@/types/pos';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface HoldInvoicesProps {
    showHoldList: boolean;
    setShowHoldList: (v: boolean) => void;
    holdInvoices: HoldInvoice[];
    setHoldInvoices: React.Dispatch<React.SetStateAction<HoldInvoice[]>>;
    restoreHoldInvoice: (holdInvoice: HoldInvoice) => void;
    deleteHoldInvoice: (holdId: string) => void;
}

export const HoldInvoices: React.FC<HoldInvoicesProps> = ({
    showHoldList,
    setShowHoldList,
    holdInvoices,
    setHoldInvoices,
    restoreHoldInvoice,
    deleteHoldInvoice,
}) => {
    if (!showHoldList) return null;

    return createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-start dir-rtl">
            {/* Backdrop with Fade Transition */}
            <div
                className="absolute inset-0 bg-black/65 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
                onClick={() => setShowHoldList(false)}
            />

            {/* Drawer Panel with Slide Transition */}
            <div className="relative w-full sm:w-[540px] md:w-[620px] max-w-[98vw] h-full bg-white/95 dark:bg-[#1c202c] modal-surface-glow shadow-2xl border-l border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default">

                {/* Drawer Header */}
                <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between bg-surface-subtle modern:bg-transparent shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-control modern:rounded-none bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                            <Clock className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div>
                            <h2 className="text-base sm:text-2xl font-black text-foreground flex items-center gap-2">
                                الفواتير المعلقة
                                <span className="px-2 py-0.5 rounded-badge modern:rounded-none bg-primary text-primary-foreground font-number text-xs font-black">
                                    {holdInvoices.length}
                                </span>
                            </h2>
                            <p className="hidden sm:block text-xs sm:text-sm text-muted-foreground font-bold mt-0.5">
                                الفواتير المحفوظة مؤقتاً للاسترجاع وإكمال البيع
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowHoldList(false)}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        title="إغلاق"
                    >
                        <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                </div>

                {/* Drawer Content */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
                    {holdInvoices.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground text-center gap-3">
                            <Clock className="w-16 h-16 stroke-1 opacity-40" />
                            <span className="font-black text-lg text-foreground">لا توجد فواتير معلقة حالياً</span>
                            <span className="text-xs sm:text-sm max-w-sm leading-relaxed font-bold">
                                يمكنك تعليق أي فاتورة بيع بالضغط على زر "تعليق الفاتورة" لاسترجاعها وإكمال عملية البيع لاحقاً.
                            </span>
                        </div>
                    ) : (
                        holdInvoices.map(hold => (
                            <div
                                key={hold.id}
                                className="p-4 sm:p-5 rounded-2xl modern:rounded-none bg-white/85 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 shadow-xs modern:shadow-none hover:border-primary/50 transition-all space-y-3.5"
                            >
                                {/* Top Row: Count Badge, Customer & Time */}
                                <div className="flex items-center justify-between pb-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 gap-2">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <span className="px-2.5 py-1 rounded-control modern:rounded-none bg-primary text-primary-foreground font-number font-black text-xs shrink-0">
                                            {hold.cart.length} منتجات
                                        </span>
                                        <span className="text-sm sm:text-base font-black text-foreground truncate">
                                            {hold.customerName}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-transparent px-2 py-0.5 font-number shrink-0">
                                        <Clock className="w-3.5 h-3.5 text-primary" />
                                        <span>{new Date(hold.timestamp).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}</span>
                                    </div>
                                </div>

                                {/* Items Preview & Total Amount */}
                                <div className="flex items-center justify-between gap-3 text-sm">
                                    <div className="flex flex-wrap gap-1.5 min-w-0 flex-1">
                                        {hold.cart?.slice(0, 4).map((item, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-control bg-card border border-borderSubtle text-xs font-bold text-foreground"
                                            >
                                                <span className="font-number font-black text-primary">{item.quantity}×</span>
                                                <span className="truncate max-w-[130px]">{item.product_name}</span>
                                                {item.size_label && <span className="text-[10px] text-muted-foreground">({item.size_label})</span>}
                                            </span>
                                        ))}
                                        {hold.cart && hold.cart.length > 4 && (
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-control bg-primary/10 border border-primary/25 text-xs font-black text-primary">
                                                +{hold.cart.length - 4} أخرى
                                            </span>
                                        )}
                                    </div>

                                    <div className="font-number text-lg sm:text-xl font-black text-primary shrink-0 bg-primary/10 border border-primary/25 px-3 py-1 rounded-control">
                                        {formatMoney(hold.total)} <span className="text-xs font-black">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                {hold.notes && (
                                    <p className="text-xs font-bold text-muted-foreground truncate">
                                        ملاحظة: {hold.notes}
                                    </p>
                                )}

                                {/* Action Buttons */}
                                <div className="flex items-center gap-2.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => restoreHoldInvoice(hold)}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                            'flex-1 h-12 modern:h-12 rounded-control legacy:rounded-control cursor-pointer gap-2'
                                        )}
                                    >
                                        <Play className="w-4 h-4 fill-current" />
                                        <span>استرجاع الفاتورة</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => deleteHoldInvoice(hold.id)}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-destructive', size: 'icon' }),
                                            'w-12 h-12 rounded-control legacy:rounded-control shrink-0 cursor-pointer'
                                        )}
                                        title="حذف الفاتورة"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Drawer Footer */}
                {holdInvoices.length > 0 && (
                    <div className="p-4 border-t border-borderSubtle bg-surface-subtle shrink-0">
                        <button
                            type="button"
                            onClick={() => setHoldInvoices([])}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                                'w-full h-14 modern:h-14 rounded-control legacy:rounded-control bg-destructive/15 border-destructive/40 cursor-pointer gap-2 text-sm sm:text-base font-black'
                            )}
                        >
                            <Trash2 className="w-5 h-5" />
                            <span>حذف جميع الفواتير المعلقة</span>
                        </button>
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
};
