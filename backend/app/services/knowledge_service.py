import asyncio
import re
import hashlib
import os
import math
from typing import List, Dict, Any, Optional
import google.generativeai as genai
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from backend.app.core.config import settings
from backend.app.models.chatbot import KnowledgeChunk

# Cấu hình Gemini API nếu có key
_GEMINI_INITIALIZED = False
def init_gemini():
    global _GEMINI_INITIALIZED
    api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
    if api_key and api_key != "your-gemini-api-key-here":
        try:
            genai.configure(api_key=api_key)
            _GEMINI_INITIALIZED = True
        except Exception as e:
            print(f"[KNOWLEDGE_SERVICE] Cảnh báo khởi tạo Gemini: {e}")
            _GEMINI_INITIALIZED = False

init_gemini()


def get_embedding(text_content: str, is_query: bool = False) -> List[float]:
    """
    Tạo vector embedding 768 chiều sử dụng Google Gemini (models/gemini-embedding-001).
    Nếu không có GEMINI_API_KEY hoặc lỗi kết nối, tự động fallback sang cơ chế deterministic semantic hash
    để đảm bảo hệ thống không bao giờ bị dừng hoạt động (Zero-crash guarantee).
    """
    api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
    if api_key and api_key != "your-gemini-api-key-here":
        # 1. Thử qua SDK google.genai mới nhất với output_dimensionality=768
        try:
            from google import genai as g_genai
            from google.genai import types as g_types
            client = g_genai.Client(api_key=api_key)
            res = client.models.embed_content(
                model="models/gemini-embedding-001",
                contents=text_content,
                config=g_types.EmbedContentConfig(output_dimensionality=768)
            )
            if res and res.embeddings and len(res.embeddings) > 0:
                values = list(res.embeddings[0].values)
                if len(values) == 768:
                    return values
        except Exception as e:
            # 2. Thử qua legacy genai
            try:
                global _GEMINI_INITIALIZED
                if not _GEMINI_INITIALIZED:
                    init_gemini()
                task_type = "retrieval_query" if is_query else "retrieval_document"
                result = genai.embed_content(
                    model="models/gemini-embedding-001",
                    content=text_content,
                    task_type=task_type
                )
                embedding = result.get("embedding", [])
                if len(embedding) == 768:
                    return embedding
            except Exception:
                pass
            print(f"[KNOWLEDGE_SERVICE] Cảnh báo gọi Gemini Embedding ({e}), chuyển sang chế độ fallback semantic hash.")

    # Fallback: Deterministic normalized vector 768 chiều dựa trên n-gram hashing
    return _generate_fallback_embedding(text_content, dim=768)


def _generate_fallback_embedding(text_content: str, dim: int = 768) -> List[float]:
    """Tạo vector 768 chiều chuẩn hóa L2 cho môi trường offline/demo."""
    vec = [0.0] * dim
    words = re.findall(r'\w+', text_content.lower())
    if not words:
        words = ["empty"]
    for i, word in enumerate(words):
        h = int(hashlib.md5(word.encode('utf-8')).hexdigest(), 16)
        idx = h % dim
        weight = 1.0 / (math.log(i + 2))
        vec[idx] += weight

    # Chuẩn hóa L2 norm
    norm = math.sqrt(sum(x * x for x in vec))
    if norm > 0:
        vec = [x / norm for x in vec]
    return vec


