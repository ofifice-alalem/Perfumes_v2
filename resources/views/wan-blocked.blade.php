<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>غير متاح عبر الإنترنت</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
    <script>
        (function () {
            try {
                var saved = localStorage.getItem('color-mode') || localStorage.getItem('theme');
                if (saved === 'dark') {
                    document.documentElement.classList.add('dark');
                }
            } catch (e) {}
        })();
    </script>
    <style>
        :root {
            --bg: #f5f7fb;
            --panel: rgba(255, 255, 255, 0.86);
            --text: #0c1220;
            --muted: #475569;
            --divider: rgba(15, 23, 42, 0.14);
            --magenta: #e1116e;
            --cyan: #0270ab;
        }
        html.dark {
            --bg: #0a0d12;
            --panel: rgba(14, 20, 28, 0.90);
            --text: #f7f9fc;
            --muted: #b0bcc9;
            --divider: rgba(226, 232, 240, 0.14);
            --magenta: #ff167b;
            --cyan: #2ab4f5;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0;
            min-height: 100vh;
            font-family: 'Tajawal', system-ui, sans-serif;
            background: var(--bg);
            background-image:
                radial-gradient(ellipse 60% 40% at 10% 10%, rgba(2, 132, 199, 0.14), transparent 70%),
                radial-gradient(ellipse 50% 35% at 90% 85%, rgba(225, 17, 110, 0.10), transparent 70%);
            color: var(--text);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .card {
            width: 100%;
            max-width: 460px;
            background: var(--panel);
            border: 1px solid var(--divider);
            border-top: 3px solid var(--magenta);
            padding: 32px 28px;
            text-align: center;
        }
        .code {
            display: inline-block;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 12px;
            font-weight: 700;
            color: var(--magenta);
            margin-bottom: 12px;
            direction: ltr;
        }
        h1 {
            margin: 0 0 10px;
            font-size: 22px;
            font-weight: 800;
        }
        p {
            margin: 0 0 24px;
            font-size: 15px;
            line-height: 1.7;
            color: var(--muted);
        }
        .btn {
            display: inline-block;
            padding: 10px 22px;
            background: var(--magenta);
            color: #ffffff;
            text-decoration: none;
            font-size: 14px;
            font-weight: 700;
            transition: opacity 0.15s ease;
        }
        .btn:hover { opacity: 0.9; }
    </style>
</head>
<body>
    <main class="card" role="alert">
        <div class="code">{{ $reason }} · {{ $host }}</div>
        <h1>هذه الصفحة غير متاحة عبر الإنترنت</h1>
        <p>{{ $message }}</p>
        <a href="/invoices" class="btn">الرجوع إلى قائمة الفواتير</a>
    </main>
</body>
</html>
