<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>الوصول الخارجي غير متاح · PERFUMES // WAN</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('color-mode') || localStorage.getItem('theme');
                var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                if (saved === 'dark' || (!saved && prefersDark)) {
                    document.documentElement.classList.add('dark');
                }
            } catch (e) {}
        })();
    </script>
    <style>
        :root {
            --bg-void: #f5f7fb;
            --bg-charcoal: #ecf1f7;
            --bg-panel: rgba(255, 255, 255, 0.78);
            --bg-elevated: rgba(245, 247, 251, 0.90);

            --magenta: #e1116e;
            --magenta-text: #bd0e5b;
            --magenta-tint: rgba(225, 17, 110, 0.08);
            --magenta-border: rgba(209, 14, 99, 0.42);
            --magenta-glow: 0 6px 20px rgba(225, 17, 110, 0.20);

            --cyan: #0270ab;
            --cyan-tint: rgba(2, 112, 171, 0.08);
            --cyan-border: rgba(2, 112, 171, 0.34);

            --text-primary: #0c1220;
            --text-secondary: #1e293b;
            --text-muted: #475569;
            --text-subtle: #64748b;

            --divider: rgba(15, 23, 42, 0.14);
            --divider-strong: rgba(15, 23, 42, 0.28);

            --canvas-glow:
                radial-gradient(ellipse 62% 44% at 10% 8%, rgba(2, 132, 199, 0.16) 0%, transparent 72%),
                radial-gradient(ellipse 46% 36% at 90% 18%, rgba(225, 17, 110, 0.12) 0%, transparent 72%),
                radial-gradient(ellipse 52% 38% at 16% 88%, rgba(2, 132, 199, 0.12) 0%, transparent 72%),
                radial-gradient(ellipse 46% 34% at 88% 82%, rgba(225, 17, 110, 0.09) 0%, transparent 72%),
                linear-gradient(180deg, #ecf1f7 0%, #f5f7fb 46%, #f5f7fb 100%);
        }

        html.dark {
            --bg-void: #0a0d12;
            --bg-charcoal: #10151d;
            --bg-panel: rgba(14, 20, 28, 0.84);
            --bg-elevated: rgba(16, 21, 29, 0.92);

            --magenta: #ff167b;
            --magenta-text: #ea6598;
            --magenta-tint: rgba(255, 22, 123, 0.12);
            --magenta-border: rgba(255, 22, 123, 0.45);
            --magenta-glow: 0 0 26px rgba(255, 22, 123, 0.26);

            --cyan: #2ab4f5;
            --cyan-tint: rgba(42, 180, 245, 0.12);
            --cyan-border: rgba(42, 180, 245, 0.42);

            --text-primary: #f7f9fc;
            --text-secondary: #e2e9f2;
            --text-muted: #b0bcc9;
            --text-subtle: #8896a6;

            --divider: rgba(226, 232, 240, 0.12);
            --divider-strong: rgba(226, 232, 240, 0.24);

            --canvas-glow:
                radial-gradient(ellipse 58% 42% at 12% 10%, rgba(42, 180, 245, 0.14) 0%, transparent 70%),
                radial-gradient(ellipse 46% 36% at 88% 18%, rgba(255, 22, 123, 0.12) 0%, transparent 70%),
                radial-gradient(ellipse 50% 36% at 18% 88%, rgba(42, 180, 245, 0.10) 0%, transparent 72%),
                linear-gradient(180deg, #0a0d12 0%, #0e131b 52%, #0a0d12 100%);
        }

        * {
            box-sizing: border-box;
        }

        html, body {
            margin: 0;
            padding: 0;
            min-height: 100vh;
        }

        body {
            font-family: 'Tajawal', system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
            background-color: var(--bg-void);
            background-image: var(--canvas-glow);
            background-repeat: no-repeat;
            background-attachment: fixed;
            color: var(--text-primary);
            display: flex;
            flex-direction: column;
            font-feature-settings: 'tnum' on, 'lnum' on;
        }

        /* Editorial Top Bar */
        .topbar {
            width: 100%;
            height: 58px;
            padding: 0 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            border-bottom: 1px solid var(--divider);
            background: var(--bg-elevated);
            backdrop-filter: blur(10px);
        }

        .brand {
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 13px;
            font-weight: 700;
            letter-spacing: 0.08em;
            color: var(--text-primary);
            direction: ltr;
        }

        .brand-dot {
            width: 8px;
            height: 8px;
            background: var(--magenta);
            box-shadow: var(--magenta-glow);
        }

        .brand-sub {
            color: var(--text-subtle);
            font-weight: 500;
            letter-spacing: 0;
            direction: rtl;
        }

        .theme-btn {
            appearance: none;
            background: transparent;
            color: var(--text-secondary);
            border: 1px solid var(--divider-strong);
            padding: 7px 14px;
            font-family: inherit;
            font-size: 13px;
            font-weight: 700;
            cursor: pointer;
            transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
        }

        .theme-btn:hover {
            border-color: var(--cyan);
            color: var(--cyan);
            background: var(--cyan-tint);
        }

        /* Main Centered Editorial Shell */
        .stage {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 40px 20px;
        }

        .panel {
            width: 100%;
            max-width: 640px;
            background: var(--bg-panel);
            backdrop-filter: blur(12px);
            border: 1px solid var(--divider-strong);
            border-top: 3px solid var(--magenta);
            padding: 36px 34px 30px;
            position: relative;
        }

        .status-tag {
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 5px 12px;
            background: var(--magenta-tint);
            border: 1px solid var(--magenta-border);
            color: var(--magenta-text);
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.02em;
            margin-bottom: 20px;
        }

        .status-dot {
            width: 7px;
            height: 7px;
            background: var(--magenta);
            box-shadow: 0 0 10px var(--magenta);
            animation: pulse 1.8s ease-in-out infinite;
        }

        @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.45; }
        }

        h1 {
            margin: 0 0 12px;
            font-size: 28px;
            font-weight: 800;
            line-height: 1.3;
            color: var(--text-primary);
        }

        .lead {
            margin: 0 0 28px;
            font-size: 16px;
            font-weight: 500;
            line-height: 1.75;
            color: var(--text-muted);
        }

        /* Editorial Metric Grid */
        .meta-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            border-top: 1px solid var(--divider);
            border-bottom: 1px solid var(--divider);
            margin-bottom: 24px;
        }

        .meta-cell {
            padding: 18px 14px;
            display: flex;
            flex-direction: column;
            gap: 6px;
        }

        .meta-cell + .meta-cell {
            border-right: 1px solid var(--divider);
        }

        .meta-label {
            font-size: 12px;
            font-weight: 700;
            color: var(--text-subtle);
            letter-spacing: 0.02em;
        }

        .meta-value {
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 15px;
            font-weight: 700;
            direction: ltr;
            text-align: right;
            color: var(--text-primary);
            word-break: break-all;
        }

        .meta-value.code-accent {
            color: var(--magenta-text);
        }

        /* Local continuity strip */
        .local-strip {
            padding: 16px 18px;
            border-right: 3px solid var(--cyan);
            background: var(--cyan-tint);
            color: var(--text-secondary);
            font-size: 14px;
            font-weight: 500;
            line-height: 1.75;
        }

        .local-strip code {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 13px;
            font-weight: 700;
            direction: ltr;
            unicode-bidi: isolate;
            color: var(--cyan);
            background: rgba(2, 112, 171, 0.10);
            padding: 1px 6px;
        }

        .footer-meta {
            margin-top: 22px;
            padding-top: 16px;
            border-top: 1px solid var(--divider);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            font-size: 12px;
            color: var(--text-subtle);
            font-weight: 600;
        }

        .footer-code {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            direction: ltr;
        }

        @media (max-width: 560px) {
            .topbar {
                padding: 0 16px;
            }
            .brand-sub {
                display: none;
            }
            .panel {
                padding: 26px 20px 22px;
            }
            h1 {
                font-size: 22px;
            }
            .lead {
                font-size: 14px;
            }
            .meta-grid {
                grid-template-columns: 1fr;
            }
            .meta-cell + .meta-cell {
                border-right: none;
                border-top: 1px solid var(--divider);
            }
            .footer-meta {
                flex-direction: column;
                align-items: flex-start;
            }
        }
    </style>
