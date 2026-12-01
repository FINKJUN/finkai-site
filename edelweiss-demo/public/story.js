/* Story mode: the storytelling agent walks through the whole November close, scene by scene,
   on a swimlane of agents and people. Every number comes from the same rules engine as the app. */
(function () {
  "use strict";
  const LANES = [
    ["Collector agent", "ag"], ["Recon program", "ag"], ["Triage agent", "ag"], ["Chaser agent", "ag"], ["Close agent", "ag"],
    ["Collections team", "ppl"], ["Branch operations", "ppl"], ["Policy system ops / IT", "ppl"], ["Finance: GL team", "ppl"], ["Financial controller", "ppl"], ["CFO", "ppl"],
  ];
  const COLS = ["During the month", "D+0", "D+1", "D+2", "D+3"];

  function scenes(ctx) {
    const { R, ACTIONS, JOURNALS, inr, lakh } = ctx;
    const c = R.col, p = R.pas, a = R.all;
    const rej = p.files.find((f) => f.fd.some((x) => x[0] === "Rejected"));
    const owners = new Set(ACTIONS.map((x) => x.team)).size;
    const sugg = c.sug[0], sus = c.S.find((s) => s.sug);
    const nb = c.notBanked[0], banca = c.exc.find((o) => o.kind === "Batch short in policy system");
    const mj = p.man[0];
    const items = c.O.length + p.rows.length + a.L.length, untouched = c.auto.length + p.c("Tied") + a.L.filter((l) => !l.flag).length;
    return [
      { when: "Every day", col: 0, title: "The close starts before month-end", ev: [["Collector agent", "Daily pull"], ["Recon program", "Daily match"], ["Chaser agent", "Daily nudges"]],
        say: "I'm the close agent. Most of the close used to happen in the last two weeks. Now the collections and batch checks run every morning of the month, so month-end starts from clean sub-ledgers instead of three weeks of backlog.",
        team: "Nothing. Exceptions arrive in small daily batches instead of one pile." },
      { when: "D+0 06:30", col: 1, title: "The Collector agent pulls the data", ev: [["Collector agent", "12 files pulled"], ["Policy system ops / IT", "Alerted: rejected batch"]],
        say: `I pulled 12 files: ${R.pas.SL.length} SunSystems premium lines, ${c.S.length} open suspense items and ${a.L.length} expense TB lines from SunSystems; the policy system's premium register, ${c.rec.length} receipts and ${p.files.length} batch logs; ${c.O.length} bank credits and ${R.col.O.filter((o) => o.rule === 2).length} settlement batches. Control totals agree. One thing can't wait: batch ${rej ? rej.file_id : "—"} was rejected at source, so ${rej ? rej.rs - rej.ra : 0} policies (${rej ? inr(rej.sent - rej.acc) : "—"}) never reached SunSystems. Policy system ops already have an email.`,
        team: "Nobody exports anything. IT gets one email about the rejected batch." },
      { when: "D+0 07:00", col: 1, title: "The recon program runs the rules", ev: [["Recon program", "Rules run"]],
        say: `The rules are a program, not AI, so an auditor can re-perform them. Collections: ${c.auto.length} of ${c.O.length} bank credits and ${c.autoRecs.length} of ${c.rec.length} receipts matched with no one touching them. Premium: ${p.c("Tied")} of ${p.rows.length} product lines tie; ${p.c("Explained")} differences explained automatically. Expenses: ${inr(a.TB)} allocated to the rupee across ${a.segs.length} segments; ${inr(a.na)} held back because that account has no rule.`,
        team: "Nothing." },
      { when: "D+0 07:15", col: 1, title: "The Triage agent works the leftovers", ev: [["Triage agent", `${c.sug.length + c.S.filter((s) => s.sug).length} suggestions`]],
        say: `For what the rules couldn't close, I look for likely answers and attach the evidence. ${sugg ? `The NEFT from SUNITA DESAI for ${inr(sugg.amt)} is probably receipt ${sugg.recs[0].receipt_no} (${sugg.note.toLowerCase()}).` : ""} ${sus ? `An old suspense item of ${inr(sus.amt)} carries policy ${sus.sug} in its narration.` : ""} On premium, I traced each difference: a rejected batch, a batch posted twice, a product code missing from the map, and a reversal posted in December.`,
        team: "Nothing yet. Suggestions are never posted without a person confirming." },
      { when: "D+0 08:00", col: 1, title: "The Chaser agent emails everyone their list", ev: [["Chaser agent", `${ACTIONS.length} actions emailed`], ["Collections team", "Digest"], ["Branch operations", "Digest"], ["Policy system ops / IT", "Digest"], ["Finance: GL team", "Digest"], ["Financial controller", "Digest + status"]],
        say: `${ACTIONS.length} actions went to ${owners} owners, one email each, with the evidence and what's needed. Everyone can reply Done, Confirm, or ask a question. Nobody has to log in.`,
        team: "Each person reads one email." },
      { when: "D+0 08:05", col: 1, title: "The Close agent prepares the journals", ev: [["Close agent", `${JOURNALS.length} journals`], ["Financial controller", "Approval request"]],
        say: `I prepared ${JOURNALS.length} balanced journals: gateway charges, applying an issued deposit, a refund, reversing the duplicate premium posting, and the expense allocation. They wait for the financial controller's approval before anything goes near SunSystems.`,
        team: "The financial controller gets one approval email." },
      { when: "D+0 10:12", col: 1, title: "A one-word reply closes an action", ev: [["Collections team", "Replied: Confirm"], ["Chaser agent", "Closed it"]],
        say: `The collections team replied "Confirm" to the suggested match. I closed the action, updated the working paper and told anyone waiting on it. That's what touchless looks like: one word in an email.`,
        team: "One reply. No login." },
      { when: "D+0 11:40", col: 1, title: "The fix at source closes itself", ev: [["Policy system ops / IT", "Resubmitted batch"], ["Collector agent", "Re-pulled"], ["Recon program", "Re-ran: ties"]],
        say: `IT fixed the analysis code and resubmitted ${rej ? rej.file_id : "the batch"}. I re-pulled, the rules re-ran, and Flexi Dream renewal premium now ties at ${rej ? lakh(p.rows.find((r) => r.p === rej.product_code && r.t === rej.premium_type)?.pa || 0) : "—"} lakh. The action closed itself. Nobody had to tell finance.`,
        team: "IT fixes the batch, which they'd do anyway." },
      { when: "D+1 09:00", col: 2, title: "Reminders go out on the due day", ev: [["Chaser agent", "Reminders"], ["Branch operations", "Replied: bounced"]],
        say: `Anything due today and still open gets a reminder. ${nb ? `Branch operations had cheque ${nb.bank_ref} for ${inr(nb.amt)}, receipted but never banked. They replied: bounced. I closed the action and asked policy servicing to reverse the receipt and contact the policyholder.` : ""}`,
        team: "One reply from the branch." },
      { when: "D+1 14:00", col: 2, title: "Someone asks a question; the agent answers", ev: [["Financial controller", "Asked: what supports this?"], ["Triage agent", "Answered with evidence"], ["Finance: GL team", "Asked for support"]],
        say: `The financial controller asked about manual journal ${mj ? mj.journal_no : "—"}: what supports it? I answered from the ledger: keyed by ${mj ? mj.jsrce : "—"}, it moves ${mj ? inr(Math.abs(mj.amt)) : "—"} from renewal to top-up premium with no batch behind it, and the policy system still shows renewal. I asked the GL team for the support. Open questions get answered in minutes, not chased for days.`,
        team: "The controller asked by email; the GL team gets a clear request." },
      { when: "D+2 09:00", col: 3, title: "Overdue items escalate on their own", ev: [["Chaser agent", "Escalated"], ["Collections team", "Overdue"], ["Financial controller", "Told"]],
        say: `${banca ? `The banca sweep ${banca.b.utr_ref} is still ${inr(banca.gap)} short: the partner swept for 4 policies, the policy system shows 3.` : ""} It was due D+2 and hasn't moved, so it escalates to the collections lead, and to the financial controller a day later. Nobody keeps a tracker; the escalation matrix in Config does it.`,
        team: "The collections lead gets one email and calls the partner." },
      { when: "D+3 10:00", col: 4, title: "One-click approval and the SunSystems file", ev: [["Financial controller", "Approved all"], ["Close agent", "Import file"], ["Finance: GL team", "Imported"]],
        say: `The financial controller approved all ${JOURNALS.length} journals in one click from the email. I wrote the approved journals into the SunSystems import file and sent it to the GL team, who import it with their own user. We never write to the ledger.`,
        team: "One click to approve. One import by the GL team." },
      { when: "D+3 16:00", col: 4, title: "Sign-off", ev: [["Close agent", "Sign-off request"], ["Financial controller", "Signed off"], ["CFO", "Told"]],
        say: `Every action resolved, every journal approved: I asked for sign-off. The financial controller signed, the pack froze, and the CFO got a one-line note. These three workstreams finished on D+3 in this run. The full close still waits on the actuarial file and statements, which is why the overall target is D+8 to D+10.`,
        team: "One sign-off." },
      { when: "Summary", col: 4, title: "What the team actually did", ev: [],
        say: `${untouched} of ${items} items (${Math.round((untouched / items) * 100)}%) closed by rules with no one touching them. The ${ACTIONS.length} actions were handled by email replies, one handoff and two escalations. The financial controller approved ${JOURNALS.length} journals in one click and signed off once. Nobody exported, matched or rebuilt a spreadsheet.`,
        team: "Replied to emails, approved, signed off. Day counts are estimates until we run your real data." },
    ];
  }

  let idx = 0, timer = null;
  function render(el, ctx) {
    const S = scenes(ctx);
    const draw = () => {
      const sc = S[idx];
      const events = {}; S.slice(0, idx + 1).forEach((s, i) => s.ev.forEach(([lane, label]) => { (events[lane + "|" + s.col] ??= []).push({ label, now: i === idx }); }));
      el.innerHTML = `<div class="pagehead"><span class="eyebrow">Story mode · told by the close agent</span><h1>${ctx.esc(sc.title)}</h1>
        <div class="btns"><button class="btn" data-sb ${idx === 0 ? "disabled" : ""}>Back</button><button class="btn primary" data-sn ${idx === S.length - 1 ? "disabled" : ""}>Next</button><button class="btn" data-sp>${timer ? "Pause" : "Play"}</button><span class="sub">Scene ${idx + 1} of ${S.length} · ${ctx.esc(sc.when)}</span></div></div>
        <div class="story"><div style="display:grid;gap:14px">
          <section class="narr"><span class="eyebrow">Close agent</span><p class="say">${ctx.esc(sc.say)}</p><p><b>What your team does:</b> ${ctx.esc(sc.team)}</p></section>
          <div class="lanes"><table><thead><tr><th>Who</th>${COLS.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${LANES.map(([l, k]) => `<tr><td class="ln ${k === "ag" ? "ag" : ""}">${ctx.esc(l)}</td>${COLS.map((_, ci) => `<td>${(events[l + "|" + ci] || []).map((e) => `<span class="ev ${k === "ppl" ? "ppl " : ""}${e.now ? "now" : "done"}">${ctx.esc(e.label)}</span>`).join("")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
          <p class="hint">Purple rows are agents; blue rows are your team. Highlighted chips are this scene. Want to try it? <a href="#/">Go to the cockpit</a> and press Start the close.</p>
        </div>
        <nav class="scenes" aria-label="Scenes">${S.map((s, i) => `<button data-sg="${i}" ${i === idx ? 'aria-current="true"' : ""} class="${i < idx ? "past" : ""}"><span class="num">${ctx.esc(s.when)}</span><span>${ctx.esc(s.title)}</span></button>`).join("")}</nav></div>`;
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    el.onclick = (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if ("sb" in b.dataset) { stop(); idx = Math.max(0, idx - 1); }
      else if ("sn" in b.dataset) { stop(); idx = Math.min(S.length - 1, idx + 1); }
      else if ("sg" in b.dataset) { stop(); idx = +b.dataset.sg; }
      else if ("sp" in b.dataset) { if (timer) stop(); else { if (idx === S.length - 1) idx = 0; timer = setInterval(() => { if (idx >= S.length - 1 || !document.body.contains(el)) { stop(); if (document.body.contains(el)) draw(); return; } idx++; draw(); }, 7000); } }
      draw();
    };
    draw();
  }
  window.STORY = { render };
})();
