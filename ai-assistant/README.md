# مساعد المبيعات الذكي المدمج (`ai-assistant/`)

هذا المجلد يجعل منظومة **`Perfumes_v2`** مستقلة بالكامل دون الحاجة إلى أي مستودع خارجي.

- **مكان وضع النماذج (`.gguf`):**
  ```text
  ai-assistant/models/gguf/
  ```
  النماذج المعتمدة في `models/registry.json`:
  - `Qwen3-4B-Q4_K_M.gguf` (`qwen3-4b:latest`)
  - `Qwen3-1.7B-Sales-Q4_K_M.gguf` (`qwen3-1.7b-sales:latest`)

> ملفات `.gguf` ومخزن `models/ollama/*` مستبعدة من Git تلقائياً حتى لا يتضخم حجم المستودع.

## التشغيل على أي جهاز جديد

1. ضع ملف النموذج `.gguf` داخل `ai-assistant/models/gguf/`.
2. أنشئ البيئة الافتراضية وثبّت المتطلبات (بدون `PyMySQL` — لا يوجد اتصال SQL مباشر):
   ```bash
   cd ai-assistant
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   cp .env.example .env
   ```
3. اضبط نفس التوكن السري في ملفّي `.env`:
   - `Perfumes_v2/.env`:
     ```env
     AI_ASSISTANT_URL=http://127.0.0.1:8000
     AI_ASSISTANT_API_TOKEN=ضع-هنا-توكن-سرياً
     ```
   - `Perfumes_v2/ai-assistant/.env`:
     ```env
     PERFUMES_API_URL=http://127.0.0.1:80
     PERFUMES_API_TOKEN=نفس-التوكن-السري
     ```
4. شغّل خادم `Ollama` وخدمة الاستخراج معاً بأمر واحد (وبعد أول تشغيل سجّل النموذج):
   ```bash
   ./scripts/start-all.sh
   ./scripts/register-model.sh   # مرة واحدة فقط بعد وضع ملف .gguf
   ```
   ولإيقاف الخدمتين معاً:
   ```bash
   ./scripts/stop-all.sh
   ```
5. افتح صفحة **`/ai-assistant`** داخل منظومة `Perfumes_v2` (متاحة لصلاحية `super-admin` و`admin`).
