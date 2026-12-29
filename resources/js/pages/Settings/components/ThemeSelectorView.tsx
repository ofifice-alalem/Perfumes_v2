import { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRight, Check, LayoutDashboard, Palette, Save } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
  applyVisualThemeAttributes,
  isValidVisualTheme,
  type ColorMode,
  type VisualTheme,
} from '@/hooks/useVisualTheme';
import { cn } from '@/lib/utils';

interface ThemeOption {
  id: VisualTheme;
  title: string;
  subtitle: string;
  description: string;
  features: string[];
}

const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'modern',
    title: 'التصميم الجديد (Modern)',
    subtitle: 'الواجهة المكتبية الحديثة',
    description:
      'تصميم مكتبي عالي الدقة بحواف حادة وتنظيم مدمج للمؤشرات والجداول المالية، مع دعم كامل للوضعين الفاتح والداكن.',
    features: ['حواف حادة ودقيقة (5px–6px)', 'تباين عالٍ للبطاقات والجداول', 'أرقام جدولية واضحة وكثافة مدمجة'],
  },
  {
    id: 'legacy',
    title: 'التصميم الأول القديم (Legacy)',
    subtitle: 'الواجهة الزجاجية الكلاسيكية',
    description:
      'التصميم الأول للمنظومة المعتمد على التدرجات الزجاجية الشفافة والحواف الدائرية الواسعة، مع دعم الوضعين الفاتح والداكن.',
    features: ['حواف دائرية ناعمة (30px)', 'تدرجات زجاجية شفافة (Glassmorphism)', 'تباعد واسع بين العناصر'],
  },
];

export interface ThemeSelectorViewProps {
  initialTheme?: string;
  onBack: () => void;
}

/**
 * Settings sub-page allowing the administrator to preview, select, and persist
 * the active visual theme ('modern' | 'legacy') across the application.
 */
