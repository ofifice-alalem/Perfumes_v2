<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>الوصول عبر الشبكة المحلية غير مصرح به</title>
    <style>
        body {
            font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
            background: #f8fafc;
            color: #0f172a;
            margin: 0;
            padding: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            box-sizing: border-box;
        }
        .card {
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
            max-width: 540px;
            width: 100%;
            padding: 28px;
            box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06);
        }
        .badge {
            display: inline-block;
            background: #fef3c7;
            color: #92400e;
            font-weight: 700;
            font-size: 13px;
            padding: 4px 12px;
            border-radius: 999px;
            margin-bottom: 12px;
        }
        h1 {
            font-size: 20px;
            margin: 0 0 10px;
        }
        p {
            color: #475569;
            line-height: 1.7;
            margin: 0 0 18px;
        }
        .details {
            background: #f1f5f9;
            border-radius: 10px;
            padding: 14px 16px;
            font-size: 14px;
            display: flex;
            justify-content: space-between;
            align-items: center;
        }
        .value {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            direction: ltr;
            font-weight: 700;
            color: #0f172a;
        }
    </style>
</head>
<body>
    <div class="card">
        <span class="badge">الشبكة المحلية (LAN)</span>
        <h1>هذا الجهاز غير مصرح له بالدخول</h1>
        <p>{{ $message }}</p>

        <div class="details">
            <span>عنوان IP لهذا الجهاز</span>
            <span class="value">{{ $clientIp }}</span>
        </div>
    </div>
</body>
</html>
