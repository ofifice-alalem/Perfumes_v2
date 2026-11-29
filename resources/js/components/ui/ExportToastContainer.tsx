import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, FileSpreadsheet, FileText, Loader2, X } from 'lucide-react';
import { dismissExportToast, ExportToastItem, subscribeExportToasts } from '@/lib/exportDownload';

export const ExportToastContainer: React.FC = () => {
    const [toasts, setToasts] = useState<ExportToastItem[]>([]);

    useEffect(() => {
        return subscribeExportToasts(setToasts);
    }, []);

    if (toasts.length === 0) return null;

    return (
        <div className="fixed bottom-5 left-5 z-[99999] flex flex-col gap-3 max-w-sm w-[calc(100vw-2.5rem)] dir-rtl pointer-events-none">
            {toasts.map((toast) => {
                const isLoading = toast.status === 'loading';
                const isSuccess = toast.status === 'success';

                const borderClass = isLoading
                    ? 'border-blue-500/40 bg-white/95 dark:bg-slate-900/95'
                    : isSuccess
                        ? 'border-emerald-500/40 bg-white/95 dark:bg-slate-900/95'
                        : 'border-rose-500/40 bg-white/95 dark:bg-slate-900/95';

                const badgeClass = isLoading
                    ? 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                    : isSuccess
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-rose-500/15 text-rose-600 dark:text-rose-400';

                return (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto flex items-start gap-3 p-4 rounded-2xl border-2 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-3 fade-in duration-200 ${borderClass}`}
                    >
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${badgeClass}`}>
                            {isLoading ? (
                                <Loader2 className="w-5 h-5 animate-spin" />
                            ) : isSuccess ? (
                                <CheckCircle2 className="w-5 h-5" />
                            ) : (
                                <AlertCircle className="w-5 h-5" />
                            )}
                        </div>

                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                                {toast.format === 'excel' ? (
                                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                ) : (
                                    <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                                )}
                                <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                    {toast.title}
                                </p>
                            </div>
                            {toast.detail && (
                                <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1 break-words">
                                    {toast.detail}
                                </p>
                            )}
                        </div>

                        {!isLoading && (
                            <button
                                type="button"
                                onClick={() => dismissExportToast(toast.id)}
                                className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center shrink-0 cursor-pointer"
                                title="إغلاق"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                );
            })}
        </div>
    );
};
