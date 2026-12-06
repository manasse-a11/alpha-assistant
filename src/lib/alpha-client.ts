export type AlphaUser = { userId: string; email?: string; name?: string };
type ApiResult<T = any> = { data: T };

async function request<T = any>(path: string, method = "GET", body?: unknown): Promise<ApiResult<T>> {
  const response = await fetch(path, {
    method,
    credentials: "same-origin",
    headers: body === undefined ? {} : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.error || `Alpha request failed (${response.status}).`);
  return { data };
}

export const api = {
  get: <T = any>(path: string) => request<T>(path),
  post: <T = any>(path: string, body?: unknown) => {
    if (path === "/api/tasks" && body && typeof body === "object" && "remindAt" in body) {
      const value = (body as any).remindAt;
      body = { ...(body as any), remindAt: typeof value === "string" ? Date.parse(value) : value };
    }
    return request<T>(path, "POST", body ?? {});
  },
  put: <T = any>(path: string, body?: unknown) => request<T>(path, "PATCH", body ?? {}),
  patch: <T = any>(path: string, body?: unknown) => request<T>(path, "PATCH", body ?? {}),
  delete: <T = any>(path: string) => request<T>(path, "DELETE"),
};

export const auth = {
  async getUser(): Promise<AlphaUser | null> {
    try {
      const result = await request<{ user: AlphaUser }>("/api/auth/me");
      return result.data.user || null;
    } catch {
      return null;
    }
  },
  async signIn(email: string, password: string, name?: string, create = false) {
    const result = await request<{ user: AlphaUser }>(create ? "/api/auth/register" : "/api/auth/login", "POST", {
      email, password, ...(create ? { name } : {}),
    });
    return result.data.user;
  },
  async googleSignIn(credential: string) {
    const result = await request<{ user: AlphaUser }>("/api/auth/google", "POST", { credential });
    return result.data.user;
  },
  async signOut() {
    await request("/api/auth/logout", "POST", {});
  },
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

export const image = {
  async resizeIfNeeded(file: File): Promise<{ data: string; mimeType: string }> {
    const source = await fileToDataUrl(file);
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type)) throw new Error("Choose a JPG, PNG, or WebP image.");
    const img = new Image();
    img.src = source;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The selected image could not be opened."));
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!blob) throw new Error("The image could not be prepared.");
    const dataUrl = await fileToDataUrl(new File([blob], "alpha-image.jpg", { type: "image/jpeg" }));
    return { data: dataUrl.split(",")[1], mimeType: "image/jpeg" };
  },
};

export const notifications = {
  onMessage(callback: (payload: any) => void) {
    let active = true;
    let polling = false;
    let initialized = false;
    let knownIds = new Set<string>();
    const poll = async () => {
      if (!active || polling) return;
      polling = true;
      try {
        const result = await request<{ notifications: Array<{ id: string; title: string; body: string }> }>("/api/notifications");
        const items = result.data.notifications || [];
        if (initialized) {
          for (const item of items) {
            if (!knownIds.has(item.id)) callback({ notification: item });
          }
        }
        knownIds = new Set(items.map(item => item.id));
        initialized = true;
      } catch {
        // The inbox remains available when the browser reconnects.
      } finally {
        polling = false;
      }
    };
    void poll();
    const timer = window.setInterval(() => { void poll(); }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  },
  async getEnvironment() { return { isSupported: false, platform: "browser" }; },
  async getEnableGuidance() {
    return { message: "Browser push notifications are not connected in the Cloudflare version yet.", steps: ["Your account inbox will be available after notifications are migrated."] };
  },
  async subscribe() { throw new Error("Push notifications are not connected in this Cloudflare version yet."); },
};
