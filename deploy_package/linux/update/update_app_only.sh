#!/bin/bash
DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
source "$DIR/_docker_init.sh"

echo "===================================================="
echo "  منظومة السحابة - تحديث التطبيق فقط (بدون المساس بقاعدة البيانات)"
echo "===================================================="

if ! init_docker_env "$DIR"; then
    read -p "اضغط Enter للإغلاق..."
    exit 1
fi

if [ -f "$BASE_DIR/perfumes_bundle_offline.tar" ]; then
    echo "[1/4] جاري تحميل صورة Docker الجديدة من الحزمة..."
    $DOCKER_CMD load -i "$BASE_DIR/perfumes_bundle_offline.tar"
else
    echo "[1/4] لم يتم العثور على perfumes_bundle_offline.tar — سيتم استخدام الصورة المحلية الحالية."
fi

echo "[2/4] إيقاف وحذف حاوية التطبيق القديمة (perfumes_app) فقط..."
$DOCKER_CMD rm -f perfumes_app >/dev/null 2>&1 || true

echo "[3/4] تشغيل حاوية التطبيق الجديدة مع الإبقاء على قاعدة البيانات والبيانات..."
$COMPOSE_CMD up -d --no-deps --force-recreate app

echo "[4/4] تنظيف بقايا الصور القديمة غير المستخدمة..."
$DOCKER_CMD image prune -f >/dev/null 2>&1 || true

ensure_printer_bridge

echo ""
echo "===================================================="
echo "  ✅ تم تحديث حاوية المنظومة بنجاح مع الحفاظ على قاعدة البيانات!"
echo "  الرابط: http://localhost:8000"
echo "===================================================="
read -p "اضغط Enter للإغلاق..."
