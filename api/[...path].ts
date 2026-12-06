import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getDatabase } from "../server/supabase-db.js";
import { runGemini } from "../server/gemini.js";
import { handleApi } from "../cloudflare/worker.js";

export const config = { maxDuration: 60, bodyParser: { sizeLimit: "8mb" } };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  console.info("[Alpha API] Invocation:", req.method, req.url);
  try {
    const protocol = String(req.headers["x-forwarded-proto"] || "https").split(",")[0];
    const host = String(req.headers.host || "localhost");
    const url = new URL(req.url || "/api/health", protocol + "://" + host);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) headers.set(name, value.join(", "));
      else if (typeof value === "string") headers.set(name, value);
    }
    if (!headers.has("cf-connecting-ip") && req.headers["x-forwarded-for"]) {
      headers.set("cf-connecting-ip", String(req.headers["x-forwarded-for"]).split(",")[0].trim());
    }
    let body: BodyInit | undefined;
    if (!["GET", "HEAD"].includes(req.method || "GET") && req.body !== undefined) {
      body = typeof req.body === "string" ? req.body : JSON.stringify(req.body);
      if (!headers.has("content-type")) headers.set("content-type", "application/json");
    }
    const request = new Request(url, { method: req.method || "GET", headers, body });
    const env = {
      DB: getDatabase(),
      AI: { run: runGemini },
      ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
    };
    const response = await handleApi(request, env as any);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
    });
    const cookie = response.headers.get("set-cookie");
    if (cookie) res.setHeader("Set-Cookie", cookie);
    res.send(await response.text());
  } catch (error) {
    // Keep secrets out of logs while preserving the real failure for diagnosis.
    if (error instanceof Error) {
      console.error("[Alpha API] Request failed:", error.name, error.message, error.stack);
    } else {
      console.error("[Alpha API] Request failed with a non-Error value.");
    }
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    const safeMessage = /Missing SUPABASE_DB_URL|Missing GEMINI_API_KEY/.test(message)
      ? message
      : "Alpha encountered a server error. Check Vercel function logs for the request ID.";
    res.status(500).json({ error: safeMessage });
  }
}
