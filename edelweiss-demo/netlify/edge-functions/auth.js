// Username/password gate for the whole demo site.
// Accounts come from the DEMO_USERS environment variable: "arjun:secret1,surjit:secret2".
// Sessions are an HMAC-signed cookie (SESSION_SECRET), valid for 12 hours.

const COOKIE = "ewd_session";
const MAX_AGE = 60 * 60 * 12;
const PUBLIC = new Set(["/login", "/login.html", "/login.css", "/favicon.svg"]);
const enc = new TextEncoder();

const env = (k) => { try { return Netlify.env.get(k); } catch { return undefined; } };

export function users() {
  const m = new Map();
  (env("DEMO_USERS") || "").split(",").map((s) => s.trim()).filter(Boolean).forEach((pair) => {
    const i = pair.indexOf(":");
    if (i > 0) m.set(pair.slice(0, i).trim().toLowerCase(), pair.slice(i + 1));
  });
  return m;
}

const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s) => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };

async function hmacKey() {
  const secret = env("SESSION_SECRET") || "ewd-fallback:" + (env("DEMO_USERS") || "");
  return crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function sign(payload) {
  const body = b64u(enc.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), enc.encode(body));
  return body + "." + b64u(sig);
}

export async function verify(token) {
  if (!token || token.indexOf(".") < 1) return null;
  const [body, sig] = token.split(".");
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(), unb64u(sig), enc.encode(body));
    if (!ok) return null;
    const data = JSON.parse(new TextDecoder().decode(unb64u(body)));
    if (!data.exp || data.exp < Date.now() / 1000) return null;
    if (!users().has(data.u)) return null;
    return data;
  } catch { return null; }
}

const getCookie = (req, name) => {
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? m[1] : "";
};
const cookie = (value, age) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const redirect = (to, setCookie) => new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store", ...(setCookie ? { "Set-Cookie": setCookie } : {}) } });

export default async (req, context) => {
  const url = new URL(req.url);
  const p = url.pathname;

  if (p === "/api/login" && req.method === "POST") {
    const U = users();
    if (!U.size) return redirect("/login?e=config");
    let u = "", pw = "";
    try { const fd = await req.formData(); u = String(fd.get("username") || "").trim().toLowerCase(); pw = String(fd.get("password") || ""); } catch { /* bad body */ }
    if (!u || U.get(u) !== pw) return redirect("/login?e=1");
    const token = await sign({ u, exp: Math.floor(Date.now() / 1000) + MAX_AGE });
    return redirect("/", cookie(token, MAX_AGE));
  }
  if (p === "/api/logout") return redirect("/login?bye=1", cookie("", 0));
  if (PUBLIC.has(p)) return context.next();

  const session = await verify(getCookie(req, COOKIE));
  if (!session) {
    if (p.startsWith("/api/")) return new Response(JSON.stringify({ error: "Not signed in" }), { status: 401, headers: { "content-type": "application/json" } });
    return redirect("/login");
  }
  if (p === "/api/me") return new Response(JSON.stringify({ user: session.u, users: [...users().keys()] }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });

  const res = await context.next();
  const out = new Response(res.body, res);
  out.headers.set("Cache-Control", "private, no-store");
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
};

export const config = { path: "/*" };
