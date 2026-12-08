import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AlertCircle, Upload, X } from 'lucide-react';

interface UploadBackupModalProps {
    onClose: () => void;
}

/**
 * Modal dialog to upload and validate an external .zip database backup archive.
 */
export function UploadBackupModal({ onClose }: UploadBackupModalProps) {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = useState(false);

    const { data, setData, post, processing, progress, errors, reset, clearErrors } = useForm<{
        file: File | null;
    }>({
        file: null,
    });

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
        onClose();
    };

    const handleSelectFile = (selected: File | null) => {
        clearErrors('file');
        setData('file', selected);
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        const dropped = e.dataTransfer.files?.[0] ?? null;
        if (dropped) {
            handleSelectFile(dropped);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.file) return;

        post('/backups/upload', {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reset();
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
                className="absolute inset-0 bg-black/60 backdrop-blur-md modern:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                onClick={handleClose}
            />

            <div className="relative w-full max-w-xl rounded-card p-6 sm:p-7 modern:p-5 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-200 border legacy:border-2 border-borderSubtle bg-card text-foreground shadow-2xl z-10">
                {/* Header */}
                <div className="flex items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-success/15 border legacy:border-2 border-success/35 text-success flex items-center justify-center shrink-0">
                            <Upload className="w-6 h-6 modern:w-5 modern:h-5" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-lg sm:text-xl font-black text-foreground truncate">
                                رفع نسخة احتياطية خارجية
                            </h3>
                            <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                استيراد ملف احتياطي مضغوط بصيغة ZIP يحتوي على database.sql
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
                    <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        className={cn(
                            'flex flex-col items-center justify-center gap-3 p-7 rounded-control border-2 border-dashed transition-all cursor-pointer text-center',
                            isDragging
                                ? 'border-primary bg-primary/10'
                                : 'border-success/40 bg-success/[0.05] hover:bg-success/[0.09]'
                        )}
                    >
                        <div className="w-14 h-14 modern:w-11 modern:h-11 rounded-control bg-success/15 border border-success/30 flex items-center justify-center text-success">
                            <Upload className="w-6 h-6 modern:w-5 modern:h-5" />
                        </div>

                        {data.file ? (
                            <div className="flex flex-col items-center gap-1.5 min-w-0 max-w-full">
                                <p
                                    className="font-black text-foreground text-sm sm:text-base break-all font-number"
                                    dir="ltr"
                                >
                                    {data.file.name}
                                </p>
                                <span className="text-xs font-black text-success bg-success/15 px-3 py-0.5 rounded-badge border border-success/30 font-number">
                                    {(data.file.size / 1048576).toFixed(2)} MB
                                </span>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center gap-1">
                                <p className="font-black text-foreground text-sm sm:text-base">
                                    اسحب الملف هنا أو انقر لاختيار ملف (.zip)
                                </p>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    الحد الأقصى المسموح به: 2 جيجابايت
                                </p>
                            </div>
                        )}

                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".zip,application/zip"
                            className="hidden"
                            onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
                        />
                    </div>

                    {errors.file && (
                        <div className="p-3 rounded-control border border-destructive/35 bg-destructive/10 text-destructive-text text-xs font-bold flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{errors.file}</span>
                        </div>
                    )}

                    {processing && progress && (
                        <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between text-xs font-black text-muted-foreground">
                                <span>جاري رفع الملف...</span>
                                <span className="font-number">{progress.percentage ?? 0}%</span>
                            </div>
                            <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden border border-borderSubtle">
                                <div
                                    className="h-full bg-success rounded-full transition-all duration-200"
                                    style={{ width: `${progress.percentage ?? 0}%` }}
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center gap-3 pt-2 border-t border-borderSubtle">
                        <button
                            type="submit"
                            disabled={!data.file || processing}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-success', size: 'dashboard' }),
                                'flex-1 cursor-pointer gap-2'
                            )}
                        >
                            {processing ? (
                                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
                            ) : (
                                <Upload className="w-4 h-4 shrink-0" />
                            )}
                            <span>{processing ? 'جاري رفع الملف...' : 'رفع الملف الآن'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={handleClose}
                            disabled={processing}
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
                </form>
            </div>
        </div>,
        document.body
    );
}
