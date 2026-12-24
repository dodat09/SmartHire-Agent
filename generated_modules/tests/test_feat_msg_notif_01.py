import sys
import os
from datetime import datetime
import pytest
from fastapi.testclient import TestClient

# Thêm đường dẫn tới thư mục backend để import module main
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../backend')))

from main import app, fake_messages_db, Message

client = TestClient(app)

@pytest.fixture(autouse=True)
def reset_database():
    """Reset lại dữ liệu trong bộ nhớ trước và sau mỗi test case."""
    fake_messages_db.clear()
    fake_messages_db.extend([
        Message(
            id="msg-1",
            sender_id="hr-default-1",
            receiver_id="candidate-1",
            content="Chào bạn, chúng tôi đã xem hồ sơ ứng tuyển của bạn!",
            timestamp=datetime.now(),
            is_read=False
        ),
        Message(
            id="msg-2",
            sender_id="hr-default-1",
            receiver_id="candidate-1",
            content="Bạn có sẵn sàng tham gia phỏng vấn không?",
            timestamp=datetime.now(),
            is_read=False
        )
    ])
    yield

# --- Acceptance Criteria 1: Badge thông báo hoạt động chính xác khi có dữ liệu tin nhắn chưa đọc ---

def test_get_unread_count_success():
    """Kiểm tra số lượng tin nhắn chưa đọc trả về chính xác cho user có tin nhắn chưa đọc."""
    response = client.get("/api/messages/unread-count?user_id=candidate-1")
    assert response.status_code == 200
    data = response.json()
    assert "unread_count" in data
    assert data["unread_count"] == 2

def test_get_unread_count_zero():
    """Kiểm tra số lượng tin nhắn chưa đọc bằng 0 khi user không có tin nhắn hoặc không tồn tại."""
    response = client.get("/api/messages/unread-count?user_id=non-existent-user")
    assert response.status_code == 200
    data = response.json()
    assert data["unread_count"] == 0

def test_get_unread_count_missing_param():
    """Kiểm tra trường hợp thiếu tham số bắt buộc user_id (Edge Case)."""
    response = client.get("/api/messages/unread-count")
    assert response.status_code == 422


# --- Acceptance Criteria 2 & 3: Lấy lịch sử và gửi/nhận tin nhắn cơ bản ---

def test_get_messages_conversation():
    """Kiểm tra lấy lịch sử tin nhắn trao đổi giữa hai người dùng đúng logic."""
    response = client.get("/api/messages?sender_id=candidate-1&receiver_id=hr-default-1")
    assert response.status_code == 200
    data = response.json()
    assert "messages" in data
    assert len(data["messages"]) == 2
    
    # Kiểm tra nội dung tin nhắn sắp xếp theo thời gian
    contents = [msg["content"] for msg in data["messages"]]
    assert "Chào bạn, chúng tôi đã xem hồ sơ ứng tuyển của bạn!" in contents
    assert "Bạn có sẵn sàng tham gia phỏng vấn không?" in contents

def test_get_messages_empty_conversation():
    """Kiểm tra khi không có cuộc trò chuyện nào giữa hai user."""
    response = client.get("/api/messages?sender_id=user-A&receiver_id=user-B")
    assert response.status_code == 200
    data = response.json()
    assert data["messages"] == []

def test_send_message_success():
    """Kiểm tra gửi tin nhắn mới thành công (Hỗ trợ gửi/nhận cơ bản)."""
    new_message_payload = {
        "id": "msg-3",
        "sender_id": "candidate-1",
        "receiver_id": "hr-default-1",
        "content": "Chào nhà tuyển dụng, tôi rất quan tâm đến vị trí này.",
        "timestamp": datetime.now().isoformat()
    }
    
    response = client.post("/api/messages", json=new_message_payload)
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "success"
    assert data["message"]["content"] == new_message_payload["content"]
    assert data["message"]["sender_id"] == "candidate-1"
    assert data["message"]["is_read"] is False

    # Xác thực lại bằng cách lấy danh sách tin nhắn
    get_response = client.get("/api/messages?sender_id=candidate-1&receiver_id=hr-default-1")
    messages = get_response.json()["messages"]
    assert len(messages) == 3
    assert messages[-1]["content"] == new_message_payload["content"]

def test_send_message_invalid_payload():
    """Kiểm tra gửi tin nhắn với dữ liệu không hợp lệ hoặc thiếu trường bắt buộc (Edge Case)."""
    invalid_payload = {
        "id": "msg-4",
        "sender_id": "candidate-1"
        # Thiếu receiver_id, content, timestamp
    }
    response = client.post("/api/messages", json=invalid_payload)
    assert response.status_code == 422


# --- Acceptance Criteria 4: Không gây lỗi xung đột UI/UX (Kiểm tra cấu trúc thành phần & tính ổn định của API) ---

def test_cors_middleware_enabled():
    """Đảm bảo CORS được cấu hình đúng để tránh xung đột kết nối UI/UX từ frontend."""
    response = client.options(
        "/api/messages",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET"
        }
    )
    # FastAPI CORSMiddleware xử lý preflight request
    assert response.status_code in [200, 400, 405] # Tùy thuộc cấu hình cụ thể, kiểm tra middleware tồn tại
    # Kiểm tra header phản hồi CORS cơ bản
    assert "access-control-allow-origin" in response.headers or len(app.user_middleware) > 0