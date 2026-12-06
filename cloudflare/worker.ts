import { selectAgent, buildAgentSystemPrompt } from "./agents";

type Env = {
  DB: D1Database;
  AI: { run(model: string, input: Record<string, unknown>): Promise<any> };
  ASSETS: { fetch(request: Request): Promise<Response> };
};

const MODEL = "@cf/zai-org/glm-4.7-flash";
const SESSION_DAYS = 14;

function json(data: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function cookieValue(request: Request, name: string) {
  const cookie = request.headers.get("cookie") || "";
  const item = cookie.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : null;
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}

function randomToken(bytes = 32) {
  const data = new Uint8Array(bytes);
  crypto.getRandomValues(data);
  return bytesToHex(data);
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return bytesToHex(new Uint8Array(digest));
}

async function passwordHash(password: string, saltHex: string) {
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map(v => parseInt(v, 16)));
  const material = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: 210000 }, material, 256);
  return bytesToHex(new Uint8Array(bits));
}

async function currentUser(request: Request, env: Env) {
  const token = cookieValue(request, "alpha_session");
  if (!token) return null;
  const idHash = await sha256(token);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id_hash=? AND s.expires_at>?"
  ).bind(idHash, Date.now()).first<{ id: string; email: string; name: string | null }>();
  return row || null;
}

async function handleApi(request: Request, env: Env) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (request.method === "GET" && path === "/api/health") return json({ ok: true, service: "alpha-cloudflare" });

  if (request.method === "POST" && path === "/api/auth/register") {
    const body = await request.json().catch(() => null) as any;
    const email = String(body?.email || "").trim().toLowerCase();
    const name = String(body?.name || "").trim().slice(0, 80);
    const password = String(body?.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10 || password.length > 200) {
      return json({ error: "Enter a valid email and a password of at least 10 characters." }, 400);
    }
    const exists = await env.DB.prepare("SELECT id FROM users WHERE email=?").bind(email).first();
    if (exists) return json({ error: "An account with that email already exists." }, 409);
    const id = crypto.randomUUID();
    const salt = randomToken(16);
    const hash = await passwordHash(password, salt);
    await env.DB.prepare("INSERT INTO users (id,email,name,password_hash,created_at) VALUES (?,?,?,?,?)")
      .bind(id, email, name || null, salt + ":" + hash, Date.now()).run();
    const token = randomToken();
    const expires = Date.now() + SESSION_DAYS * 86400000;
    await env.DB.prepare("INSERT INTO sessions (id_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)")
      .bind(await sha256(token), id, expires, Date.now()).run();
    return json({ user: { userId: id, email, name: name || undefined } }, 201, {
      "set-cookie": "alpha_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + SESSION_DAYS * 86400,
    });
  }

  if (request.method === "POST" && path === "/api/auth/login") {
    const body = await request.json().catch(() => null) as any;
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const row = await env.DB.prepare("SELECT id,email,name,password_hash FROM users WHERE email=?")
      .bind(email).first<{ id: string; email: string; name: string | null; password_hash: string }>();
    if (!row) return json({ error: "Email or password is incorrect." }, 401);
    const [salt, stored] = row.password_hash.split(":");
    const actual = await passwordHash(password, salt);
    if (actual !== stored) return json({ error: "Email or password is incorrect." }, 401);
    const token = randomToken();
    const expires = Date.now() + SESSION_DAYS * 86400000;
    await env.DB.prepare("INSERT INTO sessions (id_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)")
      .bind(await sha256(token), row.id, expires, Date.now()).run();
    return json({ user: { userId: row.id, email: row.email, name: row.name || undefined } }, 200, {
      "set-cookie": "alpha_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + SESSION_DAYS * 86400,
    });
  }

  if (request.method === "POST" && path === "/api/auth/logout") {
    const token = cookieValue(request, "alpha_session");
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE id_hash=?").bind(await sha256(token)).run();
    return json({ ok: true }, 200, { "set-cookie": "alpha_session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" });
  }

  if (request.method === "GET" && path === "/api/auth/me") {
    const user = await currentUser(request, env);
    return user ? json({ user: { userId: user.id, email: user.email, name: user.name || undefined } }) : json({ user: null }, 401);
  }

  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in is required." }, 401);

  if (request.method === "GET" && path === "/api/chat/history") {
    const rows = await env.DB.prepare("SELECT id,role,content,created_at AS createdAt FROM chat_messages WHERE user_id=? ORDER BY created_at DESC LIMIT 80")
      .bind(user.id).all();
    return json({ messages: (rows.results || []).reverse() });
  }

  if (request.method === "POST" && path === "/api/chat") {
    const body = await request.json().catch(() => null) as any;
    const message = String(body?.message || "").trim();
    if (!message || message.length > 12000) return json({ error: "Message must contain 1–12,000 characters." }, 400);
    const history = await env.DB.prepare("SELECT role,content FROM chat_messages WHERE user_id=? ORDER BY created_at DESC LIMIT 12")
      .bind(user.id).all<{ role: "user" | "assistant"; content: string }>();
    const conversation = [...(history.results || []).reverse(), { role: "user", content: message }];
    const agent = selectAgent(message);
    const userMessageId = crypto.randomUUID();
    const now = Date.now();
    await env.DB.prepare("INSERT INTO chat_messages (id,user_id,role,content,created_at) VALUES (?,?,?,?,?)")
      .bind(userMessageId, user.id, "user", message, now).run();
    try {
      const result = await env.AI.run(MODEL, {
        messages: [
          { role: "system", content: buildAgentSystemPrompt(agent) },
          ...conversation,
        ],
        max_tokens: 1200,
      });
      const reply = String(result?.response || result?.choices?.[0]?.message?.content || "").trim();
      if (!reply) throw new Error("The AI model returned an empty response.");
      const assistantMessageId = crypto.randomUUID();
      await env.DB.prepare("INSERT INTO chat_messages (id,user_id,role,content,created_at) VALUES (?,?,?,?,?)")
        .bind(assistantMessageId, user.id, "assistant", reply, Date.now()).run();
      return json({ agent: { id: agent.id, label: agent.label }, message: { id: assistantMessageId, role: "assistant", content: reply, createdAt: Date.now() } });
    } catch (error) {
      return json({ error: "Alpha's AI service is temporarily unavailable. Your message was saved; please try again later." }, 503);
    }
  }

  return json({ error: "This Alpha API route has not been migrated yet." }, 501);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (new URL(request.url).pathname.startsWith("/api/")) {
      try { return await handleApi(request, env); }
      catch { return json({ error: "An unexpected server error occurred." }, 500); }
    }
    return env.ASSETS.fetch(request);
  },
};
