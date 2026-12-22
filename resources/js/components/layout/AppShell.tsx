import { useEffect, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { AppSidebar } from './AppSidebar';
import { TopNav } from './TopNav';
import { useVisualTheme } from '@/hooks/useVisualTheme';

interface AppShellProps {
  children: React.ReactNode;
  pageTitle?: string;
  hideTopNav?: boolean;
  noPadding?: boolean;
}

export function AppShell({ children, pageTitle, hideTopNav = false, noPadding = false }: AppShellProps) {
  const page = usePage();
  const [isDark, setIsDark] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth >= 1024);
  const serverVisualTheme = (page.props as { visualTheme?: string }).visualTheme;
  const { visualTheme, toggleVisualTheme, isThemeSwitcherEnabled } = useVisualTheme(
    isDark ? 'dark' : 'light',
    serverVisualTheme
  );

  useEffect(() => {
    const syncReturnUrl = () => {
      try {
        const path = window.location.pathname;
        if (!/^\/invoices\/\d+(\/edit)?$/.test(path)) {
          sessionStorage.setItem('invoice_show_return_url', path + window.location.search);
        }
        if (!/^\/payments\/\d+$/.test(path)) {
          sessionStorage.setItem('payment_show_return_url', path + window.location.search);
        }
        if (!/^\/settlements\/\d+$/.test(path)) {
          sessionStorage.setItem('settlement_show_return_url', path + window.location.search);
        }
        if (!/^\/invoice-returns\/\d+$/.test(path)) {
          sessionStorage.setItem('invoice_return_show_return_url', path + window.location.search);
        }
        if (!/^\/purchases\/\d+(\/edit)?$/.test(path)) {
          sessionStorage.setItem('purchase_show_return_url', path + window.location.search);
        }
        if (!/^\/supplier-payments\/\d+$/.test(path)) {
          sessionStorage.setItem('supplier_payment_show_return_url', path + window.location.search);
        }
        if (!/^\/supplier-settlements\/\d+$/.test(path)) {
          sessionStorage.setItem('supplier_settlement_show_return_url', path + window.location.search);
        }
        if (!/^\/purchase-returns\/\d+$/.test(path)) {
          sessionStorage.setItem('purchase_return_show_return_url', path + window.location.search);
        }
        if (!/^\/waste-logs\/(\d+|create)$/.test(path)) {
          sessionStorage.setItem('waste_log_show_return_url', path + window.location.search);
        }
        if (!/^\/consumption-logs\/(\d+|create)$/.test(path)) {
          sessionStorage.setItem('consumption_log_show_return_url', path + window.location.search);
        }
      } catch {
        // Ignore storage errors in restricted environments
      }
    };

    syncReturnUrl();
    return router.on('navigate', () => {
      if (window.innerWidth < 1024) setIsSidebarOpen(false);
      syncReturnUrl();
    });
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const useDark = saved === 'dark' || (!saved && prefersDark);
    applyTheme(useDark);
    setIsDark(useDark);

    // تطبيق نسبة تبعيد وتكبير الشاشة المحفوظة (مثل 67%)
    const savedZoom = localStorage.getItem('app_zoom_factor');
    if (savedZoom) {
      const zoomVal = Number(savedZoom);
      if (!isNaN(zoomVal) && zoomVal >= 50 && zoomVal <= 150) {
        if ((window as any).electronAPI?.setZoomFactor) {
          (window as any).electronAPI.setZoomFactor(zoomVal / 100);
          document.body.style.zoom = '';
        } else {
          (document.documentElement.style as any).zoom = `${zoomVal}%`;
        }
      }
    }
  }, []);

  // Keep-alive heartbeat to prevent php artisan serve and DB from sleeping
  useEffect(() => {
    const interval = setInterval(() => {
      fetch('/up').catch(() => { });
    }, 4 * 60 * 1000); // Every 4 minutes

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const openSidebar = () => setIsSidebarOpen(true);
    const onToggleTheme = () => {
      setIsDark((prev) => {
        const next = !prev;
        applyTheme(next);
        localStorage.setItem('theme', next ? 'dark' : 'light');
        return next;
      });
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'theme' && (e.newValue === 'dark' || e.newValue === 'light')) {
        const next = e.newValue === 'dark';
        applyTheme(next);
        setIsDark(next);
      }
    };
    window.addEventListener('app:open-sidebar', openSidebar);
    window.addEventListener('app:toggle-theme', onToggleTheme);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('app:open-sidebar', openSidebar);
      window.removeEventListener('app:toggle-theme', onToggleTheme);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  function applyTheme(dark: boolean) {
    const body = document.body;
    const root = document.documentElement;
    root.setAttribute('data-color-mode', dark ? 'dark' : 'light');
    if (dark) {
      root.classList.add('dark');
      body.classList.add('body-bg-dark');
      body.classList.remove('body-bg-light');
    } else {
      root.classList.remove('dark');
      body.classList.add('body-bg-light');
      body.classList.remove('body-bg-dark');
    }
  }

  const toggleTheme = () => {
    const next = !isDark;
    applyTheme(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    setIsDark(next);
  };

  return (
    <div className="h-[100dvh] w-screen flex items-center justify-center p-0 md:p-1.5 lg:p-2 modern:p-0 transition-colors duration-500 overflow-hidden bg-background lg:bg-transparent">
      <div className="spatial-window w-full h-full flex relative overflow-hidden rounded-none md:rounded-window">

        {isSidebarOpen && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-overlay lg:hidden animate-in fade-in duration-300"
            onClick={() => setIsSidebarOpen(false)}
          />
        )}

        <AppSidebar isOpen={isSidebarOpen} onToggle={() => setIsSidebarOpen((prev) => !prev)} />

        <div
          className={
            noPadding
              ? 'flex-1 flex flex-col p-0 overflow-hidden min-w-0 h-full relative'
              : 'flex-1 flex flex-col p-3 pb-6 md:p-4 md:pb-8 lg:px-6 lg:pt-2.5 lg:pb-4 modern:lg:px-4 modern:lg:py-3 overflow-y-auto overflow-x-hidden min-w-0 h-full relative custom-scroll'
          }
        >

          {!hideTopNav && (
            <div className={`lg:hidden flex items-center ${noPadding ? 'px-3 py-2 border-b border-border bg-card' : 'mb-6 modern:mb-4'}`}>
              <button onClick={() => setIsSidebarOpen(true)} className="w-10 h-10 rounded-control bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 12h18M3 6h18M3 18h18" /></svg>
              </button>
              <span className="ms-3 font-black text-foreground text-base">
                {(page.props as any)?.storeBranding?.name || 'منظومة السحابة'}
              </span>
            </div>
          )}

          {!hideTopNav && (
            <TopNav
              isDark={isDark}
              onToggleTheme={toggleTheme}
              pageTitle={pageTitle}
              visualTheme={visualTheme}
              onToggleVisualTheme={toggleVisualTheme}
              showVisualThemeSwitcher={isThemeSwitcherEnabled}
            />
          )}

          <div key={page.url} className="app-page-transition flex-1 flex flex-col min-h-0">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
