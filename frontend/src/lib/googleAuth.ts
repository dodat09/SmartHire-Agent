import { fetchApi } from "@/lib/api";

declare global {
  interface Window {
    google?: any;
  }
}

export const GOOGLE_CLIENT_ID =
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
  "123173125792-1tc157tlddfkkr3oi4qpsr3j229emgis.apps.googleusercontent.com";

interface GoogleLoginOptions {
  role?: "CANDIDATE" | "RECRUITER";
  onSuccess: (user: any) => void;
  onError: (errMsg: string) => void;
  onLoading?: (isLoading: boolean) => void;
}

/**
 * Kích hoạt popup đăng nhập chính thức từ máy chủ Google (Google Identity Services OAuth 2.0).
 * Mở cửa sổ accounts.google.com/v3/signin/accountchooser cho phép ứng viên chọn tài khoản cá nhân.
 */
export async function triggerGoogleLogin(options: GoogleLoginOptions): Promise<void> {
  const { role = "CANDIDATE", onSuccess, onError, onLoading } = options;

  if (typeof window === "undefined") return;

  onLoading?.(true);

  // Đảm bảo thư viện Google Identity Services (accounts.google.com/gsi/client) đã sẵn sàng
  const waitForGoogleSdk = async (maxRetries = 25): Promise<boolean> => {
    if (window.google?.accounts?.oauth2) return true;
    for (let i = 0; i < maxRetries; i++) {
      await new Promise((resolve) => setTimeout(resolve, 120));
      if (window.google?.accounts?.oauth2) return true;
    }
    return false;
  };

  const isReady = await waitForGoogleSdk();
  if (!isReady) {
    onLoading?.(false);
    onError("Đang kết nối tới máy chủ Google, vui lòng bấm lại sau 2 giây...");
    return;
  }

  try {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope:
        "openid https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email",
      prompt: "select_account",
      callback: async (tokenResponse: any) => {
        if (tokenResponse?.error) {
          onLoading?.(false);
          if (tokenResponse.error === "popup_closed_by_user") {
            // Người dùng chủ động tắt popup, không cần báo lỗi
            return;
          }
          onError(`Google OAuth lỗi: ${tokenResponse.error_description || tokenResponse.error}`);
          return;
        }

        if (tokenResponse?.access_token) {
          try {
            // 1. Lấy thông tin tài khoản Google cá nhân từ UserInfo API chính thức
            const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
            });

            if (!userInfoRes.ok) {
              throw new Error("Không thể tải thông tin hồ sơ từ máy chủ Google.");
            }

            const googleProfile = await userInfoRes.json();

            // 2. Gửi thông tin định danh lên backend SmartHire để tạo/đăng nhập tài khoản
            const res = await fetchApi<any>("/auth/google-login", {
              method: "POST",
              body: JSON.stringify({
                credential: JSON.stringify(googleProfile),
                role: role,
              }),
            });

            if (res && res.access_token) {
              localStorage.setItem("smarthire_access_token", res.access_token);
              localStorage.setItem("smarthire_refresh_token", res.refresh_token);
              localStorage.setItem("smarthire_user", JSON.stringify(res.user));

              window.dispatchEvent(new Event("auth_state_change"));
              onSuccess(res.user);
            } else {
              onError("Máy chủ SmartHire không trả về token hợp lệ.");
            }
          } catch (err: any) {
            onError(err.message || "Lỗi xử lý xác thực tài khoản Google.");
          } finally {
            onLoading?.(false);
          }
        }
      },
    });

    // Mở ngay cửa sổ popup Google Chrome chính thức
    tokenClient.requestAccessToken({ prompt: "select_account" });
  } catch (err: any) {
    onLoading?.(false);
    onError(`Lỗi khi mở cửa sổ đăng nhập Google: ${err.message}`);
  }
}
