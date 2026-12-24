import json
import re
import asyncio
from typing import Dict, Any, Optional, List
from backend.app.core.config import settings

try:
    from google import genai as google_genai
    from google.genai import types as google_genai_types
except ImportError:
    google_genai = None
    google_genai_types = None

try:
    import google.generativeai as legacy_genai
except ImportError:
    legacy_genai = None

MODELS_TO_TRY = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"]

def clean_json_markdown(text: str) -> str:
    """Loại bỏ markdown ```json ... ``` để trích xuất chuỗi JSON thuần."""
    text = text.strip()
    match = re.search(r"```(?:json)?\s*([\s\S]*?)(?:```|$)", text)
    if match:
        content = match.group(1).strip()
        if content.endswith("```"):
            content = content[:-3].strip()
        return content
    if text.startswith("```"):
        lines = text.split("\n")
        if len(lines) > 1:
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        return "\n".join(lines).strip()
    return text

async def call_gemini_text(
    prompt: str,
    system_instruction: str = "",
    temperature: float = 0.2,
    max_output_tokens: int = 4096,
    response_mime_type: Optional[str] = None
) -> Optional[str]:
    """Gửi prompt tới Gemini và nhận kết quả văn bản."""
    api_key = getattr(settings, "GEMINI_API_KEY", None)
    if not api_key or api_key == "your-gemini-api-key-here":
        return None

    for model_name in MODELS_TO_TRY:
        try:
            if google_genai is not None:
                client = google_genai.Client(api_key=api_key)
                try:
                    config = None
                    if google_genai_types is not None:
                        config_kwargs = {
                            "temperature": temperature,
                            "max_output_tokens": max_output_tokens or 8192,
                        }
                        if system_instruction:
                            config_kwargs["system_instruction"] = system_instruction
                        if response_mime_type:
                            config_kwargs["response_mime_type"] = response_mime_type
                        if hasattr(google_genai_types, "ThinkingConfig"):
                            config_kwargs["thinking_config"] = google_genai_types.ThinkingConfig(thinking_budget=0)
                        config = google_genai_types.GenerateContentConfig(**config_kwargs)

                    response = await client.aio.models.generate_content(
                        model=model_name,
                        contents=prompt,
                        config=config,
                    )
                    raw_text = getattr(response, "text", None) or ""
                    if raw_text.strip():
                        return raw_text.strip()
                finally:
                    try:
                        await client.aio.aclose()
                    except Exception:
                        try:
                            client.close()
                        except Exception:
                            pass
            elif legacy_genai is not None:
                legacy_genai.configure(api_key=api_key)
                model = legacy_genai.GenerativeModel(
                    model_name=model_name,
                    system_instruction=system_instruction if system_instruction else None
                )
                gen_config = {
                    "temperature": temperature,
                    "max_output_tokens": max_output_tokens
                }
                if response_mime_type:
                    gen_config["response_mime_type"] = response_mime_type
                response = await asyncio.to_thread(
                    model.generate_content,
                    prompt,
                    generation_config=gen_config
                )
                raw_text = getattr(response, "text", None) or ""
                if raw_text.strip():
                    return raw_text.strip()
        except Exception as e:
            print(f"[LLM_CLIENT] Warning: Model {model_name} failed: {e}")
            continue

    return None

async def call_gemini_json(
    prompt: str,
    system_instruction: str = "",
    temperature: float = 0.1,
    max_output_tokens: int = 4096
) -> Optional[Dict[str, Any]]:
    """Gửi prompt tới Gemini và parse kết quả dưới dạng JSON Dict."""
    raw_text = await call_gemini_text(
        prompt=prompt,
        system_instruction=system_instruction,
        temperature=temperature,
        max_output_tokens=max_output_tokens,
        response_mime_type="application/json"
    )
    if not raw_text:
        return None

    cleaned = clean_json_markdown(raw_text)
    try:
        data = json.loads(cleaned)
        if isinstance(data, dict):
            return data
    except Exception as e:
        print(f"[LLM_CLIENT] JSON parse error: {e} | Raw text: {raw_text[:300]}")

    return None
