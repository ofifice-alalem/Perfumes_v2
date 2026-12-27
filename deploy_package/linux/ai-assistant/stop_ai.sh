#!/bin/bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
BASE_DIR="$( cd "$DIR/../.." >/dev/null 2>&1 && pwd )"
cd "$BASE_DIR"

echo "===================================================="
echo "  منظومة السحابة - إيقاف المساعد الذكي (Docker)"
echo "===================================================="

COMPOSE_CMD="docker compose"
if ! docker info &> /dev/null && sudo docker info &> /dev/null; then
    COMPOSE_CMD="sudo docker compose"
fi

echo "جاري إيقاف حاوية المساعد الذكي (ai-assistant)..."
$COMPOSE_CMD stop ai-assistant

echo ""
echo "===================================================="
echo "  تم إيقاف المساعد الذكي وتفريغ الرام بنجاح."
echo "  (منظومة المبيعات وقاعدة البيانات مستمرة في العمل)"
echo "===================================================="
read -p "اضغط Enter للإغلاق..."
