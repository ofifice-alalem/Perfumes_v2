import { Link, usePage } from '@inertiajs/react';
import { useState, useEffect, type ReactNode } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  Truck,
  Tags,
  Layers,
  Ruler,
  DollarSign,
  Power,
  RotateCcw,
  CreditCard,
  RefreshCw,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  AlertTriangle,
  BarChart2,
  HardDrive,
  BookOpen,
  Settings,
  Sparkles,
  Zap,
} from 'lucide-react';

interface AppSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
}

interface NavSection {
  title: string;
  roles?: string[];
  items: NavItem[];
}

interface NavItem {
  icon: ReactNode;
  label: string;
  href: string;
  roles?: string[];
}

const simpleModeItems: NavItem[] = [
  { icon: <Package className="w-4 h-4" />, label: 'المنتجات', href: '/products' },
  { icon: <Truck className="w-4 h-4" />, label: 'المشتريات', href: '/purchases' },
  { icon: <ShoppingCart className="w-4 h-4" />, label: 'الفواتير', href: '/invoices' },
];

const navSections: NavSection[] = [
  {
    title: 'العملاء',
    items: [
      { icon: <ShoppingCart className="w-4 h-4" />, label: 'الفواتير', href: '/invoices' },
      { icon: <CreditCard className="w-4 h-4" />, label: 'دفعات العملاء', href: '/payments' },
      { icon: <RefreshCw className="w-4 h-4" />, label: 'تسويات العملاء', href: '/settlements' },
      { icon: <RotateCcw className="w-4 h-4" />, label: 'مرتجعات العملاء', href: '/invoice-returns' },
      { icon: <Users className="w-4 h-4" />, label: 'قائمة العملاء', href: '/customers', roles: ['super-admin', 'admin', 'saler'] },
    ],
  },
  {
    title: 'الموردون',
    roles: ['super-admin', 'admin', 'saler'],
    items: [
      { icon: <Truck className="w-4 h-4" />, label: 'المشتريات', href: '/purchases' },
      { icon: <CreditCard className="w-4 h-4" />, label: 'مدفوعات للموردين', href: '/supplier-payments' },
      { icon: <RefreshCw className="w-4 h-4" />, label: 'تسويات الموردين', href: '/supplier-settlements' },
      { icon: <RotateCcw className="w-4 h-4" />, label: 'مرتجعات الموردين', href: '/purchase-returns' },
      { icon: <Truck className="w-4 h-4" />, label: 'قائمة الموردين', href: '/suppliers' },
    ],
  },
  {
    title: 'المخزون',
    roles: ['super-admin', 'admin', 'saler'],
    items: [
      { icon: <AlertTriangle className="w-4 h-4" />, label: 'التالف والخسائر', href: '/waste-logs' },
      { icon: <Package className="w-4 h-4" />, label: 'سجل الاستهلاك', href: '/consumption-logs' },
    ],
  },
  {
    title: 'إدارة المنتجات',
    roles: ['super-admin', 'admin', 'saler'],
    items: [
      { icon: <Layers className="w-4 h-4" />, label: 'التصنيفات', href: '/categories' },
      { icon: <Ruler className="w-4 h-4" />, label: 'الأحجام', href: '/sizes' },
      { icon: <Tags className="w-4 h-4" />, label: 'التيرات والأسعار', href: '/price-tiers' },
      { icon: <Package className="w-4 h-4" />, label: 'المنتجات', href: '/products' },
    ],
  },
  {
    title: 'الإعدادات العامة والسياسات',
    roles: ['super-admin', 'admin', 'saler', 'cashier'],
    items: [
      { icon: <Settings className="w-4 h-4" />, label: 'الإعدادات', href: '/settings', roles: ['super-admin', 'admin'] },
      { icon: <BarChart2 className="w-4 h-4" />, label: 'التقارير', href: '/reports', roles: ['super-admin', 'admin'] },
      { icon: <Sparkles className="w-4 h-4" />, label: 'المساعد الذكي', href: '/ai-assistant', roles: ['super-admin', 'admin'] },
      { icon: <DollarSign className="w-4 h-4" />, label: 'وسائل الدفع', href: '/payment-methods', roles: ['super-admin', 'admin'] },
      { icon: <Users className="w-4 h-4" />, label: 'المستخدمون', href: '/users', roles: ['super-admin', 'admin'] },
      { icon: <HardDrive className="w-4 h-4" />, label: 'النسخ الاحتياطية', href: '/backups', roles: ['super-admin'] },
      { icon: <RefreshCw className="w-4 h-4" />, label: 'الإقفال والجرد', href: '/periods', roles: ['super-admin'] },
      { icon: <BookOpen className="w-4 h-4" />, label: 'سياسات ودليل النظام', href: '/policy' },
    ],
  },
];

