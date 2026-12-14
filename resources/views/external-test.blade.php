<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>اختبار الفصل بين المحلي والخارجي</title>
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
            max-width: 560px;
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
        }
        .row {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            padding: 6px 0;
            border-bottom: 1px solid #e2e8f0;
        }
        .row:last-child {
            border-bottom: none;
        }
        .label {
            color: #64748b;
            font-weight: 600;
        }
        .value {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            direction: ltr;
            text-align: left;
            color: #0f172a;
            word-break: break-all;
        }
    </style>
</head>
<body>
    <div class="card">
        <span class="badge">صفحة اختبار مؤقتة — وصول خارجي</span>
        <h1>تم اكتشاف دخول من رابط خارجي</h1>
        <p>
            تم فصل هذا الطلب بنجاح عن الوصول المحلي (<code>localhost</code>).
            ستُستبدل هذه الصفحة لاحقاً بالتحقق من الاشتراك عبر الاستضافة الخارجية.
        </p>

        <div class="details">
            <div class="row">
                <span class="label">النطاق (Host)</span>
                <span class="value">{{ $host }}</span>
            </div>
            <div class="row">
                <span class="label">البروتوكول (Scheme)</span>
                <span class="value">{{ $scheme }} ({{ $isSecure ? 'HTTPS آمن' : 'HTTP' }})</span>
            </div>
            <div class="row">
                <span class="label">الرابط الكامل</span>
                <span class="value">{{ $fullUrl }}</span>
            </div>
        </div>
    </div>
</body>
</html>
