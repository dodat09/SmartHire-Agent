"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import {
  Search,
  ChevronDown,
  ChevronUp,
  Copy,
  Check,
  BookOpen,
  MapPin,
  Sparkles,
  ArrowRight,
  HelpCircle,
  FileText,
  Lightbulb,
  AlertTriangle,
  X,
  MessageCircle
} from "lucide-react";

interface InterviewQuestion {
  id: number;
  question: string;
  category: string;
  purpose: string;
  tipStar: string;
  answerVi: string;
  answerEn: string;
  pitfalls: string;
}

const INTERVIEW_QUESTIONS: InterviewQuestion[] = [
  {
    id: 1,
    question: "Hãy giới thiệu về bản thân bạn?",
    category: "Câu hỏi khởi đầu",
    purpose: "Đánh giá khả năng giao tiếp, sự tự tin và cách ứng viên tóm tắt năng lực cốt lõi liên quan tới vị trí ứng tuyển trong 2 phút.",
    tipStar: "Áp dụng công thức Hiện tại - Quá khứ - Tương lai: Hiện tại bạn làm gì -> Quá khứ bạn có thành tích gì nổi bật -> Tương lai bạn mang lại giá trị gì cho công ty này.",
    answerVi: "Em chào Anh/Chị. Em là Nguyễn Văn An, tốt nghiệp ngành Công nghệ Thông tin tại Đại học Bách Khoa Hà Nội. Trong 2 năm qua, em làm việc tại FPT Software với vai trò Backend Developer, chuyên phát triển hệ thống microservices xử lý hơn 200,000 yêu cầu/ngày. Điểm mạnh của em là tư duy tối ưu hiệu năng và khả năng bắt nhịp nhanh với công nghệ mới. Em rất ấn tượng với định hướng chuyển đổi số của công ty và tin rằng kỹ năng của mình sẽ đóng góp trực tiếp vào mục tiêu của dự án sắp tới.",
    answerEn: "Good morning. My name is Nguyen Van An, a Software Engineer graduated from Hanoi University of Science and Technology. Over the past two years, I have worked as a Backend Developer at FPT Software, building microservices handling over 200k daily requests. I am enthusiastic about your product vision and eager to leverage my distributed system skills to drive technical growth here.",
    pitfalls: "Kể lể quá dài về tuổi thơ, gia đình hoặc đọc lại toàn bộ từng dòng trong CV."
  },
  {
    id: 2,
    question: "Sở thích của bạn là gì?",
    category: "Tính cách & Văn hóa",
    purpose: "Tìm hiểu sự cân bằng công việc - cuộc sống (Work-Life Balance) và các phẩm chất hỗ trợ gián tiếp cho công việc.",
    tipStar: "Chọn sở thích thể hiện tính kiên trì, rèn luyện tư duy hoặc tinh thần đồng đội (chạy bộ, đọc sách công nghệ, cờ vua, guitar...).",
    answerVi: "Ngoài giờ làm việc, em thường chạy bộ khoảng 5km mỗi sáng và đọc sách chuyên ngành về kiến trúc phần mềm. Chạy bộ giúp em duy trì thể lực và tính kỷ luật kiên trì khi giải quyết các bài toán khó; còn đọc sách giúp em liên tục cập nhật công nghệ và góc nhìn đa chiều.",
    answerEn: "In my free time, I enjoy long-distance running and reading tech architecture books. Running instills discipline and resilience, while reading keeps my knowledge updated with global tech trends.",
    pitfalls: "Trả lời chung chung như 'ngủ, lướt TikTok' hoặc sở thích gây tranh cãi."
  },
  {
    id: 3,
    question: "Mục tiêu nghề nghiệp của bạn là gì?",
    category: "Định hướng & Cam kết",
    purpose: "Kiểm tra xem ứng viên có kế hoạch phát triển bản thân rõ ràng không và liệu công ty có phải là nơi ứng viên gắn bó lâu dài hay chỉ là trạm dừng chân tạm bợ.",
    tipStar: "Chia rõ mục tiêu ngắn hạn (1-2 năm) và mục tiêu dài hạn (3-5 năm) gắn liền với sự phát triển của công ty.",
    answerVi: "Mục tiêu ngắn hạn trong 1-2 năm tới của em là làm chủ hoàn toàn hệ sinh thái công nghệ của phòng ban, tối ưu hóa quy trình release và đạt chỉ số KPI xuất sắc. Về dài hạn trong 3-5 năm, em hướng tới vai trò Tech Lead, dẫn dắt đội ngũ kỹ sư trẻ và đồng hành cùng công ty mở rộng thị trường khu vực.",
    answerEn: "In the short term (1-2 years), I aim to master the internal tech stack and deliver high-impact features. Long-term (3-5 years), I aspire to advance into a Tech Lead role, mentoring junior developers and driving core engineering innovations.",
    pitfalls: "Nói 'Em chưa biết nữa, tới đâu hay tới đó' hoặc 'Em muốn mở công ty riêng trong năm sau'."
  },
  {
    id: 4,
    question: "Điểm mạnh / Sở trường của bạn là gì?",
    category: "Năng lực chuyên môn",
    purpose: "Đánh giá sự tự nhận thức của ứng viên và xem điểm mạnh đó có giải quyết được bài toán hiện tại của doanh nghiệp hay không.",
    tipStar: "Nêu 1-2 điểm mạnh kèm số liệu chứng minh cụ thể, tránh tự khen suông.",
    answerVi: "Điểm mạnh lớn nhất của em là khả năng phân tích và tối ưu hóa hệ thống (Problem Solving). Tại dự án gần nhất, em đã chủ động tái cấu trúc các truy vấn database SQL chậm, giúp giảm thời gian phản hồi API từ 1.2s xuống 180ms, tiết kiệm 30% tài nguyên máy chủ.",
    answerEn: "My greatest strength is deep analytical thinking and performance optimization. In my previous role, I refactored key database queries, slashing API latency from 1.2s to 180ms and cutting infrastructure costs by 30%.",
    pitfalls: "Nêu quá nhiều điểm mạnh chung chung như 'chăm chỉ, hòa đồng, nhiệt tình' mà không có bằng chứng số liệu."
  },
  {
    id: 5,
    question: "Điểm yếu / Sở đoản của bạn là gì?",
    category: "Thành thật & Cầu tiến",
    purpose: "Xem ứng viên có trung thực, tự nhận thức được giới hạn của mình và có hành động cụ thể để khắc phục hay không.",
    tipStar: "Chọn điểm yếu thật nhưng không làm tổn hại trực tiếp đến năng lực cốt lõi của vị trí, và quan trọng nhất là nêu giải pháp đang thực hiện.",
    answerVi: "Trước đây em đôi khi cầu toàn quá mức, muốn mọi tính năng phải hoàn hảo 100% trước khi release nên dễ bị stress. Để khắc phục, em đã áp dụng phương pháp MVP (Sản phẩm khả dụng tối thiểu), chia nhỏ công việc và trao đổi liên tục với Product Manager để cân bằng giữa tiến độ và chất lượng.",
    answerEn: "Previously, my perfectionism sometimes slowed down delivery. To address this, I adopted the MVP mindset and time-boxing techniques, ensuring high-quality outcomes while strictly adhering to sprint deadlines.",
    pitfalls: "Nói 'Em không có điểm yếu nào' hoặc nói điểm yếu giả vờ như 'Điểm yếu của em là quá đam mê công việc'."
  },
  {
    id: 6,
    question: "Chia sẻ về kinh nghiệm làm việc của bạn?",
    category: "Kinh nghiệm thực tế",
    purpose: "Kiểm chứng năng lực thực tế, độ sâu chuyên môn và khả năng bàn giao công việc mà không cần đào tạo lại từ đầu.",
    tipStar: "Tập trung vào các dự án lớn nhất, vai trò của bạn, các thử thách kỹ thuật và kết quả đo lường được.",
    answerVi: "Em có hơn 2 năm kinh nghiệm lập trình Backend với Python và FastAPI. Em từng tham gia xây dựng cổng thanh toán trực tuyến kết nối 5 ngân hàng lớn, triển khai hạ tầng Docker trên AWS với độ sẵn sàng cao. Dự án đã hoàn thành đúng tiến độ và vận hành 99.9% uptime suốt 1 năm qua.",
    answerEn: "I have 2+ years of backend development experience with Python and FastAPI. I played a key role in building a multi-bank payment gateway on AWS Docker infrastructure, achieving 99.9% uptime over the past year.",
    pitfalls: "Liệt kê trách nhiệm hằng ngày một cách máy móc thay vì nhấn mạnh thành quả đạt được."
  },
  {
    id: 7,
    question: "Chia sẻ về một thành tích nổi bật trong công việc?",
    category: "Hiệu suất công việc",
    purpose: "Đánh giá khả năng tạo ra giá trị đột phá vượt trên kỳ vọng của ứng viên.",
    tipStar: "Áp dụng mô hình STAR: Bối cảnh -> Nhiệm vụ -> Hành động của bạn -> Con số tăng trưởng.",
    answerVi: "Thành tích đáng tự hào nhất của em là nhận giải thưởng 'Nhân viên xuất sắc Quý 3/2025'. Khi hệ thống gặp tắc nghẽn vào đợt Black Friday, em đã dẫn dắt nhóm trực chiến, áp dụng cơ chế Redis Caching và Message Queue, giúp hệ thống phục vụ 500,000 lượt truy cập mà không gặp bất kỳ sự cố gián đoạn nào.",
    answerEn: "My proudest achievement was winning 'Outstanding Employee Q3/2025'. During Black Friday traffic spikes, I led the emergency taskforce, implemented Redis caching and message queues, successfully serving 500k visitors without downtime.",
    pitfalls: "Kể công của cả tập thể thành công của riêng mình mà không giải thích phần đóng góp cụ thể."
  },
  {
    id: 8,
    question: "Hãy kể về một lần thất bại của bạn trong công việc và bạn đã rút ra bài học gì?",
    category: "Khả năng phục hồi (Resilience)",
    purpose: "Đo lường sự dũng cảm chịu trách nhiệm, khả năng tự soi xét và năng lực đứng dậy sau vấp ngã.",
    tipStar: "Kể một sai lầm có thật, thẳng thắn nhận trách nhiệm, mô tả cách khắc phục sự cố ngay lúc đó và quy trình bạn thiết lập để lỗi không lặp lại.",
    answerVi: "Năm đầu đi làm, em từng push một commit chưa test kỹ lên môi trường staging làm gián đoạn thử nghiệm của team trong 2 tiếng. Em đã chủ động xin lỗi toàn đội, rollback ngay lập tức và ở lại fix lỗi. Sau đó, em đã đề xuất thiết lập pipeline CI/CD tự động chạy unit test trước khi merge code. Kể từ đó, lỗi tương tự không bao giờ xảy ra.",
    answerEn: "Early in my career, an untested staging deployment caused a 2-hour delay. I immediately owned the mistake, rolled back the change, and set up an automated CI/CD unit testing gate. That error has never recurred since.",
    pitfalls: "Đổ lỗi cho đồng nghiệp, cấp trên hoặc khách hàng."
  },
  {
    id: 9,
    question: "Tại sao bạn lại nghỉ việc ở công ty cũ?",
    category: "Lý do chuyển việc",
    purpose: "Đánh giá thái độ của ứng viên đối với nơi làm việc cũ và lý do thật sự thúc đẩy việc tìm kiếm cơ hội mới.",
    tipStar: "Luôn giữ thái độ tích cực, biết ơn nơi cũ và tập trung vào mong muốn tìm kiếm thử thách quy mô lớn hơn.",
    answerVi: "Em rất biết ơn công ty cũ vì đã tạo môi trường tuyệt vời cho em tích lũy nền tảng vững chắc trong 2 năm qua. Tuy nhiên, hiện tại em mong muốn được thử sức với các bài toán phân tán quy mô lớn hơn và sản phẩm phục vụ hàng triệu người dùng như tại quý công ty.",
    answerEn: "I am deeply grateful for the foundational experience at my former company. At this stage of my career, I am seeking larger-scale distributed system challenges, which aligns perfectly with your engineering ambitions.",
    pitfalls: "Nói xấu sếp cũ, chê bai đồng nghiệp hoặc phàn nàn về lương thưởng."
  },
  {
    id: 10,
    question: "Bạn xử lý ra sao nếu nhận được phản hồi tiêu cực từ cấp trên hoặc khách hàng?",
    category: "Trí tuệ cảm xúc (EQ)",
    purpose: "Kiểm tra mức độ tiếp thu phản hồi, kiểm soát cảm xúc và tinh thần hợp tác chuyên nghiệp.",
    tipStar: "Lắng nghe không ngắt lời -> Tách biệt cảm xúc cá nhân khỏi công việc -> Xác nhận lại nguyên nhân -> Đưa ra giải pháp khắc phục có mốc thời gian.",
    answerVi: "Khi nhận phản hồi tiêu cực, việc đầu tiên của em là giữ bình tĩnh và lắng nghe trọn vẹn để hiểu chính xác vấn đề từ góc nhìn của họ. Em không tranh cãi mà sẽ ghi nhận, xin lỗi nếu có sai sót và cùng đưa ra kế hoạch khắc phục trong 24 giờ kèm báo cáo tiến độ minh bạch.",
    answerEn: "I view feedback as a growth opportunity. I actively listen without being defensive, clarify the root cause, and present a corrective action plan within 24 hours.",
    pitfalls: "Bày tỏ thái độ bực bội, cãi lại hoặc tỏ ra bất cần."
  },
  {
    id: 11,
    question: "Bạn xử lý thế nào khi được giao nhiệm vụ không nằm trong chuyên môn?",
    category: "Khả năng thích ứng",
    purpose: "Xem ứng viên có tinh thần 'Can-do', chủ động học hỏi và sẵn sàng bước ra khỏi vùng an toàn hay không.",
    tipStar: "Đón nhận tích cực -> Nghiên cứu tài liệu -> Hỏi xin lời khuyên từ mentor/tiền bối -> Chia nhỏ từng bước thực hiện.",
    answerVi: "Em coi đó là cơ hội mở rộng năng lực. Em sẽ dành thời gian nghiên cứu tài liệu chính thống, tham khảo ý kiến của các anh chị có chuyên môn trong công ty, lên kế hoạch từng bước và chủ động báo cáo với cấp trên để nhận định hướng kịp thời.",
    answerEn: "I embrace new tasks as learning opportunities. I research the subject thoroughly, seek guidance from senior peers, and outline an incremental execution plan.",
    pitfalls: "Từ chối thẳng thừng 'Việc này không nằm trong JD của em'."
  },
  {
    id: 12,
    question: "Kỹ năng nổi bật nhất của bạn là gì?",
    category: "Thế mạnh cạnh tranh",
    purpose: "Xác định vũ khí sắc bén nhất giúp ứng viên nổi trội hơn hàng chục hồ sơ khác.",
    tipStar: "Chọn kỹ năng có liên quan mật thiết nhất tới mục tiêu cốt lõi của công việc ứng tuyển.",
    answerVi: "Đó là kỹ năng tự học và giải quyết vấn đề dưới áp lực cao (Fast-learning & Problem Solving). Khi đối mặt với công nghệ mới, em thường chỉ mất 3-5 ngày để đọc hiểu tài liệu và xây dựng prototype chạy thử nghiệm thành công.",
    answerEn: "My core differentiator is rapid learning and autonomous problem-solving under pressure, allowing me to master new frameworks and deliver working prototypes in days.",
    pitfalls: "Kể những kỹ năng không liên quan tới công việc ứng tuyển."
  },
  {
    id: 13,
    question: "Kỹ năng nào bạn muốn phát triển thêm trong tương lai?",
    category: "Học tập suốt đời",
    purpose: "Xem ứng viên có tinh thần cầu thị và bắt kịp xu hướng phát triển của ngành hay không.",
    tipStar: "Nêu một kỹ năng cấp tiến (như Trí tuệ nhân tạo GenAI, Quản trị dự án Agile, Kiến trúc đám mây) và kế hoạch học cụ thể.",
    answerVi: "Em đang muốn nâng cao kiến thức về AI Engineering và LLMOps để có thể tích hợp các mô hình trí tuệ nhân tạo vào sản phẩm thực tế nhằm tối ưu hóa trải nghiệm người dùng.",
    answerEn: "I am actively expanding my expertise in AI engineering and LLMOps to integrate intelligent automation into scalable business products.",
    pitfalls: "Nói những kỹ năng bắt buộc phải có cho vị trí hiện tại mà bạn lại chưa biết."
  },
  {
    id: 14,
    question: "Bạn thành thạo những phần mềm / công cụ hỗ trợ công việc nào?",
    category: "Công cụ làm việc",
    purpose: "Kiểm tra mức độ thành thạo các công cụ tiêu chuẩn ngành.",
    tipStar: "Phân loại theo nhóm: Quản trị dự án (Jira, Trello, Notion), Giao tiếp (Slack, Teams), Chuyên môn (Git, Docker, Postman, Figma...).",
    answerVi: "Em sử dụng thành thạo Git/GitHub cho quản lý mã nguồn, Postman & Swagger cho thiết kế API, Docker cho môi trường đóng gói, và Jira/Notion cho quản trị tiến độ công việc theo mô hình Scrum.",
    answerEn: "I am proficient in Git/GitHub, Postman, Docker, CI/CD pipelines, and project tracking tools like Jira and Notion within Agile sprints.",
    pitfalls: "Chỉ kể tên mà không nói được bạn dùng nó vào khâu nào trong quy trình làm việc."
  },
  {
    id: 15,
    question: "Bạn có sử dụng AI trong công việc không? Cách bạn ứng dụng AI như thế nào?",
    category: "Xu hướng AI 2026",
    purpose: "Đánh giá mức độ nhạy bén với công nghệ mới và năng suất làm việc vượt trội của ứng viên trong kỷ nguyên AI.",
    tipStar: "Chứng minh bạn dùng AI như một trợ lý đắc lực để tăng tốc (viết test case, rà soát mã nguồn, tổng hợp tài liệu), nhưng vẫn giữ tư duy phản biện độc lập.",
    answerVi: "Dạ có, em xem AI là trợ lý đắc lực. Em thường sử dụng Claude và ChatGPT để rà soát lỗi code (code review), sinh các bộ dữ liệu test biên (edge cases) và phác thảo tài liệu kỹ thuật. Nhờ vậy, năng suất của em tăng ít nhất 30-40% mà vẫn đảm bảo độ chính xác nhờ kiểm tra kỹ lưỡng.",
    answerEn: "Yes, I leverage AI agents daily for drafting boilerplate code, generating rigorous unit tests, and technical documentation, boosting my overall output by over 30% while maintaining strict quality verification.",
    pitfalls: "Nói 'Em phụ thuộc 100% vào AI' hoặc ngược lại nói 'Em không bao giờ đụng đến AI'."
  },
  {
    id: 16,
    question: "Bạn sắp xếp công việc như thế nào khi có nhiều deadline cùng lúc?",
    category: "Quản lý thời gian",
    purpose: "Đo lường năng lực ưu tiên hóa (Prioritization) và khả năng giữ bình tĩnh trước áp lực.",
    tipStar: "Nêu ma trận Eisenhower (Khẩn cấp vs Quan trọng) và cách chủ động giao tiếp với các bên liên quan.",
    answerVi: "Em áp dụng ma trận Eisenhower để chia việc thành 4 nhóm. Với những việc vừa khẩn vừa quan trọng, em sẽ tập trung xử lý trước. Nếu thấy nguy cơ trễ hạn, em sẽ chủ động thông báo cho quản lý trước ít nhất 1 ngày kèm phương án đề xuất điều chỉnh.",
    answerEn: "I prioritize tasks using the Eisenhower Matrix. When competing deadlines arise, I communicate proactively with stakeholders early on to realign expectations and maintain quality.",
    pitfalls: "Cố ôm đồm tất cả trong im lặng rồi trễ hẹn deadline hàng loạt."
  },
  {
    id: 17,
    question: "Bạn xử lý như thế nào khi bị burnout (kiệt sức)?",
    category: "Sức khỏe tinh thần",
    purpose: "Đánh giá khả năng tự chăm sóc bản thân và duy trì phong độ làm việc bền vững.",
    tipStar: "Chia sẻ thói quen rèn luyện thể chất, ngắt kết nối hợp lý sau giờ làm và tái tạo năng lượng.",
    answerVi: "Khi nhận thấy dấu hiệu kiệt sức, em sẽ dành 1-2 ngày cuối tuần ngắt kết nối với thiết bị điện tử, đi dã ngoại hoặc chơi thể thao cùng bạn bè. Ngoài ra em luôn ngủ đủ giấc để bắt đầu tuần mới với tinh thần minh mẫn nhất.",
    answerEn: "I manage burnout through structured recovery: outdoor sports, quality sleep, and temporary digital detox during weekends to return refreshed and sharp.",
    pitfalls: "Nói 'Em chưa bao giờ biết mệt mỏi là gì'."
  },
  {
    id: 18,
    question: "Bạn thích làm việc độc lập hay làm việc theo nhóm?",
    category: "Phong cách làm việc",
    purpose: "Xem ứng viên có thể tự chủ nghiên cứu độc lập nhưng đồng thời vẫn phối hợp ăn ý với tập thể hay không.",
    tipStar: "Khẳng định linh hoạt: Độc lập khi cần nghiên cứu sâu, và theo nhóm khi cần sức mạnh tổng hòa để đạt mục tiêu chung.",
    answerVi: "Em linh hoạt cả hai. Với những bài toán cần nghiên cứu chuyên sâu, em có thể tập trung độc lập để tìm ra giải pháp tối ưu. Nhưng khi bước vào giai đoạn tích hợp sản phẩm, em rất thích làm việc nhóm để cùng đồng nghiệp đóng góp ý kiến đa chiều.",
    answerEn: "I thrive in both modes: self-directed deep focus for complex technical problems, and collaborative synergy for cross-functional product launches.",
    pitfalls: "Trả lời cực đoan 'Em chỉ thích làm một mình, làm nhóm phiền lắm'."
  },
  {
    id: 19,
    question: "Bạn sẽ làm gì khi gặp xung đột ý kiến với các thành viên trong nhóm?",
    category: "Giải quyết xung đột",
    purpose: "Kiểm tra kỹ năng đối thoại, tinh thần vì mục tiêu chung và văn hóa tranh luận lành mạnh.",
    tipStar: "Lấy dữ liệu làm bằng chứng (Data-driven) -> Tôn trọng góc nhìn đối phương -> Nhờ người có thẩm quyền phân xử nếu cần.",
    answerVi: "Em luôn phân biệt rõ xung đột về công việc khác với xung đột cá nhân. Em sẽ đề xuất ngồi lại cùng nhau, đối chiếu với mục tiêu chung của dự án và phân tích bằng số liệu (A/B testing hoặc benchmark) thay vì cảm tính. Quyết định cuối cùng sẽ luôn vì lợi ích của sản phẩm.",
    answerEn: "I focus on issues, not personalities. I propose reviewing user data or benchmark tests objectively. When we align on what best serves the product, alignment naturally follows.",
    pitfalls: "Giữ thái độ hiếu thắng hoặc giận dỗi im lặng."
  },
  {
    id: 20,
    question: "Nếu cấp trên của bạn làm sai, bạn sẽ góp ý trực tiếp hay bỏ qua?",
    category: "Dũng khí & Tinh tế",
    purpose: "Đo lường sự thẳng thắn nhưng khéo léo trong văn hóa doanh nghiệp.",
    tipStar: "Góp ý riêng tư (1-on-1), dùng câu hỏi gợi mở kèm bằng chứng cụ thể thay vì chỉ trích trước tập thể.",
    answerVi: "Em sẽ không bỏ qua vì điều đó có thể ảnh hưởng đến kết quả của cả đội. Tuy nhiên em sẽ chọn thời điểm thích hợp trao đổi riêng 1-on-1 với quản lý, trình bày vấn đề dưới dạng câu hỏi kèm số liệu tham khảo để cùng sếp tìm ra giải pháp tối ưu nhất.",
    answerEn: "I would never ignore an issue that impacts the team. I would request a private 1-on-1 session and present my observations respectfully backed by data.",
    pitfalls: "Lên tiếng chỉ trích cấp trên công khai trong cuộc họp chung."
  },
  {
    id: 21,
    question: "Theo bạn, yếu tố quan trọng nhất để thành công trong vị trí này là gì?",
    category: "Thấu hiểu công việc",
    purpose: "Kiểm tra xem ứng viên có nắm rõ bản chất và thước đo thành công của công việc hay không.",
    tipStar: "Kết hợp giữa chuyên môn vững vàng, khả năng giao tiếp rõ ràng và định hướng tạo ra giá trị kinh doanh cho khách hàng.",
    answerVi: "Theo em, yếu tố cốt lõi là 'Customer-centric mindset' kết hợp với kỷ luật công nghệ. Không chỉ viết code chạy được, mà giải pháp kỹ thuật đó phải giải quyết được bài toán kinh doanh và đem lại sự tiện lợi, an tâm cho người dùng cuối.",
    answerEn: "The decisive factor is customer-centric engineering: ensuring high technical quality directly delivers measurable business impact.",
    pitfalls: "Trả lời chung chung như 'chăm chỉ làm theo lời sếp'."
  },
  {
    id: 22,
    question: "Bạn biết gì về công ty chúng tôi?",
    category: "Mức độ quan tâm",
    purpose: "Kiểm tra xem ứng viên có nghiêm túc tìm hiểu về doanh nghiệp trước buổi phỏng vấn hay nộp hồ sơ đại trà.",
    tipStar: "Nêu rõ sản phẩm chủ lực, tệp khách hàng, giá trị cốt lõi và các thành tựu gần đây của công ty.",
    answerVi: "Em được biết công ty là một trong những đơn vị tiên phong trong lĩnh vực giải pháp HR-Tech tại Việt Nam với hơn 5 triệu người dùng và 40,000 doanh nghiệp tin cậy. Em rất ấn tượng với việc công ty vừa ứng dụng AI vào tính năng sàng lọc hồ sơ tự động giúp tiết kiệm 70% thời gian tuyển dụng.",
    answerEn: "Your company is a leading HR-Tech innovator in Vietnam serving millions of candidates. I am particularly impressed by your recent AI-powered candidate screening platform.",
    pitfalls: "Trả lời ấp úng 'Em thấy tin tuyển dụng trên mạng nên nộp thử'."
  },
  {
    id: 23,
    question: "Tại sao bạn lại chọn ngành nghề này?",
    category: "Đam mê & Động lực nội tại",
    purpose: "Xem ứng viên có thực sự yêu thích nghề nghiệp để vượt qua những giai đoạn khó khăn hay chỉ làm vì tiền.",
    tipStar: "Kể một câu chuyện truyền cảm hứng hoặc khoảnh khắc đầu tiên bạn tìm thấy niềm vui trong công việc.",
    answerVi: "Em đam mê lập trình từ ngày đầu viết được chương trình giải phương trình bậc hai trên máy tính. Cảm giác biến những dòng code trừu tượng thành một sản phẩm thực tế giúp ích cho hàng ngàn người mang lại cho em niềm hạnh phúc vô giá.",
    answerEn: "I chose engineering because of the sheer thrill of building tangible tools that solve real-world problems for thousands of people.",
    pitfalls: "Nói 'Vì em nghe bảo ngành này lương cao'."
  },
  {
    id: 24,
    question: "Tại sao chúng tôi nên tuyển bạn thay vì các ứng viên khác?",
    category: "Chốt hạ & Thuyết phục",
    purpose: "Cơ hội vàng để ứng viên tổng hợp toàn bộ giá trị khác biệt của mình.",
    tipStar: "Công thức 3 yếu tố: Kỹ năng chuyên môn khớp 100% + Thái độ kỷ luật cầu tiến + Sự đồng điệu về văn hóa doanh nghiệp.",
    answerVi: "Công ty nên tuyển em vì 3 lý do: Thứ nhất, kinh nghiệm 2 năm với Python của em khớp chính xác với yêu cầu dự án. Thứ hai, em có tinh thần trách nhiệm cao, luôn theo đuổi công việc đến cùng. Và thứ ba, em có sự đồng cảm sâu sắc với văn hóa đổi mới sáng tạo của công ty.",
    answerEn: "You should hire me because my skills match your immediate technical needs, I bring an outcome-driven mindset, and I share your company's dedication to engineering excellence.",
    pitfalls: "Tự cao hạ thấp các ứng viên khác."
  },
  {
    id: 25,
    question: "Mức lương ở công ty cũ của bạn là bao nhiêu?",
    category: "Lương thưởng (Comp & Ben)",
    purpose: "Tìm hiểu mặt bằng thu nhập và ngân sách phù hợp của doanh nghiệp.",
    tipStar: "Có thể chia sẻ mức thu nhập trung bình (gồm lương cứng + thưởng) hoặc tập trung vào kỳ vọng đóng góp tại môi trường mới.",
    answerVi: "Tại công ty cũ, tổng thu nhập của em khoảng 18 - 20 triệu/tháng tùy vào hiệu quả dự án. Tuy nhiên, khi ứng tuyển vị trí này, em quan tâm nhiều hơn đến phạm vi công việc, cơ hội học hỏi và đóng góp giá trị cho dự án mới.",
    answerEn: "My total package at my previous company was around 18-20 million VND. For this new chapter, my priority is the scope of impact and the value I can create here.",
    pitfalls: "Nói dối con số quá xa thực tế hoặc từ chối trả lời thô lỗ."
  },
  {
    id: 26,
    question: "Bạn mong muốn mức lương bao nhiêu?",
    category: "Đàm phán lương",
    purpose: "Đo lường sự tự tin vào giá trị bản thân và khả năng đàm phán win-win.",
    tipStar: "Đưa ra một khoảng lương (range) dựa trên khảo sát thị trường thay vì một con số cố định.",
    answerVi: "Dựa trên khảo sát thị trường cho vị trí Kỹ sư Backend 2 năm kinh nghiệm và những giá trị em có thể mang lại ngay cho dự án, em kỳ vọng mức thu nhập từ 22 - 25 triệu đồng Gross/tháng. Em sẵn sàng thảo luận thêm dựa trên các chế độ đãi ngộ khác của công ty.",
    answerEn: "Based on market benchmarks and my verified capabilities, I anticipate a package between 22-25 million VND Gross, and I am flexible based on performance bonuses.",
    pitfalls: "Nói 'Tùy công ty trả sao cũng được'."
  },
  {
    id: 27,
    question: "Bạn kỳ vọng gì về cấp trên và môi trường làm việc mới?",
    category: "Kỳ vọng quản lý",
    purpose: "Xem phong cách làm việc của ứng viên có phù hợp với người sếp trực tiếp hay không.",
    tipStar: "Kỳ vọng về sự minh bạch, trao quyền (empowerment) và phản hồi xây dựng.",
    answerVi: "Em mong muốn được làm việc với một người lãnh đạo có tầm nhìn, thẳng thắn phản hồi và sẵn sàng trao quyền để cấp dưới phát huy sáng tạo. Về môi trường, em thích văn hóa hợp tác minh bạch, lấy hiệu quả công việc làm thước đo cao nhất.",
    answerEn: "I look forward to working with an inspiring leader who offers transparent feedback and empowers the team, in an open, performance-driven culture.",
    pitfalls: "Yêu cầu sếp không được kiểm tra deadline."
  },
  {
    id: 28,
    question: "Bạn có câu hỏi nào dành cho chúng tôi không?",
    category: "Câu hỏi kết thúc (Q&A)",
    purpose: "Đánh giá mức độ chủ động và khao khát thật sự của ứng viên đối với công việc.",
    tipStar: "Luôn luôn hỏi ít nhất 2 câu hỏi thông minh về mục tiêu 6 tháng tới hoặc văn hóa đội ngũ.",
    answerVi: "Dạ em có 2 câu hỏi: Thứ nhất, trong 3 tháng thử việc đầu tiên, thước đo thành công quan trọng nhất đối với vị trí này là gì ạ? Thứ hai, thử thách kỹ thuật lớn nhất mà đội ngũ đang giải quyết hiện tại là gì?",
    answerEn: "Yes! What are the primary KPIs for this role during the first 90 days? And what is the biggest technical challenge currently facing your engineering team?",
    pitfalls: "Nói 'Dạ em không có câu hỏi nào' hoặc chỉ hỏi về giờ nghỉ trưa."
  }
];

