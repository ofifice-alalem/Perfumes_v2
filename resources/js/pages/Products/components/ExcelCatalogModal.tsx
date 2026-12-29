import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import { FileSpreadsheet, X, Plus, Trash2, Upload, Lightbulb } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface ExcelCatalogModalProps {
  show: boolean;
  onClose: () => void;
}

export const ExcelCatalogModal: React.FC<ExcelCatalogModalProps> = ({ show, onClose }) => {
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const importForm = useForm<{ file: File | null; import_mode: 'add_only' | 'wipe_and_replace' }>(
    {
      file: null,
      import_mode: 'add_only',
    }
  );

  useEffect(() => {
    if (!show) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !importForm.processing) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [show, importForm.processing, onClose]);

  if (!show) return null;

  const isWipe = importForm.data.import_mode === 'wipe_and_replace';

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 dir-rtl">
      <div
        className="fixed inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm transition-opacity animate-in fade-in cursor-pointer"
        onClick={() => !importForm.processing && onClose()}
      />
      <div
        data-drawer-panel
        className="modal-surface-glow relative w-full max-w-xl max-h-[90vh] flex flex-col spatial-drawer border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 rounded-2xl modern:rounded-none shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-control modern:rounded-none bg-amber-500/12 border border-amber-500/25 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black text-foreground truncate">
                استيراد من Excel
              </h3>
              <p className="hidden sm:block text-xs font-bold text-muted-foreground mt-0.5">
                رفع ملف إكسل يتضمن المنتجات والتصنيفات والأحجام والتيرات
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={importForm.processing}
            onClick={onClose}
            className="w-8 h-8 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] border border-slate-300/60 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 hover:bg-destructive/15 hover:text-destructive text-muted-foreground flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!importForm.data.file) return;
            importForm.post('/products/import/excel', {
              forceFormData: true,
              preserveScroll: true,
              onSuccess: () => {
                onClose();
                importForm.reset();
              },
            });
          }}
          className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1"
        >
          {/* Instructions */}
          <div className="p-3 sm:p-3.5 rounded-xl modern:rounded-none bg-amber-500/[0.08] border border-amber-500/20 text-amber-700 dark:text-amber-400 text-xs leading-relaxed space-y-1">
            <p className="font-black text-xs sm:text-sm flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 shrink-0" />
              تنبيه وتعليمات الاستيراد:
            </p>
            <p className="text-foreground/80 font-bold">
              • يُفضّل تصدير نسخة احتياطية من المنتجات قبل الاستيراد.
            </p>
            <p className="text-foreground/80 font-bold">
              • حدد أدناه كيفية معالجة البيانات السابقة.
            </p>
          </div>

          {/* Import Mode */}
          <div className="space-y-2">
            <label className="text-xs font-black text-muted-foreground block">
              طريقة معالجة البيانات
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => importForm.setData('import_mode', 'add_only')}
                className={cn(
                  'cursor-pointer rounded-xl modern:rounded-none p-3 sm:p-3.5 border transition-all flex flex-col justify-between gap-1.5 text-right',
                  !isWipe
                    ? 'border-emerald-500/50 bg-emerald-500/[0.08]'
                    : 'border-slate-300/75 dark:border-white/15 modern:border-black/15 dark:modern:border-white/15 bg-black/[0.02] dark:bg-white/[0.03] modern:bg-transparent hover:border-emerald-500/40'
                )}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2">
                    <Plus className={cn('w-4 h-4 stroke-[2.5]', !isWipe ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')} />
                    <span className="font-black text-xs sm:text-sm text-foreground">إضافة الجديد فقط</span>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md modern:rounded-none bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">
                    موصى به
                  </span>
                </div>
                <p className="text-[11px] font-bold text-muted-foreground leading-relaxed">
                  تخطي البيانات الموجودة مسبقاً وإضافة العناصر الجديدة فقط.
                </p>
              </button>

              <button
                type="button"
                onClick={() => importForm.setData('import_mode', 'wipe_and_replace')}
                className={cn(
                  'cursor-pointer rounded-xl modern:rounded-none p-3 sm:p-3.5 border transition-all flex flex-col justify-between gap-1.5 text-right',
                  isWipe
                    ? 'border-destructive/50 bg-destructive/[0.08]'
                    : 'border-slate-300/75 dark:border-white/15 modern:border-black/15 dark:modern:border-white/15 bg-black/[0.02] dark:bg-white/[0.03] modern:bg-transparent hover:border-destructive/40'
                )}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="flex items-center gap-2">
                    <Trash2 className={cn('w-4 h-4', isWipe ? 'text-destructive' : 'text-muted-foreground')} />
                    <span className="font-black text-xs sm:text-sm text-foreground">مسح الكل واستبدال</span>
                  </div>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md modern:rounded-none bg-destructive/12 text-destructive">
                    حذف شامل
                  </span>
                </div>
                <p className="text-[11px] font-bold text-muted-foreground leading-relaxed">
                  مسح البيانات السابقة بالكامل واستبدالها بمحتويات الملف.
                </p>
              </button>
            </div>
          </div>

          {/* File Picker */}
          <div>
            <input
              ref={importFileInputRef}
              type="file"
              accept=".xlsx, .xls"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                importForm.setData('file', file);
              }}
            />

            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              className={cn(
                'w-full cursor-pointer border-2 border-dashed rounded-xl modern:rounded-none p-4 sm:p-5 text-center transition-all flex flex-col items-center',
                importForm.data.file
                  ? 'border-emerald-500/50 bg-emerald-500/[0.07]'
                  : 'border-slate-300/80 dark:border-white/15 modern:border-black/20 dark:modern:border-white/20 hover:border-primary/50 bg-black/[0.02] dark:bg-white/[0.03] modern:bg-transparent'
              )}
            >
              <div className="w-10 h-10 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] flex items-center justify-center mb-2">
                {importForm.data.file ? (
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Upload className="w-5 h-5 text-muted-foreground" />
                )}
              </div>
              {importForm.data.file ? (
                <div className="space-y-0.5">
                  <p className="font-black text-xs sm:text-sm text-emerald-700 dark:text-emerald-400 truncate max-w-[240px] sm:max-w-xs mx-auto">
                    {importForm.data.file.name}
                  </p>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    الحجم: {(importForm.data.file.size / 1024).toFixed(1)} ك.ب (اضغط للتغيير)
                  </p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  <p className="font-black text-xs sm:text-sm text-foreground">
                    انقر لاختيار ملف Excel (.xlsx)
                  </p>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    الحد الأقصى 20 ميغابايت
                  </p>
                </div>
              )}
            </button>

            {importForm.errors.file && (
              <p className="mt-2 text-xs font-black text-destructive">{importForm.errors.file}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
            <button
              type="submit"
              disabled={!importForm.data.file || importForm.processing}
              className={cn(
                buttonVariants({
                  variant: isWipe ? 'dashboard-destructive-solid' : 'dashboard-success-solid',
                  size: 'dashboard',
                }),
                'flex-[2] justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none cursor-pointer disabled:opacity-50 disabled:pointer-events-none'
              )}
            >
              {isWipe ? <Trash2 className="w-4 h-4" /> : <Plus className="w-4 h-4 stroke-[2.5]" />}
              <span>{importForm.processing ? 'جاري المعالجة...' : 'بدء الاستيراد'}</span>
            </button>
            <button
              type="button"
              disabled={importForm.processing}
              onClick={onClose}
              className={cn(
                buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                'flex-1 justify-center !h-10 !text-sm modern:rounded-none modern:shadow-none cursor-pointer disabled:opacity-50'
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
};
