#!/bin/bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
BASE_DIR="$( cd "$DIR/../.." >/dev/null 2>&1 && pwd )"
cd "$BASE_DIR"

echo "===================================================="
echo "  منظومة السحابة - تشغيل المساعد الذكي (Docker)"
echo "===================================================="

if ! command -v docker &> /dev/null; then
    echo "[خطأ] Docker غير مثبت!"
    read -p "اضغط Enter للإغلاق..."
    exit 1
fi

COMPOSE_CMD="docker compose"
if ! docker info &> /dev/null; then
    if sudo docker info &> /dev/null; then
        COMPOSE_CMD="sudo docker compose"
    else
        echo "خدمة Docker غير مشغلة. جاري تشغيلها..."
        sudo systemctl start docker 2>/dev/null || systemctl start docker 2>/dev/null
        sleep 2
        if sudo docker info &> /dev/null; then
            COMPOSE_CMD="sudo docker compose"
        fi
    fi
fi

echo "جاري تشغيل حاوية المساعد الذكي (ai-assistant)..."
$COMPOSE_CMD up -d ai-assistant

echo ""
echo "===================================================="
echo "  ✅ حاوية المساعد الذكي تعمل الآن!"
echo "  (النموذج يُحمَّل على الرام تلقائياً عند أول سؤال من مشترك"
echo "   ويتفرّغ تلقائياً بعد ساعة من عدم الاستخدام)"
echo "===================================================="
read -p "اضغط Enter للإغلاق..."
