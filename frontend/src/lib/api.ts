export function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== "undefined") {
    // Tự động nhận diện hostname/IP hiện tại của trình duyệt (localhost, 127.0.0.1 hoặc IP LAN 192.168.x.x)
    const hostname = window.location.hostname || "127.0.0.1";
    return `http://${hostname}:8000/api/v1`;
  }
  return "http://127.0.0.1:8000/api/v1";
}

export function getBackendBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, "");
  }
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname || "127.0.0.1";
    return `http://${hostname}:8000`;
  }
  return "http://127.0.0.1:8000";
}

export function resolveBackendUrl(url?: string | null): string {
  if (!url) return "";
  if (
    url.startsWith("http://") ||
    url.startsWith("https://") ||
    url.startsWith("blob:") ||
    url.startsWith("data:")
  ) {
    return url;
  }
  const backendBase = getBackendBaseUrl();
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return `${backendBase}${cleanPath}`;
}

export async function fetchApi<T = any>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = typeof window !== "undefined" ? localStorage.getItem("smarthire_access_token") : null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };

  // Không gửi token cũ cho các endpoint xác thực (đăng ký / đăng nhập)
  const isAuthEndpoint = endpoint.includes("/auth/register") || endpoint.includes("/auth/login");
  if (token && !isAuthEndpoint) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  if (process.env.NODE_ENV !== "production") {
    console.log(`[API REQUEST] ${options.method || "GET"} -> ${url}`);
  }
  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorDetail = `Lỗi hệ thống (${response.status})`;
    try {
      const errorJson = await response.json();
      if (typeof errorJson.detail === "string") {
        errorDetail = errorJson.detail;
      } else if (Array.isArray(errorJson.detail)) {
        errorDetail = errorJson.detail
          .map((item: any) => (item.msg ? `${item.loc?.slice(-1)[0] || "Trường"}: ${item.msg}` : JSON.stringify(item)))
          .join(", ");
      } else if (errorJson.message) {
        errorDetail = errorJson.message;
      }
    } catch {}

    if (response.status === 401 && !isAuthEndpoint) {
      errorDetail = "Phiên đăng nhập đã hết hạn hoặc chưa có quyền xác thực. Vui lòng đăng nhập lại.";
    }
    const err: any = new Error(errorDetail);
    err.status = response.status;
    throw err;
  }

  return response.json();
}
