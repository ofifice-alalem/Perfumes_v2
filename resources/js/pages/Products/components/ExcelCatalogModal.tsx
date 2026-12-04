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
        className="relative w-full max-w-xl spatial-drawer border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle rounded-card shadow-2xl overflow-hidden z-10 animate-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-borderSubtle bg-transparent modern:bg-surface-subtle">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-control bg-warning/15 border border-warning/25 flex items-center justify-center text-warning shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-foreground">استيراد البيانات من Excel</h3>
              <p className="text-xs font-bold text-muted-foreground mt-0.5">
                رفع ملف إكسل يتضمن المنتجات والتصنيفات والأحجام والتيرات
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={importForm.processing}
            onClick={onClose}
            className="w-9 h-9 rounded-control bg-surface-subtle hover:bg-destructive/15 hover:text-destructive border border-borderSubtle text-muted-foreground flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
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
          className="p-6 space-y-5"
        >
          {/* Instructions */}
          <div className="p-4 rounded-control bg-warning/10 border border-warning/25 text-warning text-xs leading-relaxed space-y-1">
            <p className="font-black text-sm flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 shrink-0" />
              تنبيه وتعليمات الاستيراد:
            </p>
            <p className="text-foreground/85 font-bold">
              • يُفضّل دائماً تصدير نسخة من المنتجات كإجراء احتياطي قبل الاستيراد.
            </p>
            <p className="text-foreground/85 font-bold">
              • حدد أدناه كيفية معالجة البيانات السابقة (التصنيفات، الأحجام، التيرات، المنتجات).
            </p>
          </div>

          {/* Import Mode */}
          <div className="space-y-2.5">
            <label className="text-xs sm:text-sm font-black text-foreground block">
              طريقة معالجة البيانات:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => importForm.setData('import_mode', 'add_only')}
                className={cn(
                  'cursor-pointer rounded-control p-4 border legacy:border-2 transition-all flex flex-col justify-between gap-2.5 text-right',
                  !isWipe
                    ? 'border-success bg-success/10 shadow-sm'
                    : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle hover:border-success/40'
                )}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        'w-7 h-7 rounded-badge flex items-center justify-center shrink-0',
                        !isWipe
                          ? 'bg-success text-success-foreground'
                          : 'bg-surface-elevated text-muted-foreground'
                      )}
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                    </div>
                    <span className="font-black text-sm text-foreground">إضافة الجديد فقط</span>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-badge bg-success/15 text-success border border-success/25">
                    موصى به
                  </span>
                </div>
                <p className="text-xs font-bold text-muted-foreground leading-relaxed">
                  تخطي البيانات والمنتجات الموجودة مسبقاً، وإضافة العناصر الجديدة فقط من الملف.
                </p>
              </button>

              <button
                type="button"
                onClick={() => importForm.setData('import_mode', 'wipe_and_replace')}
                className={cn(
                  'cursor-pointer rounded-control p-4 border legacy:border-2 transition-all flex flex-col justify-between gap-2.5 text-right',
                  isWipe
                    ? 'border-destructive bg-destructive/10 shadow-sm'
                    : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle hover:border-destructive/40'
                )}
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        'w-7 h-7 rounded-badge flex items-center justify-center shrink-0',
                        isWipe
                          ? 'bg-destructive text-destructive-foreground'
                          : 'bg-surface-elevated text-muted-foreground'
                      )}
                    >
                      <Trash2 className="w-4 h-4" />
                    </div>
                    <span className="font-black text-sm text-foreground">مسح الكل واستبدال</span>
                  </div>
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/25">
                    حذف شامل
                  </span>
                </div>
                <p className="text-xs font-bold text-muted-foreground leading-relaxed">
                  مسح البيانات السابقة بالكامل وتنزيل محتويات ملف الإكسل كنسخة جديدة.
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
                'w-full cursor-pointer border-2 border-dashed rounded-control p-6 text-center transition-all flex flex-col items-center',
                importForm.data.file
                  ? 'border-success bg-success/10'
                  : 'border-borderSubtle hover:border-warning legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle hover:bg-warning/5'
              )}
            >
              <div className="w-12 h-12 rounded-control bg-card border border-borderSubtle shadow-sm flex items-center justify-center mb-3">
                {importForm.data.file ? (
                  <FileSpreadsheet className="w-6 h-6 text-success" />
                ) : (
                  <Upload className="w-6 h-6 text-warning" />
                )}
              </div>
              {importForm.data.file ? (
                <div className="space-y-1">
                  <p className="font-black text-sm text-success truncate max-w-xs mx-auto">
                    {importForm.data.file.name}
                  </p>
                  <p className="text-xs font-bold text-muted-foreground">
                    الحجم: {(importForm.data.file.size / 1024).toFixed(1)} ك.ب (اضغط للتغيير)
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-black text-sm text-foreground">
                    انقر هنا لاختيار ملف Excel (.xlsx)
                  </p>
                  <p className="text-xs font-bold text-muted-foreground">
                    الحد الأقصى للحجم 20 ميغابايت
                  </p>
                </div>
              )}
            </button>

            {importForm.errors.file && (
              <p className="mt-2 text-xs font-black text-destructive">{importForm.errors.file}</p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-borderSubtle">
            <button
              type="button"
              disabled={importForm.processing}
              onClick={onClose}
              className={cn(
                buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                'cursor-pointer disabled:opacity-50'
              )}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={!importForm.data.file || importForm.processing}
              className={cn(
                buttonVariants({
                  variant: isWipe ? 'dashboard-destructive-solid' : 'dashboard-success-solid',
                  size: 'dashboard-sm',
                }),
                'cursor-pointer disabled:opacity-50 disabled:pointer-events-none'
              )}
            >
              {isWipe ? <Trash2 className="w-4 h-4" /> : <Plus className="w-4 h-4 stroke-[2.5]" />}
              <span>{importForm.processing ? 'جاري المعالجة...' : 'بدء الاستيراد الآن'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