const POPULAR_ROLES = [
  "Nhân viên kế toán",
  "Frontend Developer",
  "Nhân viên Hành chính nhân sự",
  "Tester",
  "Nhân viên kinh doanh",
  "Chuyên viên marketing",
  "Tư vấn tuyển sinh/Khóa học"
];

const CAREER_JOBS = [
  {
    id: 1,
    title: "Kế Toán Tổng Hợp (E-commerce) - 1 Năm K/N - Thu Nhập Đến 25 Triệu - Đi Làm...",
    company: "CÔNG TY TNHH THƯƠNG MẠI TOILET",
    salary: "20 - 25 triệu",
    location: "Hồ Chí Minh (mới)",
    logo: "🏢"
  },
  {
    id: 2,
    title: "Nhân Viên Kinh Doanh Tại Văn Phòng - Làm Việc Tại Quận 12 - Thu Nhập Cao Từ...",
    company: "Công ty TNHH Vietnam Concentrix Services",
    salary: "Từ 16 triệu",
    location: "Hồ Chí Minh (mới)",
    logo: "💼"
  },
  {
    id: 3,
    title: "Nhân Viên Tư Vấn Bán Hàng Tại Cửa Hàng Sân Bay (Tiếng Anh/ Tiếng Trung Hoặc...",
    company: "CÔNG TY CỔ PHẦN MIỄN THUẾ VIỆT NAM",
    salary: "12 - 20 triệu",
    location: "Hà Nội",
    logo: "✈️"
  },
  {
    id: 4,
    title: "Frontend React & Next.js Developer (Junior/Middle) - Lương Thưởng Cạnh Tranh",
    company: "SmartHire Vietnam Technology Hub",
    salary: "18 - 30 triệu",
    location: "Hà Nội (Cầu Giấy)",
    logo: "💻"
  }
];

