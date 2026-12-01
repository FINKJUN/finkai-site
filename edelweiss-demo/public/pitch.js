/* Presenter view: a 20-minute CFO story, one slide at a time.
   Arrow keys or Back/Next move; N shows what to say. Numbers in the worked example come from the rules engine. */
(function () {
  "use strict";
  let idx = 0, notes = false;

  function slides(ctx) {
    const { R, JOURNALS, inr } = ctx;
    const banca = R.col.exc.find((o) => o.kind === "Batch short in policy system");
    const rows = [
      ["Collections & suspense", "Matching every bank receipt to a policy"],
      ["Premium tie-out", "Proving the policy system agrees with SunSystems"],
      ["Expense allocation", "Splitting costs across Par, Non-Par and Linked"],
    ];
    const bar = (label, today, after) => `<div class="bars"><div class="bl">${label}</div><div class="bt"><div class="b today" style="width:${today * 20}%"><span>Today: 4–5 days</span></div><div class="b after" style="width:${after * 20}%"><span>With the agent: 1–1.5 days</span></div></div></div>`;
    return [
      { kicker: "Your close today", title: "18–20 days to close. Most of it is manual.",
        body: `<p class="big">Three areas take the most time. Each one takes about <b>4–5 days</b> every month.</p>
          <div class="three">${rows.map((r, i) => `<div class="pcard"><span class="pn">${i + 1}</span><h3>${r[0]}</h3><p>${r[1]}</p><p class="days">4–5 days</p></div>`).join("")}</div>
          <p class="fine">Together: 12–15 days of your team's time, every month. (Our working assumption; we confirm it with your actual close in week one.)</p>`,
        say: "Start with his words: 18 to 20 days, largely manual, recons are a pain. Name the three areas and ask him which one hurts most." },
      { kicker: "Why it takes so long", title: "The work isn't hard. The chasing is.",
        body: `<div class="three">
          <div class="pcard"><h3>Collections</h3><p>Thousands of receipts arrive through NACH, gateways, UPI and bank partners. One bank credit can cover hundreds of policies. They're matched in Excel at month-end.</p></div>
          <div class="pcard"><h3>Premium tie-out</h3><p>The policy system sends batches to SunSystems. When a batch fails or posts twice, someone has to find it by hand before the numbers can be trusted.</p></div>
          <div class="pcard"><h3>Expense allocation</h3><p>A large Excel model is rebuilt every month. A late adjustment means running it again.</p></div></div>
          <p class="big">In all three, most of the days go on <b>finding the exception, emailing the right person, waiting, and following up</b>.</p>`,
        say: "This is the insight: the matching is mechanical; the delay is people-chasing. That is exactly what we automate." },
      { kicker: "How we solve it", title: "A workflow that does the accounting, and an agent that does the chasing.",
        body: `<div class="flowline">
          <div class="fstep"><b>1. Data comes in</b><span>Bank, policy system, SunSystems. Read-only.</span></div><i>→</i>
          <div class="fstep wf"><b>2. The workflow runs</b><span>Same rules every month, like our ICO product. Matches, ties out, allocates. An auditor can re-run it.</span></div><i>→</i>
          <div class="fstep ag"><b>3. The agent takes the exceptions</b><span>Emails the right person with the evidence, answers questions, reminds, escalates.</span></div><i>→</i>
          <div class="fstep hu"><b>4. Your team replies</b><span>"Confirmed", "Done", or a question. One email, no login.</span></div><i>→</i>
          <div class="fstep ag"><b>5. The agent closes the task</b><span>Re-runs the check and prepares the journal.</span></div><i>→</i>
          <div class="fstep hu"><b>6. You approve</b><span>One click. The journal goes to SunSystems.</span></div></div>
          <p class="big">The workflow gives the same answer every time. The agent makes sure every exception reaches someone and ends in a journal.</p>`,
        say: "Two parts. The workflow is deterministic, the same as ICO, so the numbers are auditable. The agent is what's new: it takes the workflow's results to people and closes the loop to a journal." },
      { kicker: "Who does what", title: "The agent does the legwork. Your team makes the decisions.",
        body: `<div class="tw"><table class="t pt"><thead><tr><th></th><th>Today</th><th>With the agent</th></tr></thead><tbody>
          <tr><td><b>Pull the data</b></td><td>Exports from 4–5 systems</td><td>Agent, every morning</td></tr>
          <tr><td><b>Match and tie out</b></td><td>Excel, line by line</td><td>Workflow, in minutes</td></tr>
          <tr><td><b>Find the exceptions</b></td><td>Discovered at month-end</td><td>Flagged the same morning, with evidence</td></tr>
          <tr><td><b>Chase people</b></td><td>Emails, calls, trackers</td><td>Agent emails, reminds, escalates</td></tr>
          <tr><td><b>Answer "what is this?"</b></td><td>Someone digs it out</td><td>Agent replies with the evidence</td></tr>
          <tr class="hl"><td><b>Decide</b></td><td>Your team</td><td><b>Your team: reply "Confirm" or "Done"</b></td></tr>
          <tr><td><b>Prepare journals</b></td><td>Keyed by hand</td><td>Agent, balanced and ready</td></tr>
          <tr class="hl"><td><b>Approve and sign off</b></td><td>Controller</td><td><b>Controller: one click</b></td></tr>
          </tbody></table></div>
          <p class="fine">Nothing posts to SunSystems without a person approving it.</p>`,
        say: "Be clear about the human part: people still decide. They just stop doing the legwork. Highlight the two rows: reply, and approve." },
      { kicker: "Time saved", title: "60–70% less time on these three areas.",
        body: `${bar("Collections & suspense", 4.5, 1.5)}${bar("Premium tie-out", 4.5, 1.5)}${bar("Expense allocation", 4.5, 1.5)}
          <div class="tot"><div><b>12–15 days</b><span>today, across the three</span></div><i>→</i><div><b>4–5 days</b><span>with the agent</span></div><i>=</i><div class="save"><b>8–10 days back</b><span>every month</span></div></div>
          <p class="fine">Working assumption: each area takes 4–5 days today, and the agent cuts 60–70%. We measure your actual numbers in the first two weeks.</p>`,
        say: "Use his numbers. 4–5 days each today; 1–1.5 with the agent. That's 8–10 days of the team's month back, and these three are on the critical path of his close." },
      { kicker: "One problem, end to end", title: "A bank partner sends ₹10,000 more than the policy system shows.",
        body: `<ol class="tl">
          <li><span>D+0 07:00</span><div><b>Workflow spots it.</b> The partner swept ${banca ? inr(n(banca.b.credit)) : "₹3,10,000"} for 4 policies; the policy system shows 3. Gap: ${banca ? inr(banca.gap) : "₹10,000"}.</div></li>
          <li><span>D+0 08:00</span><div><b>Agent emails the collections team</b> with the bank line, the 3 policies found and the gap.</div></li>
          <li><span>D+2 09:00</span><div><b>No reply by the due day: agent sends a reminder.</b></div></li>
          <li><span>D+3 09:00</span><div><b>Still open: agent escalates</b> to the collections lead.</div></li>
          <li><span>D+3 11:20</span><div><b>Lead replies "Done":</b> the fourth policy was missing and is now receipted.</div></li>
          <li><span>D+3 11:21</span><div><b>Agent closes the task</b>, the workflow re-runs clean, and the journal is ready.</div></li>
          <li><span>D+3 16:00</span><div><b>Controller approves</b> ${JOURNALS.length} journals in one click.</div></li></ol>
          <p class="big">Nobody built a tracker. Nobody sent a follow-up. Two people replied to an email.</p>`,
        say: "Walk it slowly. This is the moment the agent idea lands: the workflow finds it, the agent closes it, people only reply." },
      { kicker: "Why us", title: "Not a chatbot guessing numbers.",
        body: `<div class="three">
          <div class="pcard"><h3>Deterministic workflow</h3><p>Rules, not AI predictions. Same input, same answer. Your auditor can re-run every match. It's the same engine as our ICO product.</p></div>
          <div class="pcard"><h3>An agent that closes the loop</h3><p>It doesn't stop at a report. It reaches the person, follows up, answers, escalates, and ends at a journal.</p></div>
          <div class="pcard"><h3>Safe by design</h3><p>Read-only on SunSystems. Nothing posts without approval. Your data can stay inside your network.</p></div></div>`,
        say: "Three points, then stop talking." },
      { kicker: "Next step", title: "Two weeks, one area, your real data.",
        body: `<div class="three">
          <div class="pcard"><span class="pn">1</span><h3>You send</h3><p>One month of bank statements, the receipt register and a SunSystems extract.</p></div>
          <div class="pcard"><span class="pn">2</span><h3>We run it</h3><p>Collections and suspense through the workflow and the agent.</p></div>
          <div class="pcard"><span class="pn">3</span><h3>You see</h3><p>What matched, what the agent would have chased, and the days saved, on your own numbers.</p></div></div>
          <div class="btns" style="justify-content:center;margin-top:18px"><a class="btn primary" href="#/story">See the day-by-day story</a><a class="btn" href="#/">See it working (agent mode)</a><a class="btn" href="#/wf/m">See the workflow</a></div>`,
        say: "Ask for the pilot, not the contract. Ask who on his team owns collections." },
    ];
  }
  const n = (v) => parseFloat(String(v ?? "").replace(/[₹,\s]/g, "")) || 0;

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
