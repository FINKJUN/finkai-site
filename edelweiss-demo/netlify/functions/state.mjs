// Shared demo state (actions, handoffs, agent mail, journal approvals, sign-off), kept in Netlify Blobs.
// Every signed-in person sees the same state. The edge function has already checked the session;
// this function re-checks it to know who is acting.
import { getStore } from "@netlify/blobs";
import crypto from "node:crypto";

export const config = { path: ["/api/state", "/api/comments"] };

const COOKIE = "ewd_session";
const STATUSES = new Set(["Open", "In progress", "Handed off", "Waiting on reply", "Resolved"]);
const EMPTY = () => ({ actions: {}, journals: {}, mail: [], signoff: null, clock: 0, rev: 0, comments: [] });
const CSTATUS = new Set(["New", "Picked up", "Done"]);

function users() {
  const m = new Set();
  (process.env.DEMO_USERS || "").split(",").map((s) => s.trim()).filter(Boolean).forEach((p) => { const i = p.indexOf(":"); if (i > 0) m.add(p.slice(0, i).trim().toLowerCase()); });
  return m;
}
const b64u = (buf) => Buffer.from(buf).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function sessionUser(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)ewd_session=([^;]+)/);
  if (!m) return null;
  const [body, sig] = m[1].split(".");
  if (!body || !sig) return null;
  const secret = process.env.SESSION_SECRET || "ewd-fallback:" + (process.env.DEMO_USERS || "");
  const expect = b64u(crypto.createHmac("sha256", secret).update(body).digest());
  if (expect.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(sig))) return null;
  try {
    const d = JSON.parse(Buffer.from(body.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    if (!d.exp || d.exp < Date.now() / 1000 || !users().has(d.u)) return null;
    return d.u;
  } catch { return null; }
}

const str = (v, max = 2000) => String(v ?? "").slice(0, max);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export function applyOps(state, ops, user, now) {
  for (const op of ops) {
    const at = now;
    switch (op.op) {
      case "action": {
        const id = str(op.id, 80); if (!id) break;
        const a = (state.actions[id] ??= { history: [] });
        if (op.assignee !== undefined) a.assignee = str(op.assignee, 80);
        if (op.status !== undefined && STATUSES.has(op.status)) a.status = op.status;
        if (op.event) a.history.push({ at, day: state.clock, by: str(op.event.by || user, 80), kind: str(op.event.kind, 40), note: str(op.event.note), to: str(op.event.to, 80) });
        if (a.history.length > 200) a.history = a.history.slice(-200);
        break;
      }
      case "mail": {
        const m = op.mail || {};
        state.mail.push({ id: str(m.id, 60) || crypto.randomUUID(), at, day: state.clock, from: str(m.from, 80), to: str(m.to, 200), cc: str(m.cc, 200), subject: str(m.subject, 200), body: str(m.body, 4000), kind: str(m.kind, 30), actions: (Array.isArray(m.actions) ? m.actions : []).slice(0, 40).map((x) => str(x, 80)), replyTo: str(m.replyTo, 60), by: user });
        if (state.mail.length > 600) state.mail = state.mail.slice(-600);
        break;
      }
      case "journal": { const id = str(op.id, 80); if (id) state.journals[id] = op.approved ? { approved: true, by: user, at } : { approved: false }; break; }
      case "signoff": state.signoff = op.undo ? null : { by: user, at, day: state.clock, note: str(op.note, 500) }; break;
      case "clock": { const v = Number(op.value); if (Number.isInteger(v) && v >= 0 && v <= 15) state.clock = v; break; }
      case "comment": {
        state.comments ??= [];
        const text = str(op.text, 3000).trim(); if (!text) break;
        state.comments.push({ id: crypto.randomUUID(), at, by: user, page: str(op.page, 200), pageTitle: str(op.pageTitle, 200), text, status: "New", reply: "" });
        if (state.comments.length > 500) state.comments = state.comments.slice(-500);
        break;
      }
      case "comment-status": {
        const c = (state.comments || []).find((x) => x.id === op.id);
        if (c && CSTATUS.has(op.status)) { c.status = op.status; if (op.reply !== undefined) c.reply = str(op.reply, 2000); }
        break;
      }
      case "reset": { const keep = state.comments || []; Object.assign(state, EMPTY()); state.comments = keep; break; }
    }
  }
  state.rev = (state.rev || 0) + 1;
  return state;
}

export default async (req) => {
  const user = sessionUser(req);
  if (!user) return json({ error: "Not signed in" }, 401);
  const store = getStore({ name: "edelweiss-demo", consistency: "strong" });
  const current = (await store.get("state", { type: "json" })) || EMPTY();
  current.comments ??= [];
  if (new URL(req.url).pathname === "/api/comments") return json({ comments: current.comments });
  if (req.method === "GET") return json({ state: current, user });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let body;
  try { body = await req.json(); } catch { return json({ error: "Body must be JSON" }, 400); }
  const ops = Array.isArray(body?.ops) ? body.ops.slice(0, 200) : [];
  if (!ops.length) return json({ error: "No ops" }, 400);
  const next = applyOps(current, ops, user, new Date().toISOString());
  await store.setJSON("state", next);
  return json({ state: next, user });
};