</head>
<body>
    <header class="topbar">
        <div class="brand">
            <span class="brand-dot"></span>
            <span>PERFUMES // WAN</span>
            <span class="brand-sub">— بوابة الوصول الخارجي</span>
        </div>
        <button type="button" class="theme-btn" id="themeToggle" aria-label="تبديل المظهر">
            تبديل الوضع
        </button>
    </header>

    <main class="stage">
        <section class="panel" role="alert">
            <div class="status-tag">
                <span class="status-dot"></span>
                <span>الوصول الخارجي (WAN) غير متاح</span>
            </div>

            <h1>تعذر السماح بالدخول عبر الإنترنت</h1>
            <p class="lead">{{ $message }}</p>

            <div class="meta-grid">
                <div class="meta-cell">
                    <span class="meta-label">النطاق (Domain)</span>
                    <span class="meta-value">{{ $host }}</span>
                </div>
                <div class="meta-cell">
                    <span class="meta-label">رمز الحالة</span>
                    <span class="meta-value code-accent">{{ $reason }}</span>
                </div>
            </div>

            <div class="local-strip">
                يستمر العمل المحلي داخل المحل عبر الجهاز الرئيسي <code>localhost</code> وأجهزة الشبكة المحلية <code>LAN</code> بشكل طبيعي دون توقف.
            </div>

            <div class="footer-meta">
                <span>تقنية السحابة · حماية الوصول الخارجي</span>
                <span class="footer-code">ACCESS // DENIED</span>
            </div>
        </section>
    </main>

    <script>
        (function () {
            var btn = document.getElementById('themeToggle');
            var root = document.documentElement;
            function updateLabel() {
                btn.textContent = root.classList.contains('dark') ? 'الوضع الفاتح' : 'الوضع الداكن';
            }
            updateLabel();
            btn.addEventListener('click', function () {
                var isDark = root.classList.toggle('dark');
                try {
                    localStorage.setItem('color-mode', isDark ? 'dark' : 'light');
                } catch (e) {}
                updateLabel();
            });
        })();
    </script>
</body>
</html>
