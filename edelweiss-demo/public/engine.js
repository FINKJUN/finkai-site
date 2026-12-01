/* Rules engine for the Edelweiss close demo.
   Deterministic: the same input files always give the same results. No AI in here. */
(function () {
  "use strict";

  const n = (v) => { const x = parseFloat(String(v ?? "").replace(/[₹,\s]/g, "")); return isNaN(x) ? 0 : x; };
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

  function parseCSV(text) {
    text = text.replace(/^﻿/, "");
    const rows = []; let row = [], f = "", q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === ",") { row.push(f); f = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(f); f = ""; if (row.some((x) => x.trim() !== "")) rows.push(row); row = []; }
      else f += c;
    }
    if (f !== "" || row.length) { row.push(f); if (row.some((x) => x.trim() !== "")) rows.push(row); }
    if (!rows.length) return { raw: [], headers: [], data: [] };
    const raw = rows.shift().map((s) => s.trim());
    const headers = raw.map((s) => s.toLowerCase().replace(/\s+/g, "_"));
    return { raw, headers, data: rows.map((r) => Object.fromEntries(headers.map((k, i) => [k, (r[i] ?? "").trim()]))) };
  }

  /* SunSystems conventions: PERIOD = YYYYPPP (period 001 = April), unsigned AMOUNT with D/C marker, DD/MM/YYYY dates. */
  const ssPer = (v) => { const s = String(v).trim(); if (!/^\d{7}$/.test(s)) return s; const y = +s.slice(0, 4), pp = +s.slice(4), m = ((pp - 1 + 3) % 12) + 1; return `${y + (m < 4 ? 1 : 0)}-${String(m).padStart(2, "0")}`; };
  const ssDate = (v) => { const m = String(v).trim().match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : v; };
  const sgn = (r, credit) => { const a = n(r.amount); return (String(r.d_c).trim().toUpperCase() === "C") === credit ? a : -a; };
  const ADAPT = {
    sunsystems_gl: (rows) => rows.map((r) => ({ journal_no: r.jrnal_no, posting_period: ssPer(r.period), account_code: r.accnt_code, analysis_product: r.anal_t1, source_file: r.treference, description: r.descriptn, jsrce: r.jrnal_srce, amount: sgn(r, true) })),
    suspense_opening: (rows) => rows.filter((r) => !String(r.allocation || "").trim()).map((r) => ({ item_id: `${r.jrnal_no}/${r.jrnal_line}`, date_received: ssDate(r.trans_date), amount: sgn(r, true), narration: r.descriptn })),
    expense_tb: (rows) => rows.map((r) => ({ gl_account: r.accnt_code, account_name: r.descr, cost_centre: r.anal_t0, amount: sgn(r, false), direct_segment: r.anal_t3 })),
  };
  const FILES = ["bank_statement", "pas_receipts", "settlement_report", "suspense_opening", "pas_premium", "interface_log", "sunsystems_gl", "account_map", "product_map", "expense_tb", "allocation_policy", "drivers"];

  async function loadAll(base) {
    const D = {};
    await Promise.all(FILES.map(async (f) => {
      const res = await fetch(base + f + ".csv", { cache: "no-store" });
      if (!res.ok) throw new Error(`Couldn't load ${f}.csv (${res.status})`);
      const text = await res.text(); const p = parseCSV(text);
      D[f] = { text, raw: p.raw, headers: p.headers, view: p.data, rows: ADAPT[f] ? ADAPT[f](p.data) : p.data };
    }));
    return D;
  }

  /* Sample SunSystems accounts used for the journals this demo prepares. */
  const ACC = {
    premClear: ["1201", "Premium clearing (interface)"], collClear: ["1205", "Collections clearing"], gstIn: ["1460", "GST on charges"],
    deposits: ["2280", "Proposal deposits"], refund: ["2295", "Refund payable"], fy: ["4101", "First-year premium"],
    charges: ["6955", "Bank and gateway charges"], opexAlloc: ["6990", "Operating expenses allocated"], pool: ["6999", "Common expense pool"], sh: ["7900", "Expenses - shareholders' account"],
  };
  const line = (acc, d, c, desc, extra = {}) => ({ acc: acc[0], name: acc[1], d: Math.round(d * 100) / 100, c: Math.round(c * 100) / 100, desc, ...extra });

  /* ---------- 1. Collections and premium suspense ---------- */
  function collections(D) {
    const bank = D.bank_statement.rows.filter((b) => n(b.credit) > 0);
    const rec = D.pas_receipts.rows.map((r) => ({ ...r, amt: n(r.amount), used: false }));
    const st = D.settlement_report.rows, sus = D.suspense_opening.rows;
    const O = bank.map((b) => ({ b, amt: n(b.credit), status: "", rule: 0, recs: [], note: "", kind: "" }));
    O.forEach((o) => { if (!o.b.utr_ref) return; const m = rec.filter((r) => !r.used && !r.batch_id && r.bank_ref && r.bank_ref === o.b.utr_ref);
      if (m.length === 1 && near(m[0].amt, o.amt)) { m[0].used = true; Object.assign(o, { recs: m, status: "auto", rule: 1, note: "Bank reference = receipt reference; amount equal" }); } });
    O.forEach((o) => { if (o.status) return; const s = st.find((s) => s.batch_id && (s.batch_id === o.b.utr_ref || o.b.narration.includes(s.batch_id))); if (!s) return;
      const net = n(s.net_amount), gross = n(s.gross_amount), m = rec.filter((r) => !r.used && r.batch_id === s.batch_id), sum = m.reduce((a, r) => a + r.amt, 0); o.rule = 2;
      if (!near(net, o.amt)) { Object.assign(o, { status: "exception", kind: "Settlement ≠ bank", note: `Bank credit ${inr(o.amt)} but settlement net ${inr(net)}` }); return; }
      m.forEach((r) => (r.used = true)); o.recs = m;
      if (near(sum, gross) && m.length === n(s.txn_count)) Object.assign(o, { status: "auto", charges: n(s.charges), gst: n(s.gst_on_charges), note: `${m.length} receipts = batch gross ${inr(gross)}${n(s.charges) ? `; charges ${inr(n(s.charges) + n(s.gst_on_charges))} to journal` : ""}` });
      else Object.assign(o, { status: "exception", kind: "Batch short in policy system", gap: gross - sum, note: `Settlement: ${n(s.txn_count)} receipts / ${inr(gross)}. Policy system: ${m.length} / ${inr(sum)}. Gap ${inr(gross - sum)}` }); });
    const polRe = /\b(EL\d{8}|PR-\d{5})\b/g;
    O.forEach((o) => { if (o.status) return; const ids = o.b.narration.match(polRe) || []; const m = rec.find((r) => !r.used && ids.includes(r.policy_no) && near(r.amt, o.amt));
      if (m) { m.used = true; Object.assign(o, { recs: [m], status: "auto", rule: 3, note: `Narration carries ${m.policy_no}; amount equal` }); } });
    O.forEach((o) => { if (o.status) return; const nar = o.b.narration.toUpperCase();
      const c = rec.filter((r) => !r.used && near(r.amt, o.amt) && Math.abs(days(r.receipt_date, o.b.txn_date)) <= 3)
        .map((r) => { const t = r.payer_name.toUpperCase().split(/\s+/).filter((x) => x.length > 1); const hit = t.filter((x) => nar.includes(x)).length; return { r, score: t.length ? hit / t.length : 0 }; })
        .filter((x) => x.score >= 0.5).sort((a, b) => b.score - a.score);
      if (c.length) { c[0].r.used = true; Object.assign(o, { recs: [c[0].r], status: "suggest", rule: 4, note: `Same amount, ${Math.abs(days(c[0].r.receipt_date, o.b.txn_date))} days apart, name match ${Math.round(c[0].score * 100)}%` }); } });
    O.forEach((o) => { if (!o.status) Object.assign(o, { status: "exception", rule: 5, kind: "Unidentified credit", note: "No reference, no amount and name match: goes to premium suspense" }); });
    const notBanked = rec.filter((r) => !r.used);
    const auto = O.filter((o) => o.status === "auto"), sug = O.filter((o) => o.status === "suggest"), exc = O.filter((o) => o.status === "exception");
    const autoRecs = auto.flatMap((o) => o.recs);
    const issued = autoRecs.filter((r) => /issued/i.test(r.policy_status)), rejected = autoRecs.filter((r) => /reject/i.test(r.policy_status)), pending = autoRecs.filter((r) => /pending/i.test(r.policy_status));
    const lastDate = bank.map((b) => b.txn_date).sort().pop() || "2026-11-30"; const ld = new Date(lastDate);
    const periodEnd = new Date(Date.UTC(ld.getUTCFullYear(), ld.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    const S = sus.map((s) => { const ids = s.narration.match(polRe) || []; return { ...s, amt: n(s.amount), age: days(s.date_received, periodEnd), sug: ids[0] || "" }; });
    const buckets = [["0–30 days", 0, 30], ["31–60 days", 31, 60], ["61–90 days", 61, 90], ["Over 90 days", 91, 1e9]].map(([l, a, b]) => { const it = S.filter((s) => s.age >= a && s.age <= b); return { l, c: it.length, amt: it.reduce((x, s) => x + s.amt, 0) }; });
    const chg = O.reduce((a, o) => a + (o.charges || 0), 0), gst = O.reduce((a, o) => a + (o.gst || 0), 0);
    const total = O.reduce((a, o) => a + o.amt, 0), autoAmt = auto.reduce((a, o) => a + o.amt, 0);

    const journals = [];
    if (chg || gst) journals.push({ id: "J-COLL-CHG", area: "Collections", title: "Gateway and NACH charges", ref: "COLL-CHG", lines: [line(ACC.charges, chg, 0, "Gateway/NACH charges"), line(ACC.gstIn, gst, 0, "GST on gateway/NACH charges"), line(ACC.collClear, 0, chg + gst, "Charges netted from settlements")] });
    issued.forEach((x) => journals.push({ id: "J-COLL-DEP-" + x.policy_no, area: "Collections", title: `Apply deposit ${x.policy_no} to issued policy`, ref: x.policy_no, lines: [line(ACC.deposits, x.amt, 0, `Deposit ${x.policy_no} applied`, { t1: "" }), line(ACC.premClear, 0, x.amt, `Policy issued from ${x.policy_no}`)] }));
    rejected.forEach((x) => journals.push({ id: "J-COLL-REF-" + x.policy_no, area: "Collections", title: `Refund deposit ${x.policy_no}`, ref: x.policy_no, lines: [line(ACC.deposits, x.amt, 0, `Deposit ${x.policy_no} refunded`), line(ACC.refund, 0, x.amt, `Refund payable ${x.payer_name}`)] }));

    const issues = [];
    const add = (o) => issues.push({ area: "Collections", ...o });
    sug.forEach((o) => add({ id: "COL-SUG-" + o.recs[0].receipt_no, type: "Confirm match", title: `${o.b.narration} ↔ ${o.recs[0].receipt_no} ${o.recs[0].payer_name}`, why: o.note, next: "Confirm or reject the suggested match", amount: o.amt, team: "Collections team", due: "D+1" }));
    exc.filter((o) => o.kind === "Batch short in policy system").forEach((o) => add({ id: "COL-BATCH-" + o.b.utr_ref, type: "Investigate", title: `${o.b.utr_ref}: ${o.b.narration}`, why: o.note, next: "Get the partner's line-item file; receipt the missing policy", amount: o.gap, team: "Collections team", due: "D+2" }));
    exc.filter((o) => o.kind === "Settlement ≠ bank").forEach((o) => add({ id: "COL-SETT-" + o.b.utr_ref, type: "Investigate", title: o.b.narration, why: o.note, next: "Check the settlement file with the gateway or bank", amount: o.amt, team: "Collections team", due: "D+2" }));
    exc.filter((o) => o.kind === "Unidentified credit").forEach((o) => add({ id: "COL-UNID-" + o.b.utr_ref, type: "Trace", title: o.b.narration, why: o.note, next: "Park in suspense; trace the payer through the bank or branch", amount: o.amt, team: "Collections team", due: "D+2" }));
    notBanked.forEach((x) => add({ id: "COL-NB-" + x.receipt_no, type: "Check", title: `${x.receipt_no} ${x.payer_name} (${x.channel} ${x.bank_ref})`, why: "Receipted in the policy system, no bank credit this month", next: x.channel === "CHEQUE" ? "Check clearing or bounce; if bounced, reverse the receipt and notify" : "Check with the bank or channel", amount: x.amt, team: "Branch operations", due: "D+1" }));
    rejected.forEach((x) => add({ id: "COL-REF-" + x.policy_no, type: "Approve", title: `Refund ${x.policy_no} ${x.payer_name}`, why: "Proposal rejected; deposit to be refunded", next: "Approve the refund", amount: x.amt, team: "Finance approver", due: "D+1" }));
    S.filter((s) => s.sug).forEach((s) => add({ id: "COL-SUS-" + s.item_id, type: "Confirm match", title: `Suspense ${s.item_id}: ${s.narration}`, why: `Open suspense; narration carries ${s.sug}`, next: `Confirm and apply to ${s.sug}`, amount: s.amt, team: "Collections team", due: "D+1" }));
    S.filter((s) => !s.sug && s.age > 90).forEach((s) => add({ id: "COL-ESC-" + s.item_id, type: "Escalate", title: `Suspense ${s.item_id}: ${s.narration}`, why: `In suspense ${s.age} days`, next: "Escalate; contact the branch or payer", amount: s.amt, team: "Collections lead", due: "D+3" }));

    const r = (k) => O.filter((o) => o.rule === k);
    const counts = [`${r(1).filter((o) => o.status === "auto").length} matched`, `${r(2).filter((o) => o.status === "auto").length} batches matched · ${r(2).filter((o) => o.status !== "auto").length} flagged`, `${r(3).length} matched`, `${sug.length} suggested`, `${r(5).length} unidentified · ${notBanked.length} not banked`, `${issued.length} to premium · ${rejected.length} refund · ${pending.length} held`, `${S.length} aged · ${S.filter((s) => s.sug).length} suggestion`];
    return { O, rec, auto, sug, exc, notBanked, autoRecs, issued, rejected, pending, S, buckets, periodEnd, chg, gst, total, autoAmt, journals, issues, counts };
  }

  /* ---------- 2. Policy admin system ↔ SunSystems ---------- */
  function pasgl(D) {
    const pr = D.pas_premium.rows; const per = pr.map((r) => r.period).sort()[0] || "";
    const am = Object.fromEntries(D.account_map.rows.map((r) => [r.account_code, r]));
    const pm = Object.fromEntries(D.product_map.rows.map((r) => [r.analysis_product, r]));
    const gl = D.sunsystems_gl.rows.map((r) => ({ ...r, amt: n(r.amount) }));
    const key = (p, t) => p + "|" + t; const X = {}; const addX = (k, o) => (X[k] ??= []).push(o);
    const issues = []; const add = (o) => issues.push({ area: "Premium tie-out", ...o });
    const journals = [];
    const files = D.interface_log.rows.map((f) => {
      const sent = n(f.amount_sent), acc = n(f.amount_accepted), rs = n(f.records_sent), ra = n(f.records_accepted);
      const lines = gl.filter((g) => g.source_file === f.file_id); const js = [...new Set(lines.map((g) => g.journal_no))];
      const inPer = lines.filter((g) => g.posting_period === f.effective_period); const k = key(f.product_code, f.premium_type); const fd = [];
      if (ra < rs || Math.abs(sent - acc) > 0.5) { fd.push(["Rejected", "ex", `${rs - ra} records, ${inr(sent - acc)} not posted`]);
        if (f.effective_period === per) { addX(k, { amt: sent - acc, why: `Batch ${f.file_id} rejected`, auto: 1 }); add({ id: "PAS-REJ-" + f.file_id, type: "Resubmit", title: `Resubmit batch ${f.file_id}`, why: `${f.status}: ${rs - ra} records, ${inr(sent - acc)} never reached SunSystems`, next: "Fix the cause in the policy system and resubmit the batch", amount: sent - acc, team: "Policy system ops / IT", due: "D+1" }); } }
      if (Math.abs(acc) > 0.5 && !lines.length) { fd.push(["Not posted", "ex", ""]);
        if (f.effective_period === per) { addX(k, { amt: acc, why: `${f.file_id} accepted but not posted`, auto: 1 }); add({ id: "PAS-NP-" + f.file_id, type: "Post", title: `Post batch ${f.file_id}`, why: "Accepted by the interface but not in SunSystems", next: "Post the batch", amount: acc, team: "Finance: GL team", due: "D+1" }); } }
      const later = lines.filter((g) => g.posting_period > f.effective_period); const la = later.reduce((a, g) => a + g.amt, 0);
      if (later.length) { fd.push(["Cut-off", "sug", `posted in ${later[0].posting_period}`]);
        if (f.effective_period === per) { addX(k, { amt: la, why: `${f.file_id} posted in ${later[0].posting_period}`, auto: 1 }); add({ id: "PAS-CUT-" + f.file_id, type: "Decide", title: `Cut-off decision on ${f.file_id}`, why: `Belongs to ${f.effective_period}, posted in ${later[0].posting_period}`, next: `Accrue in ${per} or accept as timing`, amount: la, team: "Financial controller", due: "D+2" }); } }
      const jIn = [...new Set(inPer.map((g) => g.journal_no))];
      if (jIn.length > 1) { const extra = inPer.reduce((a, g) => a + g.amt, 0) - acc; const dup = jIn[jIn.length - 1]; fd.push(["Duplicate", "ex", `posted ${jIn.length}× (${jIn.join(", ")})`]);
        if (f.effective_period === per) { addX(k, { amt: -extra, why: `${f.file_id} posted twice`, auto: 1 }); add({ id: "PAS-DUP-" + dup, type: "Reverse", title: `Reverse duplicate journal ${dup}`, why: `Second posting of batch ${f.file_id}`, next: "Approve the reversal journal in the close pack", amount: extra, team: "Finance: GL team", due: "D+1" });
          journals.push({ id: "J-PAS-REV-" + dup, area: "Premium tie-out", title: `Reverse duplicate journal ${dup} (${f.file_id})`, ref: f.file_id, lines: [line(ACC.fy, extra, 0, `Reverse duplicate ${dup}`, { t1: f.product_code }), line(ACC.premClear, 0, extra, `Reverse duplicate ${dup}`)] }); } }
      return { ...f, rs, ra, sent, acc, js, fd };
    });
    const G = {}, unm = [], man = []; const glP = gl.filter((g) => g.posting_period === per);
    glP.forEach((g) => { const a = am[g.account_code], p = pm[g.analysis_product], t = a?.premium_type || "?", k = key(g.analysis_product, t);
      if (!a || !p) { unm.push(g); if (a) addX(k, { amt: g.amt, why: `Code ${g.analysis_product} not in product map`, auto: 1 }); return; }
      G[k] = (G[k] || 0) + g.amt; if (!g.source_file) { man.push(g); addX(k, { amt: -g.amt, why: `Manual journal ${g.journal_no}, no batch`, auto: 0 }); } });
    [...new Set(unm.map((g) => g.analysis_product))].forEach((c) => { const amt = unm.filter((g) => g.analysis_product === c).reduce((a, g) => a + g.amt, 0);
      add({ id: "PAS-MAP-" + c, type: "Map", title: `Add product code ${c} to the product map`, why: `${inr(amt)} posted under a code the map doesn't know, so it sits outside the product totals`, next: "Add the code and its segment; one-time fix", amount: amt, team: "Finance systems", due: "D+1" }); });
    [...new Set(man.map((g) => g.journal_no))].forEach((j) => { const ls = man.filter((g) => g.journal_no === j);
      add({ id: "PAS-MJ-" + j, type: "Confirm", title: `Confirm manual journal ${j}, keyed by ${ls[0].jsrce || "unknown user"}`, why: `${ls[0].description}: ${ls.map((g) => `${g.account_code} ${inr(g.amt)}`).join(", ")}`, next: "Either the policy record changes to match, or the journal is reversed", amount: ls.filter((g) => g.amt > 0).reduce((a, g) => a + g.amt, 0), team: "Financial controller", due: "D+2" }); });
    const P = {}, meta = {};
    pr.filter((r) => r.period === per).forEach((r) => { const k = key(r.product_code, r.premium_type); P[k] = (P[k] || 0) + n(r.amount); meta[k] = { cnt: n(r.policy_count) }; meta[r.product_code] = { name: r.product_name, seg: r.segment }; });
    Object.values(pm).forEach((p) => { meta[p.analysis_product] ??= { name: p.product_name, seg: p.segment }; });
    const order = [...new Set([...pr.map((r) => r.product_code), ...gl.map((g) => g.analysis_product)])], tord = { FY: 0, RN: 1, SP: 2 };
    const keys = [...new Set([...Object.keys(P), ...Object.keys(G), ...Object.keys(X)])].filter((k) => !k.endsWith("|?"))
      .sort((a, b) => { const [pa, ta] = a.split("|"), [pb, tb] = b.split("|"); return order.indexOf(pa) - order.indexOf(pb) || (tord[ta] ?? 9) - (tord[tb] ?? 9); });
    const rows = keys.map((k) => { const [p, t] = k.split("|"), pa = P[k] || 0, ga = G[k] || 0, diff = pa - ga, ex = X[k] || [], es = ex.reduce((a, e) => a + e.amt, 0), res = diff - es;
      const st = Math.abs(diff) < 0.5 && !ex.length ? "Tied" : Math.abs(res) < 0.5 ? (ex.some((e) => !e.auto) ? "Needs review" : "Explained") : "Unexplained";
      return { k, p, t, name: meta[p]?.name || p, seg: meta[p]?.seg || "", cnt: meta[k]?.cnt, pa, ga, diff, ex, res, st }; });
    rows.filter((r) => r.st === "Unexplained").forEach((r) => add({ id: `PAS-UNX-${r.p}-${r.t}`, type: "Investigate", title: `Investigate ${r.name} ${r.t}`, why: `${inr(r.res)} not explained by any batch or journal finding`, next: "Trace to policy-level records", amount: r.res, team: "Finance: GL team", due: "D+2" }));
    // Journal-source view of every ledger line
    const flog = Object.fromEntries(D.interface_log.rows.map((f) => [f.file_id, f])), seen = {};
    const SRCDEF = [["Batch, posted once", "ok", "Came straight from the policy system's batch job, exactly as sent. Nothing to do."], ["Batch posted twice", "ex", "The same batch posted again under a second journal. Reverse the extra one."], ["Batch posted in a different month", "sug", "Belongs to one month, posted in another. Cut-off decision."], ["Batch, unknown product code", "ex", "Posted correctly, but the product code isn't in the map, so it falls outside the product totals."], ["Batch not in log", "ex", "Refers to a batch the batch log doesn't know about."], ["Manual journal", "sug", "Keyed by hand with no batch behind it. Needs an owner and supporting evidence."]];
    const SL = gl.map((g) => { let s; const f = flog[g.source_file];
      if (!g.source_file) s = "Manual journal"; else if (!f) s = "Batch not in log"; else if (g.posting_period !== f.effective_period) s = "Batch posted in a different month";
      else { const kk = g.source_file + "|" + g.posting_period, set = (seen[kk] ??= new Set()); const first = !set.size || set.has(g.journal_no); set.add(g.journal_no); s = !first ? "Batch posted twice" : (pm[g.analysis_product] && am[g.account_code] ? "Batch, posted once" : "Batch, unknown product code"); }
      return { ...g, src: s }; });
    const SS = SRCDEF.map(([s, c, m]) => { const l = SL.filter((x) => x.src === s); return { s, c, m, n: l.length, amt: l.reduce((a, x) => a + x.amt, 0), mv: l.filter((x) => x.amt > 0).reduce((a, x) => a + x.amt, 0) }; }).filter((x) => x.n);
    const c = (s) => rows.filter((r) => r.st === s).length;
    const sum = (f) => rows.reduce((a, r) => a + f(r), 0);
    const slTot = SL.reduce((a, x) => a + x.amt, 0), gridGL = sum((r) => r.ga), unmAmt = unm.reduce((a, g) => a + g.amt, 0), othAmt = gl.filter((g) => g.posting_period !== per).reduce((a, g) => a + g.amt, 0);
    const counts = [`${files.length} batches · ${files.filter((f) => f.fd.length).length} findings`, `${glP.length - unm.length} lines mapped · ${unm.length} unmapped`, `${rows.length} product lines`, `${c("Explained")} explained · ${c("Needs review")} for review`, `${c("Unexplained")} unexplained`];
    return { per, files, rows, unm, man, SL, SS, SRCDEF, slTot, gridGL, unmAmt, othAmt, c, sum, issues, journals, counts };
  }

  /* ---------- 3. Expense allocation ---------- */
  function alloc(D) {
    const pol = Object.fromEntries(D.allocation_policy.rows.map((r) => [r.gl_account, r])); const drv = D.drivers.rows; const segs = drv.map((r) => r.segment);
    const DL = { nb_premium: "New business premium", renewal_premium: "Renewal premium", total_premium: "Total premium", new_policies: "New policies", inforce_policies: "In-force policies", mean_funds_cr: "Mean funds" };
    const dv = (r, d) => (d === "total_premium" ? n(r.nb_premium) + n(r.renewal_premium) : n(r[d]));
    const issues = [];
    const L = D.expense_tb.rows.map((t) => { const amt = n(t.amount), p = pol[t.gl_account], a = {}; segs.forEach((s) => (a[s] = 0)); a.SH = 0; a.NA = 0; let basis = "", flag = false;
      if (!p) { a.NA = amt; basis = "No rule"; flag = true; issues.push({ area: "Expense allocation", id: "ALL-NORULE-" + t.gl_account, type: "Decide", title: `${t.gl_account} ${t.account_name} has no allocation rule`, why: "Held back, not guessed", next: "Decide the basis once; it then runs every month", amount: amt, team: "Financial controller", due: "D+2" }); }
      else if (p.basis.toUpperCase() === "DIRECT") { if (segs.includes(t.direct_segment)) { a[t.direct_segment] = amt; basis = "Direct"; } else { a.NA = amt; basis = "No segment"; flag = true; issues.push({ area: "Expense allocation", id: "ALL-NOSEG-" + t.gl_account, type: "Fix", title: `${t.gl_account} ${t.account_name} is direct but has no segment`, why: "ANAL_T3 is blank or unknown", next: "Tag the segment in SunSystems", amount: amt, team: "Finance: GL team", due: "D+1" }); } }
      else if (p.basis.toUpperCase() === "SHAREHOLDERS") { a.SH = amt; basis = "Shareholders"; }
      else { const v = segs.map((s) => dv(drv.find((r) => r.segment === s), p.driver)), tot = v.reduce((x, y) => x + y, 0);
        if (!tot) { a.NA = amt; basis = "Driver missing"; flag = true; }
        else { let run = 0, big = 0; v.forEach((x, i) => { const y = Math.round((amt * x) / tot); a[segs[i]] = y; run += y; if (x > v[big]) big = i; }); a[segs[big]] += amt - run; basis = (p.cost_type ? p.cost_type + " · " : "") + (DL[p.driver] || p.driver); } }
      return { t, amt, a, basis, flag, direct: !!p && p.basis.toUpperCase() === "DIRECT", type: p ? p.cost_type || p.basis : "No rule" }; });
    const col = (k) => L.reduce((x, l) => x + l.a[k], 0), TB = L.reduce((x, l) => x + l.amt, 0), allocated = segs.reduce((x, s) => x + col(s), 0), sh = col("SH"), na = col("NA");
    const balanced = Math.abs(TB - allocated - sh - na) < 0.5;
    const share = (d) => { const v = drv.map((r) => dv(r, d)), t = v.reduce((a, b) => a + b, 0); return v.map((x) => (t ? x / t : 0)); };
    const dcols = ["nb_premium", "total_premium", "new_policies", "inforce_policies", "mean_funds_cr"]; const SHR = Object.fromEntries(dcols.map((d) => [d, share(d)]));
    const segName = (s) => drv.find((r) => r.segment === s)?.segment_name || s;
    const segTot = segs.map((s) => { const d = L.filter((l) => l.direct).reduce((x, l) => x + l.a[s], 0), c = L.filter((l) => !l.direct).reduce((x, l) => x + l.a[s], 0); return { s, d, c }; });
    const types = {}; L.forEach((l) => { (types[l.type] ??= { k: l.type, c: 0, a: 0 }); types[l.type].c++; types[l.type].a += l.amt; });
    const jl = segTot.filter((r) => r.c).map((r) => line(ACC.opexAlloc, r.c, 0, `Allocated opex ${segName(r.s)}`, { t3: r.s }));
    if (sh) jl.push(line(ACC.sh, sh, 0, "Expenses charged to shareholders"));
    jl.push(line(ACC.pool, 0, segTot.reduce((a, r) => a + r.c, 0) + sh, "Common expense pool allocated"));
    const journals = [{ id: "J-ALLOC", area: "Expense allocation", title: "Expense allocation to segments", ref: "ALLOC", lines: jl }];
    const nDirect = L.filter((l) => l.direct && !l.a.NA).length, nSH = L.filter((l) => l.a.SH).length, nDrv = L.filter((l) => !l.direct && !l.a.SH && !l.a.NA).length, nNA = L.filter((l) => l.a.NA).length;
    const counts = [`${nDirect} lines`, `${nSH} line${nSH === 1 ? "" : "s"}`, `${nDrv} lines`, "settled to the rupee", balanced ? (nNA ? `balanced · ${nNA} held back` : "balanced") : "OUT OF BALANCE"];
    return { L, segs, drv, DL, dcols, SHR, segName, segTot, types: Object.values(types), TB, allocated, sh, na, balanced, col, journals, issues, counts };
  }

  const inr = (v, dec) => { const a = Math.abs(v); const d = dec ?? (Math.round(a * 100) % 100 ? 2 : 0); return (v < -0.004 ? "−" : "") + "₹" + a.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const lakh = (v) => (Math.abs(v) < 0.5 ? "—" : (v < 0 ? "−" : "") + (Math.abs(v) / 1e5).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const pct = (v) => (v * 100).toLocaleString("en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + "%";

  /* SunSystems journal import file for approved journals (sample layout; matched to your import definition at set-up). */
  function journalImportCSV(journals, period = "2026008", date = "30/11/2026") {
    const head = ["ACCNT_CODE", "PERIOD", "TRANS_DATE", "JRNAL_TYPE", "TREFERENCE", "DESCRIPTN", "AMOUNT", "D_C", "ANAL_T1", "ANAL_T3"];
    const q = (s) => (/[",\n]/.test(String(s)) ? `"${String(s).replace(/"/g, '""')}"` : String(s));
    const rows = [head.join(",")];
    journals.forEach((j) => j.lines.forEach((l) => { const amt = l.d || l.c; rows.push([l.acc, period, date, "FHQ", j.id, l.desc, amt.toFixed(2), l.d ? "D" : "C", l.t1 || "", l.t3 || ""].map(q).join(",")); }));
    return rows.join("\r\n") + "\r\n";
  }

  window.ENG = { n, parseCSV, loadAll, collections, pasgl, alloc, inr, lakh, pct, journalImportCSV, ACC };
})();
