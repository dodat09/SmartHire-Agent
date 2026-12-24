"""Gọi LLM cho Chatbot: chuỗi model dự phòng (Gemini -> Groq), timeout, cooldown và streaming.

Timeout khi streaming áp dụng cho từng đoạn chữ (đoạn đầu và khoảng nghỉ giữa các đoạn).
"""
import asyncio
import json
import logging
import time
from contextvars import ContextVar
from typing import AsyncIterator, Callable, Dict, List, Optional, Tuple

import httpx

from backend.app.core.config import settings

try:
    from google import genai as google_genai
    from google.genai import types as google_genai_types
except ImportError:  # pragma: no cover - phụ thuộc môi trường triển khai
    google_genai = None
    google_genai_types = None

logger = logging.getLogger(__name__)

GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"
COOLDOWN_SEC = 60.0

# Nơi nhận các đoạn chữ khi request đang ở chế độ streaming: sink(event_type, text)
stream_sink: ContextVar[Optional[Callable[[str, str], None]]] = ContextVar("chat_stream_sink", default=None)

_cooldown_until: Dict[str, float] = {}


def _split(value: Optional[str]) -> List[str]:
    return [item.strip() for item in (value or "").split(",") if item.strip()]


def model_chain() -> List[Tuple[str, str]]:
    """Danh sách (provider, model) theo thứ tự ưu tiên, bỏ qua model vừa lỗi nếu còn model khác."""
    chain: List[Tuple[str, str]] = []
    if settings.GEMINI_API_KEY and google_genai is not None:
        chain += [("gemini", m) for m in _split(settings.CHATBOT_LLM_MODEL)]
    if settings.GROQ_API_KEY:
        chain += [("groq", m) for m in _split(settings.CHATBOT_GROQ_MODEL)]
    now = time.monotonic()
    healthy = [item for item in chain if _cooldown_until.get(item[1], 0.0) <= now]
    return healthy or chain


async def _gemini_chunks(model: str, prompt: str, temperature: float, max_tokens: int,
                         json_mode: bool, stream: bool) -> AsyncIterator[str]:
    client = google_genai.Client(api_key=settings.GEMINI_API_KEY)
    try:
        kwargs = {"temperature": temperature, "max_output_tokens": max_tokens}
        if json_mode:
            kwargs["response_mime_type"] = "application/json"
        config = google_genai_types.GenerateContentConfig(**kwargs)
        if stream:
            async for chunk in await client.aio.models.generate_content_stream(
                model=model, contents=prompt, config=config
            ):
                if chunk.text:
                    yield chunk.text
        else:
            response = await client.aio.models.generate_content(model=model, contents=prompt, config=config)
            yield response.text or ""
    finally:
        try:
            await client.aio.aclose()
        except Exception:
            pass


async def _groq_chunks(model: str, prompt: str, temperature: float, max_tokens: int,
                       json_mode: bool, stream: bool) -> AsyncIterator[str]:
    body = {
        "model": model,
        "messages": [{"role": "user", "content": prompt}],
        "temperature": temperature,
        "max_completion_tokens": max_tokens,
        "stream": stream,
    }
    if "gpt-oss" in model:
        body["reasoning_effort"] = "low"
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    headers = {"Authorization": f"Bearer {settings.GROQ_API_KEY}"}

    async with httpx.AsyncClient(timeout=settings.CHATBOT_LLM_TIMEOUT_SEC * 2) as client:
        if not stream:
            response = await client.post(GROQ_URL, headers=headers, json=body)
            response.raise_for_status()
            yield response.json()["choices"][0]["message"]["content"] or ""
            return
        async with client.stream("POST", GROQ_URL, headers=headers, json=body) as response:
            response.raise_for_status()
            async for line in response.aiter_lines():
                if not line.startswith("data: ") or line == "data: [DONE]":
                    continue
                choices = json.loads(line[6:]).get("choices") or []
                delta = (choices[0].get("delta") or {}).get("content") if choices else None
                if delta:
                    yield delta


async def call_model(provider: str, model: str, prompt: str, *, temperature: float = 0.0,
                     max_tokens: int = 2048, json_mode: bool = False, timeout: Optional[float] = None,
                     stream: bool = False) -> str:
    """Gọi đúng một model. Ném exception nếu lỗi, quá hạn hoặc trả về rỗng."""
    sink = stream_sink.get() if stream else None
    limit = timeout or settings.CHATBOT_LLM_TIMEOUT_SEC
    source = _gemini_chunks if provider == "gemini" else _groq_chunks
    chunks = source(model, prompt, temperature, max_tokens, json_mode, sink is not None)
    parts: List[str] = []
    started = time.monotonic()
    try:
        while True:
            try:
                piece = await asyncio.wait_for(chunks.__anext__(), timeout=limit)
            except StopAsyncIteration:
                break
            parts.append(piece)
            if sink:
                sink("delta", piece)
        text_value = "".join(parts).strip()
        if not text_value:
            raise ValueError("Model trả về phản hồi rỗng.")
    except Exception:
        _cooldown_until[model] = time.monotonic() + COOLDOWN_SEC
        if sink and parts:
            sink("reset", "")
        raise
    finally:
        await chunks.aclose()
    logger.info("[CHATBOT:LLM] %s/%s %.1fs", provider, model, time.monotonic() - started)
    return text_value


async def generate(prompt: str, **options) -> str:
    """Lần lượt thử các model trong chuỗi; trả về chuỗi rỗng nếu tất cả đều lỗi."""
    for provider, model in model_chain():
        try:
            return await call_model(provider, model, prompt, **options)
        except Exception as exc:
            print(f"[CHATBOT:LLM:WARNING] {model} lỗi: {type(exc).__name__} {str(exc)[:160]}", flush=True)
            logger.warning("[CHATBOT:LLM] %s lỗi: %s", model, type(exc).__name__)
    return ""
