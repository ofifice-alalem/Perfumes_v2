# تصميم دمج مساعد المبيعات الذكي مع `Perfumes_v2` عبر API

- **التاريخ:** 2026-12-22
- **المشاريع المشمولة:**
  - `Perfumes_v2` (Laravel 13 + Inertia 3 + React 19/TypeScript)
  - `perfumes-v2-ai-assistant` (Python/FastAPI + Ollama المحلي)

---

## 1. الهدف والدافع
توحيد مصدر الحقيقة لتقارير المبيعات داخل **`Perfumes_v2`** بحيث:
1. **إلغاء الاتصال المباشر بـ SQL (`PyMySQL` وملفات `*.sql`)** من مشروع `perfumes-v2-ai-assistant`.
2. يستمر دور **`Ollama` + `Python`** في فهم سؤال المستخدم العربي واستخراج الـ `JSON` فقط (النطاق/الأداة + المعاملات المضغوطة `m1, m2, y, seller, customer, payment, category, product`).
3. تُرسل معاملات الـ `JSON` إلى **نهايات API مخصصة في `Perfumes_v2`** تتولى مطابقة الأسماء واستدعاء `ReportRepository` مباشرةً.
4. توفير **صفحة متكاملة داخل منظومة `Perfumes_v2` على المسار `/ai-assistant`** تعرض تجربة المحادثة نفسها وتعرض النتائج المنسّقة للمستخدم (محمية بصلاحية `super-admin|admin`).

---

## 2. ما هو خارج النطاق (Non-Goals)
- لا يتم إلغاء `Ollama` أو نماذج `Qwen3` المحلية (`qwen3-4b:latest` و`qwen3-1.7b-sales:latest`).
- لا يتم إعادة بناء محرك التقارير في `Perfumes_v2`؛ نعتمد بالكامل على `ReportRepository`.
- لا يشمل النطاق إضافة أدوات لمجالات أخرى (المشتريات/المخزون) في هذه المرحلة — التوافق الحالي يغطي تقارير المبيعات الأربعة، لكن البنية تسمح بإضافة أي مجال لاحقاً.

---

## 3. المناهج التي تمت دراستها
| المنهج | الوصف | المفاضلة | القرار |
| :--- | :--- | :--- | :--- |
| **1. Laravel كمصدر حقيقة وحيد via API (مُعتمد)** | إزالة `PyMySQL` وجميع ملفات `.sql` من Python؛ يتولى Laravel مطابقة الأسماء وتشغيل `ReportRepository` عبر `routes/api.php`. | صفر اتصال SQL من Python، أمان وسهولة صيانة عالية. يتطلب نقل منطق مطابقة الأسماء إلى خدمة PHP صغيرة. | **مُعتمد** |
| 2. استبدال تقارير SQL فقط وإبقاء `PyMySQL` للمطابقة | قراءة `products`/`users`/`payment_methods` من MySQL مباشرةً من Python. | يبقى Python مرتبطاً ببيانات الاتصال وبنية الجداول، وهو ما يتعارض مع الهدف. | مرفوض |

---

## 4. المعمارية ومسار الطلب (Request Flow)

```mermaid
flowchart LR
    U["المستخدم (/ai-assistant)"] --> L_UI["Perfumes_v2 React UI"]
    L_UI -->|"POST /ai-assistant/ask (CSRF + Session)"| L_CTRL["AiAssistantController"]
    L_CTRL -->|"POST /extract (JSON)"| PY["perfumes-v2-ai-assistant (FastAPI)"]
    PY -->|"Prompt + Tools"| OL["Ollama (127.0.0.1:11435)"]
    OL -->|"Compact JSON"| PY
    PY -->|"Normalized tool + raw args + dates"| L_CTRL
    L_CTRL -->|"Match entities + Query"| REPO["AiReportRepository (MySQL)"]
    REPO --> L_CTRL
    L_CTRL -->|"Formatted Arabic answer + structured data"| L_UI
```

