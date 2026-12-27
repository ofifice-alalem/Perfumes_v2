#!/bin/bash
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
source "$DIR/_docker_init.sh"

echo "===================================================="
echo "  منظومة السحابة - تحديث كامل (حذف القديم وتثبيت الجديد)"
echo "===================================================="
echo ""
echo "⚠️  تحذير: هذا الإجراء سيحذف جميع الحاويات القديمة وقاعدة البيانات والملفات المخزنة بالكامل!"
read -p "هل أنت متأكد؟ اكتب (yes) للمتابعة أو أي شيء آخر للإلغاء: " CONFIRM
if [ "$CONFIRM" != "yes" ]; then
    echo "تم إلغاء العملية."
    exit 0
fi

if ! init_docker_env "$DIR"; then
    read -p "اضغط Enter للإغلاق..."
    exit 1
fi

echo "[1/5] إيقاف وحذف جميع الحاويات والشبكات والأحجام القديمة..."
$COMPOSE_CMD down -v --remove-orphans
$DOCKER_CMD rm -f perfumes_app perfumes_db perfumes_ai_assistant >/dev/null 2>&1 || true
$DOCKER_CMD volume rm -f perfumes_v2_db_data perfumes_v2_storage_data >/dev/null 2>&1 || true

echo "[2/5] حذف صورة التطبيق القديمة..."
$DOCKER_CMD rmi -f perfumes_v2_app:latest perfumes_v2_ai_assistant:latest >/dev/null 2>&1 || true

if [ -f "$BASE_DIR/perfumes_bundle_offline.tar" ]; then
    echo "[3/5] جاري تحميل صور Docker الجديدة من الحزمة..."
    $DOCKER_CMD load -i "$BASE_DIR/perfumes_bundle_offline.tar"
else
    echo "[3/5] [تنبيه] لم يتم العثور على perfumes_bundle_offline.tar!"
fi

echo "[4/5] تثبيت وتشغيل الحاويات الجديدة من الصفر..."
$COMPOSE_CMD up -d --force-recreate --remove-orphans

echo "[5/5] تنظيف بقايا الصور القديمة وفحص وسيط الطباعة..."
$DOCKER_CMD image prune -f >/dev/null 2>&1 || true
ensure_printer_bridge

echo ""
echo "===================================================="
echo "  ✅ تم حذف النسخة القديمة وتثبيت النسخة الجديدة بالكامل!"
echo "  الرابط: http://localhost:8000"
echo "===================================================="
read -p "اضغط Enter للإغلاق..."