export function ThemeSelectorView({ initialTheme, onBack }: ThemeSelectorViewProps) {
  const { visualTheme: sharedTheme } = usePage<{ visualTheme?: string }>().props;
  const activeSavedTheme: VisualTheme = isValidVisualTheme(sharedTheme)
    ? sharedTheme
    : isValidVisualTheme(initialTheme)
      ? initialTheme
      : 'modern';

  const [selectedTheme, setSelectedTheme] = useState<VisualTheme>(activeSavedTheme);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSelectedTheme(activeSavedTheme);
  }, [activeSavedTheme]);

  const handleSelect = (theme: VisualTheme) => {
    setSelectedTheme(theme);
    const currentColorMode: ColorMode = document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light';
    applyVisualThemeAttributes(theme, currentColorMode);
  };

  const handleCancelAndBack = () => {
    const currentColorMode: ColorMode = document.documentElement.classList.contains('dark')
      ? 'dark'
      : 'light';
    applyVisualThemeAttributes(activeSavedTheme, currentColorMode);
    onBack();
  };

  const handleSaveTheme = () => {
    setIsSaving(true);
    router.post(
      '/settings',
      { visual_theme: selectedTheme },
      {
        preserveScroll: true,
        onSuccess: () => {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem('visual_theme', selectedTheme);
          }
          const currentColorMode: ColorMode = document.documentElement.classList.contains('dark')
            ? 'dark'
            : 'light';
          applyVisualThemeAttributes(selectedTheme, currentColorMode);
        },
        onFinish: () => {
          setIsSaving(false);
        },
      }
    );
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in">
      {/* Sub-page Header */}
      <div className="dashboard-card p-4 sm:p-5 modern:rounded-none modern:shadow-none flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleCancelAndBack}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'flex-1 lg:flex-none lg:w-9 lg:px-0 !h-9 sm:!h-10 !text-xs sm:!text-sm gap-1.5 justify-center modern:rounded-none modern:shadow-none shrink-0'
            )}
          >
            <ArrowRight className="w-4 h-4 shrink-0" />
            <span className="lg:hidden">رجوع</span>
          </button>
          <div className="hidden sm:flex w-10 h-10 rounded-control modern:rounded-none bg-primary/12 text-primary border border-primary/25 items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-[2] lg:flex-none">
            <h2 className="text-lg sm:text-xl font-black text-foreground truncate">
              اختيار الثيم والتصميم العام
            </h2>
            <p className="hidden sm:block text-xs sm:text-sm font-bold text-muted-foreground mt-0.5">
              اختر بين التصميم الأول القديم والتصميم الجديد، ثم اضغط حفظ لاعتماده على مستوى المنظومة
            </p>
          </div>
        </div>
      </div>

      {/* Theme Options Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {THEME_OPTIONS.map((option) => {
          const isSelected = selectedTheme === option.id;
          const isPersisted = activeSavedTheme === option.id;
          const isModernOption = option.id === 'modern';

          return (
            <button
              key={option.id}
              type="button"
              onClick={() => handleSelect(option.id)}
              className={cn(
                'text-start p-6 border-2 transition-all duration-200 flex flex-col gap-5 cursor-pointer bg-card rounded-card',
                isSelected
                  ? 'border-primary ring-2 ring-primary/20 shadow-lg'
                  : 'border-borderSubtle hover:border-primary/40'
              )}
            >
              {/* Card Top Row */}
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-black text-foreground">{option.title}</h3>
                    {isPersisted && (
                      <span className="px-2.5 py-0.5 rounded-badge text-[11px] font-bold bg-success/15 text-success border border-success/30">
                        مُفعّل حالياً
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-primary">{option.subtitle}</span>
                </div>

                <div
                  className={cn(
                    'w-7 h-7 rounded-badge border-2 flex items-center justify-center shrink-0 transition-colors',
                    isSelected
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-borderSubtle bg-surface-subtle'
                  )}
                >
                  {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                </div>
              </div>

              {/* Mini Visual Wireframe Preview */}
              <div
                className={cn(
                  'w-full p-4 border border-borderSubtle flex flex-col gap-3',
                  isModernOption
                    ? 'rounded-[6px] bg-surface-subtle'
                    : 'rounded-[24px] bg-gradient-to-br from-primary/10 via-surface-subtle to-primary/5'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={cn(
                      'h-3 w-24 bg-foreground/20',
                      isModernOption ? 'rounded-[3px]' : 'rounded-full'
                    )}
                  />
                  <div
                    className={cn(
                      'h-5 w-14 bg-primary',
                      isModernOption ? 'rounded-[4px]' : 'rounded-full'
                    )}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'p-2.5 bg-card border border-borderSubtle flex flex-col gap-1.5',
                        isModernOption ? 'rounded-[5px]' : 'rounded-[16px]'
                      )}
                    >
                      <div className="h-2 w-10 bg-muted-foreground/30 rounded-sm" />
                      <div className="h-3 w-12 bg-primary/70 rounded-sm" />
                      <div className="h-1 w-full bg-primary/25 rounded-sm" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Description & Bullet Features */}
              <div className="flex flex-col gap-2.5 w-full">
                <p className="text-sm font-bold text-muted-foreground leading-relaxed">
                  {option.description}
                </p>
                <ul className="flex flex-col gap-1.5 text-xs font-bold text-foreground/85">
                  {option.features.map((feat) => (
                    <li key={feat} className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </button>
          );
        })}
      </div>

      {/* Action Footer */}
      <div className="dashboard-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs sm:text-sm font-bold text-muted-foreground">
          {selectedTheme !== activeSavedTheme ? (
            <span className="text-warning">
              يتم الآن معاينة التصميم المختار مؤقتاً — اضغط «حفظ واعتماد التصميم» لتثبيته.
            </span>
          ) : (
            <span>التصميم المحدد محفوظ ومعتمد حالياً على مستوى المنظومة.</span>
          )}
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveTheme}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-[2] sm:flex-none justify-center !h-10 !px-5 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
            )}
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'جارٍ الحفظ...' : 'حفظ التصميم'}</span>
          </button>

          <Link
            href="/"
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'flex-1 sm:flex-none justify-center !h-10 !px-4 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
            )}
          >
            <LayoutDashboard className="w-4 h-4 text-primary" />
            <span>معاينة</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
