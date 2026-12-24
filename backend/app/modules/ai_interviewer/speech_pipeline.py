import io
import re
import time
import asyncio
import hashlib
import logging
from collections import OrderedDict
import httpx
import edge_tts
from typing import Tuple, Optional, List
from tenacity import retry, stop_after_attempt, wait_exponential

try:
    from google import genai as google_genai
    from google.genai import types as google_genai_types
except ImportError:
    google_genai = None
    google_genai_types = None

from backend.app.core.config import settings

logger = logging.getLogger(__name__)

WHISPER_IT_VOCABULARY_PROMPT = (
    "Phỏng vấn kỹ thuật CNTT tiếng Việt có chứa các thuật ngữ chuyên ngành: "
    "Python, FastAPI, Django, SQLAlchemy, Pydantic, Celery, Redis, PostgreSQL, pgvector, "
    "Index, B-Tree, GIN, HNSW, React, Next.js, TypeScript, Node.js, Docker, Kubernetes, "
    "Microservices, RESTful API, WebSocket, Async/Await, Connection Pool, Cache Invalidation, "
    "Deadlock, Race Condition, CI/CD, AWS, Latency, Throughput."
)

# Các mẫu câu bịa (hallucination) kinh điển của Whisper khi nhận nhiễu nền / khoảng lặng tiếng Việt
WHISPER_HALLUCINATION_RE = re.compile(
    r"(hãy\s+subscribe|đăng\s+ký\s+kênh|subcribe|ghiền\s+mì\s+gõ|la\s+la\s+school|"
    r"cảm\s+ơn\s+(các\s+bạn|quý\s+vị)\s+đã\s+(xem|theo\s+dõi)|hẹn\s+gặp\s+lại\s+các\s+bạn|"
    r"lời\s+bài\s+hát|người\s+dịch:|phụ\s+đề\s+bởi|kênh\s+youtube)",
    re.IGNORECASE,
)


def detect_audio_mime_ext(audio_bytes: bytes, default_ext: str = "webm") -> str:
    """Phát hiện chuẩn định dạng audio từ magic bytes thực tế (WAV RIFF hoặc WebM EBML)."""
    if len(audio_bytes) >= 12 and audio_bytes[:4] == b"RIFF" and audio_bytes[8:12] == b"WAVE":
        return "wav"
    if len(audio_bytes) >= 4 and audio_bytes[:4] == b"\x1a\x45\xdf\xa3":
        return "webm"
    return default_ext


def clean_stt_transcript(text: str) -> str:
    """Loại bỏ các mẫu hallucination của Whisper và làm sạch dấu cách thừa."""
    cleaned = (text or "").strip()
    if not cleaned:
        return ""
    if WHISPER_HALLUCINATION_RE.search(cleaned):
        # Nếu câu ngắn và dính mẫu hallucination thì loại bỏ hoàn toàn
        if len(cleaned.split()) <= 18:
            return ""
        cleaned = WHISPER_HALLUCINATION_RE.sub("", cleaned).strip(" .,;-")
    return cleaned


def split_text_for_tts(text: str, max_chunk_chars: int = 110, max_chunks: int = 6) -> List[str]:
    """Chia văn bản dài theo ranh giới câu để gTTS tạo song song giảm độ trễ mà không cắt cụt từ."""
    normalized = re.sub(r"\s+", " ", (text or "").strip())
    if not normalized:
        return []
    if len(normalized) <= max_chunk_chars:
        return [normalized]

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", normalized) if s.strip()]
    if len(sentences) <= 1:
        return [normalized]

    chunks: List[str] = []
    current = ""
    for sent in sentences:
        if not current:
            current = sent
        elif len(current) + 1 + len(sent) <= max_chunk_chars:
            current = f"{current} {sent}"
        else:
            chunks.append(current)
            current = sent
    if current:
        chunks.append(current)

    # Gộp phần dư nếu vượt max_chunks để tránh bắn quá nhiều request tới gTTS
    while len(chunks) > max_chunks:
        tail = chunks.pop()
        chunks[-1] = f"{chunks[-1]} {tail}"

    return chunks


