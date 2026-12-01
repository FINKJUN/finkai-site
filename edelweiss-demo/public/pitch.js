/* Presenter view: a 20-minute CFO story, one slide at a time.
   Arrow keys or Back/Next move; N shows what to say. */
(function () {
  "use strict";
  let idx = 0, notes = false;
  const li = (a) => a.map((x) => `<li>${x}</li>`).join("");

  function problem(p) {
    return `<div class="pgrid">
      <div class="pbox today"><h4>Today</h4><p>${p.today}</p><p class="days">${p.days}</p></div>
      <div class="pbox src"><h4>Information it uses</h4><ul class="chips">${li(p.sources)}</ul></div>
      <div class="pbox wf"><h4>The workflow <small>(rules, same every month)</small></h4><ul>${li(p.workflow)}</ul></div>
      <div class="pbox ag"><h4>The agent <small>(gets each item closed)</small></h4><ul>${li(p.agent)}</ul></div>
      <div class="pbox hu"><h4>Your people</h4><ul>${li(p.people)}</ul></div>
      <div class="pbox out"><h4>Ends in</h4><ul>${li(p.out)}</ul><p class="days ok">1–1.5 days</p></div></div>`;
  }

  function slides(ctx) {
    const { JOURNALS } = ctx;
    return [
      { kicker: "We understand your close", title: "Your close takes 18–20 days. Three problems account for 12–15 of them.",
        body: `<div class="three">
          <div class="pcard"><span class="pn">1</span><h3>Money in doesn't match policies</h3><p>Receipts from banks, gateways and partners are matched to policies by hand at month-end. Unmatched money sits in suspense.</p><p class="days">4–5 days</p></div>
          <div class="pcard"><span class="pn">2</span><h3>Premium in SunSystems doesn't match the policy system</h3><p>Batches fail, post twice or use a new product code. Finance finds out at month-end and traces it by hand.</p><p class="days">4–5 days</p></div>
          <div class="pcard"><span class="pn">3</span><h3>Expenses are split in Excel</h3><p>Shared costs are spread across Par, Non-Par and Linked in a model that is rebuilt every month.</p><p class="days">4–5 days</p></div></div>
          <p class="big">In all three, the slow part isn't the arithmetic. It's finding the exceptions and getting the right people to resolve them.</p>
          <p class="fine">Day counts are our working assumption from your call; we confirm them with your team in week one.</p>`,
        say: "Play back what he told you: 18–20 days, manual, recons are a pain, SunSystems, reporting to the listed parent. Then name the three problems and the insight: the delay is people, not maths. Ask which of the three hurts most." },

      { kicker: "What is an agent?", title: "A digital team member that uses the rules, then gets the work closed.",
        body: `<div class="three">
          <div class="pcard"><h3>A program <small class="muted">(the workflow)</small></h3><ul class="plain">${li(["Follows fixed rules", "Same answer every time; your auditor can re-run it", "Produces a list of exceptions, <b>and stops there</b>"])}</ul></div>
          <div class="pcard agentc"><h3>An agent</h3><ul class="plain">${li(["Takes the exception list and works through it", "Knows who owns each item and writes to them with the evidence", "Understands the reply and acts on it", "Answers questions, follows up, escalates", "Re-checks and prepares the journal"])}</ul></div>
          <div class="pcard humanc"><h3>Your people</h3><ul class="plain">${li(["Decide: confirm, approve, sign off", "Reply to an email; no new system to learn", "Stay in control: nothing posts without approval"])}</ul></div></div>
          <p class="big">Think of it as a diligent junior accountant who never forgets to follow up, working inside rules your auditor can check.</p>`,
        say: "He has never seen an agent. Keep it human: the program is the calculator, the agent is the person who takes the calculator's output and gets everyone to act on it." },

      { kicker: "Problem 1 of 3", title: "Money in doesn't match policies.",
        body: problem({ today: "Receipts arrive every day through NACH, gateways, UPI, NEFT, cheques and bank partners. One bank credit can cover hundreds of policies. They're matched in Excel at month-end.", days: "4–5 days",
          sources: ["Bank statements, each collection account", "Settlement files from gateways, the NACH bank and bank partners", "Receipt register from the policy system", "Open suspense items from SunSystems"],
          workflow: ["Matches every bank credit to receipts by reference, batch and policy number", "Splits out gateway charges and GST", "Ages what's left in suspense"],
          agent: ["Works out who owns each unmatched item", "Emails them the bank line and the likely match", "Reads the reply and applies it", "Asks bank partners for missing line items; reminds and escalates"],
          people: ["Collections team confirms matches", "Branch confirms bounced cheques", "Finance approves refunds"],
          out: ["Charges journal, deposit and refund entries", "Suspense down to what's genuinely unknown"] }),
        say: "Walk left to right: today, the information, what the rules do, what the agent does, who's involved, what it ends in. Same layout for all three problems." },

      { kicker: "Problem 2 of 3", title: "Premium in SunSystems doesn't match the policy system.",
        body: problem({ today: "The policy system posts premium to SunSystems in batches. When a batch fails, posts twice or uses a new product code, it's found at month-end and traced by hand.", days: "4–5 days",
          sources: ["Premium register, policy by policy, from the policy system", "Batch log: what was sent and what was accepted", "Premium ledger from SunSystems"],
          workflow: ["Ties the policy system to SunSystems by product and premium type", "Pinpoints the batch behind every difference", "Separates batch postings from manual journals"],
          agent: ["Tells IT the same morning that a batch failed, and which policies are in it", "Asks whoever keyed a manual journal for the support", "Re-checks after the fix and closes the item itself"],
          people: ["IT resubmits the batch", "GL team explains manual journals", "Controller decides cut-off items"],
          out: ["Reversal of the duplicate posting", "Premium tied by product, ready for the revenue account"] }),
        say: "The killer point: today they learn about a failed batch at month-end. With the agent, IT hears the same morning and the item closes itself when the fix lands." },

      { kicker: "Problem 3 of 3", title: "Expenses are split across segments in Excel.",
        body: problem({ today: "Shared costs are spread across Par, Non-Par and Linked using the board-approved policy, in an Excel model rebuilt every month. A late entry means doing it again.", days: "4–5 days",
          sources: ["Expense trial balance from SunSystems", "Your board-approved allocation policy", "Premium and policy counts from the policy system", "Fund values from the investment system"],
          workflow: ["Applies the policy to every account, to the rupee", "Balances back to the trial balance", "Holds back anything without a rule"],
          agent: ["Asks the controller to set a basis for any new account", "Checks the inputs arrived and agree with the tied premium", "Re-runs when a late entry posts and tells the GL team"],
          people: ["Controller approves new rules", "Controller approves the allocation journal"],
          out: ["Allocation journal by segment", "Segment expenses for the IRDAI revenue accounts"] }),
        say: "Short slide: this one is mostly the workflow. The agent's job is asking for decisions and re-running when things change." },

      { kicker: "The agent as go-between", title: "It talks to your people so your controller doesn't have to.",
        body: `<div class="hub">
          <div class="spoke"><b>Collections team</b><span>"Is this ₹1,00,000 NEFT Sunita Desai's renewal? Reply Confirm."</span></div>
          <div class="spoke"><b>Bank partners</b><span>"Your sweep was ₹3,10,000 for 4 policies; we see 3. Please send the line items."</span></div>
          <div class="spoke"><b>Policy system IT</b><span>"Batch RN-FDP-W2 was rejected: 870 policies, ₹75.2 lakh. Please resubmit."</span></div>
          <div class="center"><b>The agent</b><span>asks · reminds · answers · escalates · closes</span></div>
          <div class="spoke"><b>GL team</b><span>"Who keyed manual journal 4190, and what supports it?"</span></div>
          <div class="spoke"><b>Financial controller</b><span>"${JOURNALS.length} journals ready. Approve?" · "Ready for sign-off."</span></div>
          <div class="spoke"><b>Branch operations</b><span>"Cheque CHQ-004512 for ₹40,000 never reached the bank. Did it bounce?"</span></div>
          <div class="spoke"><b>Finance approver</b><span>"Proposal PR-88140 was rejected. Approve the ₹48,500 refund?"</span></div>
          <div class="spoke"><b>CFO</b><span>"Close status: 2 items open, both with owners and due dates."</span></div></div>
          <div class="ladder"><div><b>Due day</b><span>Reminder to the owner</span></div><i>→</i><div><b>1 day late</b><span>Escalate to the team lead</span></div><i>→</i><div><b>2 days late</b><span>Escalate to the controller</span></div><i>→</i><div><b>Still open on D+5</b><span>In the CFO's daily note</span></div></div>`,
        say: "This is the slide that explains 'agent'. The agent sits between the results and the people. It sends the right message to the right person, and nothing falls through because escalation is automatic." },

      { kicker: "The agent at work", title: "What it actually looks like: an email thread.",
        body: `<div class="chat">
          <div class="msg ag"><span class="who2">Close agent → Collections team · D+0 08:00</span>The bank partner sweep BANCA-W1 on 10 Nov was ₹3,10,000 for 4 policies. I can match 3 of them (₹3,00,000). The 4th, ₹10,000, isn't in the policy system. Can you find it? Reply Done when it's receipted.</div>
          <div class="msg ag"><span class="who2">Close agent → Collections team · D+2 09:00</span>Reminder: this is due today. ₹10,000 from BANCA-W1 is still unmatched.</div>
          <div class="msg ag"><span class="who2">Close agent → Collections lead · D+3 09:00</span>Escalating: BANCA-W1 is 1 day overdue and is holding up the close. Can you help, or reassign it?</div>
          <div class="msg hu"><span class="who2">Collections lead → Close agent · D+3 11:20</span>Done. The partner missed one policy on their file; it's receipted now.</div>
          <div class="msg ag"><span class="who2">Close agent → Collections lead · D+3 11:21</span>Thanks. I re-ran the match: BANCA-W1 now ties at ₹3,10,000. Closed, and the working paper is updated.</div>
          <div class="msg ag"><span class="who2">Close agent → Financial controller · D+3 16:00</span>All collections items are closed. ${JOURNALS.length} journals are ready for your approval.</div>
          <div class="msg hu"><span class="who2">Financial controller · D+3 16:05</span>Approved.</div></div>
          <p class="fine">In production these go by email or Teams. Nobody logs in to anything.</p>`,
        say: "Read it out. Point out that the agent wrote four of the seven messages, and the humans wrote one word each." },

      { kicker: "Time saved", title: "60–70% less time on these three problems.",
        body: `${["Money in vs policies", "Premium vs SunSystems", "Expense allocation"].map((l) => `<div class="bars"><div class="bl">${l}</div><div class="bt"><div class="b today" style="width:90%"><span>Today: 4–5 days</span></div><div class="b after" style="width:30%"><span>With the agent: 1–1.5 days</span></div></div></div>`).join("")}
          <div class="tot"><div><b>12–15 days</b><span>today</span></div><i>→</i><div><b>4–5 days</b><span>with the agent</span></div><i>=</i><div class="save"><b>8–10 days back</b><span>every month</span></div></div>
          <p class="fine">Working assumption: 4–5 days per problem today, 60–70% saved. We measure your real numbers in the first two weeks.</p>`,
        say: "Say the number once, clearly: 8 to 10 days back every month. Then move on." },

      { kicker: "Why us", title: "We build both halves: the rules and the agent.",
        body: `<div class="three">
          <div class="pcard"><h3>Rules you can audit</h3><p>Deterministic workflows, the same engine as our ICO product. Same input, same answer, every match traceable to SunSystems.</p></div>
          <div class="pcard agentc"><h3>An agent that finishes the job</h3><p>It doesn't stop at a report. It reaches the person, follows up, answers, escalates, and ends at a journal.</p></div>
          <div class="pcard humanc"><h3>Safe by design</h3><p>Read-only on SunSystems. Nothing posts without approval. Your data can stay inside your network.</p></div></div>`,
        say: "Three points, then stop talking." },

      { kicker: "Next step", title: "Two weeks, one problem, your real data.",
        body: `<div class="three">
          <div class="pcard"><span class="pn">1</span><h3>You send</h3><p>One month of bank statements, the receipt register and a SunSystems extract.</p></div>
          <div class="pcard"><span class="pn">2</span><h3>We run it</h3><p>Problem 1, money in vs policies, through the workflow and the agent.</p></div>
          <div class="pcard"><span class="pn">3</span><h3>You see</h3><p>What matched, what the agent would have sent to whom, and the days saved, on your own numbers.</p></div></div>
          <div class="btns" style="justify-content:center;margin-top:18px"><a class="btn" href="#/story">Day-by-day story</a><a class="btn" href="#/">Live demo</a><a class="btn" href="#/wf/m">Under the hood</a></div>`,
        say: "Ask for the pilot, not the contract. Ask who owns collections on his team and set the data handover date." },
    ];
  }

  function render(el, ctx) {
    const S = slides(ctx);
    if (idx >= S.length) idx = 0;
    const draw = () => {
      const s = S[idx];
      el.innerHTML = `<section class="slide" aria-roledescription="slide" aria-label="${idx + 1} of ${S.length}">
        <span class="eyebrow">${ctx.esc(s.kicker)} · ${idx + 1} of ${S.length}</span><h1 class="ptitle">${ctx.esc(s.title)}</h1><div class="pbody">${s.body}</div>
        ${notes ? `<aside class="say"><b>What to say:</b> ${ctx.esc(s.say)}</aside>` : ""}</section>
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
