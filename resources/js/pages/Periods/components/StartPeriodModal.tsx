import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { DraggableOnScreenKeyboard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FileText, Keyboard, Play, X } from 'lucide-react';

interface StartPeriodModalProps {
    onClose: () => void;
}

/**
 * Modal dialog to initialize the first open accounting period and link legacy unperiodized operations.
 */
export function StartPeriodModal({ onClose }: StartPeriodModalProps) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        name: 'الفترة المحاسبية الأولى',
    });
    const [showKeyboard, setShowKeyboard] = useState(false);

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !processing) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [processing, onClose]);

    const handleClose = () => {
        if (processing) return;
        reset();
        clearErrors();
        setShowKeyboard(false);
        onClose();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.name.trim()) return;

        post('/periods/start-first', {
            preserveScroll: true,
            onSuccess: () => {
                setShowKeyboard(false);
                onClose();
            },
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
                className="fixed inset-0 bg-black/60 backdrop-blur-md modern:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                onClick={handleClose}
            />

            <div
                onClick={(e) => e.stopPropagation()}
                className="relative z-10 w-full max-w-xl rounded-card p-6 sm:p-7 modern:p-5 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200 border legacy:border-2 border-success/40 modern:border-borderSubtle bg-card text-foreground shadow-2xl"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-success/15 border legacy:border-2 border-success/35 text-success flex items-center justify-center shrink-0">
                            <Play className="w-6 h-6 modern:w-5 modern:h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-black text-foreground truncate">
                                بدء فترة محاسبية جديدة
                            </h3>
                            <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                تفعيل الدورة المالية وربط العمليات المفتوحة بها
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={handleClose}
                        disabled={processing}
                        aria-label="إغلاق"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                            'w-10 h-10 px-0 shrink-0 cursor-pointer'
                        )}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <label
                                htmlFor="start-period-name"
                                className="text-xs sm:text-sm font-black text-foreground flex items-center gap-1.5"
                            >
                                <FileText className="w-4 h-4 text-success shrink-0" />
                                <span>
                                    اسم الفترة المحاسبية{' '}
                                    <span className="text-destructive-text">*</span>
                                </span>
                            </label>

                            <button
                                type="button"
                                onClick={() => setShowKeyboard((prev) => !prev)}
                                className={cn(
                                    'h-8 px-2.5 rounded-control border flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer shrink-0',
                                    showKeyboard
                                        ? 'bg-warning text-warning-foreground border-warning shadow-sm'
                                        : 'bg-warning/10 hover:bg-warning/20 text-warning border-warning/30'
                                )}
                            >
                                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                                <span>لوحة المفاتيح</span>
                            </button>
                        </div>

                        <input
                            id="start-period-name"
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="مثلاً: الفترة المحاسبية 2026"
                            className="spatial-input rounded-control h-11 px-4 text-sm font-bold w-full"
                            autoFocus
                        />

                        {errors.name && (
                            <p className="text-xs font-bold text-destructive-text">{errors.name}</p>
                        )}
                    </div>

                    <div className="flex items-center gap-3 pt-2 border-t border-borderSubtle">
                        <button
                            type="submit"
                            disabled={!data.name.trim() || processing}
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-success-solid',
                                    size: 'dashboard-sm',
                                }),
                                'flex-1 cursor-pointer gap-2'
                            )}
                        >
                            {processing ? (
                                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
                            ) : (
                                <Play className="w-4 h-4 shrink-0" />
                            )}
                            <span>{processing ? 'جاري التفعيل...' : 'تأكيد وبدء الفترة'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={processing}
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

            {showKeyboard && (
                <DraggableOnScreenKeyboard
                    value={data.name}
                    onKeyPress={(char) => setData('name', `${data.name}${char}`)}
                    onBackspace={() => setData('name', data.name.slice(0, -1))}
                    onClear={() => setData('name', '')}
                    onSpace={() => setData('name', `${data.name} `)}
                    onClose={() => setShowKeyboard(false)}
                />
            )}
        </div>,
        document.body
    );
}
