import logging
import os
import tempfile
import threading
from pathlib import Path

from app.config import BASE_DIR

logger = logging.getLogger(__name__)

_whisper_lock = threading.Lock()
_whisper_model = None


def _get_whisper_model():
    """Lazy-load faster-whisper on first voice transcription request (0 RAM until used)."""
    global _whisper_model
    if _whisper_model is not None:
        return _whisper_model

    with _whisper_lock:
        if _whisper_model is not None:
            return _whisper_model

        from faster_whisper import WhisperModel

        model_size = os.getenv("WHISPER_MODEL", "base").strip() or "base"
        download_root = os.getenv("WHISPER_CACHE_DIR", str(BASE_DIR / "models" / "whisper"))
        Path(download_root).mkdir(parents=True, exist_ok=True)

        logger.info("Loading local faster-whisper model '%s' (cpu/int8) from %s", model_size, download_root)
        _whisper_model = WhisperModel(
            model_size,
            device="cpu",
            compute_type="int8",
            download_root=download_root,
        )
        return _whisper_model


def transcribe_audio_bytes(audio_bytes: bytes, suffix: str = ".webm") -> str:
    """Transcribe Arabic speech audio bytes locally and offline using faster-whisper."""
    if not audio_bytes:
        return ""

    model = _get_whisper_model()
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as tmp:
        tmp.write(audio_bytes)
        tmp.flush()

        segments, _info = model.transcribe(
            tmp.name,
            language="ar",
            vad_filter=True,
            beam_size=1,
            best_of=1,
        )
        text = " ".join(seg.text.strip() for seg in segments if seg.text.strip())
        return text.strip()
