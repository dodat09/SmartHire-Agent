import os
import uuid
from typing import Dict, Any, Optional
from datetime import datetime, timezone
from backend.app.core.config import settings

def is_supabase_configured() -> bool:
    """Kiểm tra xem hệ thống đã được cấu hình Supabase Storage hay chưa."""
    provider = getattr(settings, "STORAGE_PROVIDER", "LOCAL").upper()
    if provider != "SUPABASE":
        return False
    return bool(settings.SUPABASE_URL and settings.SUPABASE_KEY and settings.SUPABASE_URL.startswith("http"))

def get_mime_type(file_name: str) -> str:
    """Xác định MIME type phù hợp cho file tài liệu CV."""
    ext = os.path.splitext(file_name)[1].lower()
    if ext == ".pdf":
        return "application/pdf"
    elif ext == ".docx":
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    elif ext == ".doc":
        return "application/msword"
    elif ext in [".png", ".jpg", ".jpeg"]:
        return f"image/{ext.replace('.', '')}"
    return "application/octet-stream"

def upload_to_local(file_name: str, file_bytes: bytes) -> Dict[str, Any]:
    """Lưu file vật lý vào thư mục cục bộ của máy chủ (Local Storage fallback)."""
    upload_dir = getattr(settings, "UPLOAD_DIR", "./storage/uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    safe_name = "".join(c if c.isalnum() or c in "._-" else "_" for c in file_name)
    clean_name = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    file_path = os.path.join(upload_dir, clean_name)
    
    with open(file_path, "wb") as f:
        f.write(file_bytes)
        
    return {
        "file_url": f"/storage/uploads/{clean_name}",
        "file_name": file_name,
        "clean_name": clean_name,
        "provider": "LOCAL",
        "local_path": file_path,
        "message": "File đã được lưu vào bộ nhớ cục bộ máy chủ (Local Storage)."
    }

async def upload_file_to_storage(
    file_name: str,
    file_bytes: bytes,
    folder_prefix: str = "resumes"
) -> Dict[str, Any]:
    """
    Tải file CV lên hệ thống lưu trữ:
    1. Ưu tiên: Tải lên Cloud Bucket của Supabase Storage (miễn phí, tốc độ cao, truy cập toàn cầu).
    2. Dự phòng: Nếu Supabase chưa cấu hình hoặc gặp sự cố, tự động fallback lưu vào Local Disk.
    """
    safe_name = "".join(c if c.isalnum() or c in "._-" else "_" for c in file_name)
    clean_name = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    
    # 1. Thử tải lên Supabase Storage nếu có cấu hình
    if is_supabase_configured():
        try:
            from supabase import create_client
            supabase = create_client(settings.SUPABASE_URL, settings.SUPABASE_KEY)
            
            bucket_name = getattr(settings, "SUPABASE_BUCKET_NAME", "cv-storage")
            storage_path = f"{folder_prefix}/{clean_name}"
            content_type = get_mime_type(file_name)
            
            # Tải file lên Supabase bucket
            supabase.storage.from_(bucket_name).upload(
                path=storage_path,
                file=file_bytes,
                file_options={"content-type": content_type, "upsert": "true"}
            )
            
            # Lấy URL công khai truy cập file
            public_url = supabase.storage.from_(bucket_name).get_public_url(storage_path)
            
            return {
                "file_url": public_url,
                "file_name": file_name,
                "clean_name": clean_name,
                "provider": "SUPABASE",
                "bucket": bucket_name,
                "storage_path": storage_path,
                "message": "File CV đã được tải lên thành công trên Cloud Supabase Storage!"
            }
        except Exception as e:
            # Fallback an toàn, tránh in chuỗi unicode gây lỗi trên Windows console cp1252
            err_msg = ascii(str(e))
            print(f"[STORAGE WARNING] Supabase upload failed, falling back to Local Storage: {err_msg}")
            return upload_to_local(file_name, file_bytes)
    
    # 2. Nếu chưa điền cấu hình Supabase, lưu trữ Local
    return upload_to_local(file_name, file_bytes)