const ROLE_LABELS: Record<string, string> = {
  'super-admin': 'مدير عام',
  admin: 'مدير',
  saler: 'بائع',
  cashier: 'أمين صندوق',
};

function getNavLinkClass(
  isOpen: boolean,
  isActive: boolean,
  inactiveClass = 'text-foreground/85 hover:text-foreground hover:bg-card font-bold'
): string {
  const layoutClass = isOpen
    ? 'w-full px-3 py-2.5 gap-3 rounded-control'
    : 'w-10 h-10 justify-center mx-auto p-0 rounded-control';
  const stateClass = isActive
    ? 'bg-primary text-primary-foreground font-extrabold shadow-sm modern:shadow-none'
    : inactiveClass;
  return `flex items-center transition-all duration-150 ${layoutClass} ${stateClass}`;
}

export function AppSidebar({ isOpen, onToggle }: AppSidebarProps) {
  const { url, props } = usePage<{
    auth: { user: { name?: string; roles: string[] } };
    storeBranding?: { name?: string; logo?: string | null };
  }>();
  const userRoles: string[] = props.auth?.user?.roles ?? [];

  const canAccess = (roles?: string[]) => !roles || roles.some((r) => userRoles.includes(r));

  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>(
    navSections.reduce((acc, section) => ({ ...acc, [section.title]: true }), {})
  );

  const toggleSection = (title: string) => {
    if (!isOpen) return;
    setExpandedSections((prev) => ({ ...prev, [title]: !prev[title] }));
  };

  const isSuperAdmin = userRoles.includes('super-admin');
  const canToggleSimpleMode = userRoles.includes('admin') || userRoles.includes('super-admin');

  const [isSimpleMode, setIsSimpleMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('perfumes_sidebar_simple_mode') === 'true';
    }
    return false;
  });

  const toggleSimpleMode = () => {
    setIsSimpleMode((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem('perfumes_sidebar_simple_mode', String(next));
      }
      return next;
    });
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      const activeEl = document.getElementById('active-nav-link');
      if (activeEl) {
        activeEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 100);
    return () => clearTimeout(timeout);
  }, [url, isOpen]);

  const roleLabel = ROLE_LABELS[userRoles[0]] || '';

  return (
    <aside
      className={`
      ${isOpen ? 'w-64 translate-x-0' : 'w-[88px] modern:w-[72px] max-lg:translate-x-full'}
      max-lg:fixed max-lg:right-0 max-lg:top-0 max-lg:bottom-0 max-lg:h-screen max-lg:border-l max-lg:border-borderSubtle
      transition-all duration-300 overflow-hidden
      border-l border-borderSubtle
      flex flex-col py-8 modern:py-4
      bg-gradient-to-b from-[#eef2f6]/92 to-[#dce4ee]/90 dark:from-[#262b38]/92 dark:to-[#161922]/94 lg:bg-none lg:bg-card/40 dark:lg:bg-card/40 sidebar-drawer-glow
      backdrop-blur-2xl modern:backdrop-blur-none
      relative z-overlay shrink-0 self-stretch
    `}
    >
      {/* Logo & Toggle */}
      <div
        className={`flex items-center w-full mb-4 ${
          isOpen ? 'justify-between px-5 modern:px-4' : 'justify-center'
        }`}
      >
        {isOpen && (
          <div className="flex items-center gap-2.5 animate-in fade-in pl-2 max-w-[170px]">
            {props.storeBranding?.logo ? (
              <img
                src={props.storeBranding.logo}
                alt={props.storeBranding.name || 'شعار المتجر'}
                className="h-10 w-auto max-w-[120px] object-contain drop-shadow-sm rounded-badge"
              />
            ) : (
              <div className="flex items-center gap-2 truncate">
                <div className="w-8 h-8 rounded-control bg-primary flex items-center justify-center text-primary-foreground shrink-0 shadow-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <span className="font-black text-foreground text-sm truncate">
                  {props.storeBranding?.name || 'منظومة السحابة'}
                </span>
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={onToggle}
          className="w-10 h-10 modern:w-9 modern:h-9 shrink-0 rounded-control border border-borderSubtle bg-surface-elevated modern:bg-transparent flex items-center justify-center text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all focus:outline-none cursor-pointer"
          title={isOpen ? 'طي القائمة الجانبية' : 'توسيع القائمة الجانبية'}
        >
          {isOpen ? (
            <PanelRightClose className="w-5 h-5 modern:w-4 modern:h-4" />
          ) : (
            <PanelRightOpen className="w-5 h-5 modern:w-4 modern:h-4" />
          )}
        </button>
      </div>

      {/* User Info */}
      {isOpen && (
        <div className="px-5 modern:px-4 mb-3">
          <div className="flex flex-col px-3.5 py-2.5 rounded-control bg-surface-subtle modern:bg-transparent border border-borderSubtle">
            <span className="font-black text-foreground text-sm modern:text-xs truncate">
              {props.auth?.user?.name ?? ''}
            </span>
            {roleLabel && (
              <span className="text-xs font-bold text-muted-foreground truncate mt-0.5 modern:text-[11px]">
                {roleLabel}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Simple Mode Toggle Button (Clearly interactive in both ON/OFF & open/collapsed states) */}
      {canToggleSimpleMode && (
        <div className={`px-4 mb-3 ${!isOpen ? 'flex justify-center' : ''}`}>
          {isOpen ? (
            <button
              type="button"
              onClick={toggleSimpleMode}
              aria-pressed={isSimpleMode}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-control border transition-all duration-200 cursor-pointer group ${
                isSimpleMode
                  ? 'bg-primary/12 border-primary/45 text-foreground'
                  : 'bg-surface-elevated modern:bg-transparent border-borderSubtle text-foreground hover:border-primary/50 hover:bg-primary/5 shadow-xs modern:shadow-none'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-8 h-8 rounded-control border flex items-center justify-center shrink-0 transition-all duration-200 ${
                    isSimpleMode
                      ? 'bg-primary border-primary text-primary-foreground shadow-xs'
                      : 'bg-card border-borderSubtle text-primary group-hover:bg-primary/10'
                  }`}
                >
                  <Zap className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
                </div>
                <div className="flex flex-col text-right min-w-0">
                  <span className="text-xs font-black leading-tight truncate">الوضع المبسط</span>
                  <span className="text-[10px] font-bold text-muted-foreground truncate">
                    {isSimpleMode ? 'مُفعّل (3 روابط)' : 'اضغط للتبسيط'}
                  </span>
                </div>
              </div>

              {/* Animated Toggle Switch */}
              <span
                className={`w-11 h-6 legacy:rounded-full modern:rounded-control transition-colors duration-200 flex items-center px-1 shrink-0 ${
                  isSimpleMode ? 'bg-primary' : 'bg-muted-foreground/30'
                }`}
              >
                <span
                  className={`w-4 h-4 legacy:rounded-full modern:rounded-badge bg-card shadow-sm transition-transform duration-200 ${
                    isSimpleMode ? '-translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={toggleSimpleMode}
              aria-pressed={isSimpleMode}
              title={isSimpleMode ? 'الوضع المبسط: مُفعّل (اضغط لإلغاء التفعيل)' : 'الوضع المبسط: غير مُفعّل (اضغط للتفعيل)'}
              className={`w-10 h-10 rounded-control border flex items-center justify-center relative transition-all duration-200 cursor-pointer group ${
                isSimpleMode
                  ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                  : 'bg-surface-elevated border-borderSubtle text-foreground hover:border-primary hover:text-primary hover:bg-primary/10 shadow-xs'
              }`}
            >
              <Zap className="w-4 h-4 transition-transform duration-200 group-hover:scale-110" />
              <span
                className={`absolute top-1.5 right-1.5 w-2 h-2 legacy:rounded-full modern:rounded-badge ring-2 transition-colors duration-200 ${
                  isSimpleMode
                    ? 'bg-primary-foreground ring-primary'
                    : 'bg-muted-foreground/50 ring-surface-elevated'
                }`}
              />
            </button>
          )}
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 flex flex-col gap-2.5 w-full px-4 modern:px-3 overflow-y-auto custom-scroll pb-14">
        {canToggleSimpleMode && isSimpleMode ? (
          /* Simple Mode: 3 links only */
          <div className="flex flex-col gap-1.5 animate-in fade-in duration-200">
            {simpleModeItems.map((item) => {
              const isActive = url === item.href || (item.href !== '/' && url.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  id={isActive ? 'active-nav-link' : undefined}
                  title={!isOpen ? item.label : undefined}
                  className={getNavLinkClass(
                    isOpen,
                    isActive,
                    'text-foreground/85 hover:text-foreground hover:bg-surface-elevated font-bold'
                  )}
                >
                  <span className={`shrink-0 ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`}>
                    {item.icon}
                  </span>
                  {isOpen && <span className="text-[13.5px] whitespace-nowrap">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ) : (
          /* Full Navigation — Visually Grouped Sections */
          <>
            {isSuperAdmin && (
              <Link
                href="/"
                prefetch
                title={!isOpen ? 'الرئيسية' : undefined}
                className={getNavLinkClass(
                  isOpen,
                  url === '/',
                  'bg-surface-subtle sidebar-section-glow border border-borderSubtle text-foreground hover:border-primary/40 hover:bg-surface-elevated font-bold'
                )}
              >
                <LayoutDashboard
                  className={`w-4 h-4 shrink-0 ${url === '/' ? 'text-primary-foreground' : 'text-primary'}`}
                />
                {isOpen && <span className="text-[13.5px] whitespace-nowrap">الرئيسية</span>}
              </Link>
            )}

            {navSections
              .filter((s) => canAccess(s.roles))
              .map((section) => {
                const visibleItems = section.items.filter((item) => canAccess(item.roles));
                const sectionExpanded = isOpen ? expandedSections[section.title] : true;

                return (
                  <div
                    key={section.title}
                    className={
                      isOpen
                        ? 'rounded-control border border-borderSubtle bg-surface-subtle/70 sidebar-section-glow p-2 flex flex-col gap-1'
                        : 'flex flex-col gap-1.5 pt-1.5 border-t border-borderSubtle'
                    }
                  >
                    {isOpen && (
                      <button
                        type="button"
                        onClick={() => toggleSection(section.title)}
                        className="flex items-center justify-between w-full px-2.5 py-1.5 text-[11px] font-black text-primary/90 hover:text-primary transition-colors cursor-pointer"
                      >
                        <span>{section.title}</span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${
                            expandedSections[section.title] ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    )}

                    {sectionExpanded && (
                      <div className="flex flex-col gap-1">
                        {visibleItems.map((item) => {
                          const isActive =
                            url === item.href || (item.href !== '/' && url.startsWith(item.href));
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              prefetch
                              id={isActive ? 'active-nav-link' : undefined}
                              title={!isOpen ? item.label : undefined}
                              className={getNavLinkClass(isOpen, isActive)}
                            >
                              <span
                                className={`shrink-0 ${
                                  isActive
                                    ? 'text-primary-foreground'
                                    : 'text-muted-foreground'
                                }`}
                              >
                                {item.icon}
                              </span>
                              {isOpen && (
                                <span className="text-[13.5px] whitespace-nowrap truncate">
                                  {item.label}
                                </span>
                              )}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </>
        )}

        <div className="h-px bg-borderSubtle my-1" />

        <Link
          href="/logout"
          method="post"
          as="button"
          title={!isOpen ? 'تسجيل الخروج' : undefined}
          className={getNavLinkClass(
            isOpen,
            false,
            'text-destructive bg-destructive/10 hover:bg-destructive hover:text-destructive-foreground font-bold cursor-pointer'
          )}
        >
          <Power className="w-4 h-4 shrink-0" />
          {isOpen && <span className="text-[13.5px] whitespace-nowrap">تسجيل الخروج</span>}
        </Link>
      </nav>
    </aside>
  );
}
