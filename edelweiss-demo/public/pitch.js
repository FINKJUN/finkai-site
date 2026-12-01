/* Presenter view: the CFO story, one slide at a time. Arrow keys or Back/Next; N shows what to say.
   Every item and amount comes from scenario.js, the same data the agent-mode page shows. */
(function () {
  "use strict";
  let idx = 0, notes = false;
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const li = (a) => a.map((x) => `<li>${x}</li>`).join("");
  const thread = (msgs) => `<div class="chat">${msgs.map(([k, who, text]) => `<div class="msg ${k}"><span class="who2">${esc(who)}</span>${esc(text)}</div>`).join("")}</div>`;
  const table = (head, rows, cls = "") => `<div class="tw"><table class="t pt ${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

  function slides() {
    const { P } = window.SCN; const c = P.collections, p = P.premium, a = P.allocation;
    const agentDoes = {
      "Paid twice": "Finds both payments, links the customer's ticket, gets the refund approved, raises it with the aggregator, updates the ticket.",
      "Free-look cancellation": "Checks the cancellation is recorded, gets the refund amount, gets approval, prepares the premium reversal.",
      "Proposal rejected": "Gets the deposit refund approved and tracks it to the bank.",
      "No policy reference": "Matches the UPI ID, mobile and amount to a renewal that's due, and asks collections to confirm.",
      "Settlement short": "Pulls the aggregator's chargeback and refund report, explains the gap, prepares the journal.",
      "Returns and bounces": "Tells policy servicing to reverse the receipt and contact the customer before the grace period ends.",
    };
    return [
      { kicker: "We understand your close", title: "Your close takes 18–20 days. Three problems account for 12–15 of them.",
        body: `<div class="three">
          <div class="pcard"><span class="pn">1</span><h3>Money in doesn't match policies</h3><p>Payment links, QR, app, NACH, bank partners and branches. Matched to policies and the bank by hand. Refunds and double payments chased by email.</p><p class="days">4–5 days</p></div>
          <div class="pcard"><span class="pn">2</span><h3>Premium in SunSystems doesn't match the policy system</h3><p>Rejected batches, duplicate batches and unmapped new products, found at month-end and traced by hand.</p><p class="days">4–5 days</p></div>
          <div class="pcard"><span class="pn">3</span><h3>Expenses split across segments in Excel</h3><p>A model rebuilt every month; late entries mean doing it again; no what-if, no product view.</p><p class="days">4–5 days</p></div></div>
          <p class="big">In all three, the slow part isn't the arithmetic. It's finding the exceptions and getting the right people to resolve them.</p>
          <p class="fine">Day counts are our working assumption from your call; we confirm them with your team in week one.</p>`,
        say: "Play back what he told you: 18–20 days, manual, recons are a pain, SunSystems, rolls into the listed parent. Ask which of the three hurts most." },

      { kicker: "What is an agent?", title: "A digital team member that uses the rules, then gets the work closed.",
        body: `<div class="three">
          <div class="pcard"><h3>A program <small class="muted">(the workflow)</small></h3><ul class="plain">${li(["Follows fixed rules", "Same answer every time; your auditor can re-run it", "Produces a list of exceptions, <b>and stops there</b>"])}</ul></div>
          <div class="pcard agentc"><h3>An agent</h3><ul class="plain">${li(["Takes the exception list and works through it", "Knows who owns each item and writes to them with the evidence", "Understands the reply and acts on it", "Answers questions, follows up, escalates", "Re-checks and prepares the journal"])}</ul></div>
          <div class="pcard humanc"><h3>Your people</h3><ul class="plain">${li(["Decide: confirm, approve, sign off", "Reply to an email or a ticket; no new system", "Stay in control: nothing posts without approval"])}</ul></div></div>
          <p class="big">Think of it as a diligent junior accountant who never forgets to follow up, working inside rules your auditor can check.</p>`,
        say: "The program is the calculator. The agent is the person who takes the calculator's output and gets everyone to act on it." },

      { kicker: "How the agent joins your team", title: "It gets its own user in each system, with only the access it needs.",
        body: `${table(["System", "The agent's user", "What it can do", "What it can't"], [
            ["<b>Email and Teams</b>", "close.agent@ your domain", "Write to owners, read their replies", "Write to anyone outside the company"],
            ["<b>SunSystems</b>", "Read-only user", "Read ledger, suspense and trial balance", "Post anything. Approved journals go as an import file your user imports"],
            ["<b>Policy system</b>", "Report user", "Read receipts, premium register, batch log", "Change policies"],
            ["<b>Payment aggregator</b> (e.g. Razorpay)", "Dashboard user", "Read payments, settlements, chargebacks; raise a refund once approved", "Refund without an approval"],
            ["<b>Service desk</b>", "Agent user", "Read refund tickets, add notes, reply to the customer", "Close a ticket without the refund settling"],
            ["<b>Bank portals</b>", "View-only", "Read statements", "Make payments"]])}
          <p class="big">Every action is logged under the agent's own name, like any other employee. You can switch it off.</p>`,
        say: "This answers 'how does it actually work in our systems?' It is a new team member with a login, a narrow role, and an audit trail." },

      { kicker: `Problem 1 · ${c.name}`, title: "Six ways money comes in. Each is matched differently.",
        body: `${table(["Channel", "Receipts in Nov", "What identifies the policy", "How it reaches the bank"], c.channels.map((r) => [`<b>${esc(r[0])}</b>`, `<span class="num">${r[1]}</span>`, esc(r[2]), esc(r[3])]))}
          <div class="flowline mini"><div class="fstep"><b>Policy system receipt</b></div><i>↔</i><div class="fstep"><b>Aggregator payment</b></div><i>↔</i><div class="fstep"><b>Settlement batch</b><span>net of charges</span></div><i>↔</i><div class="fstep"><b>Bank statement</b><span>the BRS</span></div></div>
          <p class="big">The workflow matches all four, every morning. In November: <b>${c.volume.receipts}</b> receipts, ${c.volume.value}. <b>${c.volume.auto}</b> (${c.volume.autoPct}) match by rule. Of ${c.volume.exc} exceptions, ${c.volume.autoCleared} clear on their own the next day. <b>${c.volume.people} need a person</b>, and that's where the agent comes in.</p>`,
        say: "This is the bank reconciliation he knows, done four ways at once and every day. Then pivot: the rules handle 99%; the pain is the 37 that need people." },

      { kicker: `Problem 1 · ${c.name}`, title: "What goes wrong, and what the agent does about it.",
        body: table(["What happens", "Why it's a problem", "What the agent does"], c.issues.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1]), esc(agentDoes[r[0]] || "")])),
        say: "Pick the double payment and the free-look refund; every CFO recognises them. The customer is waiting while finance chases." },

      { kicker: "Problem 1 · the agent at work", title: "A customer pays ₹30,000 twice and asks for a refund.",
        body: thread([
          ["hu", "Customer → service desk · 13 Nov · ticket SR-48213", "I paid my renewal premium of ₹30,000 twice on 12 Nov. Please refund the extra amount."],
          ["ag", "Close agent → ticket SR-48213 (internal note) · D+0 07:10", "Confirmed duplicate on policy EL12300131: ₹30,000 by payment link at 10:02 and ₹30,000 by QR at 10:05. Both settled to our account on 13 Nov. The policy system has one receipt; the second ₹30,000 is in suspense."],
          ["ag", "Close agent → finance approver · D+0 08:00", "Refund needed: ₹30,000 to the customer's original payment method (ticket SR-48213). Evidence attached: both payments, the settlement and the bank line. Approve?"],
          ["hu", "Finance approver · D+0 15:20", "Approved."],
          ["ag", "Close agent → aggregator and ticket · D+0 15:25", "Refund raised for the second payment. Customer told: \"Your refund of ₹30,000 is on its way and will reach you in 5–7 working days.\" Journal prepared: suspense to refund payable."],
          ["ag", "Close agent · D+1 10:00", "Refund settled. Ticket SR-48213 closed. Suspense cleared."]]),
        say: "Read it out. Today this is a ticket bouncing between service and finance for a week. Here the agent links the ticket to the bank evidence and gets one approval." },

      { kicker: `Problem 2 · ${p.name}`, title: "Why premium in SunSystems stops agreeing with the policy system.",
        body: `${table(["Cause", "What actually happens"], p.causes.map((r) => [`<b>${esc(r[0])}</b>`, esc(r[1])]))}
          <p class="big">The workflow ties every product and premium type, every morning, and points to the batch behind each difference. In November, 13 batches and 11 product lines: <b>5 differences</b>, each with an owner.</p>`,
        say: "Spend time on the new-product row: it's the one finance teams underestimate, because the total looks right and the segment split is wrong." },

      { kicker: "Problem 2 · the agent at work", title: "A rejected batch and a new product, both fixed the same day.",
        body: thread([
          ["ag", "Close agent → policy system IT · D+0 06:45", "Renewal batch RN-FDP-W2 (Flexi Dream, 870 policies, ₹75.20 lakh) was rejected by SunSystems overnight: invalid analysis code on every line. Policy list attached. Can you fix and resubmit today?"],
          ["hu", "Policy system IT · D+0 11:40", "Fixed the code mapping and resubmitted."],
          ["ag", "Close agent · D+0 11:55", "Received and posted. Flexi Dream renewals now tie at ₹185.60 lakh in both systems. Closed."],
          ["ag", "Close agent → finance systems · D+0 07:05", "90 Flexi Goal Secure policies (₹103.60 lakh first-year premium) were booked under product code FGS, which isn't in the product map, so they're missing from the Par revenue account. Please confirm FGS → Par, Individual Life."],
          ["hu", "Finance systems · D+0 14:10", "Confirmed. Added."],
          ["ag", "Close agent · D+0 14:15", "Re-ran: FGS now sits in Par and ties. I've told the actuarial team to map FGS the same way in their valuation extract."]]),
        say: "Point out that finance didn't have to discover either problem. IT heard at 06:45, before anyone in finance was at work." },

      { kicker: `Problem 3 · ${a.name}`, title: "How expenses are split today, and why it hurts.",
        body: `<div class="grid2c"><div>${table(["Expense (Nov)", "₹ lakh", "Allocated by"], a.expenses.map((r) => [esc(r[0]), `<span class="num">${r[1]}</span>`, esc(r[2])]))}</div>
          <div>${table(["Segment", "Premium ₹ Cr", "In-force policies", "Share of policies"], a.drivers.map((r) => [esc(r[0]), `<span class="num">${r[1]}</span>`, `<span class="num">${r[2]}</span>`, `<span class="num">${r[3]}</span>`]))}
          <p class="fine">Example: IT ₹72 lakh by in-force policies → Par ₹24.43 L, Non-Par Individual ₹28.86 L, Linked Individual ₹18.17 L, Annuity ₹0.54 L.</p></div></div>
          <div class="three">${a.pains.map((r) => `<div class="pcard"><h3>${esc(r[0])}</h3><p>${esc(r[1])}</p></div>`).join("")}</div>`,
        say: "Talk as a controller: board-approved basis, segmental revenue accounts, Expenses of Management against IRDAI limits. The pain is that it's a month-end batch job in Excel." },

      { kicker: "Problem 3 · the agent at work", title: "New accounts, late entries and what-ifs, without rebuilding the model.",
        body: thread([
          ["ag", "Close agent → financial controller · D+0 08:00", "New account 6950 (professional fees, ₹5.20 lakh) has no allocation rule, so I've held it back. Suggest: overhead, by total premium, like rent and corporate costs. That puts ₹1.76 lakh in Par, ₹1.84 lakh in Linked Individual, ₹1.30 lakh in Non-Par Individual and the rest in the smaller segments. Approve?"],
          ["hu", "Financial controller · D+1 15:00", "Approve."],
          ["ag", "Close agent → GL team · D+2 14:02", "You posted a ₹4.80 lakh marketing accrual. I've re-run the allocation and refreshed the segment schedules. Nothing to re-key."],
          ["hu", "Financial controller · D+2 16:00", "What if we allocate IT by premium instead of policy count?"],
          ["ag", "Close agent · D+2 16:01", "IT ₹72 lakh: Non-Par Individual drops from ₹28.86 lakh to ₹17.97 lakh; Linked Individual rises from ₹18.17 lakh to ₹25.52 lakh; Par stays at about ₹24.4 lakh. Saved as a scenario. Changing the basis needs board approval."]]),
        say: "The what-if is the moment a controller leans in. Today that question takes a day in Excel." },

      { kicker: "Who the agent talks to", title: "It sits between the results and your people, and nothing falls through.",
        body: `<div class="hub">
          <div class="spoke"><b>Service desk</b><span>"SR-48213: duplicate confirmed, refund processed, closing the ticket."</span></div>
          <div class="spoke"><b>Policy servicing</b><span>"EL12300144 free-look: cancellation recorded? Refund amount?"</span></div>
          <div class="spoke"><b>Collections team</b><span>"₹25,000 by QR from rk.sharma@upi: is this EL12300152's renewal?"</span></div>
          <div class="center"><b>The agent</b><span>asks · reminds · answers · escalates · closes</span></div>
          <div class="spoke"><b>Policy system IT</b><span>"Batch RN-FDP-W2 rejected: 870 policies, ₹75.20 lakh."</span></div>
          <div class="spoke"><b>Finance systems</b><span>"New product FGS isn't mapped. Par?"</span></div>
          <div class="spoke"><b>Financial controller</b><span>"Account 6950 needs a rule." · "Journals ready to approve."</span></div>
          <div class="spoke"><b>CFO</b><span>"Close status: 1 item open, with an owner and a date."</span></div></div>
          <div class="ladder"><div><b>Due day</b><span>Reminder to the owner</span></div><i>→</i><div><b>1 day late</b><span>Escalate to the team lead</span></div><i>→</i><div><b>2 days late</b><span>Escalate to the controller</span></div><i>→</i><div><b>Still open on D+5</b><span>In the CFO's daily note</span></div></div>`,
        say: "Recap the three threads through the people involved. The escalation ladder is what makes 'nothing falls through' true." },

      { kicker: "Time saved", title: "60–70% less time on these three problems.",
        body: `${["Money in vs policies", "Premium vs SunSystems", "Expense allocation"].map((l) => `<div class="bars"><div class="bl">${l}</div><div class="bt"><div class="b today" style="width:90%"><span>Today: 4–5 days</span></div><div class="b after" style="width:30%"><span>With the agent: 1–1.5 days</span></div></div></div>`).join("")}
          <div class="tot"><div><b>12–15 days</b><span>today</span></div><i>→</i><div><b>4–5 days</b><span>with the agent</span></div><i>=</i><div class="save"><b>8–10 days back</b><span>every month</span></div></div>
          <p class="fine">Working assumption: 4–5 days per problem today, 60–70% saved. We measure your real numbers in the first two weeks.</p>`,
        say: "Say the number once, clearly: 8 to 10 days back every month." },

      { kicker: "Why us, and next step", title: "We build both halves. Start with two weeks on problem 1.",
        body: `<div class="three">
          <div class="pcard"><h3>Rules you can audit</h3><p>Deterministic workflows, the same engine as our ICO product. Every match traceable to SunSystems.</p></div>
          <div class="pcard agentc"><h3>An agent that finishes the job</h3><p>Reaches the person, follows up, answers, escalates, and ends at a journal you approve.</p></div>
          <div class="pcard humanc"><h3>Safe by design</h3><p>Read-only on SunSystems, its own audited user everywhere, nothing posts without approval.</p></div></div>
          <div class="three">
          <div class="pcard"><span class="pn">1</span><h3>You send</h3><p>One month of bank statements, aggregator settlements, the receipt register and a SunSystems extract.</p></div>
          <div class="pcard"><span class="pn">2</span><h3>We run it</h3><p>Money in vs policies, through the workflow and the agent.</p></div>
          <div class="pcard"><span class="pn">3</span><h3>You see</h3><p>What matched, what the agent would have sent to whom, and the days saved, on your own numbers.</p></div></div>
          <div class="btns" style="justify-content:center"><a class="btn primary" href="#/agent">See agent mode</a></div>`,
        say: "Ask for the pilot, not the contract. Ask who owns collections and set the data handover date." },
    ];
  }

  function render(el) {
    const S = slides();
    if (idx >= S.length) idx = 0;
    const draw = () => {
      const s = S[idx];
      el.innerHTML = `<section class="slide" aria-roledescription="slide" aria-label="${idx + 1} of ${S.length}">
        <span class="eyebrow">${esc(s.kicker)} · ${idx + 1} of ${S.length}</span><h1 class="ptitle">${esc(s.title)}</h1><div class="pbody">${s.body}</div>
        ${notes ? `<aside class="say"><b>What to say:</b> ${esc(s.say)}</aside>` : ""}</section>
        <nav class="pnav"><button class="btn" data-pb ${idx === 0 ? "disabled" : ""}>Back</button><span class="dots">${S.map((_, i) => `<button class="dot2${i === idx ? " on" : ""}" data-pg="${i}" aria-label="Slide ${i + 1}"></button>`).join("")}</span><button class="btn primary" data-pn ${idx === S.length - 1 ? "disabled" : ""}>Next</button><button class="btn small" data-pnotes>${notes ? "Hide" : "Show"} what to say</button></nav>`;
    };
    el.onclick = (e) => { const b = e.target.closest("button"); if (!b) return;
      if ("pb" in b.dataset) idx = Math.max(0, idx - 1); else if ("pn" in b.dataset) idx = Math.min(S.length - 1, idx + 1);
      else if ("pg" in b.dataset) idx = +b.dataset.pg; else if ("pnotes" in b.dataset) notes = !notes; else return; draw(); };
    document.onkeydown = (e) => { if (!document.body.contains(el) || /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.key === "ArrowRight") { idx = Math.min(S.length - 1, idx + 1); draw(); } else if (e.key === "ArrowLeft") { idx = Math.max(0, idx - 1); draw(); } else if (e.key.toLowerCase() === "n") { notes = !notes; draw(); } };
    draw();
  }
  window.PITCH = { render };
})();