def chunk_markdown_text(doc_name: str, source_type: str, markdown_text: str) -> List[Dict[str, Any]]:
    """
    Phân tách tài liệu Markdown theo cấu trúc phân cấp Heading (Contextual Header Injection).
    Mỗi chunk đại diện cho một phần nội dung hoàn chỉnh kèm tiêu đề cha và tiêu đề con.
    """
    chunks = []
    lines = markdown_text.splitlines()

    current_h1 = doc_name
    current_h2 = ""
    current_h3 = ""
    current_buffer = []

    def flush_chunk():
        nonlocal current_buffer, current_h1, current_h2, current_h3
        content = "\n".join(current_buffer).strip()
        if len(content) > 30:  # Bỏ qua các đoạn quá ngắn
            title_parts = [p for p in [current_h1, current_h2, current_h3] if p]
            full_title = " > ".join(title_parts) if title_parts else doc_name
            contextual_content = f"[{full_title}]\n{content}"
            content_hash = hashlib.sha256(contextual_content.encode("utf-8")).hexdigest()

            chunks.append({
                "source_type": source_type,
                "document_name": doc_name,
                "title": full_title,
                "content": contextual_content,
                "content_hash": content_hash,
                "metadata": {
                    "h1": current_h1,
                    "h2": current_h2,
                    "h3": current_h3,
                    "char_count": len(contextual_content)
                }
            })
        current_buffer = []

    for line in lines:
        stripped = line.strip()
        if stripped.startswith("# "):
            flush_chunk()
            current_h1 = stripped[2:].strip()
            current_h2 = ""
            current_h3 = ""
        elif stripped.startswith("## "):
            flush_chunk()
            current_h2 = stripped[3:].strip()
            current_h3 = ""
        elif stripped.startswith("### "):
            flush_chunk()
            current_h3 = stripped[4:].strip()
        else:
            current_buffer.append(line)

    flush_chunk()
    return chunks


async def ingest_document(
    db: AsyncSession,
    file_path: str,
    doc_name: str,
    source_type: str,
    company_id: Optional[str] = None
) -> int:
    """
    Đọc file Markdown, chia đoạn, tính embedding và lưu vào CSDL knowledge_chunks.
    Tự động kiểm tra trùng lặp qua content_hash (Upsert pattern).
    """
    if not os.path.exists(file_path):
        print(f"[INGEST] File không tồn tại: {file_path}")
        return 0

    with open(file_path, "r", encoding="utf-8") as f:
        markdown_text = f.read()

    chunks_data = chunk_markdown_text(doc_name, source_type, markdown_text)
    saved_count = 0

    for item in chunks_data:
        # Kiểm tra xem hash này đã tồn tại chưa
        check_sql = text("SELECT id FROM knowledge_chunks WHERE content_hash = :hash LIMIT 1")
        existing = await db.execute(check_sql, {"hash": item["content_hash"]})
        if existing.scalar_one_or_none():
            continue  # Đã có bản ghi trùng khớp hash, bỏ qua

        embedding_vec = get_embedding(item["content"], is_query=False)

        insert_sql = text("""
            INSERT INTO knowledge_chunks (
                id, source_type, company_id, document_name, title, content, metadata, content_hash, embedding, created_at, updated_at
            ) VALUES (
                gen_random_uuid(), :source_type, :company_id, :doc_name, :title, :content, CAST(:metadata AS jsonb), :hash, :embedding, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
            )
        """)

        import json
        await db.execute(insert_sql, {
            "source_type": item["source_type"],
            "company_id": company_id,
            "doc_name": item["document_name"],
            "title": item["title"],
            "content": item["content"],
            "metadata": json.dumps(item["metadata"], ensure_ascii=False),
            "hash": item["content_hash"],
            "embedding": embedding_vec
        })
        saved_count += 1

    await db.commit()
    print(f"[INGEST] Đã nạp thành công {saved_count}/{len(chunks_data)} chunks mới từ: {doc_name}")
    return saved_count


_RAG_STOPWORDS = {
    "tôi", "mình", "em", "bạn", "anh", "chị", "là", "gì", "của", "và", "hoặc",
    "những", "các", "có", "được", "không", "cho", "biết", "về", "như", "thế",
    "nào", "khi", "tại", "sao", "với", "trong", "này", "đó", "hãy", "vui",
    "lòng", "giúp", "cần", "muốn", "hỏi", "rồi", "vậy", "nhé", "ạ", "à", "ơi",
    "để", "thì", "mà", "nên", "nếu", "hay", "theo", "cái", "nào",
}


def _build_or_tsquery(query_text: str) -> str:
    """Tạo chuỗi OR-tsquery an toàn từ các từ khóa chính, loại bỏ từ nối tiếng Việt."""
    raw_tokens = re.findall(r"[^\W_]+", (query_text or "").lower())
    filtered: List[str] = []
    seen = set()
    for tok in raw_tokens:
        if len(tok) < 2 or tok in _RAG_STOPWORDS or tok in seen:
            continue
        seen.add(tok)
        filtered.append(tok)
        if len(filtered) >= 10:
            break
    if not filtered and raw_tokens:
        filtered = list(dict.fromkeys(raw_tokens[:6]))
    return " | ".join(filtered)


