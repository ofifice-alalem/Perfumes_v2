#!/bin/bash

init_docker_env() {
    local script_dir="$1"
    BASE_DIR="$( cd "$script_dir/../.." >/dev/null 2>&1 && pwd )"
    cd "$BASE_DIR" || exit 1

    if ! command -v docker &> /dev/null; then
        echo "[خطأ فادح] Docker غير مثبت!"
        return 1
    fi

    docker context use default >/dev/null 2>&1 || true

    DOCKER_CMD="docker"
    COMPOSE_CMD="docker compose"

    if ! docker info &> /dev/null; then
        if sudo docker info &> /dev/null; then
            DOCKER_CMD="sudo docker"
            COMPOSE_CMD="sudo docker compose"
            if ! sudo docker compose version &> /dev/null && command -v docker-compose &> /dev/null; then
                COMPOSE_CMD="sudo docker-compose"
            fi
        else
            echo "خدمة Docker غير مشغلة. جاري تشغيل Docker Engine..."
            sudo systemctl start docker 2>/dev/null || systemctl start docker 2>/dev/null
            sleep 2
            if docker info &> /dev/null; then
                DOCKER_CMD="docker"
                COMPOSE_CMD="docker compose"
            elif sudo docker info &> /dev/null; then
                DOCKER_CMD="sudo docker"
                COMPOSE_CMD="sudo docker compose"
            else
                echo "[خطأ] تعذر الاتصال بـ Docker daemon! يرجى تشغيلها يدوياً (sudo systemctl start docker)."
                return 1
            fi
        fi
    fi

    HOST_MACHINE_ID=$(cat /etc/machine-id 2>/dev/null || cat /var/lib/dbus/machine-id 2>/dev/null || hostname)
    export HOST_MACHINE_ID

    if [[ "$COMPOSE_CMD" == sudo* ]]; then
        COMPOSE_CMD="sudo HOST_MACHINE_ID=$HOST_MACHINE_ID ${COMPOSE_CMD#sudo }"
    fi

    return 0
}

ensure_printer_bridge() {
    if ! (echo > /dev/tcp/127.0.0.1/9124) 2>/dev/null; then
        if [ -f "$BASE_DIR/printer_bridge/server.js" ]; then
            echo "جاري تشغيل وسيط الطباعة في الخلفية..."
            cd "$BASE_DIR/printer_bridge" || return
            nohup node server.js >/dev/null 2>&1 &
            cd "$BASE_DIR" || return
        fi
    fi
}
