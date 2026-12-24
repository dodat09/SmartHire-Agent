from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from datetime import datetime
from typing import List, Optional

app = FastAPI(
    title="Job Platform Messaging & Notification API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Data Models
class Message(BaseModel):
    id: str
    sender_id: str
    receiver_id: str
    content: str
    timestamp: datetime
    is_read: bool = False

class MessageCreate(BaseModel):
    id: str
    sender_id: str
    receiver_id: str
    content: str
    timestamp: datetime

class Notification(BaseModel):
    id: str
    user_id: str
    message_id: str
    is_read: bool = False
    created_at: datetime

# In-memory database mock
fake_messages_db: List[Message] = [
    Message(
        id="msg-1",
        sender_id="hr-default-1",
        receiver_id="candidate-1",
        content="Chào bạn, chúng tôi đã xem hồ sơ ứng tuyển của bạn và rất ấn tượng!",
        timestamp=datetime.now(),
        is_read=False
    ),
    Message(
        id="msg-2",
        sender_id="hr-default-1",
        receiver_id="candidate-1",
        content="Bạn có sẵn sàng tham gia phỏng vấn vào tuần tới không?",
        timestamp=datetime.now(),
        is_read=False
    )
]

@app.get("/api/messages/unread-count")
async def get_unread_count(user_id: str = Query(..., description="ID của người dùng cần kiểm tra tin nhắn chưa đọc")):
    unread = [msg for msg in fake_messages_db if msg.receiver_id == user_id and not msg.is_read]
    return {"unread_count": len(unread)}

@app.get("/api/messages")
async def get_messages(
    sender_id: str = Query(..., description="ID của người gửi hoặc người nhận hiện tại"),
    receiver_id: str = Query(..., description="ID của đối tác trò chuyện")
):
    # Lọc các tin nhắn trao đổi giữa 2 user bất kể chiều đi hay về
    conversation = [
        msg for msg in fake_messages_db
        if (msg.sender_id == sender_id and msg.receiver_id == receiver_id) or
           (msg.sender_id == receiver_id and msg.receiver_id == sender_id)
    ]
    # Sắp xếp theo thời gian tăng dần
    conversation.sort(key=lambda x: x.timestamp)
    return {"messages": conversation}

@app.post("/api/messages", status_code=201)
async def send_message(message_data: MessageCreate):
    new_msg = Message(
        id=message_data.id,
        sender_id=message_data.sender_id,
        receiver_id=message_data.receiver_id,
        content=message_data.content,
        timestamp=message_data.timestamp,
        is_read=False
    )
    fake_messages_db.append(new_msg)
    return {"status": "success", "message": new_msg}