async def search_hybrid_rag(
    db: AsyncSession,
    query_text: str,
    top_k: int = 4,
    company_id: Optional[str] = None
) -> List[Dict[str, Any]]:
    """
    Thực thi Hybrid Search kết hợp Cosine Similarity (Vector 768d) và Full-Text Search (tsvector AND + OR).
    Áp dụng thuật toán Reciprocal Rank Fusion (RRF) để kết hợp thứ hạng tối ưu.
    """
    # SDK embedding là lời gọi đồng bộ: chạy ở thread riêng để không chặn event loop.
    try:
        query_embedding = await asyncio.wait_for(
            asyncio.to_thread(get_embedding, query_text, True),
            timeout=settings.CHATBOT_LLM_TIMEOUT_SEC,
        )
    except asyncio.TimeoutError:
        # Vector dự phòng không so khớp được về ngữ nghĩa; kết quả khi đó dựa vào full-text search.
        query_embedding = _generate_fallback_embedding(query_text)
    or_tsquery = _build_or_tsquery(query_text)

    # Câu lệnh SQL Hybrid Search RRF kết hợp cosine_similarity và ts_rank_cd (AND + OR fallback)
    rrf_sql = text("""
    WITH vector_matches AS (
        SELECT id, title, content, document_name, source_type,
               cosine_similarity(embedding, :query_vec) AS cos_score,
               ROW_NUMBER() OVER (ORDER BY cosine_similarity(embedding, :query_vec) DESC) AS vec_rank
        FROM knowledge_chunks
        WHERE (CAST(:company_id AS text) IS NULL OR company_id = CAST(:company_id AS uuid))
        ORDER BY cosine_similarity(embedding, :query_vec) DESC
        LIMIT 15
    ),
    keyword_matches AS (
        SELECT id, title, content, document_name, source_type,
               (
                   ts_rank_cd(content_tsv, plainto_tsquery('simple', :query)) * 2.0
                   + CASE WHEN :or_query <> '' THEN ts_rank_cd(content_tsv, to_tsquery('simple', :or_query)) ELSE 0.0 END
               ) AS kw_score,
               ROW_NUMBER() OVER (
                   ORDER BY (
                       ts_rank_cd(content_tsv, plainto_tsquery('simple', :query)) * 2.0
                       + CASE WHEN :or_query <> '' THEN ts_rank_cd(content_tsv, to_tsquery('simple', :or_query)) ELSE 0.0 END
                   ) DESC
               ) AS kw_rank
        FROM knowledge_chunks
        WHERE (
            content_tsv @@ plainto_tsquery('simple', :query)
            OR (:or_query <> '' AND content_tsv @@ to_tsquery('simple', :or_query))
        )
          AND (CAST(:company_id AS text) IS NULL OR company_id = CAST(:company_id AS uuid))
        LIMIT 15
    )
    SELECT 
        COALESCE(v.id, k.id) AS chunk_id,
        COALESCE(v.title, k.title) AS title,
        COALESCE(v.content, k.content) AS content,
        COALESCE(v.document_name, k.document_name) AS document_name,
        COALESCE(v.source_type, k.source_type) AS source_type,
        COALESCE(v.cos_score, 0.0) AS cos_score,
        (k.id IS NOT NULL) AS kw_matched,
        (COALESCE(1.0 / (60 + v.vec_rank), 0.0) + COALESCE(1.0 / (60 + k.kw_rank), 0.0)) AS rrf_score
    FROM vector_matches v
    FULL OUTER JOIN keyword_matches k ON v.id = k.id
    ORDER BY rrf_score DESC
    LIMIT :top_k;
    """)

    result = await db.execute(rrf_sql, {
        "query_vec": query_embedding,
        "query": query_text,
        "or_query": or_tsquery,
        "company_id": str(company_id) if company_id else None,
        "top_k": top_k
    })

    rows = result.fetchall()
    return [
        {
            "chunk_id": str(r.chunk_id),
            "title": r.title,
            "content": r.content,
            "document_name": r.document_name,
            "source_type": r.source_type,
            "cos_score": float(r.cos_score or 0.0),
            "kw_matched": bool(r.kw_matched),
            "rrf_score": float(r.rrf_score)
        }
        for r in rows
    ]
