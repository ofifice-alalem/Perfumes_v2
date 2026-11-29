import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, ExternalLink, FileSpreadsheet, FileText, Loader2, X } from 'lucide-react';
import { dismissExportToast, ExportToastItem, openExportToastFile, subscribeExportToasts } from '@/lib/exportDownload';

export const ExportToastContainer: React.FC = () => {
    const [toasts, setToasts] = useState<ExportToastItem[]>([]);

    useEffect(() => {
        return subscribeExportToasts(setToasts);
    }, []);

    if (toasts.length === 0) return null;

    return (
        <div className="fixed bottom-6 left-6 z-[99999] flex flex-col gap-3 max-w-md w-[calc(100vw-3rem)] dir-rtl pointer-events-none">
            {toasts.map((toast) => {
                const isLoading = toast.status === 'loading';
                const isSuccess = toast.status === 'success';
                const isExcel = toast.format === 'excel';

                const cardTheme = isLoading
                    ? 'border-blue-500/35 shadow-blue-500/10'
                    : isSuccess
                        ? 'border-emerald-500/40 shadow-emerald-500/15'
                        : 'border-rose-500/40 shadow-rose-500/15';

                const accentBar = isLoading
                    ? 'bg-gradient-to-l from-blue-500 via-sky-400 to-blue-600'
                    : isSuccess
                        ? 'bg-gradient-to-l from-emerald-500 via-teal-400 to-emerald-600'
                        : 'bg-gradient-to-l from-rose-500 via-red-400 to-rose-600';

                const iconWrap = isLoading
                    ? 'bg-blue-500/12 text-blue-600 dark:text-blue-400 ring-1 ring-blue-500/25'
                    : isSuccess
                        ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-500/25'
                        : 'bg-rose-500/12 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/25';

                const formatBadge = isExcel
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                    : 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25';

                return (
                    <div
                        key={toast.id}
                        className={`pointer-events-auto relative overflow-hidden rounded-[22px] border-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-2xl animate-in slide-in-from-bottom-4 fade-in duration-200 ${cardTheme}`}
                    >
                        {/* Top Accent / Progress Strip */}
                        <div className={`h-1.5 w-full ${accentBar} ${isLoading ? 'animate-pulse' : ''}`} />

                        <div className="p-4 flex items-start gap-3.5">
                            {/* Status Icon */}
                            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${iconWrap}`}>
                                {isLoading ? (
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                ) : isSuccess ? (
                                    <CheckCircle2 className="w-5 h-5" />
                                ) : (
                                    <AlertCircle className="w-5 h-5" />
                                )}
                            </div>

                            {/* Body */}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-black shrink-0 ${formatBadge}`}>
                                            {isExcel ? (
                                                <FileSpreadsheet className="w-3.5 h-3.5" />
                                            ) : (
                                                <FileText className="w-3.5 h-3.5" />
                                            )}
                                            <span>{isExcel ? 'Excel' : 'PDF'}</span>
                                        </span>
                                        <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                                            {toast.title}
                                        </p>
                                    </div>

                                    {!isLoading && (
                                        <button
                                            type="button"
                                            onClick={() => dismissExportToast(toast.id)}
                                            className="w-7 h-7 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                                            title="إغلاق"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>

                                {toast.detail && (
                                    <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed break-words">
                                        {toast.detail}
                                    </p>
                                )}

                                {isSuccess && toast.blobUrl && toast.format === 'pdf' && (
                                    <div className="mt-3 flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openExportToastFile(toast)}
                                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black transition-all active:scale-95 cursor-pointer shadow-md shadow-emerald-600/20"
                                        >
                                            <ExternalLink className="w-3.5 h-3.5" />
                                            <span>فتح</span>
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
};
