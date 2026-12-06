import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, AlertTriangle, FileSpreadsheet, FileText, X, Layers, Loader2 } from 'lucide-react';
import { downloadExport } from '@/lib/exportDownload';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface PdfExportButtonProps {
    href: string;
    excelHref?: string;
    className?: string;
    title?: string;
    totalCount?: number;
    itemName?: string;
}

export function PdfExportButton({ href, excelHref, className, title = "تصدير PDF", totalCount, itemName = "فاتورة" }: PdfExportButtonProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedBatch, setSelectedBatch] = useState<number>(1);
    const [downloading, setDownloading] = useState(false);

    const batchSize = 500;
    const totalBatches = totalCount && totalCount > 0 ? Math.ceil(totalCount / batchSize) : 1;

    const triggerDownload = async (url: string, format: 'pdf' | 'excel') => {
        if (downloading) return;
        setDownloading(true);
        try {
            await downloadExport(url, { format });
        } finally {
            setDownloading(false);
        }
    };

    const handleConfirm = () => {
        setIsOpen(false);
        let finalUrl = href;
        if (totalBatches > 1) {
            const offset = (selectedBatch - 1) * batchSize;
            const separator = href.includes('?') ? '&' : '?';
            finalUrl = `${href}${separator}offset=${offset}&limit=${batchSize}`;
        }
        void triggerDownload(finalUrl, 'pdf');
    };

    return (
        <>
            <button
                type="button"
                onClick={() => setIsOpen(true)}
                disabled={downloading}
                className={
                    className ||
                    cn(
                        buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-sm' }),
                        'cursor-pointer whitespace-nowrap disabled:opacity-50 disabled:pointer-events-none'
                    )
                }
                title={title}
            >
                {downloading ? <Loader2 className="w-5 h-5 animate-spin shrink-0" /> : <FileText className="w-5 h-5 shrink-0" />}
                <span className="hidden sm:inline">{downloading ? 'جاري التصدير...' : title}</span>
            </button>

            {isOpen && typeof document !== 'undefined' && createPortal(
                <div
                    onClick={() => setIsOpen(false)}
                    className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-foreground/40 dark:bg-background/80 backdrop-blur-md animate-in fade-in duration-200 dir-rtl"
                >
                    <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-card border border-destructive/30 rounded-card p-6 max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col gap-5"
                    >
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 text-destructive">
                                <div className="w-12 h-12 rounded-control bg-destructive/15 flex items-center justify-center shrink-0 border border-destructive/30">
                                    <AlertTriangle className="w-7 h-7" />
                                </div>
                                <div>
                                    <h3 className="font-black text-xl text-foreground">نظام تصدير ملفات PDF</h3>
                                    <p className="text-xs text-muted-foreground font-bold">تقسيم التصدير على دفعات ميسرة لضمان الأداء</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsOpen(false)}
                                className="w-10 h-10 rounded-control bg-surface-subtle text-muted-foreground hover:bg-muted hover:text-foreground font-bold flex items-center justify-center cursor-pointer"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="bg-destructive/10 p-4 rounded-control border border-destructive/20 text-foreground text-sm font-bold leading-relaxed space-y-2">
                            <div className="flex items-start gap-2">
                                <Layers className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-black text-destructive">نظام الدفعات (500 {itemName} لكل دفعة):</span>
                                    <br />
                                    حفاظاً على أداء السيرفر وسرعة التنزيل وتفادي انقطاع الشبكة، يتم تصدير الـ PDF على دفعات بواقع <span className="font-black underline text-destructive">500 {itemName} لكل دفعة</span> (مثلاً: الدفعات من 1 إلى {Math.max(totalBatches, 2)} لإجمالي السجلات).
                                </div>
                            </div>

                            {excelHref && (
                                <div className="pt-2 border-t border-destructive/20 text-xs">
                                    📌 <span className="font-black text-success">تنبيه:</span> للحصول على <span className="font-black">كافة السجلات الشاملة في ملف واحد بضغطة واحدة</span>، يفضل استخدام <span className="font-black text-success underline">تصدير الإكسيل (Excel)</span>.
                                </div>
                            )}
                        </div>

                        {totalBatches > 1 && (
                            <div className="space-y-2">
                                <label className="block text-xs font-black text-foreground">
                                    اختر رقم الدفعة المراد تصديرها (إجمالي الدفعات: {totalBatches}):
                                </label>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-36 overflow-y-auto p-1 custom-scrollbar">
                                    {Array.from({ length: totalBatches }, (_, i) => i + 1).map((bNum) => {
                                        const startItem = (bNum - 1) * batchSize + 1;
                                        const endItem = Math.min(bNum * batchSize, totalCount || bNum * batchSize);
                                        const isSelected = selectedBatch === bNum;
                                        return (
                                            <button
                                                key={bNum}
                                                type="button"
                                                onClick={() => setSelectedBatch(bNum)}
                                                className={cn(
                                                    'p-2 rounded-control border text-xs font-bold transition-all text-center cursor-pointer font-number',
                                                    isSelected
                                                        ? 'bg-destructive border-destructive text-destructive-foreground shadow-md scale-95'
                                                        : 'bg-surface-subtle border-borderSubtle text-foreground hover:border-destructive/50'
                                                )}
                                            >
                                                <div>الدفعة {bNum}</div>
                                                <div className="text-[10px] opacity-80">({startItem} - {endItem})</div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={handleConfirm}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                                    'flex-1 cursor-pointer'
                                )}
                            >
                                <Download className="w-4 h-4" />
                                <span>تصدير PDF {totalBatches > 1 ? `(الدفعة ${selectedBatch})` : ''}</span>
                            </button>

                            {excelHref && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsOpen(false);
                                        void triggerDownload(excelHref, 'excel');
                                    }}
                                    className={cn(
                                        buttonVariants({ variant: 'dashboard-success', size: 'dashboard' }),
                                        'flex-1 cursor-pointer'
                                    )}
                                >
                                    <FileSpreadsheet className="w-4 h-4" />
                                    <span>تصدير الإكسيل الشامل</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
