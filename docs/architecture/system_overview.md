# Kiến Trúc Tổng Thể Hệ Thống (System Architecture)

## 1. Sơ Đồ Khối Kiến Trúc (Architecture Diagram)

```mermaid
graph TD
    subgraph ClientLayer["Lớp Giao Diện & Tương Tác"]
        UI["Web Dashboard / Candidate Portal"]
    end

    subgraph APILayer["FastAPI Gateway (backend/app/api)"]
        RouterAuth["Auth Router"]
        RouterJobs["Jobs Router"]
        RouterResume["Resume Screening Router"]
        RouterInterview["Interview Assistant Router"]
    end

    subgraph ServiceLayer["Lớp Nghiệp Vụ (backend/app/services)"]
        SvcResume["ResumeService"]
        SvcMatching["MatchingEngineService"]
        SvcInterview["InterviewService"]
    end

    subgraph AIEngine["Lớp AI & Trí Tuệ Nhân Tạo (backend/app/ai)"]
        Parser["CV Parser (PDF/DOCX to JSON)"]
        Embedder["Embedding Engine (Text to Vector)"]
        Matcher["Hybrid Matcher (Rule + Semantic Vector)"]
        InterviewAgent["Interview Dynamic Q&A + STAR Scorer"]
    end

    subgraph DataStorage["Cơ Sở Dữ Liệu"]
        PostgreSQL[("PostgreSQL 16\n(Relational Data)")]
        PgVector[("pgvector Extension\n(Candidate & JD Embeddings)")]
        FileStorage[("Local / S3 Storage\n(CV Documents)")]
    end

    UI --> APILayer
    APILayer --> ServiceLayer
    ServiceLayer --> AIEngine
    ServiceLayer --> DataStorage
    AIEngine --> PgVector
```

---

## 2. Luồng Xử Lý 1: Sàng Lọc Hồ Sơ (Resume Screening Pipeline)
1. HR tải lên Job Description (JD) -> Hệ thống trích xuất yêu cầu và sinh vector embedding của JD.
2. Ứng viên tải lên CV (PDF/DOCX) -> File được lưu trữ an toàn, `CV Parser` bóc tách văn bản.
3. LLM phân tích văn bản theo `CandidateProfileSchema` (kỹ năng, số năm kinh nghiệm, học vấn, dự án).
4. `Embedding Engine` tạo vector đại diện cho năng lực ứng viên và lưu vào `pgvector`.
5. `Hybrid Matcher` tính toán điểm số:
   - Điểm kỹ năng bắt buộc (Hard requirements filter: Ví dụ vị trí Middle Java tại Cầu Giấy).
   - Điểm tương đồng ngữ nghĩa (Cosine similarity giữa CV và JD).
   - Phân tích độ lệch kỹ năng (Skill Gap Analysis).

---

## 3. Luồng Xử Lý 2: Trợ Lý Phỏng Vấn Trực Tuyến (AI Interview Copilot)
1. Hệ thống lấy thông tin CV + JD + Kết quả phân tích khoảng cách kỹ năng (Skill Gap).
2. `InterviewAgent` tạo bộ câu hỏi cá nhân hóa:
   - Câu hỏi đào sâu dự án thực chiến trong CV.
   - Câu hỏi kiểm tra kỹ năng còn thiếu hoặc chưa rõ trong CV.
   - Câu hỏi tình huống kiến trúc (System Design / Bug Troubleshooting).
3. Ứng viên trả lời tương tác (văn bản hoặc âm thanh chuyển đổi speech-to-text).
4. LLM chấm điểm theo khung tiêu chí STAR và tạo báo cáo tổng hợp (Evaluation Dossier) gửi cho hội đồng tuyển dụng.
