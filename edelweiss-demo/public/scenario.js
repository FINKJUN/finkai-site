/* One scenario, used by the pitch and the agent-mode page, so every number matches.
   November 2026 close, illustrative sample data. Days are close days (D+0 = 1 Dec). */
(function () {
  "use strict";
  const P = {};

  P.collections = {
    key: "collections", n: 1, name: "Money in vs policies",
    short: "Collections, refunds and suspense",
    today: "4–5 days",
    volume: { receipts: "18,420", value: "₹71.4 Cr", auto: "18,212", autoPct: "98.9%", exc: "208", autoCleared: "171", people: "37" },
    channels: [
      ["Payment link (SMS / email)", "4,860", "Link and order ID carry the policy number", "Order ID → aggregator payment ID → settlement batch → bank credit (net of charges)"],
      ["QR / UPI", "3,140", "Dynamic QR carries the policy number; a static QR only gives the payer's UPI ID", "Payment ID → settlement → bank. Static QR: matched on UPI ID, mobile and amount, or goes to suspense"],
      ["Website / app checkout", "2,710", "Order created by the policy system", "Order ID → payment ID → settlement → bank"],
      ["NACH / e-mandate", "6,050", "Mandate ID per policy", "Presentation file → returns file → bank credit; returns reverse the receipt"],
      ["Bank partners", "1,190", "Partner's line-item file", "Line items → weekly sweep to our account"],
      ["Branch: cheque / NEFT", "470", "Deposit slip or NEFT reference", "Clearing → bank credit; bounced cheques reverse the receipt"],
    ],
    issues: [
      ["Paid twice", "Customer pays by link, then again by QR. Bank gets both; the policy system receipts one. Customer raises a refund ticket."],
      ["Free-look cancellation", "Policy cancelled within 30 days. Refund = premium less risk cover, stamp duty and medical costs, only after the cancellation is recorded."],
      ["Proposal rejected", "Money received before underwriting declined the proposal. Deposit must be refunded."],
      ["No policy reference", "Static-QR, UPI or NEFT payment with no policy number. Sits in suspense until someone identifies the payer."],
      ["Settlement short", "The aggregator nets a chargeback or refund off a later settlement, so the bank credit is less than the payments."],
      ["Returns and bounces", "NACH returns and bounced cheques: the receipt must be reversed and the customer contacted before the grace period ends."],
    ],
    sources: ["Bank statements (collection accounts)", "Aggregator payments and settlements (e.g. Razorpay)", "NACH and bank-partner files", "Receipt register from the policy system", "Customer service tickets", "Open suspense items from SunSystems"],
    items: [
      { id: "C1", type: "Paid twice", title: "Customer paid ₹30,000 twice: EL12300131", amount: 30000, owner: "Finance approver", due: 1, ev: [
        [0, "07:00", "Workflow", "Two aggregator payments of ₹30,000 on 12 Nov (payment link 10:02, QR 10:05), one receipt in the policy system. ₹30,000 excess sits in suspense.", "Open"],
        [0, "07:10", "Close agent", "Linked to customer ticket SR-48213: \"I paid my renewal twice, please refund.\"", "Open"],
        [0, "08:00", "Close agent", "Asked the finance approver to approve a ₹30,000 refund to source.", "Waiting"],
        [0, "15:20", "Finance approver", "Approved. Refund to source.", "Approved"],
        [0, "15:25", "Close agent", "Refund raised with the aggregator for the second payment. Ticket SR-48213 updated; customer told 5–7 working days. Journal: suspense → refund payable.", "Refund sent"],
        [1, "10:00", "Close agent", "Refund settled. Ticket SR-48213 closed, suspense cleared.", "Closed"]] },
      { id: "C2", type: "Free-look cancellation", title: "Free-look refund: EL12300144", amount: 47850, owner: "Policy servicing", due: 1, ev: [
        [0, "07:00", "Workflow", "Cancellation requested on 20 Nov within the free-look period; premium of ₹48,500 still sitting as income.", "Open"],
        [0, "08:00", "Close agent", "Asked policy servicing to confirm the cancellation is recorded and the refund amount.", "Waiting"],
        [1, "10:30", "Policy servicing", "Recorded. Refund ₹47,850 after ₹650 medical cost.", "Confirmed"],
        [1, "10:35", "Close agent", "Refund sent for approval; premium reversal journal prepared.", "Waiting"],
        [1, "12:00", "Finance approver", "Approved.", "Closed"]] },
      { id: "C3", type: "No policy reference", title: "₹25,000 by static QR, no policy number", amount: 25000, owner: "Collections team", due: 1, ev: [
        [0, "07:00", "Workflow", "UPI credit from rk.sharma@upi with no policy number. Sent to suspense.", "Open"],
        [0, "07:15", "Close agent", "UPI ID's mobile matches policy EL12300152, renewal of ₹25,000 due 11 Nov.", "Open"],
        [0, "08:00", "Close agent", "Asked the collections team to confirm the match.", "Waiting"],
        [1, "09:40", "Collections team", "Confirm.", "Closed"]] },
      { id: "C4", type: "Settlement short", title: "Aggregator settlement short by ₹1,180", amount: 1180, owner: "Collections team", due: 1, ev: [
        [0, "07:00", "Workflow", "Settlement of 14 Nov is ₹1,180 below its payments less charges.", "Open"],
        [0, "07:20", "Close agent", "Found the cause in the aggregator's report: a chargeback on a 10 Oct payment, netted off this settlement. Journal prepared.", "Waiting"],
        [1, "11:00", "Collections team", "Agreed.", "Closed"]] },
      { id: "C5", type: "Bank partner short", title: "Bank partner swept ₹10,000 more than its file", amount: 10000, owner: "Collections team", due: 2, ev: [
        [0, "07:00", "Workflow", "Partner swept ₹3,10,000 for 4 policies; the policy system has 3 (₹3,00,000).", "Open"],
        [0, "08:00", "Close agent", "Asked the collections team to get the 4th line item from the partner.", "Waiting"],
        [2, "09:00", "Close agent", "Reminder: due today.", "Waiting"],
        [3, "09:00", "Close agent", "Escalated to the collections lead: 1 day overdue.", "Escalated"],
        [3, "11:20", "Collections lead", "Done. Partner missed a policy on its file; now receipted.", "Closed"]] },
      { id: "C6", type: "Bounce", title: "Cheque CHQ-004512 ₹40,000 not credited", amount: 40000, owner: "Branch operations", due: 1, ev: [
        [0, "08:00", "Close agent", "Asked the Pune branch whether the cheque cleared.", "Waiting"],
        [1, "12:15", "Branch operations", "Bounced: insufficient funds.", "Confirmed"],
        [1, "12:20", "Close agent", "Asked policy servicing to reverse the receipt and contact the customer before the grace period ends.", "Closed"]] },
      { id: "C7", type: "NACH returns", title: "18 NACH returns, ₹6.2 lakh", amount: 620000, owner: "Policy servicing", due: 2, ev: [
        [0, "07:00", "Workflow", "18 mandates returned by the sponsor bank (insufficient funds, mandate cancelled).", "Open"],
        [0, "08:00", "Close agent", "Sent policy servicing the list to reverse and re-present or contact.", "Waiting"],
        [2, "16:00", "Policy servicing", "Done: 12 re-presented, 6 customers contacted.", "Closed"]] },
      { id: "C8", type: "Old suspense", title: "₹18,000 in suspense for 171 days", amount: 18000, owner: "Collections lead", due: 3, ev: [
        [0, "08:00", "Close agent", "NEFT from \"ANIL\", no reference, since June. Asked the collections lead for a decision.", "Waiting"],
        [3, "09:00", "Close agent", "Reminder: due today. Proposed: write to the remitter's bank for details.", "Waiting"]] },
    ],
  };

  P.premium = {
    key: "premium", n: 2, name: "Premium: policy system vs SunSystems",
    short: "Premium tie-out",
    today: "4–5 days",
    volume: { batches: "13", lines: "11", value: "₹58.72 Cr" },
    causes: [
      ["Batch rejected", "SunSystems refuses a batch it can't validate (e.g. a missing analysis code). Those policies' premium never reaches the ledger."],
      ["Batch posted twice", "The interface times out and is re-run. SunSystems now has the premium twice."],
      ["New product not yet mapped", "SunSystems books premium to an account plus a product code. Finance keeps a map from product code to segment (Par, Non-Par, Linked) and to the revenue-account line. When a product goes live in the policy system before finance adds its code, the premium lands outside the segment lines: the Par revenue account is understated and product-wise figures, commission and the actuarial premium by product stop agreeing."],
      ["Change after cut-off", "Free-look cancellations, revivals and mode changes processed in December for November policies."],
      ["Manual journal", "Someone reclassifies premium by hand (renewal to top-up) with no batch behind it."],
    ],
    sources: ["Premium register from the policy system, policy by policy", "Batch log: what was sent, what SunSystems accepted", "Premium ledger from SunSystems", "Product map (code → segment)"],
    items: [
      { id: "P1", type: "Batch rejected", title: "Batch RN-FDP-W2 rejected: 870 policies, ₹75.20 lakh", amount: 7520000, owner: "Policy system IT", due: 1, ev: [
        [0, "06:45", "Close agent", "Told IT: Flexi Dream renewal batch rejected for an invalid analysis code. Policy list attached.", "Waiting"],
        [0, "11:40", "Policy system IT", "Fixed and resubmitted.", "Fixed"],
        [0, "11:55", "Close agent", "Re-pulled and re-ran: Flexi Dream renewals now tie at ₹185.60 lakh.", "Closed"]] },
      { id: "P2", type: "Batch posted twice", title: "Batch FY-GFS-W2 posted twice: ₹48.60 lakh", amount: 4860000, owner: "GL team", due: 1, ev: [
        [0, "07:00", "Workflow", "Journals 4106 and 4127 both carry batch FY-GFS-W2.", "Open"],
        [0, "08:00", "Close agent", "Reversal journal prepared; asked the GL team to confirm.", "Waiting"],
        [1, "10:10", "GL team", "Confirmed: interface re-run after a timeout. Reverse 4127.", "Closed"]] },
      { id: "P3", type: "New product not mapped", title: "Flexi Goal Secure (FGS) not in the product map: ₹103.60 lakh", amount: 10360000, owner: "Finance systems", due: 1, ev: [
        [0, "07:05", "Close agent", "90 FGS policies, ₹103.60 lakh first-year premium, booked under code FGS, which isn't mapped to a segment. Asked finance systems to confirm FGS → Par, Individual Life.", "Waiting"],
        [0, "14:10", "Finance systems", "Confirmed. Par, Individual Life. Added.", "Fixed"],
        [0, "14:15", "Close agent", "Re-ran: FGS ties in Par. Told the actuarial team so their valuation extract maps FGS the same way.", "Closed"]] },
      { id: "P4", type: "Change after cut-off", title: "3 free-look cancellations posted in December: −₹3.60 lakh", amount: 360000, owner: "Financial controller", due: 2, ev: [
        [0, "08:00", "Close agent", "Asked the controller: accrue the reversal in November, or treat as timing?", "Waiting"],
        [1, "16:30", "Financial controller", "Accrue in November.", "Closed"]] },
      { id: "P5", type: "Manual journal", title: "Manual journal 4190 by FINUSR07: ₹1.85 lakh renewal → top-up", amount: 185000, owner: "GL team", due: 2, ev: [
        [1, "11:00", "Financial controller", "What supports this?", "Question"],
        [1, "11:01", "Close agent", "Keyed by FINUSR07 on 28 Nov, no batch behind it; the policy system still shows renewal. Asked the GL team for support.", "Waiting"],
        [2, "10:20", "GL team", "Customer top-up mis-keyed as renewal at source. Policy system corrected today.", "Closed"]] },
    ],
  };

  P.allocation = {
    key: "allocation", n: 3, name: "Expense allocation across segments",
    short: "Expense allocation",
    today: "4–5 days",
    expenses: [
      ["Commission", "281.60", "Direct: tagged to product"], ["Employee costs: sales", "240.00", "New business premium"], ["Employee costs: operations", "110.00", "In-force policies"],
      ["Employee costs: corporate", "95.00", "Total premium"], ["IT and software", "72.00", "In-force policies"], ["Advertisement", "60.00", "New business premium"],
      ["Rent and facilities", "38.00", "Total premium"], ["Stamp duty, medical fees", "15.50", "New policies"], ["Investment management", "8.50", "Mean funds"], ["CSR", "4.00", "Shareholders' account"],
    ],
    drivers: [
      ["Par Individual", "21.11", "52,300", "33.9%"], ["Non-Par Individual", "15.54", "61,800", "40.1%"], ["Non-Par Annuity & Pension", "2.45", "1,150", "0.8%"],
      ["Linked Individual", "22.07", "38,900", "25.2%"], ["Linked Group", "1.10", "14", "0.0%"],
    ],
    itSplit: [["Par Individual", "24.43"], ["Non-Par Individual", "28.86"], ["Non-Par Annuity & Pension", "0.54"], ["Linked Individual", "18.17"], ["Linked Group", "0.01"]],
    pains: [
      ["Rebuilt every month", "Paste the trial balance, refresh driver tabs, check totals, copy segment results into the revenue account."],
      ["A late entry means doing it again", "A ₹5 lakh accrual on D+9 means re-running the model and re-keying the schedules."],
      ["Never real time", "Segment results and Expenses of Management against IRDAI limits are only known after the close."],
      ["Adding a driver is painful", "A new driver (say, claims count for claims cost) means new tabs, formulas and links that break."],
      ["No what-if", "Testing a different basis means copying the whole workbook."],
      ["Stops at segment", "Product-wise profitability needs a second model nobody has time to build."],
    ],
    sources: ["Expense trial balance from SunSystems", "Board-approved allocation policy", "Premium and policy counts from the policy system (the tied figures)", "Mean funds from the investment system"],
    items: [
      { id: "A1", type: "Inputs", title: "Mean funds from investments not received", amount: 0, owner: "Investment operations", due: 1, ev: [
        [0, "07:00", "Workflow", "Driver file from the investment system missing for November.", "Open"],
        [0, "08:00", "Close agent", "Asked investment operations for the file.", "Waiting"],
        [1, "09:30", "Investment operations", "Sent.", "Closed"]] },
      { id: "A2", type: "New account", title: "New account 6950, professional fees ₹5.20 lakh, has no rule", amount: 520000, owner: "Financial controller", due: 2, ev: [
        [0, "07:00", "Workflow", "Held back: no allocation rule, not guessed.", "Open"],
        [0, "08:00", "Close agent", "Proposed: overhead, by total premium, like rent and corporate costs. Asked the controller to approve.", "Waiting"],
        [1, "15:00", "Financial controller", "Approve.", "Closed"]] },
      { id: "A3", type: "Late entry", title: "Late marketing accrual ₹4.80 lakh posted", amount: 480000, owner: "Close agent", due: 2, ev: [
        [2, "14:00", "Workflow", "GL team posted a ₹4.80 lakh accrual to advertisement.", "Open"],
        [2, "14:02", "Close agent", "Re-ran the allocation and refreshed the segment schedules. Told the GL team. No re-keying.", "Closed"]] },
      { id: "A4", type: "What-if", title: "Controller asked: IT by premium instead of policy count?", amount: 7200000, owner: "Financial controller", due: 3, ev: [
        [2, "16:00", "Financial controller", "What if IT is allocated by premium instead of policy count?", "Question"],
        [2, "16:01", "Close agent", "Non-Par Individual falls ₹10.90 lakh, Linked Individual rises ₹7.36 lakh, Par barely moves. Saved as a scenario; a change needs board approval.", "Closed"]] },
    ],
  };

  const order = ["collections", "premium", "allocation"];
  function statusAt(item, day) {
    const ev = item.ev.filter((e) => e[0] <= day);
    if (!ev.length) return { st: "Not yet", last: null };
    const last = ev[ev.length - 1];
    return { st: last[4], last, closed: last[4] === "Closed" };
  }
  window.SCN = { P, order, statusAt };
})();
