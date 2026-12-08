import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AlertTriangle, RotateCcw, X } from 'lucide-react';
import type { BackupItem } from '../types';

interface RestoreBackupModalProps {
    backup: BackupItem;
    onClose: () => void;
}

/**
 * Two-step confirmation modal before overwriting the database from a backup archive.
 */
export function RestoreBackupModal({ backup, onClose }: RestoreBackupModalProps) {
    const [step, setStep] = useState<'confirm1' | 'confirm2' | 'loading'>('confirm1');

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && step !== 'loading') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [step, onClose]);

    const startRestore = () => {
        setStep('loading');
        router.post(
            `/backups/restore/${encodeURIComponent(backup.filename)}`,
            {},
            {
                preserveScroll: true,
                onFinish: () => onClose(),
            }
        );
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
                className="absolute inset-0 bg-black/65 backdrop-blur-md modern:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                onClick={step !== 'loading' ? onClose : undefined}
            />

            <div className="relative w-full max-w-lg rounded-card p-6 sm:p-7 modern:p-5 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200 border legacy:border-2 border-warning/45 bg-card text-foreground shadow-2xl z-10">
                {step === 'loading' ? (
                    <div className="flex flex-col items-center gap-4 py-8 text-center">
                        <div className="w-16 h-16 rounded-control bg-warning/15 border legacy:border-2 border-warning/40 flex items-center justify-center text-warning">
                            <RotateCcw className="w-8 h-8 animate-spin" />
                        </div>
                        <div className="flex flex-col gap-1">
                            <h3 className="text-xl font-black text-foreground">
                                جاري استعادة قاعدة البيانات...
                            </h3>
                            <p className="text-sm font-semibold text-muted-foreground">
                                يرجى الانتظار وعدم إغلاق الصفحة حتى تكتمل العملية
                            </p>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Header */}
                        <div className="flex items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                            <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-warning/15 border legacy:border-2 border-warning/35 text-warning flex items-center justify-center shrink-0">
                                    <AlertTriangle className="w-6 h-6 modern:w-5 modern:h-5" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-lg sm:text-xl font-black text-foreground truncate">
                                        استعادة نسخة احتياطية
                                    </h3>
                                    <p className="text-xs sm:text-sm font-bold text-warning mt-0.5 truncate">
                                        إجراء استبدال كلي لبيانات النظام
                                    </p>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={onClose}
                                aria-label="إغلاق"
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'w-10 h-10 px-0 shrink-0 cursor-pointer'
                                )}
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {step === 'confirm1' ? (
                            <div className="flex flex-col gap-4">
                                <div className="p-4 rounded-control bg-warning/10 border border-warning/30 flex flex-col gap-3">
                                    <p className="text-sm font-bold text-foreground leading-relaxed">
                                        تنبيه: سيتم استبدال جميع الجداول والبيانات الحالية بالكامل
                                        ببيانات هذه النسخة الاحتياطية.
                                    </p>
                                    <div className="p-3 rounded-control bg-card border border-borderSubtle">
                                        <span className="text-[11px] font-bold text-muted-foreground block">
                                            الملف المحدد للاستعادة
                                        </span>
                                        <p
                                            className="font-black text-foreground text-sm mt-0.5 break-all font-number text-right"
                                            dir="ltr"
                                        >
                                            {backup.filename}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3 pt-2 border-t border-borderSubtle">
                                    <button
                                        type="button"
                                        onClick={() => setStep('confirm2')}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-warning',
                                                size: 'dashboard',
                                            }),
                                            'flex-1 cursor-pointer gap-2'
                                        )}
                                    >
                                        <RotateCcw className="w-4 h-4 shrink-0" />
                                        <span>متابعة إلى التأكيد</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-secondary',
                                                size: 'dashboard',
                                            }),
                                            'px-6 cursor-pointer shrink-0'
                                        )}
                                    >
                                        إلغاء
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col gap-4">
                                <div className="p-4 rounded-control bg-destructive/10 border border-destructive/35 text-destructive-text flex flex-col gap-1.5">
                                    <h4 className="text-base font-black">تحذير نهائي مؤكد!</h4>
                                    <p className="text-sm font-bold leading-relaxed">
                                        هل أنت متأكد تماماً من تنفيذ عملية الاستعادة الآن؟ لا يمكن
                                        استرجاع التعديلات الحالية بعد هذه الخطوة.
                                    </p>
                                </div>

                                <div className="flex items-center gap-3 pt-2 border-t border-borderSubtle">
                                    <button
                                        type="button"
                                        onClick={startRestore}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-destructive-solid',
                                                size: 'dashboard',
                                            }),
                                            'flex-1 cursor-pointer gap-2'
                                        )}
                                    >
                                        <RotateCcw className="w-4 h-4 shrink-0" />
                                        <span>تأكيد وتنفيذ الاستعادة</span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setStep('confirm1')}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-secondary',
                                                size: 'dashboard',
                                            }),
                                            'px-6 cursor-pointer shrink-0'
                                        )}
                                    >
                                        رجوع
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}
