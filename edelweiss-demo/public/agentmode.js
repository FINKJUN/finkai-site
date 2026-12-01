/* Agent mode: one page, three problems. Each problem is a left-to-right workflow (like an n8n canvas):
   sources → workflow → agent → your people → agent closes → journal. A day selector shows the
   state of every step, who has each open item, and what happens next. Data: scenario.js. */
(function () {
  "use strict";
  let tab = "collections", day = 1, sel = null, openItem = null;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const inr = (v) => "₹" + Number(v).toLocaleString("en-IN");
  const LEAD = { "Collections team": "Collections lead", "Branch operations": "Collections lead", "Policy servicing": "Head of operations", "Finance approver": "Financial controller", "Policy system IT": "Head of IT", "GL team": "GL lead", "Finance systems": "GL lead", "Investment operations": "Head of investments", "Collections lead": "Financial controller", "Financial controller": "CFO" };

  function counts(items) {
    const S = window.SCN; const st = items.map((i) => ({ i, s: S.statusAt(i, day) }));
    const started = st.filter((x) => x.s.last);
    const closed = st.filter((x) => x.s.closed);
    const open = started.filter((x) => !x.s.closed);
    const agentSent = items.filter((i) => i.ev.some((e) => e[0] <= day && e[2] === "Close agent")).length;
    const replied = items.filter((i) => i.ev.some((e) => e[0] <= day && e[2] !== "Close agent" && e[2] !== "Workflow")).length;
    const waiting = open.length;
    const overdue = open.filter((x) => x.i.due < day).length;
    return { st, started, closed, open, agentSent, replied, waiting, overdue };
  }

  function nodes(p, k) {
    const total = p.items.length;
    const jr = { collections: "Refund, charge and reversal journals", premium: "Duplicate-posting reversal", allocation: "Allocation journal by segment" }[p.key];
    const rule = { collections: "Match receipt ↔ aggregator payment ↔ settlement ↔ bank", premium: "Tie policy system to SunSystems by product and premium type; trace each difference to its batch", allocation: "Apply the board policy to every account; balance to the trial balance" }[p.key];
    const ruleOut = { collections: `${p.volume?.auto || ""} of ${p.volume?.receipts || ""} matched · ${p.volume?.exc || ""} exceptions`, premium: `11 product lines · 5 differences`, allocation: "₹929.80 lakh allocated · 1 account held back" }[p.key];
    const allDone = k.closed.length === total;
    return [
      { id: "trig", kind: "trigger", title: "Every morning, 06:30", line: "Starts the run", st: "done", what: "The agent starts the run every morning during the month, and on close days. Nothing waits for month-end." },
      { id: "src", kind: "source", title: "Read the sources", line: `${p.sources.length} sources, read-only`, st: "done", list: p.sources, what: "The agent logs in to each system with its own read-only user and pulls the latest data. It checks every file arrived and the totals agree before anything runs." },
      { id: "rule", kind: "rule", title: "Workflow (rules)", line: ruleOut, st: "done", what: rule + ". Same rules every time: the same input gives the same answer, and an auditor can re-run it." },
      { id: "agent1", kind: "agent", title: "Agent: work out who and why", line: `${total} items need a person${p.volume?.people ? ` (showing ${total} of ${p.volume.people})` : ""}`, st: "done", what: "For each exception, the agent gathers the evidence (bank line, payment, batch, ticket), works out the likely cause and who owns it." },
      { id: "agent2", kind: "agent", title: "Agent: email the owner", line: `${k.agentSent} of ${total} sent`, st: k.agentSent ? (k.agentSent === total ? "done" : "run") : "wait", what: "One clear email or ticket note per item: what happened, the evidence, what's needed, and a due date. Reminders on the due day; escalation a day later." },
      { id: "human", kind: "human", title: "Your people reply", line: `${k.replied} replied · ${k.open.length} waiting${k.overdue ? ` · ${k.overdue} overdue` : ""}`, st: k.open.length ? (k.overdue ? "late" : "run") : "done", what: "People reply to the email: Confirm, Done, Approve, or a question. No login, no new system." },
      { id: "agent3", kind: "agent", title: "Agent: apply, re-check, close", line: `${k.closed.length} of ${total} closed`, st: allDone ? "done" : k.closed.length ? "run" : "wait", what: "The agent reads the reply, applies it, re-runs the check and closes the item. If the reply doesn't settle it, it asks again or escalates." },
      { id: "jrnl", kind: "output", title: "Journal for approval", line: allDone ? `${jr}: ready` : `${jr}: building`, st: allDone ? "done" : "wait", what: "Balanced journals go to the financial controller for one-click approval, then into the SunSystems import file. Nothing posts without approval." },
    ];
  }

  const ICON = { trigger: "⏱", source: "⇩", rule: "≡", agent: "◆", human: "●", output: "✓" };
  const KIND = { trigger: "Trigger", source: "Data", rule: "Workflow", agent: "Agent", human: "Your team", output: "Output" };
  const STL = { done: ["Done", "ok"], run: ["In progress", "agent"], wait: ["Not yet", "info"], late: ["Overdue item", "ex"] };

  function nextStep(x) {
    const it = x.i, s = x.s;
    if (it.due > day) return `Waiting on ${it.owner}, due D+${it.due}.`;
    if (it.due === day) return `Due today: reminder to ${it.owner} at 09:00.`;
    return `Overdue: escalated to ${LEAD[it.owner] || "the controller"}.`;
  }

  function render(el) {
    const S = window.SCN; const p = S.P[tab]; const k = counts(p.items); const N = nodes(p, k);
    const pct = Math.round((k.closed.length / p.items.length) * 100);
    const selNode = N.find((n) => n.id === sel);
    el.innerHTML = `<div class="pagehead"><span class="eyebrow">Agent mode · November 2026 close · sample data</span><h1>What the agent is doing, and what's waiting on people</h1></div>
      <div class="amtop"><nav class="tabs" aria-label="Problems">${S.order.map((key) => { const q = S.P[key]; const kk = counts(q.items); return `<a href="#/agent" data-tab="${key}" ${key === tab ? 'aria-current="page"' : ""}>${q.n}. ${esc(q.short)} <span class="pill ${kk.open.length ? "sug" : "ok"}">${kk.open.length ? kk.open.length + " open" : "all closed"}</span></a>`; }).join("")}</nav>
        <div class="daysel" role="group" aria-label="Show status on">Status on ${[0, 1, 2, 3].map((d) => `<button class="${d === day ? "on" : ""}" data-day="${d}">D+${d}</button>`).join("")}</div></div>
      <div class="canvas" role="list">${N.map((n, i) => `${i ? '<span class="edge" aria-hidden="true"></span>' : ""}<button role="listitem" class="node ${n.kind} ${n.st}${sel === n.id ? " sel" : ""}" data-node="${n.id}"><span class="nk"><i>${ICON[n.kind]}</i>${KIND[n.kind]}</span><b>${esc(n.title)}</b><span class="nl">${esc(n.line)}</span><span class="pill ${STL[n.st][1]}">${STL[n.st][0]}</span></button>`).join("")}</div>
      ${selNode ? `<section class="card nodeinfo"><div class="btns" style="justify-content:space-between"><h3>${esc(selNode.title)}</h3><button class="btn small" data-node="">Close</button></div><p>${esc(selNode.what)}</p>${selNode.list ? `<ul class="chips">${selNode.list.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}</section>` : `<p class="hint">Click any step to see what it does.</p>`}
      <div class="amgrid">
        <section class="card"><h3>Status at D+${day}</h3>
          <div class="prog"><span style="width:${pct}%"></span></div>
          <p><b>${k.closed.length} of ${p.items.length}</b> items closed · <b>${k.open.length}</b> open${k.overdue ? ` · <span class="pill ex">${k.overdue} overdue</span>` : ""}</p>
          <h4>Next steps</h4>${k.open.length ? `<ul class="plain">${k.open.map((x) => `<li><b>${esc(x.i.title)}</b><br><span class="sub">${esc(nextStep(x))}</span></li>`).join("")}</ul>` : `<p class="empty">Nothing open. Journal ready for approval.</p>`}</section>
        <section class="card"><h3>Items that needed a person</h3>
          <div class="tw"><table class="t"><thead><tr><th>Item</th><th class="r">Amount</th><th>With</th><th>Due</th><th>Status</th></tr></thead><tbody>
          ${k.st.map((x) => { const s = x.s; const c = s.closed ? "ok" : !s.last ? "info" : x.i.due < day ? "ex" : "sug";
            return `<tr class="click" data-item="${x.i.id}"><td><b>${esc(x.i.title)}</b><div class="sub">${esc(x.i.type)}</div></td><td class="r num">${x.i.amount ? inr(x.i.amount) : "—"}</td><td>${esc(x.i.owner)}</td><td class="num">D+${x.i.due}</td><td><span class="pill ${c}">${esc(s.st)}</span></td></tr>
            ${openItem === x.i.id ? `<tr><td colspan="5"><div class="thread">${x.i.ev.filter((e) => e[0] <= day).map((e) => `<div class="msg ${e[2] === "Close agent" ? "ag" : e[2] === "Workflow" ? "msgsys" : "hu"}"><span class="who2">${esc(e[2])} · D+${e[0]} ${e[1]}</span>${esc(e[3])}</div>`).join("") || '<p class="empty">Nothing yet on this day.</p>'}</div></td></tr>` : ""}`; }).join("")}
          </tbody></table></div><p class="hint">Click an item to see the agent's messages and the replies.</p></section>
      </div>`;
  }

  function mount(el) {
    el.onclick = (e) => {
      const t = e.target.closest("[data-tab],[data-day],[data-node],[data-item]"); if (!t) return;
      e.preventDefault();
      if (t.dataset.tab) { tab = t.dataset.tab; sel = null; openItem = null; }
      else if (t.dataset.day !== undefined) day = +t.dataset.day;
      else if (t.dataset.node !== undefined) sel = t.dataset.node === sel ? null : t.dataset.node || null;
      else if (t.dataset.item) openItem = openItem === t.dataset.item ? null : t.dataset.item;
      render(el);
    };
    render(el);
  }
  window.AGENTMODE = { mount };
})();
