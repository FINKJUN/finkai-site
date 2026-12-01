/* Close Agent demo: agent mode (cockpit, messages, actions) and workflow mode (board → month → steps). */
(function () {
  "use strict";
  const { inr, lakh, pct } = ENG;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pill = (t, c) => `<span class="pill ${c}">${esc(t)}</span>`;
  const cap = (s) => String(s || "").replace(/^./, (c) => c.toUpperCase());
  const pref = (k, d) => { try { return localStorage.getItem("ewd:" + k) || d; } catch { return d; } };
  const setPref = (k, v) => { try { localStorage.setItem("ewd:" + k, v); } catch { /* private mode */ } };
  function tbl(cols, rows, foot, rowAttr) {
    return `<div class="tw"><table class="t"><thead><tr>${cols.map((c) => `<th class="${c.num ? "r" : ""}">${c.h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr ${rowAttr ? rowAttr(r) : ""}>${cols.map((c) => `<td class="${c.num ? "r num" : ""}${c.wrap ? " wr" : ""}">${c.f ? c.f(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${cols.length}" class="empty">Nothing here.</td></tr>`}</tbody>${foot ? `<tfoot><tr>${foot.map((x, i) => `<td class="${cols[i]?.num ? "r num" : ""}">${x}</td>`).join("")}</tr></tfoot>` : ""}</table></div>`;
  }
  function toast(msg) { let box = document.getElementById("toasts"); if (!box) { box = document.createElement("div"); box.id = "toasts"; box.setAttribute("role", "status"); document.body.appendChild(box); } const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; box.appendChild(t); setTimeout(() => t.remove(), 3200); }
  function download(name, text) { const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })); const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); toast("Downloaded " + name); }
  const csv = (head, rows) => [head, ...rows].map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\r\n") + "\r\n";

  /* ---------- people, agents, escalation ---------- */
  const TEAMS = ["Collections team", "Collections lead", "Branch operations", "Finance approver", "Policy system ops / IT", "Head of IT operations", "Finance: GL team", "GL lead", "Finance systems", "Financial controller", "CFO", "FINAHQ managed service"];
  const ESCALATE = { "Collections team": ["Collections lead", "Financial controller"], "Branch operations": ["Collections lead", "Financial controller"], "Collections lead": ["Financial controller", "CFO"], "Finance approver": ["Financial controller", "CFO"], "Policy system ops / IT": ["Head of IT operations", "Financial controller"], "Finance: GL team": ["GL lead", "Financial controller"], "Finance systems": ["GL lead", "Financial controller"], "Financial controller": ["CFO", "CFO"] };
  const AGENTS = [
    { id: "collector", name: "Collector agent", role: "Pulls files from SunSystems, the policy system, banks and gateways. Checks columns and control totals." },
    { id: "rules", name: "Recon program", role: "Runs the matching, tie-out and allocation rules. Deterministic; no AI." },
    { id: "triage", name: "Triage agent", role: "Suggests matches and likely causes for what the rules couldn't close, with evidence." },
    { id: "chaser", name: "Chaser agent", role: "Emails owners, sends reminders, escalates, reads replies and updates actions." },
    { id: "close", name: "Close agent", role: "Prepares journals and the close pack, asks for approvals and sign-off." },
  ];
  const FIELD = { ACCNT_CODE: "Account", PERIOD: "Period", TRANS_DATE: "Date", JRNAL_NO: "Journal no.", JRNAL_LINE: "Line", JRNAL_TYPE: "Journal type", JRNAL_SRCE: "Entered by", TREFERENCE: "Batch reference", DESCRIPTN: "Description", DESCR: "Account name", AMOUNT: "Amount", D_C: "Dr/Cr", ANAL_T0: "Branch / cost centre", ANAL_T1: "Product", ANAL_T3: "Segment", ALLOCATION: "Open / matched" };
  const AREA_FILES = { Collections: "bank_statement, pas_receipts, settlement_report, suspense_opening", "Premium tie-out": "pas_premium, interface_log, sunsystems_gl", "Expense allocation": "expense_tb, allocation_policy, drivers" };
  const QUICK = {
    "Confirm match": [["Confirm", "Resolved", "Confirmed: same payment"], ["Reject", "Open", "Rejected: not the same payment"]],
    Approve: [["Approve", "Resolved", "Approved"], ["Hold", "In progress", "On hold pending a check"]],
    Decide: [["Accrue in November", "Resolved", "Decision: accrue in November"], ["Accept as timing", "Resolved", "Decision: accept as timing difference"]],
    Confirm: [["Supported", "Resolved", "Entry is supported; evidence attached"], ["Reverse it", "Resolved", "Reverse the journal"]],
    _: [["Done", "Resolved", "Done"], ["Working on it", "In progress", "Working on it"]],
  };
  const quickFor = (a) => QUICK[a.type] || QUICK._;

  /* ---------- app state ---------- */
  let D, R, ACTIONS, JOURNALS, S, USER = "demo", USERS = ["demo"], API = false;
  let MODE = pref("mode2", "pitch"), VIEWAS = pref("viewas", "Financial controller");
  const EMPTY = () => ({ actions: {}, journals: {}, mail: [], signoff: null, clock: 0, rev: 0, comments: [] });
  const who = () => `${cap(USER)} (${VIEWAS})`;

  function applyLocal(state, ops) { // mirrors netlify/functions/state.mjs applyOps
    const at = new Date().toISOString();
    for (const op of ops) {
      if (op.op === "action") { const a = (state.actions[op.id] ??= { history: [] }); if (op.assignee !== undefined) a.assignee = op.assignee; if (op.status) a.status = op.status; if (op.event) a.history.push({ at, day: state.clock, by: op.event.by || USER, kind: op.event.kind, note: op.event.note, to: op.event.to || "" }); }
      else if (op.op === "mail") state.mail.push({ ...op.mail, at, day: state.clock, by: USER });
      else if (op.op === "journal") state.journals[op.id] = op.approved ? { approved: true, by: USER, at } : { approved: false };
      else if (op.op === "signoff") state.signoff = op.undo ? null : { by: USER, at, day: state.clock, note: op.note || "" };
      else if (op.op === "clock") state.clock = op.value;
      else if (op.op === "comment") (state.comments ??= []).push({ id: mid(), at, by: USER, page: op.page, pageTitle: op.pageTitle, text: op.text, status: "New", reply: "" });
      else if (op.op === "reset") { const keep = state.comments || []; Object.assign(state, EMPTY()); state.comments = keep; }
    }
    state.rev = (state.rev || 0) + 1; return state;
  }
  async function loadState(quiet) {
    if (API) { try { const r = await fetch("/api/state", { cache: "no-store" }); if (r.ok) { const j = await r.json(); const changed = !S || j.state.rev !== S.rev; S = j.state; if (quiet && changed) route(); return; } } catch { /* offline */ } }
    if (!S) { try { S = JSON.parse(localStorage.getItem("ewd:state")) || EMPTY(); } catch { S = EMPTY(); } }
  }
  async function send(ops) {
    if (API) {
      const r = await fetch("/api/state", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ops }) });
      if (r.status === 401) { location.href = "/login"; return; }
      if (!r.ok) { toast("Couldn't save the change (" + r.status + "). Try again."); return; }
      S = (await r.json()).state;
    } else { applyLocal(S, ops); try { localStorage.setItem("ewd:state", JSON.stringify(S)); } catch { /* ignore */ } }
    route();
  }

  /* ---------- derived views ---------- */
  const act = (id) => { const b = ACTIONS.find((a) => a.id === id); if (!b) return null; const s = S.actions[id] || {}; return { ...b, assignee: s.assignee || b.team, status: s.status || "Open", history: s.history || [] }; };
  const acts = () => ACTIONS.map((a) => act(a.id));
  const isOpen = (a) => a.status !== "Resolved";
  const jApproved = (j) => !!S.journals[j.id]?.approved;
  const balanced = (j) => Math.abs(j.lines.reduce((x, l) => x + l.d - l.c, 0)) < 0.01;
  const dueN = (a) => +String(a.due).replace(/\D/g, "") || 1;
  const statusPill = (s) => pill(s, s === "Resolved" ? "ok" : s === "Open" ? "ex" : s === "Handed off" ? "info" : "sug");
  const mailsFor = (id) => S.mail.filter((m) => (m.actions || []).includes(id));
  const lastTouch = (a) => a.history.length ? a.history[a.history.length - 1] : null;
  const dayLbl = (d) => "D+" + (d ?? 0);

  const STEPS = [
    { id: "S1", name: "Get data", by: "Collector agent", what: "Pull and check every input file" },
    { id: "S2", name: "Collections & suspense", by: "Recon program + Chaser agent", what: "Bank ↔ receipts ↔ settlements; deposits; suspense ageing", area: "Collections" },
    { id: "S3", name: "Premium tie-out", by: "Recon program + Triage agent", what: "Policy system ↔ SunSystems by product and premium type", area: "Premium tie-out" },
    { id: "S4", name: "Expense allocation", by: "Recon program", what: "Allocate expenses to segments under the board policy", area: "Expense allocation" },
    { id: "S5", name: "Journals & approvals", by: "Close agent", what: "Prepare balanced journals; collect approvals" },
    { id: "S6", name: "Close pack & sign-off", by: "Close agent", what: "Working papers, SunSystems import file, sign-off" },
  ];
  function stepState(s) {
    if (s.id === "S1") return { st: "Done", c: "ok", note: "12 files pulled, control totals agree", who: "Collector agent" };
    if (s.area) { const o = acts().filter((a) => a.area === s.area && isOpen(a)); return o.length ? { st: `${o.length} open`, c: "sug", note: "Waiting on people", who: [...new Set(o.map((a) => a.assignee))].join(", "), open: o.length } : { st: "Done", c: "ok", note: "All actions resolved", who: "—" }; }
    if (s.id === "S5") { const ap = JOURNALS.filter(jApproved).length; return ap === JOURNALS.length ? { st: "Done", c: "ok", note: `${ap} of ${JOURNALS.length} journals approved`, who: "—" } : { st: `${ap}/${JOURNALS.length} approved`, c: "sug", note: "Waiting on approval", who: "Financial controller", open: JOURNALS.length - ap }; }
    const blockers = acts().filter(isOpen).length + JOURNALS.filter((j) => !jApproved(j)).length;
    if (S.signoff) return { st: "Signed off", c: "ok", note: `by ${cap(S.signoff.by)} on ${dayLbl(S.signoff.day)}`, who: "—" };
    return blockers ? { st: "Blocked", c: "ex", note: `${blockers} item${blockers === 1 ? "" : "s"} to clear first`, who: "Close agent" } : { st: "Ready", c: "info", note: "Ready for sign-off", who: "Financial controller" };
  }
  function agentState(a) {
    const open = acts().filter(isOpen), mails = S.mail;
    switch (a.id) {
      case "collector": return ["ok", `Done · 12 files pulled · control totals agree · 1 batch rejected at source (${R.pas.files.find((f) => f.fd.some((x) => x[0] === "Rejected"))?.file_id || "none"})`];
      case "rules": return ["ok", `Done · ${R.col.auto.length}/${R.col.O.length} bank credits auto-matched · ${R.pas.c("Tied")}/${R.pas.rows.length} premium lines tie · allocation ${R.all.balanced ? "balanced" : "out of balance"}`];
      case "triage": { const q = mails.filter((m) => m.kind === "answer").length; return ["ok", `Done · ${R.col.sug.length + R.col.S.filter((s) => s.sug).length} match suggestions · ${R.pas.c("Explained") + R.pas.c("Needs review")} causes found${q ? ` · answered ${q} question${q === 1 ? "" : "s"}` : ""}`]; }
      case "chaser": { if (!mails.length) return ["wait", "Ready to send this morning's emails"]; const rem = mails.filter((m) => m.kind === "reminder").length, esc1 = mails.filter((m) => m.kind === "escalation").length; return open.length ? ["run", `Waiting on ${new Set(open.map((x) => x.assignee)).size} people for ${open.length} action${open.length === 1 ? "" : "s"} · ${rem} reminder${rem === 1 ? "" : "s"} · ${esc1} escalation${esc1 === 1 ? "" : "s"}`] : ["ok", "All actions closed"]; }
      case "close": { const ap = JOURNALS.filter(jApproved).length; if (S.signoff) return ["ok", `Signed off by ${cap(S.signoff.by)}`]; return [ap === JOURNALS.length ? "run" : "wait", `${JOURNALS.length} journals prepared · ${ap} approved · ${stepState(STEPS[5]).note}`]; }
    }
    return ["wait", ""];
  }

  /* ---------- agent behaviour ---------- */
  const mid = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const mailOp = (m) => ({ op: "mail", mail: { id: mid(), ...m } });
  const evOp = (id, kind, note, x = {}) => ({ op: "action", id, event: { kind, note, by: x.by || "Chaser agent", to: x.to || "" }, ...(x.status ? { status: x.status } : {}), ...(x.assignee !== undefined ? { assignee: x.assignee } : {}) });
  const actLine = (a) => `• ${a.title} — ${inr(a.amount)} — due ${a.due}\n  ${a.next}`;

  function kickoffOps() {
    const ops = []; const open = acts().filter(isOpen); const by = {};
    open.forEach((a) => (by[a.assignee] ??= []).push(a));
    Object.entries(by).forEach(([owner, list]) => {
      ops.push(mailOp({ from: "Chaser agent", to: owner, kind: "digest", subject: `November close: ${list.length} action${list.length === 1 ? "" : "s"} for you`, body: `Good morning,\n\nThe overnight run finished at 07:15. These need you:\n\n${list.map(actLine).join("\n\n")}\n\nReply to this email with Done, Confirm or a question. You don't need to log in; I'll update the actions and tell whoever is waiting.\n\nChaser agent`, actions: list.map((a) => a.id) }));
      list.forEach((a) => ops.push(evOp(a.id, "emailed", `Sent to ${owner} in the morning digest`, { to: owner })));
    });
    ops.push(mailOp({ from: "Close agent", to: "Financial controller", kind: "journals", subject: `${JOURNALS.length} journals ready for your approval`, body: `${JOURNALS.length} journals are prepared and balanced:\n\n${JOURNALS.map((j) => `• ${j.title}: ${inr(j.lines.reduce((x, l) => x + l.d, 0))}`).join("\n")}\n\nApprove them here in one click. Approved journals go into the SunSystems import file for the GL team to import.\n\nClose agent`, actions: JOURNALS.map((j) => j.id) }));
    ops.push(mailOp({ from: "Close agent", to: "Financial controller", kind: "status", subject: "November close started: where things stand", body: statusText() }));
    return ops;
  }
  function statusText() {
    const open = acts().filter(isOpen);
    return `Status at ${dayLbl(S.clock)}:\n\n• Collections: ${R.col.auto.length} of ${R.col.O.length} bank credits matched automatically.\n• Premium tie-out: ${R.pas.c("Tied")} of ${R.pas.rows.length} product lines tie; ${R.pas.c("Explained")} explained automatically; ${R.pas.c("Needs review") + R.pas.c("Unexplained")} for review.\n• Expense allocation: ${inr(R.all.TB)} allocated to the rupee; ${inr(R.all.na)} held back with no rule.\n• Open actions: ${open.length}. Journals approved: ${JOURNALS.filter(jApproved).length} of ${JOURNALS.length}.\n\nI'll remind owners on their due day and escalate a day later.\n\nClose agent`;
  }
  function cycleOps(day) {
    const ops = [];
    acts().filter(isOpen).forEach((a) => {
      const due = dueN(a), has = (k) => a.history.some((h) => h.kind === k), base = ESCALATE[a.team] || ["Financial controller", "CFO"];
      if (day === due && !has("reminder")) { ops.push(mailOp({ from: "Chaser agent", to: a.assignee, kind: "reminder", subject: `Reminder, due today: ${a.title}`, body: `This is due today (${a.due}).\n\n${actLine(a)}\n\nReply Done when it's sorted, or ask me anything about it.\n\nChaser agent`, actions: [a.id] })); ops.push(evOp(a.id, "reminder", `Reminder sent to ${a.assignee}`, { to: a.assignee })); }
      if (day >= due + 1 && !has("escalation-1")) { ops.push(mailOp({ from: "Chaser agent", to: base[0], cc: a.assignee, kind: "escalation", subject: `Overdue by ${day - due} day${day - due === 1 ? "" : "s"}: ${a.title}`, body: `${a.assignee} hasn't closed this yet. It was due ${a.due}.\n\n${actLine(a)}\n\nCan you help unblock it, or reassign it?\n\nChaser agent`, actions: [a.id] })); ops.push(evOp(a.id, "escalation-1", `Escalated to ${base[0]}`, { to: base[0] })); }
      if (day >= due + 2 && !has("escalation-2")) { ops.push(mailOp({ from: "Chaser agent", to: base[1], cc: `${a.assignee}, ${base[0]}`, kind: "escalation", subject: `Still open after escalation: ${a.title}`, body: `This is ${day - due} days overdue and is holding up the close.\n\n${actLine(a)}\n\nChaser agent`, actions: [a.id] })); ops.push(evOp(a.id, "escalation-2", `Escalated to ${base[1]}`, { to: base[1] })); }
    });
    if (day > 0) ops.push(mailOp({ from: "Close agent", to: "Financial controller", kind: "status", subject: `Close status, morning of ${dayLbl(day)}`, body: statusText().replace(dayLbl(S.clock), dayLbl(day)) }));
    return ops;
  }
  function maybeSignoffRequest(ops) {
    const done = acts().every((a) => !isOpen(a)) && JOURNALS.every(jApproved);
    if (done && !S.signoff && !S.mail.some((m) => m.kind === "signoff")) ops.push(mailOp({ from: "Close agent", to: "Financial controller", kind: "signoff", subject: "November close is ready for your sign-off", body: `Every action is resolved and all ${JOURNALS.length} journals are approved. The close pack and SunSystems import file are ready.\n\nSign off here to finish.\n\nClose agent` }));
    return ops;
  }
  function replyOps(aid, choice, mailId) {
    const a = act(aid); const [label, status, note] = choice;
    return [mailOp({ from: who(), to: "Chaser agent", kind: "reply", subject: `Re: ${a.title}`, body: label, actions: [aid], replyTo: mailId || "" }),
      evOp(aid, "reply", `${note} (email reply)`, { by: who(), status }),
      mailOp({ from: "Chaser agent", to: who(), kind: "ack", subject: `${status === "Resolved" ? "Closed" : "Updated"}: ${a.title}`, body: status === "Resolved" ? `Thanks. I've closed this and updated the ${a.area.toLowerCase()} working paper.` : `Thanks. I've marked this "${status}" and will check back on its due day (${a.due}).`, actions: [aid], replyTo: mailId || "" })];
  }
  function questionOps(aid, text) {
    const a = act(aid);
    const ev = [`Here's what I have on "${a.title}":`, "", `• Amount: ${inr(a.amount)}`, `• Why it was raised: ${a.why}`, `• What's needed: ${a.next}`, `• Owner: ${a.assignee}, due ${a.due}`, `• Source files: ${AREA_FILES[a.area] || "—"}`];
    if (a.id.startsWith("PAS-MJ-")) { const j = a.id.slice(7); R.pas.SL.filter((g) => g.journal_no === j).forEach((g) => ev.push(`• SunSystems line: journal ${g.journal_no}, account ${g.account_code}, ${g.description}, ${inr(g.amt)}, entered by ${g.jsrce}`)); }
    ev.push("", "If that doesn't answer it, reply and I'll route your question to the owner.", "", "Triage agent");
    return [mailOp({ from: who(), to: "Triage agent", kind: "question", subject: `Question: ${a.title}`, body: text, actions: [aid] }),
      evOp(aid, "question", text, { by: who() }),
      mailOp({ from: "Triage agent", to: who(), kind: "answer", subject: `Re: Question: ${a.title}`, body: ev.join("\n"), actions: [aid] }),
      evOp(aid, "answered", "Triage agent answered with the evidence", { by: "Triage agent" })];
  }
  function handoffOps(aid, to, note) {
    const a = act(aid);
    return [evOp(aid, "handoff", note || "Handed off", { by: who(), to, assignee: to, status: "Handed off" }),
      mailOp({ from: "Chaser agent", to, cc: a.assignee, kind: "handoff", subject: `Handed to you: ${a.title}`, body: `${who()} handed this to you${note ? `:\n"${note}"` : "."}\n\n${actLine(a)}\n\nReply Done when it's sorted.\n\nChaser agent`, actions: [aid] })];
  }

  /* ---------- shared bits ---------- */
  function quickButtons(a, mailId) {
    if (!isOpen(a)) return pill("Resolved", "ok");
    return `<span class="quick">${quickFor(a).map((c, i) => `<button class="btn small${i === 0 ? " primary" : ""}" data-reply="${esc(a.id)}" data-choice="${i}" data-mail="${esc(mailId || "")}">${esc(c[0])}</button>`).join("")}</span>`;
  }
  function mailCard(m, withActions = true) {
    const ag = /agent$/i.test(m.from);
    const linked = (m.actions || []).map(act).filter(Boolean);
    const jl = (m.actions || []).map((id) => JOURNALS.find((j) => j.id === id)).filter(Boolean);
    let foot = "";
    if (withActions && m.kind !== "reply" && m.kind !== "ack" && m.kind !== "question") {
      if (linked.length === 1) foot = `<div class="quick">${quickButtons(linked[0], m.id)}<a class="btn small" href="#/a/${esc(linked[0].id)}">Open</a></div>`;
      else if (linked.length > 1) foot = `<div class="hint">${linked.filter(isOpen).length} of ${linked.length} still open.</div><div class="thread">${linked.map((a) => `<div class="lrow"><span><a href="#/a/${esc(a.id)}">${esc(a.title)}</a> <span class="muted num">${inr(a.amount)}</span></span>${quickButtons(a, m.id)}</div>`).join("")}</div>`;
      if (jl.length) foot = `<div class="btns">${jl.every(jApproved) ? pill("All approved", "ok") : `<button class="btn small primary" data-approve-all>Approve all ${jl.length}</button>`}<a class="btn small" href="#/wf/s/S5">See the journals</a></div>`;
      if (m.kind === "signoff") foot = S.signoff ? pill("Signed off", "ok") : `<div class="btns"><button class="btn small primary" data-signoff>Sign off November</button></div>`;
    }
    return `<article class="mail ${ag ? "agentm" : "mine"}"><div class="hd"><span class="from ${ag ? "ag" : ""}">${esc(m.from)}</span><span>to ${esc(m.to)}${m.cc ? ` · cc ${esc(m.cc)}` : ""}</span><span class="num">${dayLbl(m.day)} · ${new Date(m.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}</span>${m.kind ? pill(m.kind, ag ? "agent" : "info") : ""}</div><div class="subj">${esc(m.subject)}</div><div class="bd">${esc(m.body)}</div>${foot}</article>`;
  }
  function actionsTable(list) {
    return tbl([{ h: "Action", f: (a) => `<a href="#/a/${esc(a.id)}">${esc(a.title)}</a><div class="sub">${esc(a.area)} · ${esc(a.type)}</div>`, wrap: 1 }, { h: "Amount", f: (a) => inr(a.amount), num: 1 }, { h: "Who has it", f: (a) => esc(a.assignee) }, { h: "Due", f: (a) => esc(a.due), num: 1 }, { h: "Status", f: (a) => statusPill(a.status) }, { h: "Last update", f: (a) => { const h = lastTouch(a); return h ? `<span class="sub">${esc(h.by)}: ${esc(h.note)}</span>` : '<span class="sub">Not yet emailed</span>'; }, wrap: 1 }], list);
  }

  /* ---------- AGENT MODE ---------- */
  function pageCockpit() {
    const all = acts(), open = all.filter(isOpen), mine = open.filter((a) => a.assignee === VIEWAS || a.assignee === who() || a.assignee.toLowerCase() === USER);
    const items = R.col.O.length + R.pas.rows.length + R.all.L.length, untouched = R.col.auto.length + R.pas.c("Tied") + R.all.L.filter((l) => !l.flag).length;
    const viaMail = all.filter((a) => a.history.some((h) => h.kind === "reply")).length;
    const jl = JOURNALS.filter((j) => !jApproved(j));
    const started = S.mail.length > 0;
    const nextBtn = !started ? `<button class="btn primary" data-kickoff>Start the close: run D+0 morning</button>` : `<button class="btn primary" data-advance>Advance to ${dayLbl(S.clock + 1)}</button>`;
    return `<div class="pagehead"><span class="eyebrow">Agent mode · November 2026 close · Edelweiss Life (sample data)</span><h1>${started ? `${dayLbl(S.clock)}: ${open.length ? `${open.length} action${open.length === 1 ? "" : "s"} open, agents on it` : S.signoff ? "Closed and signed off" : "Everything resolved"}` : "The overnight run is done. Nothing has gone out yet."}</h1>
      <p class="lede">The agents pull the data, run the rules, chase people by email and prepare the journals. People only reply, approve and sign off. Viewing as <b>${esc(VIEWAS)}</b>; change it at the top to see someone else's inbox.</p>
      <div class="btns">${nextBtn}<a class="btn" href="#/story">Play the story</a><button class="btn" data-mode="workflow">Switch to workflow mode</button></div></div>
    <section class="agents">${AGENTS.map((a) => { const [d, t] = agentState(a); return `<div class="agent"><div class="nm"><span class="dot ${d}"></span>${esc(a.name)}</div><div class="st">${esc(t)}</div><div class="role">${esc(a.role)}</div></div>`; }).join("")}</section>
    <section class="tiles">
      <div class="tile ok"><b>${pct(untouched / items)}</b><span>${untouched} of ${items} items closed by rules with no one touching them</span></div>
      <div class="tile agent"><b>${viaMail}</b><span>actions closed or updated by an email reply</span></div>
      <div class="tile ${open.length ? "warn" : "ok"}"><b>${open.length}</b><span>actions open, with ${new Set(open.map((a) => a.assignee)).size} people</span></div>
      <div class="tile ${jl.length ? "warn" : "ok"}"><b>${JOURNALS.length - jl.length}/${JOURNALS.length}</b><span>journals approved</span></div>
    </section>
    <div class="cols">
      <div style="display:grid;gap:16px">
        <section class="card"><h3>Close tasks: state and who's on them</h3>${STEPS.map((s) => { const st = stepState(s); return `<div class="task"><span class="ix">${s.id}</span><div><a class="nm" href="#/wf/s/${s.id}">${esc(s.name)}</a><div class="sub">Run by ${esc(s.by)} · ${esc(st.note)}${st.who && st.who !== "—" ? ` · with ${esc(st.who)}` : ""}</div></div>${pill(st.st, st.c)}</div>`; }).join("")}</section>
        <section class="card"><div class="btns" style="justify-content:space-between"><h3>Open actions</h3><a class="btn small" href="#/actions">All actions</a></div>${actionsTable(open)}</section>
      </div>
      <div style="display:grid;gap:16px">
        <section class="needs"><h3>Needs you (${esc(VIEWAS)})</h3>${mine.length || (VIEWAS === "Financial controller" && (jl.length || (!S.signoff && stepState(STEPS[5]).st === "Ready"))) ? mine.map((a) => `<div class="row"><span><a href="#/a/${esc(a.id)}">${esc(a.title)}</a><div class="sub">${inr(a.amount)} · due ${esc(a.due)}</div></span>${quickButtons(a)}</div>`).join("") + (VIEWAS === "Financial controller" && jl.length ? `<div class="row"><span>${jl.length} journal${jl.length === 1 ? "" : "s"} waiting for approval</span><button class="btn small primary" data-approve-all>Approve all</button></div>` : "") + (VIEWAS === "Financial controller" && !S.signoff && stepState(STEPS[5]).st === "Ready" ? `<div class="row"><span>The close is ready for sign-off</span><button class="btn small primary" data-signoff>Sign off</button></div>` : "") : `<p class="empty">Nothing needs you right now. The agents will email you if that changes.</p>`}</section>
        <section class="card"><div class="btns" style="justify-content:space-between"><h3>Latest messages</h3><a class="btn small" href="#/mail">All messages</a></div>${S.mail.length ? S.mail.slice(-4).reverse().map((m) => mailCard(m, false)).join("") : '<p class="empty">No emails yet. Start the close to send the morning digests.</p>'}</section>
        <section class="card"><h3>Download results</h3>${downloadsList()}</section>
      </div>
    </div>`;
  }
  function downloadsList() {
    return `<div class="thread">${[["collections", "Collections recon working paper"], ["tieout", "Premium tie-out working paper"], ["jsource", "Premium by journal source"], ["allocation", "Allocation matrix"], ["actions", "Actions and audit trail"], ["import", "SunSystems journal import (approved journals)"], ["pack", "Close pack summary"]].map(([k, l]) => `<div class="lrow"><span>${l}</span><button class="btn small" data-dl="${k}">CSV</button></div>`).join("")}</div>`;
  }
  function pageMail(filter) {
    const f = filter || "all";
    const list = S.mail.filter((m) => f === "all" || (f === "me" && (m.to === VIEWAS || m.to === who() || (m.cc || "").includes(VIEWAS))) || (f === "agents" && /agent$/i.test(m.from)) || (f === "people" && !/agent$/i.test(m.from))).slice().reverse();
    return `<div class="pagehead"><span class="eyebrow">Agent mode · messages</span><h1>Messages</h1><p class="lede">Every email the agents send and every reply. In production these go by email or Teams; here they're shown in one place. Reply with one click, or ask a question and the triage agent answers with the evidence.</p>
      <div class="btns">${[["all", "All"], ["me", `To ${VIEWAS}`], ["agents", "From agents"], ["people", "From people"]].map(([k, l]) => `<a class="btn small${k === f ? " primary" : ""}" href="#/mail/${k}">${esc(l)}</a>`).join("")}</div></div>
      <div class="thread">${list.length ? list.map((m) => mailCard(m)).join("") : '<p class="empty">No messages yet.</p>'}</div>`;
  }
  function pageActions() {
    const all = acts();
    return `<div class="pagehead"><span class="eyebrow">Agent mode · actions</span><h1>All actions</h1><p class="lede">${all.filter(isOpen).length} open, ${all.filter((a) => !isOpen(a)).length} resolved. Open one to reply, ask, hand it off or see its history.</p></div>${actionsTable(all)}`;
  }
  function pageAction(id) {
    const a = act(id); if (!a) return `<p>That action doesn't exist.</p>`;
    const assignees = [...TEAMS, ...USERS.map(cap)];
    return `<div class="pagehead"><span class="eyebrow">${esc(a.area)} · ${esc(a.type)} · ${esc(a.id)}</span><h1>${esc(a.title)}</h1>
      <div class="btns">${statusPill(a.status)}<span class="pill info">With ${esc(a.assignee)}</span><span class="pill info">Due ${esc(a.due)}</span><span class="pill info num">${inr(a.amount)}</span></div></div>
      <div class="cols"><div style="display:grid;gap:16px">
        <section class="card"><h3>Evidence</h3><p>${esc(a.why)}</p><p><b>What's needed:</b> ${esc(a.next)}</p><p class="hint">Source files: ${esc(AREA_FILES[a.area] || "—")}</p><div class="quick">${quickButtons(a)}</div></section>
        <section class="card"><h3>Ask the agent</h3><div class="quick"><textarea id="q-${esc(a.id)}" placeholder="e.g. What supports this? Which policies are in the batch?"></textarea><button class="btn" data-ask="${esc(a.id)}">Ask</button></div></section>
        <section class="card"><h3>Hand off</h3><div class="quick"><select id="h-${esc(a.id)}" aria-label="Hand off to">${assignees.map((t) => `<option${t === a.assignee ? " selected" : ""}>${esc(t)}</option>`).join("")}</select><textarea id="hn-${esc(a.id)}" placeholder="Note for the next person"></textarea><button class="btn" data-handoff="${esc(a.id)}">Hand off</button></div></section>
      </div><div style="display:grid;gap:16px">
        <section class="card"><h3>History</h3>${a.history.length ? `<div class="thread">${a.history.slice().reverse().map((h) => `<div><span class="pill ${/agent/i.test(h.by) ? "agent" : "info"}">${esc(h.kind)}</span> <b>${esc(h.by)}</b> <span class="sub">${dayLbl(h.day)}${h.to ? ` → ${esc(h.to)}` : ""}</span><div class="sub">${esc(h.note)}</div></div>`).join("")}</div>` : '<p class="empty">Raised by the overnight run. Not emailed yet.</p>'}</section>
        <section class="card"><h3>Emails about this</h3>${mailsFor(a.id).length ? mailsFor(a.id).slice().reverse().map((m) => mailCard(m, false)).join("") : '<p class="empty">None yet.</p>'}</section>
      </div></div>`;
  }

  /* ---------- WORKFLOW MODE ---------- */
  function pageBoard() {
    const done = STEPS.filter((s) => ["Done", "Signed off"].includes(stepState(s).st)).length;
    return `<div class="pagehead"><span class="eyebrow">Workflow mode · board</span><h1>Edelweiss Life: close board</h1><p class="lede">Each month runs the same steps in order. Open a month to see every step, its rules, working paper, actions, journal and approvals.</p></div>
      ${tbl([{ h: "Month", f: (m) => m.link ? `<a href="${m.link}">${m.name}</a>` : m.name }, { h: "Status", f: (m) => m.st }, { h: "Steps done", k: "steps", num: 1 }, { h: "Closed on", k: "closed" }, { h: "Note", f: (m) => `<span class="sub">${m.note}</span>`, wrap: 1 }],
        [{ name: "November 2026", link: "#/wf/m", st: S.signoff ? pill("Signed off", "ok") : pill("In progress", "sug"), steps: `${done}/6`, closed: S.signoff ? dayLbl(S.signoff.day) : "—", note: "This demo's live month" },
         { name: "October 2026", st: pill("Closed", "ok"), steps: "6/6", closed: "D+9", note: "Sample history: before automation" },
         { name: "September 2026", st: pill("Closed", "ok"), steps: "6/6", closed: "D+11", note: "Sample history: before automation" }])}
      <div class="grid3"><a class="card" href="#/wf/integration" style="text-decoration:none;color:inherit"><h3>Integration test</h3><p class="hint">Check each connection: SunSystems, policy system, banks, gateways.</p></a><a class="card" href="#/wf/data" style="text-decoration:none;color:inherit"><h3>Get data</h3><p class="hint">Every file pulled for the month, with versions, row counts and control totals.</p></a><a class="card" href="#/wf/config" style="text-decoration:none;color:inherit"><h3>Config</h3><p class="hint">Maps, allocation policy, owners, reminders and escalation.</p></a></div>`;
  }
  function pageMonth() {
    return `<div class="pagehead"><span class="eyebrow">Workflow mode · November 2026</span><h1>November 2026: six steps</h1><p class="lede">Agents run the steps. A step waits only when it needs a person. Today is ${dayLbl(S.clock)}.</p></div>
      <div class="steps">${STEPS.map((s) => { const st = stepState(s); return `<a class="step" href="#/wf/s/${s.id}"><span class="sid">${s.id}</span><span><b>${esc(s.name)}</b><div class="sub">${esc(s.what)}</div></span><span class="sub">${esc(s.by)}</span><span class="sub">${st.who && st.who !== "—" ? "With " + esc(st.who) : esc(st.note)}</span>${pill(st.st, st.c)}</a>`; }).join("")}</div>`;
  }
  const TABS = [["result", "Result"], ["rules", "Rules"], ["wp", "Working paper"], ["actions", "Actions"], ["journal", "Journal"], ["approvals", "Approvals"]];
  function pageStep(id, tab) {
    const s = STEPS.find((x) => x.id === id) || STEPS[0]; tab = tab || "result"; const st = stepState(s);
    let body = "";
    const areaActs = s.area ? acts().filter((a) => a.area === s.area) : s.id === "S5" || s.id === "S6" ? [] : [];
    const areaJ = s.area ? JOURNALS.filter((j) => j.area === s.area) : s.id === "S5" ? JOURNALS : [];
    if (tab === "result") body = stepResult(s);
    else if (tab === "rules") body = stepRules(s);
    else if (tab === "wp") body = stepWP(s);
    else if (tab === "actions") body = areaActs.length ? actionsTable(areaActs) : '<p class="empty">This step raises no actions.</p>';
    else if (tab === "journal") body = areaJ.length ? areaJ.map(journalCard).join("") : '<p class="empty">This step prepares no journals.</p>';
    else body = approvalsLog(s);
    return `<div class="pagehead"><span class="eyebrow"><a href="#/wf">Board</a> › <a href="#/wf/m">November 2026</a> › ${s.id}</span><h1>${s.id} · ${esc(s.name)}</h1><div class="btns">${pill(st.st, st.c)}<span class="sub">Run by ${esc(s.by)} · ${esc(st.note)}</span><button class="btn small" data-rerun="${s.id}">Run again</button></div></div>
      <nav class="tabs">${TABS.map(([k, l]) => `<a href="#/wf/s/${s.id}/${k}" ${k === tab ? 'aria-current="page"' : ""}>${l}</a>`).join("")}</nav>${body}`;
  }
  function journalCard(j) {
    const tot = j.lines.reduce((x, l) => x + l.d, 0), ok = balanced(j), ap = S.journals[j.id];
    return `<section class="card"><div class="btns" style="justify-content:space-between"><div><h4>${esc(j.title)}</h4><div class="sub">${esc(j.id)} · ${esc(j.area)}</div></div><div class="btns">${pill(ok ? "Balanced" : "Out of balance", ok ? "ok" : "ex")}${ap?.approved ? pill(`Approved by ${cap(ap.by)}`, "ok") + ` <button class="btn small" data-unapprove="${esc(j.id)}">Undo</button>` : `<button class="btn small primary" data-approve="${esc(j.id)}">Approve</button>`}</div></div>
      ${tbl([{ h: "Account", f: (l) => `${esc(l.acc)} ${esc(l.name)}` }, { h: "Analysis", f: (l) => esc([l.t1, l.t3].filter(Boolean).join(" · ") || "—") }, { h: "Description", k: "desc", wrap: 1 }, { h: "Debit", f: (l) => (l.d ? inr(l.d) : ""), num: 1 }, { h: "Credit", f: (l) => (l.c ? inr(l.c) : ""), num: 1 }], j.lines, ["Total", "", "", inr(tot), inr(j.lines.reduce((x, l) => x + l.c, 0))])}</section>`;
  }
  function approvalsLog(s) {
    const rows = [];
    JOURNALS.filter((j) => (s.area ? j.area === s.area : s.id === "S5" || s.id === "S6")).forEach((j) => { const a = S.journals[j.id]; if (a?.approved) rows.push({ what: `Journal ${j.id}`, by: cap(a.by), at: a.at }); });
    acts().filter((a) => !s.area || a.area === s.area).forEach((a) => a.history.filter((h) => h.kind === "reply" || h.kind === "handoff").forEach((h) => rows.push({ what: `${a.title}: ${h.note}`, by: h.by, at: h.at })));
    if (s.id === "S6" && S.signoff) rows.push({ what: "Close sign-off", by: cap(S.signoff.by), at: S.signoff.at });
    return rows.length ? tbl([{ h: "Decision", k: "what", wrap: 1 }, { h: "By", k: "by" }, { h: "When", f: (r) => esc(new Date(r.at).toLocaleString("en-IN")) }], rows) : '<p class="empty">No approvals or decisions recorded yet.</p>';
  }
  function stepRules(s) {
    const RULES = {
      S1: [["Files present", "Every expected file arrived for the period."], ["Columns as agreed", "Each file has the agreed columns; unknown layouts are rejected, not guessed."], ["Control totals", "Row counts and amounts agree with the file's own control totals."], ["Source exceptions", "Batches rejected at source are flagged to the owner immediately."]],
      S2: [["Exact reference", "Bank UTR equals the receipt's reference and amounts agree."], ["Settlement batch", "Bank credit = settlement net; batch receipts add up to settlement gross with the same count. Charges and GST go to a journal."], ["Policy number in narration", "Narration carries a policy or proposal number and the amount agrees."], ["Suggested match", "Same amount, within 3 days, payer name in the narration. A person confirms."], ["Leftovers", "Unmatched credits go to suspense; receipts with no credit are 'receipted, not banked'."], ["Proposal deposits", "Issued → applied to the policy; rejected → refund; pending → held and aged."], ["Suspense ageing", "Open items aged at month-end; policy numbers in narrations suggested."]],
      S3: [["Batch control", "For every batch: records and amount sent vs accepted vs posted in SunSystems."], ["Map the ledger", "Each line mapped to product and premium type; unknown codes listed, never dropped."], ["Compare", "Policy system vs SunSystems for every product × premium type."], ["Explain", "Differences matched to batch and journal findings; manual journals left for a person."], ["Leftovers", "Anything unexplained goes to a person."]],
      S4: [["Direct costs", "Tagged costs go to their segment."], ["Shareholders' account", "Costs the policy keeps out of policyholders' funds."], ["Shared costs", "Spread by the driver named for each account."], ["Rounding", "Settled to the rupee on the largest share."], ["Control", "Allocated + shareholders + not allocated = TB total."]],
      S5: [["Balanced", "Every journal's debits equal its credits."], ["Approval", "A named approver approves each journal; approvals are logged."], ["Import file", "Only approved journals go into the SunSystems import file."]],
      S6: [["No open actions", "Every action resolved, with who and how."], ["All journals approved", "Nothing unapproved goes to SunSystems."], ["Sign-off", "The financial controller signs off; the pack is frozen."]],
    };
    const counts = { S2: R.col.counts, S3: R.pas.counts, S4: R.all.counts }[s.id] || [];
    return `<ol class="rules">${(RULES[s.id] || []).map((r, i) => `<li><div><b>${esc(r[0])}</b><p>${esc(r[1])}</p></div><span class="cnt">${esc(counts[i] || "")}</span></li>`).join("")}</ol><p class="hint">The rules are a program, not AI: the same files always give the same result, and an auditor can re-perform them.</p>`;
  }
  function stepWP(s) {
    const map = { S1: ["data", "Data pull log"], S2: ["collections", "Collections recon working paper"], S3: ["tieout", "Premium tie-out working paper"], S4: ["allocation", "Allocation matrix"], S5: ["import", "SunSystems journal import (approved journals)"], S6: ["pack", "Close pack summary"] };
    const [k, l] = map[s.id];
    return `<section class="card"><h3>${l}</h3><p class="hint">Generated from the same run you see on the Result tab. CSV opens in Excel.</p><div class="btns"><button class="btn primary" data-dl="${k}">Download ${l} (CSV)</button>${s.id === "S3" ? '<button class="btn" data-dl="jsource">Premium by journal source (CSV)</button>' : ""}</div></section>`;
  }
  function stepResult(s) {
    if (s.id === "S1") return pageData(true);
    if (s.id === "S2") { const c = R.col; const res = (o) => o.status === "auto" ? pill("Matched", "ok") : o.status === "suggest" ? pill("Suggested", "sug") : pill(o.kind, "ex");
      return `<div class="tiles"><div class="tile"><b>${c.O.length}</b><span>bank credits · ${inr(c.total)}</span></div><div class="tile ok"><b>${c.auto.length}/${c.O.length}</b><span>closed automatically (${c.autoRecs.length} of ${c.rec.length} receipts)</span></div><div class="tile warn"><b>${c.sug.length}</b><span>suggested matches</span></div><div class="tile bad"><b>${c.exc.length + c.notBanked.length}</b><span>exceptions</span></div></div>
        <h4>Bank credits, line by line</h4>${tbl([{ h: "Date", f: (o) => esc(o.b.txn_date) }, { h: "Narration", f: (o) => esc(o.b.narration), wrap: 1 }, { h: "Amount", f: (o) => inr(o.amt), num: 1 }, { h: "Result", f: res }, { h: "Rule", f: (o) => o.rule || "" }, { h: "Matched to", f: (o) => o.recs.map((x) => `${x.receipt_no} ${esc(x.policy_no)}`).join("<br>") || "—" }, { h: "Why", f: (o) => esc(o.note), wrap: 1 }], c.O)}
        <h4>Premium suspense ageing at ${c.periodEnd}</h4>${tbl([{ h: "Bucket", k: "l" }, { h: "Items", k: "c", num: 1 }, { h: "Amount", f: (b) => inr(b.amt), num: 1 }], c.buckets, ["Total", c.S.length, inr(c.S.reduce((a, s) => a + s.amt, 0))])}`; }
    if (s.id === "S3") { const p = R.pas; const stp = (x) => pill(x, x === "Tied" ? "ok" : x === "Explained" ? "info" : x === "Needs review" ? "sug" : "ex");
      return `<div class="tiles"><div class="tile"><b>${p.rows.length}</b><span>product × premium-type lines</span></div><div class="tile ok"><b>${p.c("Tied")}</b><span>tie exactly</span></div><div class="tile"><b>${p.c("Explained")}</b><span>cause found automatically (still needs a fix)</span></div><div class="tile warn"><b>${p.c("Needs review") + p.c("Unexplained")}</b><span>need investigation</span></div></div>
        <h4>Tie-out grid (₹ lakh)</h4>${tbl([{ h: "Product", k: "name" }, { h: "Segment", k: "seg" }, { h: "Type", k: "t" }, { h: "Policies", f: (r) => (r.cnt ? r.cnt.toLocaleString("en-IN") : "—"), num: 1 }, { h: "Policy system", f: (r) => lakh(r.pa), num: 1 }, { h: "SunSystems", f: (r) => lakh(r.ga), num: 1 }, { h: "Difference", f: (r) => lakh(r.diff), num: 1 }, { h: "Explained by", f: (r) => r.ex.map((e) => `${esc(e.why)} (${lakh(e.amt)})`).join("<br>") || "—", wrap: 1 }, { h: "Status", f: (r) => stp(r.st) }], p.rows, ["Total", "", "", "", lakh(p.sum((r) => r.pa)), lakh(p.sum((r) => r.ga)), lakh(p.sum((r) => r.diff)), "", ""])}
        <h4>Premium in SunSystems by journal source (₹ lakh)</h4>${tbl([{ h: "Journal source", f: (x) => pill(x.s, x.c) }, { h: "Lines", k: "n", num: 1 }, { h: "Amount", f: (x) => (Math.abs(x.amt) < 0.5 ? `0.00 net · ${lakh(x.mv)} moved` : lakh(x.amt)), num: 1 }, { h: "What it means", k: "m", wrap: 1 }], p.SS, ["All sources", p.SL.length, lakh(p.slTot), ""])}
        <p class="hint">The ₹${lakh(p.slTot)} lakh above covers every ledger line; the grid's SunSystems column (₹${lakh(p.gridGL)} lakh) covers mapped lines posted in ${p.per}. The ₹${lakh(p.slTot - p.gridGL)} lakh difference is the unmapped product code (₹${lakh(p.unmAmt)} lakh) plus lines posted in another period (₹${lakh(p.othAmt)} lakh).</p>
        ${tbl([{ h: "Journal no.", k: "journal_no" }, { h: "Period", k: "posting_period" }, { h: "Account", k: "account_code" }, { h: "Product", k: "analysis_product" }, { h: "Batch reference", f: (g) => esc(g.source_file) || "—" }, { h: "Entered by", k: "jsrce" }, { h: "Description", k: "description", wrap: 1 }, { h: "Amount", f: (g) => lakh(g.amt), num: 1 }, { h: "Source", f: (g) => pill(g.src, p.SRCDEF.find((d) => d[0] === g.src)[1]) }], p.SL)}`; }
    if (s.id === "S4") { const a = R.all;
      return `<div class="tiles"><div class="tile"><b>${inr(a.TB)}</b><span>expense TB, ${a.L.length} lines</span></div><div class="tile ok"><b>${inr(a.allocated)}</b><span>to ${a.segs.length} segments</span></div><div class="tile"><b>${inr(a.sh)}</b><span>to shareholders' account</span></div><div class="tile ${a.na ? "warn" : "ok"}"><b>${inr(a.na)}</b><span>held back: no rule</span></div></div>
        <h4>Expenses by cost type (₹ lakh)</h4>${tbl([{ h: "Cost type", k: "k" }, { h: "Accounts", k: "c", num: 1 }, { h: "Amount", f: (x) => lakh(x.a), num: 1 }, { h: "Share", f: (x) => pct(a.TB ? x.a / a.TB : 0), num: 1 }], a.types, ["Total", a.L.length, lakh(a.TB), "100.0%"])}
        <h4>Allocation matrix (₹ lakh)</h4>${tbl([{ h: "Account", f: (l) => `${esc(l.t.gl_account)} ${esc(l.t.account_name)}`, wrap: 1 }, { h: "Amount", f: (l) => lakh(l.amt), num: 1 }, { h: "Basis", f: (l) => (l.flag ? pill(l.basis, "ex") : esc(l.basis)) }, ...a.segs.map((s) => ({ h: esc(s), f: (l) => lakh(l.a[s]), num: 1 })), { h: "Share-holders", f: (l) => lakh(l.a.SH), num: 1 }, { h: "Not allocated", f: (l) => lakh(l.a.NA), num: 1 }], a.L, ["Total", lakh(a.TB), "", ...a.segs.map((s) => lakh(a.col(s))), lakh(a.sh), lakh(a.na)])}
        <p>${pill(a.balanced ? "Balanced" : "Out of balance", a.balanced ? "ok" : "ex")} Trial balance ${inr(a.TB)} = segments ${inr(a.allocated)} + shareholders ${inr(a.sh)} + not allocated ${inr(a.na)}</p>`; }
    if (s.id === "S5") return `<p class="lede">${JOURNALS.filter(jApproved).length} of ${JOURNALS.length} approved. Only approved journals go into the SunSystems import file.</p><div class="btns"><button class="btn primary" data-approve-all ${JOURNALS.every(jApproved) ? "disabled" : ""}>Approve all</button><button class="btn" data-dl="import">Download SunSystems import (CSV)</button></div>${JOURNALS.map(journalCard).join("")}`;
    const open = acts().filter(isOpen), jl = JOURNALS.filter((j) => !jApproved(j)), ready = !open.length && !jl.length;
    return `<section class="card"><h3>Checklist</h3>${[["S2 Collections & suspense", STEPS[1]], ["S3 Premium tie-out", STEPS[2]], ["S4 Expense allocation", STEPS[3]], ["S5 Journals & approvals", STEPS[4]]].map(([l, s2]) => { const st = stepState(s2); return `<div class="chk">${pill(st.st, st.c)} ${esc(l)} <span class="sub">${esc(st.note)}</span></div>`; }).join("")}</section>
      <section class="card"><h3>Sign-off</h3>${S.signoff ? `<p>${pill("Signed off", "ok")} by ${esc(cap(S.signoff.by))} on ${dayLbl(S.signoff.day)}. <button class="btn small" data-unsign>Undo</button></p>` : ready ? `<p>Everything is clear.</p><div class="btns"><button class="btn primary" data-signoff>Sign off November</button></div>` : `<p class="hint">Blocked by ${open.length} open action${open.length === 1 ? "" : "s"} and ${jl.length} unapproved journal${jl.length === 1 ? "" : "s"}.</p>`}</section>
      <section class="card"><h3>Downloads</h3>${downloadsList()}</section>`;
  }
  function pageData(embedded) {
    const SP = window.SPEC; const ctl = { sunsystems_gl: R.pas.slTot, bank_statement: R.col.total };
    const body = Object.keys(SP).map((k) => { const d = D[k], s = SP[k];
      return `<details class="in"><summary><b class="num">${k}.csv</b> <span>${esc(s.title)}</span> <span class="sys">Source: ${esc(s.sys)}</span> <span class="sub">v1 · pulled ${dayLbl(0)} 06:31 · ${d.view.length} rows${ctl[k] !== undefined ? ` · control total ${inr(ctl[k])}` : ""}</span></summary><div class="body"><p class="hint">${esc(s.src)}</p>${s.codes ? `<div class="codes"><b>What the codes mean</b><dl>${s.codes.map(([a, v]) => `<dt><code>${esc(a)}</code></dt><dd>${Array.isArray(v) ? v.map(([x, y]) => `<div><b>${esc(x)}</b>: ${esc(y)}</div>`).join("") : esc(v)}</dd>`).join("")}</dl></div>` : ""}${tbl(d.headers.map((h, i) => ({ h: esc(s.up ? FIELD[d.raw[i]] || d.raw[i] : h.replace(/_/g, " ")), k: h, num: (s.num || []).includes(h) })), d.view)}</div></details>`; }).join("");
    return embedded ? `<p class="hint">Every file the Collector agent pulled for November. Open one to see its rows and what its codes mean.</p>${body}` : `<div class="pagehead"><span class="eyebrow">Workflow mode · get data</span><h1>Get data</h1><p class="lede">Every file pulled for November 2026, with its source system, version, row count and control total. Each pull is kept as a version, so the numbers behind a closed month never change.</p></div>${body}`;
  }
  function pageIntegration() {
    const C = [
      ["SunSystems (ERP)", "Premium ledger lines (accounts 4101–4103), premium suspense open items (2290), expense trial balance", "SunSystems Connect web services, a scheduled report export to SFTP, or a read-only database view. Your IT picks one.", "Read-only. Journals go back as an import file your user imports.", `${D.sunsystems_gl.view.length} ledger lines · ${D.suspense_opening.view.length} open items · ${D.expense_tb.view.length} TB lines`],
      ["Policy admin system", "Premium register, receipt register, batch log", "Scheduled MIS extract to SFTP, or the system's reporting API", "Read-only", `${D.pas_premium.view.length} premium rows · ${D.pas_receipts.view.length} receipts · ${D.interface_log.view.length} batches`],
      ["Banks (collection accounts)", "Statements for each collection account", "Host-to-host SFTP or bank API; manual download for the pilot", "Read-only", `${R.col.O.length} credits · ${inr(R.col.total)}`],
      ["Gateways, NACH sponsor bank, banca partners", "Settlement reports, one row per batch", "Dashboard exports or partner SFTP", "Read-only", `${D.settlement_report.view.length} batches`],
      ["Investment system", "Mean funds per segment", "Monthly extract", "Read-only", `${D.drivers.view.length} segments`],
      ["SunSystems journal import (outbound)", "Approved journals only", "CSV in your SunSystems import layout", "Out: file only. Your user imports it.", `${JOURNALS.filter(jApproved).length} of ${JOURNALS.length} journals approved`],
    ];
    return `<div class="pagehead"><span class="eyebrow">Workflow mode · integration test</span><h1>Integration test</h1><p class="lede">Read-only connections in, one journal file out. Run a test to check each connection is reachable, read-only and sending the agreed columns.</p><div class="btns"><button class="btn primary" data-test>Test all connections</button></div></div>
      <div class="grid2">${C.map((c, i) => `<section class="card"><div class="btns" style="justify-content:space-between"><h3>${esc(c[0])}</h3><span id="it-${i}">${pill("Sample connection", "info")}</span></div><p><b>Reads:</b> ${esc(c[1])}</p><p><b>How:</b> ${esc(c[2])}</p><p><b>Direction:</b> ${esc(c[3])}</p><p class="hint">Last pull: ${esc(c[4])}</p></section>`).join("")}</div>
      <section class="card"><h3>SunSystems fields we read</h3>${tbl([{ h: "Field", f: (r) => `<code>${r[0]}</code>` }, { h: "What it is", k: 1, f: (r) => esc(r[1]), wrap: 1 }, { h: "Used for", f: (r) => esc(r[2]), wrap: 1 }], [["Account", "The ledger account", "Premium type (first-year, renewal, single); suspense; expense accounts"], ["Period", "The month a line belongs to", "Cut-off checks"], ["Journal number and line", "Which journal posted the line", "Duplicate postings; audit trail"], ["Entered by", "The batch interface or the person who keyed it", "Separating batch postings from manual journals"], ["Batch reference", "The policy-system batch behind the line", "Tracing each line to its batch"], ["Amount and Dr/Cr", "Amount with a debit or credit marker", "Signed amounts"], ["Reporting codes", "Branch, product, cost centre, segment", "Product and segment totals"], ["Open / matched marker", "Whether a suspense item is still open", "Which suspense items to chase"]])}<p class="hint">Every SunSystems site exports slightly differently; we map your extract during set-up.</p></section>`;
  }
  function pageConfig() {
    return `<div class="pagehead"><span class="eyebrow">Workflow mode · config</span><h1>Config</h1><p class="lede">Set up once, changed with approval. The agents follow these: who owns what, when to remind, and who to escalate to.</p></div>
      <section class="card"><h3>Owners, reminders and escalation</h3>${tbl([{ h: "Owner", k: 0 , f: (r) => esc(r[0]) }, { h: "Reminder", f: () => "On the due day, 09:00" }, { h: "Escalate (1 day overdue)", f: (r) => esc(r[1][0]) }, { h: "Escalate (2 days overdue)", f: (r) => esc(r[1][1]) }], Object.entries(ESCALATE))}<p class="hint">Any action still open on D+5 goes into the CFO's daily note. Replies by email update the action; no one has to log in.</p></section>
      <section class="card"><h3>Product map</h3>${tbl([{ h: "SunSystems product code", k: "analysis_product" }, { h: "Product", k: "product_name" }, { h: "Segment", k: "segment" }], D.product_map.rows)}<p class="hint">Flexi Goal Secure (FGS) is missing on purpose: it shows what happens when a new product launches before the map is updated.</p></section>
      <section class="card"><h3>Account map</h3>${tbl([{ h: "Account", k: "account_code" }, { h: "Name", k: "account_name" }, { h: "Premium type", k: "premium_type" }], D.account_map.rows)}</section>
      <section class="card"><h3>Allocation policy</h3>${tbl([{ h: "Account", k: "gl_account" }, { h: "Cost type", k: "cost_type" }, { h: "Basis", k: "basis" }, { h: "Driver", k: "driver" }, { h: "Note", k: "note" }], D.allocation_policy.rows)}</section>
      <section class="card"><h3>Demo controls</h3><p class="hint">Reset clears every reply, handoff, email, approval and the sign-off for everyone using this demo.</p><div class="btns"><button class="btn" data-reset>Reset the demo</button></div></section>`;
  }

  /* ---------- downloads ---------- */
  function dl(k) {
    if (k === "collections") return download("collections_recon_wp.csv", csv(["Date", "Bank account", "Reference", "Narration", "Amount", "Result", "Rule", "Matched receipts", "Why"], R.col.O.map((o) => [o.b.txn_date, o.b.bank_account, o.b.utr_ref, o.b.narration, o.amt.toFixed(2), o.status === "auto" ? "Matched" : o.status === "suggest" ? "Suggested" : o.kind, o.rule, o.recs.map((x) => x.receipt_no + " " + x.policy_no).join("; "), o.note])));
    if (k === "tieout") return download("premium_tieout_wp.csv", csv(["Product", "Segment", "Premium type", "Policies", "Policy system", "SunSystems", "Difference", "Explained by", "Status"], R.pas.rows.map((r) => [r.name, r.seg, r.t, r.cnt || "", r.pa.toFixed(2), r.ga.toFixed(2), r.diff.toFixed(2), r.ex.map((e) => e.why).join("; "), r.st])));
    if (k === "jsource") return download("premium_by_journal_source.csv", csv(["Journal no.", "Period", "Account", "Product", "Batch reference", "Entered by", "Description", "Amount", "Source"], R.pas.SL.map((g) => [g.journal_no, g.posting_period, g.account_code, g.analysis_product, g.source_file, g.jsrce, g.description, g.amt.toFixed(2), g.src])));
    if (k === "allocation") return download("allocation_matrix.csv", csv(["Account", "Name", "Amount", "Basis", ...R.all.segs, "Shareholders", "Not allocated"], R.all.L.map((l) => [l.t.gl_account, l.t.account_name, l.amt.toFixed(2), l.basis, ...R.all.segs.map((s) => l.a[s].toFixed(2)), l.a.SH.toFixed(2), l.a.NA.toFixed(2)])));
    if (k === "actions") return download("actions_audit_trail.csv", csv(["Action ID", "Area", "Action", "Amount", "Who has it", "Due", "Status", "History"], acts().map((a) => [a.id, a.area, a.title, a.amount.toFixed(2), a.assignee, a.due, a.status, a.history.map((h) => `${dayLbl(h.day)} ${h.by}: ${h.kind} ${h.note}`).join(" | ")])));
    if (k === "import") { const ap = JOURNALS.filter(jApproved); if (!ap.length) return toast("No journals are approved yet, so the import file would be empty."); return download("sunsystems_journal_import.csv", ENG.journalImportCSV(ap)); }
    if (k === "data") return download("data_pull_log.csv", csv(["File", "Source system", "Version", "Rows"], Object.keys(window.SPEC).map((f) => [f + ".csv", window.SPEC[f].sys, "v1", D[f].view.length])));
    if (k === "pack") return download("close_pack_summary.csv", csv(["Step", "Status", "Note"], STEPS.map((s) => { const st = stepState(s); return [`${s.id} ${s.name}`, st.st, st.note]; }).concat([["Sign-off", S.signoff ? "Signed off" : "Not signed off", S.signoff ? `${S.signoff.by} on ${dayLbl(S.signoff.day)}` : ""]])));
  }

  /* ---------- router ---------- */
  const NAV = { pitch: [["#/pitch", "The pitch"], ["#/comments", "Comments"]], agent: [["#/agent", "Agent mode"], ["#/comments", "Comments"]], oldagent: [["#/", "Cockpit"], ["#/mail", "Messages"], ["#/actions", "Actions"], ["#/story", "Story"], ["#/how", "How it runs"], ["#/comments", "Comments"]], workflow: [["#/wf", "Board"], ["#/wf/m", "November 2026"], ["#/wf/integration", "Integration test"], ["#/wf/data", "Get data"], ["#/wf/config", "Config"], ["#/story", "Story"], ["#/comments", "Comments"]] };
  let HOW = "";
  function route() {
    const h = location.hash || "#/"; const parts = h.slice(2).split("/").filter(Boolean);
    if (parts[0] === "pitch" && MODE !== "pitch") { MODE = "pitch"; setPref("mode2", MODE); }
    if (parts[0] === "wf" && MODE !== "workflow") { MODE = "workflow"; setPref("mode2", MODE); }
    if ((!parts.length || ["agent", "mail", "actions", "a"].includes(parts[0])) && MODE !== "agent") { MODE = "agent"; setPref("mode2", MODE); }
    renderTop(h);
    let html = "";
    if (!parts.length || parts[0] === "agent") html = `<div id="agentmode"></div>`;
    else if (parts[0] === "cockpit") html = pageCockpit();
    else if (parts[0] === "mail") html = pageMail(parts[1]);
    else if (parts[0] === "actions") html = pageActions();
    else if (parts[0] === "a") html = pageAction(decodeURIComponent(parts.slice(1).join("/")));
    else if (parts[0] === "story") html = `<div id="story"></div>`;
    else if (parts[0] === "pitch") html = `<div id="pitch"></div>`;
    else if (parts[0] === "comments") html = pageComments();
    else if (parts[0] === "how") html = `<div class="pagehead"><span class="eyebrow">How it runs</span><h1>Agents, program and your team</h1></div>${HOW}`;
    else if (parts[0] === "wf") {
      if (!parts[1]) html = pageBoard(); else if (parts[1] === "m") html = pageMonth(); else if (parts[1] === "s") html = pageStep(parts[2], parts[3]);
      else if (parts[1] === "integration") html = pageIntegration(); else if (parts[1] === "data") html = pageData(false); else if (parts[1] === "config") html = pageConfig();
    }
    $("#main").innerHTML = html || "<p>Page not found. <a href='#/'>Go to the cockpit</a>.</p>";
    if (parts[0] === "story") window.STORY.render($("#story"), { R, ACTIONS, JOURNALS, inr, lakh, esc, pill });
    if (parts[0] === "pitch") window.PITCH.render($("#pitch"));
    if (!parts.length || parts[0] === "agent") window.AGENTMODE.mount($("#agentmode"));
    document.body.classList.toggle("pitchmode", parts[0] === "pitch");
    renderComments();
  }
  function renderTop(h) {
    $("#nav").innerHTML = (NAV[MODE] || NAV.agent).map(([href, l]) => `<a href="${href}" ${h === href || (href !== "#/" && h.startsWith(href + "/") && href !== "#/wf") || (href === "#/wf" && h === "#/wf") ? 'aria-current="page"' : ""}>${l}</a>`).join("");
    document.querySelectorAll("[data-mode-btn]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.modeBtn === MODE));
    $("#viewas").innerHTML = TEAMS.map((t) => `<option${t === VIEWAS ? " selected" : ""}>${esc(t)}</option>`).join("");
    $("#clock").textContent = `November close · ${dayLbl(S.clock)}`;
    $("#who").textContent = API ? `Signed in as ${cap(USER)}` : "Local preview (changes stay in this browser)";
  }

  /* ---------- comments (feedback on the demo itself) ---------- */
  let COMMENTS_OPEN = false, COMMENTS_ALL = false;
  function renderComments() {
    const box = $("#comments"); if (!box) return;
    const list = (S.comments || []).filter((c) => COMMENTS_ALL || c.page === (location.hash || "#/")).slice().reverse();
    const n = (S.comments || []).filter((c) => c.status !== "Done").length;
    $("#cbtn").textContent = `Leave a comment${n ? ` (${n} open)` : ""}`;
    box.hidden = !COMMENTS_OPEN;
    if (!COMMENTS_OPEN) return;
    box.innerHTML = `<div class="btns" style="justify-content:space-between"><h3>Comments on this demo</h3><button class="btn small" data-cclose>Close</button></div>
      <p class="hint">Leave feedback on the page you're looking at. Claude reads these and picks them up. Not part of the demo story.</p>
      <textarea id="ctext" rows="3" placeholder="What should change on this page?"></textarea>
      <div class="btns"><button class="btn primary small" data-cpost>Post comment</button><label class="chk"><input type="checkbox" id="call" ${COMMENTS_ALL ? "checked" : ""}> Show all pages</label></div>
      <div class="thread">${list.length ? list.map((c) => `<div class="mail ${c.status === "Done" ? "" : "mine"}"><div class="hd"><span class="from">${esc(cap(c.by))}</span><span>${esc(c.pageTitle || c.page)}</span><span class="num">${esc(new Date(c.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }))}</span>${pill(c.status, c.status === "Done" ? "ok" : c.status === "Picked up" ? "agent" : "sug")}</div><div class="bd">${esc(c.text)}</div>${c.reply ? `<div class="sub"><b>Claude:</b> ${esc(c.reply)}</div>` : ""}</div>`).join("") : '<p class="empty">No comments here yet.</p>'}</div>`;
  }

  function pageComments() {
    const list = (S.comments || []).slice().reverse();
    return `<div class="pagehead"><span class="eyebrow">Feedback on this demo</span><h1>Comments</h1><p class="lede">Write anything you want changed: wording, numbers, layout, flow. Claude reads these, makes the changes and marks them Picked up or Done. You can also comment from any page with the <b>Leave a comment</b> button at the top; it records which page you were on.</p></div>
      <section class="card"><label for="cpage-text"><b>New comment</b></label><textarea id="cpage-text" rows="4" style="width:100%;border:1px solid var(--line);border-radius:6px;padding:8px;background:var(--surface)" placeholder="e.g. On S3, show amounts in crore as well as lakh"></textarea><div class="btns"><button class="btn primary" data-cpost-page>Post comment</button></div></section>
      <section class="card"><h3>All comments (${list.length})</h3>${list.length ? `<div class="thread">${list.map((c) => `<div class="mail ${c.status === "Done" ? "" : "mine"}"><div class="hd"><span class="from">${esc(cap(c.by))}</span><span>${c.page && c.page !== "#/comments" ? `<a href="${esc(c.page)}">${esc(c.pageTitle || c.page)}</a>` : "General"}</span><span class="num">${esc(new Date(c.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }))}</span>${pill(c.status, c.status === "Done" ? "ok" : c.status === "Picked up" ? "agent" : "sug")}</div><div class="bd">${esc(c.text)}</div>${c.reply ? `<div class="sub"><b>Claude:</b> ${esc(c.reply)}</div>` : ""}</div>`).join("")}</div>` : '<p class="empty">No comments yet.</p>'}</section>`;
  }

  /* ---------- events ---------- */
  document.addEventListener("click", async (e) => {
    const t = e.target.closest("button,[data-mode-btn]"); if (!t) return;
    const d = t.dataset;
    if ("openComments" in d) { COMMENTS_OPEN = true; renderComments(); $("#ctext")?.focus(); return; }
    if ("cpostPage" in d) { const text = $("#cpage-text").value.trim(); if (!text) { toast("Write your comment first."); return; } await send([{ op: "comment", page: "#/comments", pageTitle: "General", text }]); toast("Comment saved. Claude will pick it up."); return; }
    if (t.id === "cbtn") { COMMENTS_OPEN = !COMMENTS_OPEN; renderComments(); if (COMMENTS_OPEN) $("#ctext")?.focus(); return; }
    if ("cclose" in d) { COMMENTS_OPEN = false; renderComments(); return; }
    if ("cpost" in d) { const text = $("#ctext").value.trim(); if (!text) { toast("Write your comment first."); return; } const title = ($("#main h1")?.textContent || "").trim(); await send([{ op: "comment", page: location.hash || "#/", pageTitle: title.slice(0, 180), text }]); COMMENTS_OPEN = true; renderComments(); toast("Comment saved. Claude will pick it up."); return; }
    if (d.modeBtn || d.mode) { MODE = d.modeBtn || d.mode; setPref("mode2", MODE); location.hash = MODE === "agent" ? "#/agent" : MODE === "pitch" ? "#/pitch" : "#/wf"; route(); return; }
    if ("kickoff" in d) { await send(kickoffOps()); toast("Morning emails sent by the agents"); return; }
    if ("advance" in d) { const day = S.clock + 1; const ops = [{ op: "clock", value: day }, ...cycleOps(day)]; await send(ops); const sent = ops.filter((o) => o.op === "mail" && o.mail.kind !== "status").length; toast(`${dayLbl(day)}: ${sent} reminder${sent === 1 ? "" : "s"} and escalation${sent === 1 ? "" : "s"} sent`); return; }
    if (d.reply) { const a = act(d.reply); const ops = replyOps(d.reply, quickFor(a)[+d.choice], d.mail); S.actions[d.reply] = { ...(S.actions[d.reply] || { history: [] }), status: quickFor(a)[+d.choice][1] }; maybeSignoffRequest(ops); await send(ops); toast(`Replied "${quickFor(a)[+d.choice][0]}". The agent updated the action.`); return; }
    if (d.ask) { const q = $("#q-" + CSS.escape(d.ask)).value.trim(); if (!q) { toast("Type your question first."); return; } await send(questionOps(d.ask, q)); toast("The triage agent answered. See Emails about this."); return; }
    if (d.handoff) { const to = $("#h-" + CSS.escape(d.handoff)).value, note = $("#hn-" + CSS.escape(d.handoff)).value.trim(); await send(handoffOps(d.handoff, to, note)); toast(`Handed to ${to}. The agent emailed them.`); return; }
    if (d.approve || d.unapprove) { const ops = [{ op: "journal", id: d.approve || d.unapprove, approved: !!d.approve }]; if (d.approve) { S.journals[d.approve] = { approved: true }; maybeSignoffRequest(ops); } await send(ops); return; }
    if ("approveAll" in d) { const ops = JOURNALS.filter((j) => !jApproved(j)).map((j) => ({ op: "journal", id: j.id, approved: true })); JOURNALS.forEach((j) => (S.journals[j.id] = { approved: true })); maybeSignoffRequest(ops); ops.push(mailOp({ from: "Close agent", to: "Finance: GL team", kind: "import", subject: "Approved journals ready to import into SunSystems", body: `The financial controller approved ${JOURNALS.length} journals. The import file is on the S5 Journal step. Import it with your SunSystems user.\n\nClose agent` })); await send(ops); toast("All journals approved. The GL team has been sent the import file."); return; }
    if ("signoff" in d) { await send([{ op: "signoff", note: "Signed off" }, mailOp({ from: "Close agent", to: "CFO", cc: "Financial controller", kind: "status", subject: "November close signed off", body: `The financial controller signed off the November close on ${dayLbl(S.clock)}. The close pack is frozen and available on the board.\n\nClose agent` })]); toast("Signed off. The CFO has been told."); return; }
    if ("unsign" in d) { await send([{ op: "signoff", undo: true }]); return; }
    if (d.dl) { dl(d.dl); return; }
    if (d.rerun) { toast(`${d.rerun} re-ran on the same files: same result.`); return; }
    if ("test" in d) { for (let i = 0; i < 6; i++) { const el = $("#it-" + i); if (el) { el.innerHTML = pill("Testing…", "sug"); await new Promise((r) => setTimeout(r, 250)); el.innerHTML = pill("Reachable · read-only · columns OK", "ok"); } } toast("Sample connections checked. Real tests run against your systems during set-up."); return; }
    if ("reset" in d) { if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "Click again to reset for everyone"; return; } await send([{ op: "reset" }]); toast("Demo reset."); return; }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "call") { COMMENTS_ALL = e.target.checked; renderComments(); return; } if (e.target.id === "viewas") { VIEWAS = e.target.value; setPref("viewas", VIEWAS); route(); } });

  /* ---------- boot ---------- */
  (async function boot() {
    try {
      D = await ENG.loadAll("/data/");
      R = { col: ENG.collections(D), pas: ENG.pasgl(D), all: ENG.alloc(D) };
      ACTIONS = [...R.col.issues, ...R.pas.issues, ...R.all.issues];
      JOURNALS = [...R.col.journals, ...R.pas.journals, ...R.all.journals];
      try { const me = await fetch("/api/me", { cache: "no-store" }); if (me.ok && (me.headers.get("content-type") || "").includes("json")) { const j = await me.json(); USER = j.user; USERS = j.users; API = true; } } catch { /* local preview */ }
      await loadState();
      try { HOW = await (await fetch("/how.html")).text(); } catch { HOW = ""; }
      if (!location.hash) location.replace("#/pitch");
      window.addEventListener("hashchange", route);
      route();
      if (API) setInterval(() => loadState(true), 15000);
    } catch (err) { $("#main").innerHTML = `<p>Couldn't start the demo: ${esc(err.message)}</p>`; }
  })();
})();