export default function InterviewQuestionsPage() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [isTocOpen, setIsTocOpen] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [languageTab, setLanguageTab] = useState<Record<number, "vi" | "en">>({});
  const [showUnsavedCvWidget, setShowUnsavedCvWidget] = useState(true);

  // Filter questions
  const filteredQuestions = INTERVIEW_QUESTIONS.filter((item) => {
    const matchSearch =
      item.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.answerVi.toLowerCase().includes(searchTerm.toLowerCase());
    return matchSearch;
  });

  const handleCopy = (text: string, id: number) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const scrollToQuestion = (id: number) => {
    const el = document.getElementById(`question-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans select-text">
      <Navbar />

      {/* 1. TOP GREEN HERO BANNER (TopCV Exact Image 1) */}
      <section className="bg-gradient-to-r from-emerald-600 to-[#009643] text-white pt-8 pb-14 px-4 sm:px-6 lg:px-8 relative overflow-hidden shadow-md">
        <div className="max-w-7xl mx-auto">
          {/* Breadcrumbs */}
          <nav className="text-xs text-emerald-100 flex items-center gap-2 mb-6">
            <Link href="/" className="hover:underline hover:text-white">
              Trang chủ
            </Link>
            <span>&gt;</span>
            <span className="text-white font-semibold">Bộ câu hỏi phỏng vấn</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Left Header & Search Box */}
            <div className="lg:col-span-8 space-y-4">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white drop-shadow-xs">
                Bộ câu hỏi phỏng vấn xin việc
              </h1>

              {/* Search Bar */}
              <div className="bg-white rounded-2xl p-1.5 shadow-xl flex items-center gap-2 max-w-2xl border border-emerald-400/40">
                <div className="flex items-center gap-2.5 pl-3 flex-1 text-slate-400">
                  <Search className="w-5 h-5 text-emerald-600 shrink-0" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm theo vị trí, việc làm, từ khóa phỏng vấn..."
                    className="w-full text-slate-800 text-xs sm:text-sm font-medium focus:outline-hidden bg-transparent placeholder-slate-400"
                  />
                </div>
                <button
                  onClick={() => {}}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md transition-all cursor-pointer shrink-0"
                >
                  Tra cứu
                </button>
              </div>

              {/* Popular Roles Chips */}
              <div className="flex items-center gap-2 flex-wrap pt-2">
                <span className="text-xs font-semibold text-emerald-100 shrink-0">Vị trí phổ biến:</span>
                {POPULAR_ROLES.map((role) => (
                  <button
                    key={role}
                    onClick={() => {
                      setSelectedRole(role === selectedRole ? null : role);
                      setSearchTerm(role === selectedRole ? "" : role);
                    }}
                    className={`text-xs px-3 py-1 rounded-full border transition-all cursor-pointer ${
                      selectedRole === role
                        ? "bg-white text-emerald-800 font-bold border-white shadow-xs"
                        : "bg-emerald-700/60 hover:bg-emerald-700 text-emerald-50 border-emerald-400/40"
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Hero Illustration (Interview Meeting) */}
            <div className="hidden lg:flex lg:col-span-4 justify-center items-center">
              <div className="relative w-64 h-48 bg-emerald-700/40 rounded-3xl p-4 border border-emerald-400/30 flex flex-col justify-between shadow-2xl backdrop-blur-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white">
                      <HelpCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white">TopCV Interview AI</div>
                      <div className="text-[10px] text-emerald-200">28+ Câu hỏi chuẩn HR</div>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black">
                    PRO
                  </span>
                </div>

                <div className="bg-white/10 rounded-xl p-3 border border-white/10 text-xs text-emerald-50 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-white">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    Mô hình STAR chuẩn quốc tế
                  </div>
                  <p className="text-[11px] text-emerald-100 leading-relaxed">
                    Bí quyết chinh phục mọi nhà tuyển dụng & đàm phán mức lương xứng đáng.
                  </p>
                </div>

                <div className="flex items-center justify-between text-[11px] text-emerald-200 pt-1">
                  <span>Song ngữ Anh - Việt</span>
                  <span className="flex items-center gap-1 text-white font-bold">
                    Khám phá <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. MAIN TWO-COLUMN WORKSPACE */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative">
          {/* FLOATING SOCIAL SHARE BAR (Left Edge) */}
          <div className="hidden xl:flex fixed left-6 top-1/2 -translate-y-1/2 flex-col gap-2.5 z-30 bg-white p-2 rounded-2xl shadow-xl border border-slate-200 text-slate-500">
            <button
              onClick={() => handleCopy(window.location.href, 9999)}
              className="p-2.5 rounded-xl hover:bg-slate-100 hover:text-emerald-600 transition-colors"
              title="Sao chép liên kết"
            >
              {copiedId === 9999 ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
            </button>
            <button
              onClick={() => window.open("https://www.facebook.com/sharer/sharer.php?u=" + encodeURIComponent(window.location.href), "_blank")}
              className="p-2.5 rounded-xl hover:bg-slate-100 hover:text-blue-600 transition-colors"
              title="Chia sẻ lên Facebook"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
              </svg>
            </button>
            <button
              onClick={() => window.open("https://www.linkedin.com/sharing/share-offsite/?url=" + encodeURIComponent(window.location.href), "_blank")}
              className="p-2.5 rounded-xl hover:bg-slate-100 hover:text-blue-700 transition-colors"
              title="Chia sẻ lên LinkedIn"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
              </svg>
            </button>
            <button
              onClick={() => window.open("https://twitter.com/intent/tweet?url=" + encodeURIComponent(window.location.href), "_blank")}
              className="p-2.5 rounded-xl hover:bg-slate-100 hover:text-slate-900 transition-colors"
              title="Chia sẻ lên X / Twitter"
            >
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
              </svg>
            </button>
          </div>

          {/* LEFT COLUMN: TABLE OF CONTENTS & QUESTIONS (Col 8) */}
          <main className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xs space-y-6">
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Các câu hỏi phỏng vấn thường gặp và cách trả lời ấn tượng
              </h2>

              {/* TABLE OF CONTENTS (Mục lục TopCV exact) */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5">
                <button
                  onClick={() => setIsTocOpen(!isTocOpen)}
                  className="w-full flex items-center justify-between text-xs font-bold text-slate-800 uppercase tracking-wider cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-emerald-600" />
                    <span>Mục lục ({filteredQuestions.length} câu hỏi)</span>
                  </span>
                  {isTocOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>

                {isTocOpen && (
                  <div className="mt-4 pt-4 border-t border-slate-200 max-h-72 overflow-y-auto space-y-2 pr-2 text-xs">
                    {filteredQuestions.map((q) => (
                      <div
                        key={q.id}
                        onClick={() => scrollToQuestion(q.id)}
                        className="text-slate-600 hover:text-emerald-600 hover:font-semibold cursor-pointer transition-colors flex items-start gap-2 py-0.5"
                      >
                        <span className="text-emerald-600 font-bold">{q.id}.</span>
                        <span>{q.question}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* LIST OF QUESTION CARDS */}
              <div className="space-y-8 pt-4">
                {filteredQuestions.map((item) => {
                  const currentLang = languageTab[item.id] || "vi";

                  return (
                    <article
                      key={item.id}
                      id={`question-${item.id}`}
                      className="border border-slate-200 rounded-3xl p-6 hover:shadow-lg transition-all duration-200 bg-white space-y-5"
                    >
                      {/* Question Header */}
                      <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-100">
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full uppercase">
                            {item.category}
                          </span>
                          <h3 className="text-base sm:text-lg font-black text-slate-900 leading-snug">
                            {item.id}. {item.question}
                          </h3>
                        </div>

                        {/* Quick Action: Copy Question */}
                        <button
                          onClick={() => handleCopy(item.question, item.id)}
                          className="p-2 rounded-xl text-slate-400 hover:text-emerald-600 hover:bg-slate-100 transition-colors shrink-0"
                          title="Sao chép câu hỏi"
                        >
                          {copiedId === item.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>

                      {/* 1. Mục đích của nhà tuyển dụng */}
                      <div className="p-3.5 bg-blue-50/70 border border-blue-100 rounded-2xl text-xs space-y-1">
                        <div className="font-bold text-blue-900 flex items-center gap-1.5">
                          <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span>Mục đích của nhà tuyển dụng:</span>
                        </div>
                        <p className="text-blue-800 leading-relaxed pl-5">{item.purpose}</p>
                      </div>

                      {/* 2. Gợi ý trả lời theo mô hình STAR */}
                      <div className="p-3.5 bg-amber-50/70 border border-amber-100 rounded-2xl text-xs space-y-1">
                        <div className="font-bold text-amber-900 flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Chiến lược trả lời ghi điểm (Mô hình STAR):</span>
                        </div>
                        <p className="text-amber-800 leading-relaxed pl-5">{item.tipStar}</p>
                      </div>

                      {/* 3. Câu trả lời mẫu (Song ngữ Việt - Anh) */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Câu trả lời mẫu xuất sắc:</span>
                          </span>

                          {/* Language Switch Tab */}
                          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs">
                            <button
                              onClick={() => setLanguageTab({ ...languageTab, [item.id]: "vi" })}
                              className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                                currentLang === "vi"
                                  ? "bg-white text-emerald-700 shadow-2xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              Tiếng Việt
                            </button>
                            <button
                              onClick={() => setLanguageTab({ ...languageTab, [item.id]: "en" })}
                              className={`px-2 py-0.5 rounded-md font-bold transition-all ${
                                currentLang === "en"
                                  ? "bg-white text-emerald-700 shadow-2xs"
                                  : "text-slate-500 hover:text-slate-800"
                              }`}
                            >
                              Tiếng Anh
                            </button>
                          </div>
                        </div>

                        <div className="p-4 bg-emerald-50/40 border border-emerald-100 rounded-2xl text-xs sm:text-sm text-slate-800 leading-relaxed relative group/answer">
                          <p className="whitespace-pre-line italic font-sans">
                            &quot;{currentLang === "vi" ? item.answerVi : item.answerEn}&quot;
                          </p>

                          <button
                            onClick={() =>
                              handleCopy(currentLang === "vi" ? item.answerVi : item.answerEn, item.id + 1000)
                            }
                            className="absolute bottom-2.5 right-2.5 p-1.5 rounded-lg bg-white/80 hover:bg-white text-slate-400 hover:text-emerald-700 shadow-xs transition-colors flex items-center gap-1 text-[11px] font-semibold"
                          >
                            {copiedId === item.id + 1000 ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>Sao chép mẫu</span>
                          </button>
                        </div>
                      </div>

                      {/* 4. Những điều tối kỵ cần tránh */}
                      <div className="p-3 bg-rose-50/70 border border-rose-100 rounded-2xl text-xs space-y-1">
                        <div className="font-bold text-rose-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                          <span>Lỗi tối kỵ cần tránh:</span>
                        </div>
                        <p className="text-rose-800 leading-relaxed pl-5">{item.pitfalls}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </main>

          {/* RIGHT COLUMN: SIDEBAR WIDGETS (Col 4) */}
          <aside className="lg:col-span-4 space-y-6">
            {/* BOX 1: HÀNH TRANG TÌM VIỆC (Exact as Image 1) */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <h3 className="font-black text-sm text-slate-900 uppercase tracking-wider pb-3 border-b border-slate-100">
                Hành trang tìm việc
              </h3>
              <div className="space-y-2 text-xs font-semibold">
                {[
                  { title: "Mẫu email xác nhận phỏng vấn", href: "/cv-builder/guide" },
                  { title: "Thư cảm ơn sau phỏng vấn", href: "/cv-builder/guide" },
                  { title: "Câu hỏi phỏng vấn thực tập sinh - sinh viên", href: "#question-1" },
                  { title: "Kỹ năng phỏng vấn online qua Zoom / Teams", href: "/cv-builder/guide" },
                  { title: "Câu hỏi phỏng vấn tiếng Trung", href: "#" },
                  { title: "Câu hỏi phỏng vấn tiếng Nhật", href: "#" },
                  { title: "Câu hỏi phỏng vấn tiếng Hàn thường gặp", href: "#" },
                  { title: "Câu hỏi phỏng vấn tiếng Anh kinh điển", href: "#" }
                ].map((link, idx) => (
                  <Link
                    key={idx}
                    href={link.href}
                    className="block p-2.5 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-emerald-50/70 transition-colors"
                  >
                    • {link.title}
                  </Link>
                ))}
              </div>
            </div>

            {/* BOX 2: CƠ HỘI NGHỀ NGHIỆP (Exact as Image 1) */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-black text-sm text-slate-900 uppercase tracking-wider">
                  Cơ hội nghề nghiệp
                </h3>
                <Link href="/jobs" className="text-xs text-emerald-600 font-bold hover:underline">
                  Xem tất cả
                </Link>
              </div>

              <div className="space-y-3">
                {CAREER_JOBS.map((job) => (
                  <div
                    key={job.id}
                    className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/50 hover:bg-emerald-50/40 hover:border-emerald-200 transition-all space-y-2 group"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-base shrink-0 shadow-2xs">
                        {job.logo}
                      </div>
                      <div className="flex-1 min-w-0">
                        <Link
                          href="/jobs"
                          className="font-bold text-xs text-slate-800 group-hover:text-emerald-700 line-clamp-2 leading-snug"
                        >
                          {job.title}
                        </Link>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{job.company}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded-md">
                        {job.salary}
                      </span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        {job.location}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* PROMOTIONAL TOPCV BANNER */}
            <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-6 text-white shadow-xl space-y-4">
              <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider">
                Trợ lý AI TopCV
              </span>
              <h4 className="font-extrabold text-base leading-snug">
                Luyện phỏng vấn 1-kèm-1 với Trí tuệ Nhân tạo SmartHire
              </h4>
              <p className="text-xs text-emerald-100 leading-relaxed">
                Nhận phản hồi trực tiếp về ngữ điệu, cấu trúc câu trả lời STAR và điểm mạnh cốt lõi chỉ sau 5 phút.
              </p>
              <Link
                href="/cv-builder/demo"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-800 text-xs font-bold hover:bg-emerald-50 transition-colors shadow-sm"
              >
                <span>Tạo CV & Thực hành ngay</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </aside>
        </div>
      </div>

      {/* 3. FLOATING BOTTOM-LEFT "BẠN CÓ CV CHƯA LƯU" WIDGET (Image 1 Exact) */}
      {showUnsavedCvWidget && (
        <div className="fixed bottom-6 left-6 z-40 bg-white rounded-3xl shadow-2xl border border-slate-200 p-4 max-w-xs sm:max-w-sm animate-in slide-in-from-bottom duration-300">
          <div className="flex items-start justify-between pb-2 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-bold">
                i
              </div>
              <div>
                <h4 className="font-extrabold text-xs text-slate-900">Bạn có CV chưa lưu</h4>
                <p className="text-[10px] text-slate-400">Hoàn tất để không mất dữ liệu</p>
              </div>
            </div>
            <button
              onClick={() => setShowUnsavedCvWidget(false)}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-3 py-3">
            <div className="w-10 h-14 bg-slate-100 border border-slate-200 rounded-md flex items-center justify-center text-slate-400 shrink-0">
              <FileText className="w-5 h-5 text-slate-400" />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="text-xs font-bold text-slate-800 truncate">datd15287@gmail.com</div>
              <div className="flex items-center justify-between text-[10px] text-slate-500">
                <span>Tiến độ hoàn thành:</span>
                <span className="font-bold text-amber-600">0%</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                <div className="bg-amber-500 h-full w-[5%]" />
              </div>
              <div className="text-[9px] text-slate-400">Chỉnh sửa lần cuối: 48 phút trước</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              onClick={() => setShowUnsavedCvWidget(false)}
              className="py-1.5 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold text-center transition-colors"
            >
              Để sau
            </button>
            <Link
              href="/cv-builder/demo"
              className="py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold text-center transition-colors shadow-xs"
            >
              Tiếp tục chỉnh sửa
            </Link>
          </div>
        </div>
      )}

      {/* 4. FLOATING SUPPORT ICON (Bottom Right) */}
      <div className="fixed bottom-6 right-6 z-40 flex flex-col gap-2">
        <Link
          href="/cv-builder/guide"
          className="w-12 h-12 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-xl flex flex-col items-center justify-center transition-transform hover:scale-105"
          title="Góp ý & Hỗ trợ"
        >
          <MessageCircle className="w-5 h-5" />
          <span className="text-[8px] font-bold">Hỗ trợ</span>
        </Link>
      </div>
    </div>
  );
}
