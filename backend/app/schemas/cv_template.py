from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, ConfigDict

class CVTemplateBase(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    style: str
    category: str
    theme_color_hex: str = "#00b14f"
    font_family: str = "Roboto"
    badge: Optional[str] = None
    users_count: int = 15000
    tags: List[str] = []
    default_sections: List[str] = []
    default_content: Dict[str, Any] = {}
    is_active: bool = True

class CVTemplateCreate(CVTemplateBase):
    pass

class CVTemplateResponse(CVTemplateBase):
    id: UUID
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
