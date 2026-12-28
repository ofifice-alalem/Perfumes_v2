import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from '@inertiajs/react';
import { History, X, Printer, Eye, CheckCircle2, User, Clock, Package, RefreshCw } from 'lucide-react';
import { PrinterAlertModal } from '@/components/ui/PrinterAlertModal';
import { RecentInvoiceItem } from '@/types/pos';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface RecentInvoicesDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    recentInvoices: RecentInvoiceItem[];
    onPrintNode: (invoiceId: number) => void;
    onRefresh?: () => void;
}

export const RecentInvoicesDrawer: React.FC<RecentInvoicesDrawerProps> = ({
    isOpen,
    onClose,
    recentInvoices,
    onPrintNode,
}) => {
    const [printingId, setPrintingId] = useState<number | null>(null);
    const [printedSuccessId, setPrintedSuccessId] = useState<number | null>(null);

    // Inline Receipt Preview Modal State
    const [previewInvoiceId, setPreviewInvoiceId] = useState<number | null>(null);
    const [previewSrc, setPreviewSrc] = useState<string | null>(null);
    const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
    const [printerAlertOpen, setPrinterAlertOpen] = useState(false);

    if (!isOpen) return null;

    const handlePrint = async (id: number) => {
        setPrintingId(id);
        try {
            await onPrintNode(id);
            setPrintedSuccessId(id);
            setTimeout(() => setPrintedSuccessId(null), 3000);
        } catch (e) {
            console.error('Print error:', e);
        } finally {
            setPrintingId(null);
        }
    };

    const handleOpenPreview = async (inv: RecentInvoiceItem) => {
        setPreviewInvoiceId(inv.id);
        setPreviewSrc(null);
        setLoadingPreview(true);
        try {
            const res = await fetch('/settings/node-printer/preview', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '',
                },
                body: JSON.stringify({ multi: true, invoice_id: inv.id }),
            });
            const resData = await res.json();
            if (resData.success && resData.preview_src) {
                setPreviewSrc(resData.preview_src);
            } else {
                setPrinterAlertOpen(true);
            }
        } catch (e) {
            console.error('Error loading receipt preview:', e);
            setPrinterAlertOpen(true);
        } finally {
            setLoadingPreview(false);
        }
    };

    return createPortal(
        <div className="fixed inset-0 z-[99999] flex justify-start dir-rtl touch-manipulation">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/65 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
                onClick={onClose}
            />

            {/* Drawer Content */}
            <div className="relative w-full sm:w-[540px] md:w-[620px] max-w-[98vw] h-full bg-white/95 dark:bg-[#1c202c] modal-surface-glow shadow-2xl border-l border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 flex flex-col z-10 transition-transform duration-300 animate-in slide-in-from-right">
                {/* Header */}
                <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between bg-surface-subtle modern:bg-transparent shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-control modern:rounded-none bg-info/15 text-info border border-info/30 flex items-center justify-center shrink-0">
                            <History className="w-5 h-5 sm:w-6 sm:h-6" />
                        </div>
                        <div>
                            <h2 className="text-base sm:text-2xl font-black text-foreground flex items-center gap-2">
                                آخر 4 فواتير
                                <span className="px-2 py-0.5 rounded-badge modern:rounded-none bg-primary text-primary-foreground text-xs font-black">POS</span>
                            </h2>
                            <p className="hidden sm:block text-xs sm:text-sm text-muted-foreground font-bold mt-0.5">
                                اضغط للمعاينة أو إرسال أمر الطباعة المباشرة
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="w-9 h-9 sm:w-10 sm:h-10 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-borderSubtle bg-transparent text-muted-foreground hover:text-destructive hover:border-destructive/40 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        aria-label="إغلاق"
                    >
                        <X className="w-4 h-4 sm:w-5 sm:h-5" />
                    </button>
                </div>

                {/* List Container */}
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 touch-pan-y">
                    {recentInvoices.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
                            <History className="w-16 h-16 stroke-1 mb-4 opacity-40" />
                            <span className="font-black text-lg">لا توجد فواتير سابقة حتى الآن</span>
                        </div>
                    ) : (
                        recentInvoices.map((inv) => (
                            <div
                                key={inv.id}
                                className="p-4 sm:p-5 rounded-2xl modern:rounded-none bg-white/85 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 shadow-xs modern:shadow-none hover:border-primary/50 transition-all space-y-3.5"
                            >
                                {/* Top Row: ID Badge & Customer */}
                                <div className="flex items-center justify-between pb-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                                    <div className="flex items-center gap-2.5">
                                        <span className="px-2.5 py-1 rounded-control modern:rounded-none bg-primary/10 text-primary border border-primary/25 font-number font-black text-xs sm:text-sm">
                                            #{inv.invoice_number || inv.id}
                                        </span>
                                        <span className="text-sm sm:text-base font-black text-foreground flex items-center gap-1.5">
                                            <User className="w-4 h-4 text-primary" />
                                            {inv.customer_name}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-card px-3 py-1 rounded-control border border-borderSubtle font-number">
                                        <Clock className="w-3.5 h-3.5 text-primary" />
                                        <span>{inv.created_at}</span>
                                    </div>
                                </div>

                                {/* Items Summary & Total Amount */}
                                <div className="flex items-center justify-between gap-3 text-sm">
                                    <div className="flex items-center gap-2 text-muted-foreground">
                                        <Package className="w-4 h-4 text-success shrink-0" />
                                        <span className="font-bold line-clamp-1">
                                            {inv.items_summary || `${inv.items_count} منتجات`}
                                        </span>
                                    </div>

                                    <div className="font-number text-lg sm:text-xl font-black text-success shrink-0 bg-success/10 border border-success/25 px-3 py-1 rounded-control">
                                        {formatMoney(inv.total)} <span className="text-xs font-black">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="grid grid-cols-2 gap-2.5 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => handlePrint(inv.id)}
                                        disabled={printingId === inv.id}
                                        className={cn(
                                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                            'w-full h-12 modern:h-12 rounded-control legacy:rounded-control cursor-pointer gap-2'
                                        )}
                                    >
                                        {printedSuccessId === inv.id ? (
                                            <>
                                                <CheckCircle2 className="w-4 h-4 animate-bounce" />
                                                <span>تم الإرسال!</span>
                                            </>
                                        ) : printingId === inv.id ? (
                                            <>
                                                <RefreshCw className="w-4 h-4 animate-spin" />
                                                <span>جاري الطباعة...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Printer className="w-4 h-4" />
                                                <span>طباعة فورية</span>
                                            </>
                                        )}
                                    </button>

                                    <Link
                                        href={`/invoices/${inv.id}`}
                                        className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-control modern:rounded-none border border-slate-300/75 dark:border-white/15 modern:border-borderSubtle bg-transparent text-foreground hover:border-primary/60 hover:text-primary hover:bg-primary/5 font-bold text-sm transition-colors cursor-pointer active:scale-95"
                                    >
                                        <Eye className="w-4 h-4 text-primary" />
                                        <span>تفاصيل الفاتورة</span>
                                    </Link>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 bg-surface-subtle modern:bg-transparent text-center text-xs text-muted-foreground font-bold shrink-0">
                    طباعة حرارية فائقة السرعة عبر محرك Node RAW Engine
                </div>
            </div>

            {/* ------------------------------------------------------------------ */}
            {/* INLINE INVOICE PREVIEW MODAL (معاينة الفاتورة في نفس الشاشة) */}
            {/* ------------------------------------------------------------------ */}
            {previewInvoiceId !== null && (
                <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 dir-rtl touch-manipulation">
                    <div
                        className="absolute inset-0 bg-black/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
                        onClick={() => setPreviewInvoiceId(null)}
                    />

                    <div className="relative w-full max-w-[440px] max-h-[90vh] bg-slate-900 text-white rounded-[32px] border-2 border-white/20 shadow-2xl overflow-hidden flex flex-col z-10 animate-in zoom-in-95 duration-200">
                        {/* Modal Header */}
                        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-slate-950/80">
                            <div className="flex items-center gap-2">
                                <Eye className="w-5 h-5 text-blue-400" />
                                <span className="font-black text-lg">معاينة فاتورة #{previewInvoiceId}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewInvoiceId(null)}
                                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all active:scale-90"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        {/* Modal Receipt Image Container */}
                        <div className="flex-1 overflow-y-auto p-4 flex flex-col items-center justify-center min-h-[360px] bg-slate-950/50">
                            {loadingPreview ? (
                                <div className="flex flex-col items-center gap-3 py-16 text-slate-400">
                                    <RefreshCw className="w-10 h-10 animate-spin text-blue-500" />
                                    <span className="font-black text-sm">جاري رسم الفاتورة الحرارية...</span>
                                </div>
                            ) : previewSrc ? (
                                <img
                                    src={previewSrc}
                                    alt={`Preview Invoice #${previewInvoiceId}`}
                                    className="w-full max-w-[340px] h-auto object-contain rounded-lg border border-white/10 shadow-2xl my-2"
                                />
                            ) : (
                                <div className="text-center py-16 text-slate-400 font-bold text-sm">
                                    تعذر تحميل معاينة الفاتورة
                                </div>
                            )}
                        </div>

                        {/* Modal Actions */}
                        <div className="p-4 border-t border-white/10 bg-slate-950 flex items-center gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    handlePrint(previewInvoiceId);
                                    setPreviewInvoiceId(null);
                                }}
                                className="flex-1 min-h-[52px] px-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.96] text-white font-black text-base transition-all shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Printer className="w-5 h-5" />
                                <span>طباعة حرارية فورية</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setPreviewInvoiceId(null)}
                                className="px-5 min-h-[52px] rounded-2xl bg-white/10 hover:bg-white/20 text-white font-black text-sm transition-all"
                            >
                                إغلاق
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <PrinterAlertModal
                isOpen={printerAlertOpen}
                onClose={() => setPrinterAlertOpen(false)}
                message="قم بفحص سيرفر الطباعة"
            />
        </div>,
        document.body
    );
};
