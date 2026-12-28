FROM python:3.12-slim

ENV DEBIAN_FRONTEND=noninteractive \
    OLLAMA_HOST=127.0.0.1:11435 \
    OLLAMA_MODELS=/models/ollama \
    OLLAMA_KEEP_ALIVE=1h \
    OLLAMA_NUM_PARALLEL=1 \
    ACTIVE_MODEL=qwen3-1.7b-assistant:latest \
    API_HOST=0.0.0.0 \
    API_PORT=8001 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libstdc++6 \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Copy local CPU-only Ollama (82MB — zero CUDA bloat, zero 3.36GB download)
COPY deploy_package/ai-assistant/ollama-bin/ollama /usr/local/bin/ollama
COPY deploy_package/ai-assistant/ollama-bin/lib /usr/local/lib/ollama
RUN chmod +x /usr/local/bin/ollama && ldconfig

WORKDIR /app

COPY ai-assistant/requirements.txt /app/requirements.txt
RUN python3 -m venv /app/.venv \
    && /app/.venv/bin/pip install --no-cache-dir -r /app/requirements.txt

# Pre-download faster-whisper 'base' (~140MB) so offline voice STT works out of the box.
ENV WHISPER_MODEL=base \
    WHISPER_CACHE_DIR=/models/whisper
RUN mkdir -p /models/whisper \
    && /app/.venv/bin/python -c "from faster_whisper import WhisperModel; WhisperModel('base', device='cpu', compute_type='int8', download_root='/models/whisper')"

COPY ai-assistant/app /app/app
COPY ai-assistant/prompts /app/prompts

# Bake ONLY the active unified model (qwen3-1.7b-assistant:latest) from local disk.
COPY ai-assistant/models/gguf/Qwen3-1.7B-Assistant-Q4_K_M.gguf /models/gguf/Qwen3-1.7B-Assistant-Q4_K_M.gguf
COPY ai-assistant/models/modelfiles/qwen3-1.7b-assistant.Modelfile /models/modelfiles/qwen3-1.7b-assistant.Modelfile

RUN mkdir -p /models/ollama \
    && (ollama serve >/tmp/ollama-build.log 2>&1 & \
        PID=$!; \
        for i in $(seq 1 30); do \
            curl -sf http://127.0.0.1:11435/api/tags >/dev/null 2>&1 && break; \
            sleep 1; \
        done; \
        cd /models/modelfiles && ollama create qwen3-1.7b-assistant:latest -f qwen3-1.7b-assistant.Modelfile; \
        kill "$PID" 2>/dev/null || true; \
        wait "$PID" 2>/dev/null || true) \
    && rm -rf /models/gguf /tmp/ollama-build.log

COPY deploy_package/ai-assistant/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE 8001

ENTRYPOINT ["/app/entrypoint.sh"]
