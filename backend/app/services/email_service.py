import asyncio
import logging
import smtplib
from email.header import Header
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.utils import formataddr
from typing import Optional
from backend.app.core.config import settings

logger = logging.getLogger(__name__)

def is_email_configured() -> bool:
    """Kiểm tra xem hệ thống đã được cấu hình tài khoản Gmail / SMTP hợp lệ hay chưa."""
    user = (settings.email_user or "").strip()
    pwd = (settings.email_password or "").strip()
    return bool(user and pwd and "your" not in user.lower() and "your" not in pwd.lower())

def send_email_sync(
    to_email: str,
    subject: str,
    html_content: str,
    text_content: Optional[str] = None
) -> bool:
    """
    Gửi email đồng bộ qua giao thức SMTP (Gmail TLS cổng 587).
    Không làm sập tiến trình nếu thất bại, ghi log chi tiết.
    """
    if not is_email_configured():
        logger.info(
            f"[EMAIL MOCK] Email chưa được cấu hình tài khoản trong .env (GMAIL_USER/GMAIL_APP_PASSWORD). "
            f"Bỏ qua gửi email thật tới {to_email}. Tiêu đề: {subject}"
        )
        return False

    sender_email = (settings.email_sender or "").strip()
    sender_user = (settings.email_user or "").strip()
    sender_password = (settings.email_password or "").strip().replace(" ", "")  # Xóa khoảng trắng nếu user copy mã App Password có space
    sender_name = settings.SMTP_FROM_NAME or "SmartHire AI Recruitment"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = Header(subject, "utf-8")
    msg["From"] = formataddr((str(Header(sender_name, "utf-8")), sender_email))
    msg["To"] = to_email

    # Nội dung text thuần làm fallback
    fallback_text = text_content or "Vui lòng mở email trong ứng dụng hỗ trợ HTML để xem đầy đủ nội dung."
    part1 = MIMEText(fallback_text, "plain", "utf-8")
    part2 = MIMEText(html_content, "html", "utf-8")
    msg.attach(part1)
    msg.attach(part2)

    try:
        host = settings.SMTP_HOST
        port = settings.SMTP_PORT
        logger.info(f"[EMAIL] Đang kết nối tới SMTP Server: {host}:{port} để gửi tới {to_email}...")

        with smtplib.SMTP(host, port, timeout=15) as server:
            if settings.SMTP_TLS:
                server.ehlo()
                server.starttls()
                server.ehlo()
            server.login(sender_user, sender_password)
            server.sendmail(sender_email, [to_email], msg.as_string())

        logger.info(f"[EMAIL SUCCESS] Đã gửi email thành công tới {to_email} (Tiêu đề: '{subject}')")
        return True
    except smtplib.SMTPAuthenticationError as e:
        logger.error(
            f"[EMAIL AUTH ERROR] Xác thực tài khoản Gmail thất bại: {e}. "
            f"Hãy đảm bảo bạn dùng 'Mật khẩu ứng dụng' (App Password 16 ký tự) thay vì mật khẩu Gmail cá nhân."
        )
        return False
    except Exception as e:
        logger.error(f"[EMAIL ERROR] Không thể gửi email tới {to_email}: {str(e)}", exc_info=True)
        return False

async def send_email_async(
    to_email: str,
    subject: str,
    html_content: str,
    text_content: Optional[str] = None
) -> bool:
    """Gửi email bất đồng bộ qua thread pool để không chặn FastAPI event loop."""
    try:
        return await asyncio.to_thread(
            send_email_sync,
            to_email=to_email,
            subject=subject,
            html_content=html_content,
            text_content=text_content,
        )
    except Exception as e:
        logger.error(f"[EMAIL ASYNC ERROR] Lỗi khi chạy gửi mail trong thread pool: {e}")
        return False