> **لماذا هذا التدفق أنظف؟**
> 1. المتصفح يتكلم مع **`Perfumes_v2` فقط** (لا يحتاج المستخدم معرفة منفذ Python ولا توجد مشاكل CORS).
> 2. التحقق من الصلاحيات (`super-admin|admin`) وCSRF وحالة التأكيد (`نعم/لا`) تتم داخل جلسة Laravel الآمنة.
> 3. يمكن أيضاً لـ Python نفسها (إذا شُغّلت بشكل مستقل) مناداة نفس نهايات `/api/ai/reports/*` بتوكن `AI_ASSISTANT_API_TOKEN` بدون أي `PyMySQL`.

---

## 5. تفاصيل المكونات

### أ. في `Perfumes_v2` (Laravel)
1. **تفعيل `routes/api.php`:**
   - تسجيل `api: __DIR__.'/../routes/api.php'` في `bootstrap/app.php`.
   - Middleware جديد `VerifyAiAssistantToken` يتحقق من ترويسة `Authorization: Bearer <AI_ASSISTANT_API_TOKEN>` باستخدام `hash_equals`.
   - إضافة متغيري `.env`:
     - `AI_ASSISTANT_URL=http://127.0.0.1:8000`
     - `AI_ASSISTANT_API_TOKEN=...`
2. **مسار `/api/ai/reports/*` ومستودع التقارير المستقل (`AiReportRepository`):**
   - **لن يتم التعديل على `ReportRepository.php`** (نظراً لكبر حجمه، 3,085 سطراً) ولن تُضاف إليه أي دوال جديدة.
   - بدلاً من ذلك يُنشأ مستودع مستقل وخفيف `app/Repositories/AiReportRepository.php` (بعقد `AiReportRepositoryInterface` أو خدمة مخصصة بنفس أسلوب استعلامات Laravel Query Builder المستخدم في `ReportRepository`) ينفّذ تقارير المبيعات الأربعة بدقة:
     - `GET  /api/ai/meta/latest-year` — أحدث سنة فواتير غير محذوفة.
     - `POST /api/ai/reports/sales-summary` — ملخص المبيعات (`date_from, date_to, salesperson_name, customer_name, payment_method_name, category_name, product_names`) مع حساب دقيق لحصة وسيلة الدفع (`SUM(payments.amount)`) عند الفلترة بوسيلة دفع واحدة.
     - `POST /api/ai/reports/sales-by-payment` — تفصيل المبيعات حسب كل وسائل الدفع + الديون (`ديون (آجل)`).
     - `POST /api/ai/reports/product-sales` — مبيعات منتج محدد (إجمالي الصنف، عدد الفواتير، إجمالي الفواتير، المتبقي الآجل).
     - `POST /api/ai/reports/sellers-payment-breakdown` — تفصيل مبيعات جميع البائعين/الكاشيرات حسب وسائل الدفع + الديون.
3. **خدمة مطابقة الأسماء العربية (`app/Services/AiAssistant/EntityMatcherService.php`):**
   - تطبيع عربي (`normalizeName`, إزالة التشكيل/التطويل/الـ التعريف/توحيد الهمزات والألف المقصورة).
   - مطابقة المنتجات (`similar_text` / النسبة المئوية):
     - `>= 88%` تطابق مباشر.
     - `72% – 87.9%` يرجع `status: "confirmation"` مع `suggested_name` لطلب التأكيد من المستخدم.
     - `< 72%` يرجع `status: "not_found"` مع أقرب 3 اقتراحات.
   - مطابقة البائعين (`users`)، وسائل الدفع (`payment_methods`)، العملاء (`customers`)، والفئات (`categories`).