class LowLatencySpeechPipeline:
    """
    Pipeline chuyển đổi giọng nói 2 chiều (STT & TTS) thời gian thực.
    - Zero-Disk I/O: Xử lý hoàn toàn trong bộ nhớ RAM.
    - STT: Ưu tiên Groq Whisper-large-v3-turbo (<400ms); Fallback sang Gemini Multimodal Audio.
    - TTS: Edge-TTS (rate='+0%') kèm Circuit Breaker + Cache RAM + gTTS song song dự phòng.
    """

    def __init__(self, groq_api_key: Optional[str] = None):
        self.groq_api_key = groq_api_key or settings.GROQ_API_KEY
        self.stt_url = "https://api.groq.com/openai/v1/audio/transcriptions"
        self._gemini_client = None
        # Circuit breaker cho Edge-TTS khi Microsoft endpoint timeout/NoAudioReceived
        self._edge_consecutive_failures: int = 0
        self._edge_circuit_open_until: float = 0.0
        # LRU Cache RAM ngắn cho âm thanh câu hỏi/lời chào (giúp reconnect/nhắc lại trả audio <5ms)
        self._tts_cache: "OrderedDict[str, Tuple[bytes, str]]" = OrderedDict()
        self._tts_cache_max_items: int = 64
        if settings.GEMINI_API_KEY and google_genai:
            try:
                self._gemini_client = google_genai.Client(api_key=settings.GEMINI_API_KEY)
            except Exception as e:
                logger.warning(f"[SpeechPipeline] Không thể khởi tạo Gemini Client: {e}")

    def _get_tts_cache(self, cache_key: str) -> Optional[Tuple[bytes, str]]:
        hit = self._tts_cache.get(cache_key)
        if hit is not None:
            self._tts_cache.move_to_end(cache_key)
        return hit

    def _set_tts_cache(self, cache_key: str, mp3_bytes: bytes, source: str) -> None:
        if not mp3_bytes:
            return
        self._tts_cache[cache_key] = (mp3_bytes, source)
        self._tts_cache.move_to_end(cache_key)
        while len(self._tts_cache) > self._tts_cache_max_items:
            self._tts_cache.popitem(last=False)

    @retry(wait=wait_exponential(multiplier=0.3, min=0.3, max=2.0), stop=stop_after_attempt(2), reraise=True)
    async def _transcribe_with_groq(
        self,
        audio_bytes: bytes,
        mime_ext: str = "wav",
        context_hint: Optional[str] = None,
    ) -> Tuple[str, int]:
        t0 = time.perf_counter()
        dynamic_prompt = WHISPER_IT_VOCABULARY_PROMPT
        if context_hint:
            dynamic_prompt = f"{WHISPER_IT_VOCABULARY_PROMPT} Ngữ cảnh câu hỏi: {context_hint[:350]}"

        files = {
            "file": (f"utterance.{mime_ext}", io.BytesIO(audio_bytes), f"audio/{mime_ext}"),
        }
        data = {
            "model": "whisper-large-v3-turbo",
            "language": "vi",
            "prompt": dynamic_prompt,
            "response_format": "json",
            "temperature": "0.0",
        }
        headers = {"Authorization": f"Bearer {self.groq_api_key}"}

        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(self.stt_url, headers=headers, data=data, files=files)
            resp.raise_for_status()
            payload = resp.json()

        latency_ms = int((time.perf_counter() - t0) * 1000)
        transcript = clean_stt_transcript(str(payload.get("text", "")))
        return transcript, latency_ms

    async def _transcribe_with_gemini_fallback(
        self,
        audio_bytes: bytes,
        mime_ext: str = "wav",
        context_hint: Optional[str] = None,
    ) -> Tuple[str, int]:
        """Fallback chuyển giọng nói thành văn bản qua Gemini Multimodal Audio (Non-blocking aio + zero thinking budget)."""
        t0 = time.perf_counter()
        if not self._gemini_client:
            logger.warning("[SpeechPipeline] Không có Gemini Client để fallback STT.")
            return "", 0

        mime_type = "audio/wav" if mime_ext == "wav" else "audio/webm"
        context_clause = f" Ngữ cảnh câu hỏi kỹ thuật đang phỏng vấn: {context_hint[:400]}." if context_hint else ""
        prompt = (
            "Bạn là chuyên gia nhận dạng giọng nói (Speech-to-Text) phỏng vấn kỹ thuật CNTT tại Việt Nam. "
            "Hãy nghe kỹ đoạn âm thanh này và phiên âm lại chính xác từng từ ứng viên đã nói bằng tiếng Việt có dấu. "
            "Các từ vựng tiếng Anh chuyên ngành CNTT (Python, FastAPI, Docker, Redis, Kubernetes, SQL, Backend, v.v.) phải được giữ nguyên chính xác."
            f"{context_clause} "
            "Nếu đoạn âm thanh chỉ có tiếng ồn/thở và không có lời nói rõ ràng, trả về chuỗi rỗng. "
            "Chỉ trả về duy nhất nội dung phiên âm dạng văn bản thuần túy (plain text), tuyệt đối không thêm lời dẫn, không giải thích, không markdown."
        )

        try:
            part = google_genai_types.Part.from_bytes(data=audio_bytes, mime_type=mime_type)
            response = await asyncio.wait_for(
                self._gemini_client.aio.models.generate_content(
                    model=settings.INTERVIEW_LLM_MODEL.split(",")[0].strip(),
                    contents=[prompt, part],
                    config=google_genai_types.GenerateContentConfig(temperature=0.0),
                ),
                timeout=settings.INTERVIEW_LLM_TIMEOUT_SEC,
            )
            transcript = str(response.text or "").strip()
            # Bỏ các ký tự thừa hoặc tiền tố nếu có
            transcript = transcript.replace('"', '').replace("'", "").strip()
            transcript = clean_stt_transcript(transcript)
            latency_ms = int((time.perf_counter() - t0) * 1000)
            return transcript, latency_ms
        except Exception as e:
            logger.error(f"[SpeechPipeline] Gemini STT Fallback lỗi: {e}")
            return "", int((time.perf_counter() - t0) * 1000)

    async def transcribe_audio_bytes(
        self,
        audio_bytes: bytes,
        mime_ext: str = "wav",
        context_hint: Optional[str] = None,
    ) -> Tuple[str, int]:
        """
        Nhận diện giọng nói từ mảng bytes: Tự động phát hiện WAV/WebM,
        ưu tiên Groq Whisper kèm Dynamic Context Prompt, fallback sang Gemini Audio.
        """
        detected_ext = detect_audio_mime_ext(audio_bytes, default_ext=mime_ext)
        if self.groq_api_key and len(self.groq_api_key.strip()) > 5:
            try:
                return await self._transcribe_with_groq(audio_bytes, detected_ext, context_hint=context_hint)
            except Exception as e:
                logger.warning(f"[SpeechPipeline] Groq STT thất bại ({e}), chuyển sang Gemini Audio Fallback...")

        return await self._transcribe_with_gemini_fallback(audio_bytes, detected_ext, context_hint=context_hint)

    async def synthesize_tts_mp3_with_source(
        self,
        text: str,
        voice: Optional[str] = None,
        rate: str = "+0%",
    ) -> Tuple[bytes, int, str]:
        """
        Chuyển văn bản thành Audio MP3 (Edge-TTS ưu tiên + Circuit Breaker + Cache RAM + gTTS song song dự phòng).
        Để rate='+0%' mặc định nhằm tránh lỗi NoAudioReceived trên edge-tts 7.x và tránh double-speed với frontend.
        Trả về: (mp3_bytes, latency_ms, source_name)
        """
        t0 = time.perf_counter()
        target_voice = voice or settings.TTS_VOICE_NAME or "vi-VN-NamMinhNeural"
        clean_text = re.sub(r"[*#`>]", "", text or "")
        clean_text = re.sub(r"\s+", " ", clean_text).strip()
        if not clean_text:
            return b"", 0, "EMPTY"

        cache_key = hashlib.sha256(f"{target_voice}|{rate}|{clean_text}".encode("utf-8")).hexdigest()
        cached = self._get_tts_cache(cache_key)
        if cached:
            mp3_bytes, source = cached
            return mp3_bytes, int((time.perf_counter() - t0) * 1000), f"{source}_CACHE"

        now_mono = time.monotonic()
        # Thử 1: Edge-TTS (chỉ chạy khi Circuit Breaker đang đóng)
        if now_mono >= self._edge_circuit_open_until:
            try:
                async def _stream_edge():
                    audio_buffer = bytearray()
                    kwargs = {"voice": target_voice}
                    if rate and rate not in ("+0%", "0%", "-0%"):
                        kwargs["rate"] = rate
                    communicate = edge_tts.Communicate(clean_text, **kwargs)
                    async for chunk in communicate.stream():
                        if chunk["type"] == "audio":
                            audio_buffer.extend(chunk["data"])
                    return audio_buffer

                audio_buffer = await asyncio.wait_for(_stream_edge(), timeout=2.5)
                if len(audio_buffer) > 1000:
                    self._edge_consecutive_failures = 0
                    mp3_bytes = bytes(audio_buffer)
                    self._set_tts_cache(cache_key, mp3_bytes, "EDGE_TTS")
                    latency_ms = int((time.perf_counter() - t0) * 1000)
                    return mp3_bytes, latency_ms, "EDGE_TTS"
                raise RuntimeError("Edge-TTS trả về dữ liệu rỗng")
            except Exception as edge_err:
                self._edge_consecutive_failures += 1
                if self._edge_consecutive_failures >= 2:
                    self._edge_circuit_open_until = time.monotonic() + 600.0
                    logger.warning(
                        f"[SpeechPipeline] Edge-TTS lỗi {self._edge_consecutive_failures} lần liên tiếp ({edge_err}) — "
                        "tạm chuyển thẳng sang gTTS trong 600s để tránh nghẽn."
                    )
                else:
                    logger.warning(f"[SpeechPipeline] Edge-TTS bỏ qua ({type(edge_err).__name__}: {edge_err}), chuyển sang gTTS Fallback...")

        # Thử 2: gTTS song song theo ranh giới câu (pure MPEG frames, không ID3 tag)
        try:
            from gtts import gTTS

            chunks = split_text_for_tts(clean_text)

            def _gen_chunk(chunk_text: str) -> bytes:
                tts = gTTS(text=chunk_text, lang="vi", slow=False)
                fp = io.BytesIO()
                tts.write_to_fp(fp)
                return fp.getvalue()

            if len(chunks) == 1:
                gtts_bytes = await asyncio.wait_for(asyncio.to_thread(_gen_chunk, chunks[0]), timeout=8.0)
            else:
                parts = await asyncio.wait_for(
                    asyncio.gather(*(asyncio.to_thread(_gen_chunk, c) for c in chunks)),
                    timeout=9.0,
                )
                gtts_bytes = b"".join(parts)

            if len(gtts_bytes) > 500:
                self._set_tts_cache(cache_key, gtts_bytes, "GTTS")
                latency_ms = int((time.perf_counter() - t0) * 1000)
                return gtts_bytes, latency_ms, "GTTS"
            raise RuntimeError("gTTS trả về dữ liệu rỗng")
        except Exception as gtts_err:
            logger.error(f"[SpeechPipeline] gTTS Fallback cũng gặp lỗi: {gtts_err}")
            return b"", int((time.perf_counter() - t0) * 1000), "FAILED"

    async def synthesize_tts_mp3_bytes(
        self,
        text: str,
        voice: Optional[str] = None,
        rate: str = "+0%"
    ) -> Tuple[bytes, int]:
        """Wrapper tương thích ngược trả về (mp3_bytes, latency_ms)."""
        mp3_bytes, latency_ms, _ = await self.synthesize_tts_mp3_with_source(text, voice=voice, rate=rate)
        return mp3_bytes, latency_ms
