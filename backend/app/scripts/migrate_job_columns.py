import asyncio
from sqlalchemy import text
from backend.app.core.database import engine

async def alter_columns():
    print("[MIGRATE] Expanding column types in jobs table...")
    async with engine.begin() as conn:
        statements = [
            "ALTER TABLE jobs ALTER COLUMN work_mode TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN level TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN employment_type TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN age_range TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN education_level TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN deadline TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN category TYPE VARCHAR(100);",
            "ALTER TABLE jobs ALTER COLUMN district_hanoi TYPE VARCHAR(100);"
        ]
        for stmt in statements:
            try:
                await conn.execute(text(stmt))
                print(f"[SUCCESS] Executed: {stmt}")
            except Exception as e:
                print(f"[ERROR] Failed '{stmt}': {e}")
    print("[MIGRATE] Completed jobs table migration!")

if __name__ == "__main__":
    asyncio.run(alter_columns())