4. **خدمة التنسيق وتنفيذ المساعد (`app/Services/AiAssistant/SalesAssistantService.php`):**
   - تستدعي `POST {AI_ASSISTANT_URL}/extract` (مع معالجة مهلة الاتصال ورسالة خطأ عربية واضحة إذا كان خادم Python/Ollama متوقفاً).
   - تتعامل مع التحيات (`مرحبا`, `السلام عليكم`...) وتأكيدات الأسماء (`نعم/لا`) المخزنة في Laravel Session بدون استدعاء النموذج.
   - تستدعي `AiReportRepository` مباشرةً داخلياً (بدون جولة HTTP إضافية عند الطلب من `/ai-assistant`).
5. **عدم المساس بـ `ReportRepository.php`:**
   - يبقى `ReportRepository.php` كما هو دون تعديل لتفادي أي أثر جانبي على صفحات التقارير الحالية.
   - تُعالج دقة حساب `payment_method_id` (`SUM(payments.amount)` بدلاً من كامل `invoices.total`) مباشرةً داخل `AiReportRepository`، ويمكن لاحقاً نقل نفس الإصلاح إلى `ReportRepository` في مهمة منفصلة إن رغبت.
6. **واجهة `/ai-assistant` في `Perfumes_v2`:**
   - متحكم الويب: `AiAssistantController` (`GET /ai-assistant`, `POST /ai-assistant/ask`, `GET /ai-assistant/audio/{filename}`).
   - محمي بصلاحية `role:super-admin|admin`.
   - صفحة React: `resources/js/pages/AiAssistant/Index.tsx` منسجمة مع تصميم `Perfumes_v2` الحالي (RTL + الوضع الداكن/الفاتح عبر نظام التصميم المعتمد).
   - نسخ ملفات الصوت `ack_*.mp3` الثمانية إلى `public/audio/ai-assistant/`.
   - إضافة رابط **"المساعد الذكي"** في `AppSidebar.tsx` تحت صلاحية `super-admin|admin`.

### ب. في `perfumes-v2-ai-assistant` (Python)
1. **إضافة نهاية استخراج صافية:** `POST /extract` تستقبل `{ "message": "..." }` وتُشغّل `select_domain` + `call_tool_llm` + طبقات الحماية (`prepare_arguments`, `date guard`, `seller/product/multi-seller guards`) وترجع:
   ```json
   {
     "tool": "get_sales_report",
     "domain": "sales",
     "args": { "salesperson_name": "أحمد", "date_from": "2025-03-01", "date_to": "2025-03-31" },
     "needs_latest_year": false,
     "direct_reply": null
   }
   ```
2. **إزالة الاتصال المباشر بـ SQL:**
   - حذف الاعتماد على `PyMySQL` من `requirements.txt` ومن منطق تشغيل `/chat`.
   - جعل `/chat` (لمن يستخدم واجهة Python مباشرةً) تنادي نهايات `Perfumes_v2` (`/api/ai/reports/*`) باستخدام `httpx` مع `AI_ASSISTANT_API_TOKEN`.
   - إزالة ملفات `app/database.py` و`app/domains/sales/sql/*.sql` بعد اكتمال التحقق من العمل عبر API.

---

## 6. الاختبارات والتحقق
- **في `Perfumes_v2` (PHPUnit/Pest):**
  - اختبار حماية `/api/ai/*` (رفض الطلب بدون توكن أو بتوكن خاطئ `401`).
  - اختبار مطابقة المنتجات/البائعين/وسائل الدفع (تطابق مباشر، تأكيد، غير موجود).
  - اختبار نهايات التقارير الأربع في `AiReportRepository` (بما فيها دقة الفاتورة المدفوعة بوسيلتين).
  - اختبار الفاتورة المدفوعة بوسيلتين (نقدي + بطاقة) للتأكد من دقة المبلغ عند الفلترة بوسيلة دفع واحدة.
  - اختبار `/ai-assistant/ask` مع `Http::fake()` لمحاكاة رد `/extract`.
- **في `perfumes-v2-ai-assistant` (Python):**
  - اختبار `POST /extract` وتأكيد إرجاع الـ JSON الصحيح بدون أي اتصال بقاعدة البيانات.
  - تشغيل `tests/test_helpers.py`.
