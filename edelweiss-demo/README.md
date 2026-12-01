# Close Agent demo: Edelweiss Life

A password-protected walkthrough of an agent-run month-end close for a life insurer on Infor SunSystems. It uses sample data shaped like Edelweiss Life's products and channels.

- **Agent mode** (the touchless view) shows which agents are doing what, the state of each close task, who has each action, what's open and what needs you. People reply to the agents' emails with one click, ask questions, hand off actions, approve journals and sign off. Every result downloads as CSV.
- **Workflow mode** is modelled on Munshi's structure: Board → Month → Steps S1–S6, each with Result, Rules, Working paper, Actions, Journal and Approvals tabs, plus Integration test, Get data and Config pages.
- **Story mode** is the storytelling agent. It plays the whole close scene by scene on a swimlane of agents and people: who gets involved, how reminders and escalations flow, and what the team actually does.

Every number comes from one deterministic rules engine (`public/engine.js`) running on the CSVs in `public/data/`.

## Deploy on Netlify

1. In Netlify: **Add new site → Import an existing project →** this repository.
2. Set **Base directory** to `edelweiss-demo`. The publish directory (`public`), the functions and the edge function are picked up from `netlify.toml`.
3. Under **Site configuration → Environment variables**, add:
   - `DEMO_USERS`: comma-separated `username:password` pairs, e.g. `arjun:<password>,surjit:<password>`. Usernames are case-insensitive.
   - `SESSION_SECRET`: a long random string. It signs the login cookie.
4. Deploy. Netlify Blobs (used for the shared state) needs no setup.

Everyone who signs in shares the same state: replies, handoffs, agent emails, approvals and sign-off. **Workflow mode → Config → Reset the demo** clears it for everyone before a session.

## Local preview

```bash
python3 -m http.server 8000 --directory public
```

Open http://localhost:8000. Without the Netlify functions the app runs in **local preview**: no login, and changes stay in your browser.

To run with login and shared state locally, use the Netlify CLI (`netlify dev`) with the two environment variables set.

## What is real and what is simulated

| Part | Status |
|---|---|
| Matching, tie-out, allocation, journals, working papers, SunSystems import file | Real logic, running on sample data |
| Login, sessions, shared state, audit trail | Real (edge function + Netlify Blobs) |
| Agent emails, reminders, escalations, replies | Simulated in the app. No email is sent. In production they go by email or Teams. |
| Connections to SunSystems, the policy system, banks and gateways | Simulated ("Sample connection"). The real connectors are built during set-up. |
| Day counts (D+3 for these steps, D+8–10 overall) | Estimates, to be confirmed in a diagnostic on real data |

## Suggested talk track (15 minutes)

1. **Story** (5 min): play scenes 1–6, then jump to "A one-word reply closes an action" and "Overdue items escalate on their own".
2. **Agent mode** (5 min): press *Start the close*. Switch *Viewing as* to Collections team and reply *Confirm*. Switch back to Financial controller, open the manual journal action and ask "What supports this?". Then approve the journals and advance the day.
3. **Workflow mode** (5 min): S3 Premium tie-out → Result (journal-source table, `JRNAL_SRCE`) → Working paper download. S5 → Journal → download the SunSystems import file.
