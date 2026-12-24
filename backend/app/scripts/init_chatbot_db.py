import asyncio
import sys
import os

# Đảm bảo đường dẫn import
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../")))
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8")

from sqlalchemy import text
from backend.app.core.database import engine, Base
from backend.app.models.chatbot import KnowledgeChunk, ChatSession, ChatMessage

COSINE_FUNC_SQL = """
CREATE OR REPLACE FUNCTION cosine_similarity(a float8[], b float8[])
RETURNS float8
LANGUAGE plpgsql
IMMUTABLE
AS '
DECLARE
    dot float8 := 0;
    norm_a float8 := 0;
    norm_b float8 := 0;
    i int;
BEGIN
    FOR i IN 1..array_length(a, 1) LOOP
        dot := dot + (a[i] * b[i]);
        norm_a := norm_a + (a[i] * a[i]);
        norm_b := norm_b + (b[i] * b[i]);
    END LOOP;
    IF norm_a = 0 OR norm_b = 0 THEN
        RETURN 0.0;
    END IF;
    RETURN dot / (sqrt(norm_a) * sqrt(norm_b));
END;
';
"""

async def init_chatbot_db():
    print("[INIT_DB] Bắt đầu khởi tạo cấu trúc CSDL Chatbot...")
    async with engine.begin() as conn:
        # 1. Khởi tạo hàm tính Cosine Similarity hiệu năng cao
        try:
            await conn.execute(text(COSINE_FUNC_SQL))
            print("[INIT_DB] Hàm PL/pgSQL cosine_similarity: OK")
        except Exception as e:
            print(f"[INIT_DB] Cảnh báo tạo hàm cosine_similarity: {e}")

        # 2. Tạo các bảng KnowledgeChunk, ChatSession, ChatMessage
        tables_to_create = [
            KnowledgeChunk.__table__,
            ChatSession.__table__,
            ChatMessage.__table__
        ]
        await conn.run_sync(lambda sync_conn: Base.metadata.create_all(sync_conn, tables=tables_to_create))
        print("[INIT_DB] Khởi tạo các bảng Chatbot (knowledge_chunks, chat_sessions, chat_messages): OK")

        # 3. Tạo Trigger cập nhật tsvector tự động cho Full-Text Search
        try:
            await conn.execute(text("""
                CREATE OR REPLACE FUNCTION update_knowledge_tsv() RETURNS trigger AS '
                BEGIN
                    new.content_tsv := to_tsvector(''simple'', coalesce(new.title, '''') || '' '' || coalesce(new.content, ''''));
                    RETURN new;
                END;
                ' LANGUAGE plpgsql;
            """))

            await conn.execute(text("""
                DO '
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1 FROM pg_trigger WHERE tgname = ''trg_knowledge_tsv_update''
                    ) THEN
                        CREATE TRIGGER trg_knowledge_tsv_update
                        BEFORE INSERT OR UPDATE OF title, content
                        ON knowledge_chunks
                        FOR EACH ROW
                        EXECUTE FUNCTION update_knowledge_tsv();
                    END IF;
                END;
                ';
            """))
            print("[INIT_DB] Trigger Full-Text Search tsvector: OK")
        except Exception as e:
            print(f"[INIT_DB] Cảnh báo tạo trigger tsvector: {e}")

    print("[INIT_DB] === KHỞI TẠO CƠ SỞ DỮ LIỆU CHATBOT THÀNH CÔNG 100%! ===")

if __name__ == "__main__":
    asyncio.run(init_chatbot_db())