def _build_stage_update_html(
    candidate_name: str,
    job_title: str,
    company_name: str,
    stage_name: str,
    stage_code: str,
    detail_message: str,
    job_link: str,
) -> str:
    """Tạo mẫu email HTML đẹp mắt, tương thích chuẩn mọi ứng dụng email client."""
    # Màu sắc chủ đạo theo trạng thái
    stage_colors = {
        "PENDING": ("#64748b", "#f8fafc", "#e2e8f0"),
        "CV_SCREENED": ("#2563eb", "#eff6ff", "#bfdbfe"),
        "AUTO_SHORTLISTED": ("#0284c7", "#f0f9ff", "#bae6fd"),
        "INTERVIEW_INVITED": ("#7c3aed", "#f5f3ff", "#ddd6fe"),
        "OFFER_EXTENDED": ("#059669", "#ecfdf5", "#a7f3d0"),
        "REJECTED": ("#475569", "#f1f5f9", "#cbd5e1"),
    }
    badge_color, badge_bg, badge_border = stage_colors.get(stage_code, ("#059669", "#ecfdf5", "#a7f3d0"))

    return f"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Cập nhật trạng thái hồ sơ ứng tuyển</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f8fafc; color: #1e293b; line-height: 1.6;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 32px 16px;">
    <tr>
      <td align="center">
        <!-- Khung email chính -->
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.01); border: 1px solid #e2e8f0;">
          
          <!-- Header Banner -->
          <tr>
            <td style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 36px 32px; text-align: left;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <div style="display: inline-block; background-color: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 100px; padding: 4px 14px; margin-bottom: 12px;">
                      <span style="color: #34d399; font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px;">SmartHire AI Recruitment</span>
                    </div>
                    <h1 style="color: #ffffff; font-size: 22px; font-weight: 700; margin: 0 0 6px 0; line-height: 1.3;">Thông Báo Tiến Trình Ứng Tuyển</h1>
                    <p style="color: #94a3b8; font-size: 13px; margin: 0;">Cập nhật tự động từ nhà tuyển dụng tại Hà Nội</p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 36px 32px;">
              <p style="font-size: 15px; margin: 0 0 16px 0; color: #334155;">
                Xin chào <strong style="color: #0f172a;">{candidate_name}</strong>,
              </p>
              <p style="font-size: 14px; margin: 0 0 24px 0; color: #475569; line-height: 1.6;">
                Nhà tuyển dụng <strong>{company_name}</strong> vừa cập nhật trạng thái đơn ứng tuyển của bạn cho vị trí:
              </p>

              <!-- Thẻ thông tin vị trí -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f1f5f9; border-radius: 14px; padding: 18px 20px; margin-bottom: 24px; border: 1px solid #e2e8f0;">
                <tr>
                  <td>
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #64748b; letter-spacing: 0.5px; margin-bottom: 4px;">Vị trí ứng tuyển</div>
                    <div style="font-size: 16px; font-weight: 800; color: #0f172a; margin-bottom: 4px;">{job_title}</div>
                    <div style="font-size: 13px; color: #059669; font-weight: 600;">{company_name}</div>
                  </td>
                </tr>
              </table>

              <!-- Badge Trạng thái mới -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: {badge_bg}; border: 1px solid {badge_border}; border-radius: 14px; padding: 18px 20px; margin-bottom: 28px;">
                <tr>
                  <td>
                    <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: {badge_color}; letter-spacing: 0.5px; margin-bottom: 6px;">Trạng thái hồ sơ hiện tại</div>
                    <div style="font-size: 18px; font-weight: 800; color: {badge_color}; margin-bottom: 6px;">
                      ✦ {stage_name}
                    </div>
                    <div style="font-size: 13px; color: #334155; line-height: 1.5;">
                      {detail_message}
                    </div>
                  </td>
                </tr>
              </table>

              <!-- Nút hành động CTA -->
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom: 28px;">
                <tr>
                  <td align="center">
                    <a href="{job_link}" target="_blank" style="display: inline-block; background: linear-gradient(135deg, #059669 0%, #10b981 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 32px; border-radius: 12px; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.25);">
                      Xem Chi Tiết Tin Tuyển Dụng & Tiến Trình →
                    </a>
                  </td>
                </tr>
              </table>

              <p style="font-size: 13px; color: #64748b; line-height: 1.6; margin: 0; border-top: 1px solid #f1f5f9; padding-top: 20px;">
                Nếu bạn có bất kỳ câu hỏi nào về quy trình phỏng vấn hoặc vị trí làm việc, bạn có thể liên hệ trực tiếp với bộ phận tuyển dụng của công ty hoặc phản hồi thông qua nền tảng SmartHire.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f8fafc; padding: 24px 32px; border-top: 1px solid #e2e8f0; text-align: center;">
              <p style="font-size: 12px; color: #94a3b8; margin: 0 0 6px 0;">
                © 2026 SmartHire AI Recruitment Platform. Bản quyền thuộc về hệ thống tuyển dụng thông minh Hà Nội.
              </p>
              <p style="font-size: 11px; color: #cbd5e1; margin: 0;">
                Email này được gửi tự động. Vui lòng không trả lời trực tiếp email này.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>"""

async def send_candidate_stage_update_email(
    candidate_email: str,
    candidate_name: str,
    job_title: str,
    company_name: str,
    stage_code: str,
    stage_name: str,
    job_id: Optional[str] = None,
) -> bool:
    """Hàm nghiệp vụ: Soạn thảo và gửi email cập nhật trạng thái ứng tuyển tới ứng viên."""
    if not candidate_email:
        logger.warning("[EMAIL] Không tìm thấy địa chỉ email của ứng viên để gửi thư.")
        return False

    detail_messages = {
        "PENDING": "Đơn ứng tuyển của bạn đã được ghi nhận trên hệ thống và đang chờ nhà tuyển dụng xem xét.",
        "CV_SCREENED": "Nhà tuyển dụng đã xem xét và đánh giá qua hồ sơ CV của bạn.",
        "AUTO_SHORTLISTED": "Hồ sơ của bạn rất ấn tượng và phù hợp với tiêu chí chuyên môn của công việc.",
        "INTERVIEW_INVITED": "Nhà tuyển dụng trân trọng mời bạn tham gia vòng phỏng vấn tiếp theo. Họ sẽ liên hệ sớm qua điện thoại hoặc email để chốt lịch cụ thể.",
        "OFFER_EXTENDED": "Chúc mừng bạn! Nhà tuyển dụng đã gửi lời đề nghị nhận việc (Job Offer). Hãy kiểm tra thông tin và chuẩn bị hành trình mới nhé!",
        "REJECTED": "Cảm ơn bạn đã quan tâm ứng tuyển. Dù đợt này hồ sơ chưa phù hợp với vị trí, hồ sơ của bạn vẫn được lưu lại trong Talent Pool cho các cơ hội phù hợp sắp tới.",
    }
    detail_message = detail_messages.get(stage_code, f"Hồ sơ đã được chuyển sang trạng thái: {stage_name}")

    job_url = f"{settings.FRONTEND_URL}/jobs/{job_id}" if job_id else settings.FRONTEND_URL

    subject = f"[SmartHire] Cập nhật tiến trình ứng tuyển: {job_title} tại {company_name}"
    html = _build_stage_update_html(
        candidate_name=candidate_name or "Ứng viên",
        job_title=job_title,
        company_name=company_name,
        stage_name=stage_name,
        stage_code=stage_code,
        detail_message=detail_message,
        job_link=job_url,
    )

    return await send_email_async(
        to_email=candidate_email,
        subject=subject,
        html_content=html,
    )
