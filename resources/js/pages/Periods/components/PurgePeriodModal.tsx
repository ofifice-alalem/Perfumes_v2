import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AlertTriangle, ShieldCheck, Trash2, X } from 'lucide-react';
import type { PeriodSummary } from '../types';

interface PurgePeriodModalProps {
    period: PeriodSummary;
    onClose: () => void;
}

/**
 * High-safety confirmation modal for purging transactional records of an archived closed period.
 */
export function PurgePeriodModal({ period, onClose }: PurgePeriodModalProps) {
    const [loading, setLoading] = useState(false);
    const [confirmText, setConfirmText] = useState('');

    const isConfirmed =
        confirmText.trim() === 'تأكيد' || confirmText.trim() === period.name.trim();

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !loading) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [loading, onClose]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isConfirmed || loading) return;

        setLoading(true);
        router.delete(`/periods/${period.id}/purge`, {
            preserveScroll: true,
            onSuccess: () => onClose(),
            onFinish: () => setLoading(false),
        });
    };

    if (typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center p-4 select-none"
            dir="rtl"
        >
            <div
                className="fixed inset-0 bg-black/65 backdrop-blur-md modern:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                onClick={() => !loading && onClose()}
            />

            <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-10 w-full max-w-lg rounded-card p-6 sm:p-7 modern:p-5 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200 border legacy:border-2 border-destructive/45 modern:border-borderSubtle bg-card text-foreground shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-destructive/15 border legacy:border-2 border-destructive/35 text-destructive-text flex items-center justify-center shrink-0">
                            <AlertTriangle className="w-6 h-6 modern:w-5 modern:h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-black text-foreground truncate">
                                تطهير بيانات الفترة المحاسبية
                            </h3>
                            <p className="text-xs sm:text-sm font-bold text-destructive-text mt-0.5 truncate">
                                حذف السجلات التشغيلية نهائياً
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => !loading && onClose()}
                        disabled={loading}
                        aria-label="إغلاق"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                            'w-10 h-10 px-0 shrink-0 cursor-pointer'
                        )}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Warning Box */}
                <div className="p-4 rounded-control bg-destructive/10 border border-destructive/30 flex flex-col gap-2.5">
                    <p className="text-sm font-bold text-foreground leading-relaxed">
                        سيتم حذف جميع الفواتير والمشتريات والمرتجعات وحركات الخزينة الخاصة بالفترة{' '}
                        <strong className="text-destructive-text font-black">
                            &quot;{period.name}&quot;
                        </strong>
                        .
                    </p>
                    <p className="text-xs font-bold text-muted-foreground flex items-start gap-1.5 leading-relaxed">
                        <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                        <span>
                            ملخص الـ Snapshot الإحصائي سيبقى محفوظاً ولن تتأثر تقارير الأرباح
                            والأرصدة التراكمية.
                        </span>
                    </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="purge-confirm-input"
                            className="text-xs sm:text-sm font-black text-foreground"
                        >
                            اكتب كلمة <strong className="text-destructive-text">تأكيد</strong> أو اسم
                            الفترة للمتابعة:
                        </label>
                        <input
                            id="purge-confirm-input"
                            type="text"
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value)}
                            placeholder="اكتب تأكيد هنا..."
                            className="spatial-input h-11 rounded-control px-4 text-sm font-bold border-destructive/35 w-full"
                            autoFocus
                        />
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-borderSubtle">
                        <button
                            type="submit"
                            disabled={loading || !isConfirmed}
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-destructive-solid',
                                    size: 'dashboard-sm',
                                }),
                                'flex-1 cursor-pointer gap-2'
                            )}
                        >
                            {loading ? (
                                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
                            ) : (
                                <Trash2 className="w-4 h-4 shrink-0" />
                            )}
                            <span>{loading ? 'جاري التطهير...' : 'تأكيد التطهير النهائي'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => !loading && onClose()}
                            disabled={loading}
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-secondary',
                                    size: 'dashboard-sm',
                                }),
                                'px-6 cursor-pointer shrink-0'
                            )}
                        >
                            إلغاء
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
