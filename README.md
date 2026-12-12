# The Doorman

*Checks the list before anyone gets in.*

A single-page web app that walks **fictional** user-access requests through a fixed review process and records every decision. It runs rule checks on mock data, stops at every step a person owns, and logs what happened.

It is a decision-support demo. It never connects to, imitates or changes a real system. There is no backend, no login, no database and no AI model: every decision is either a **rule** (a pure function) or a **human step** (a button press).

> **All data is fictional.** Everything belongs to one invented client, **Halvorsen Medical**, and its regional entities (Inc., Canada Ltd., GmbH, Ltd., Sdn. Bhd., Philippines Inc., México S.A. de C.V.) with invented company codes. People, emails (`@example.com`), employee IDs and request numbers are made up. External systems have generic names: HR system, Procurement system, Ticket system, SSO dashboard.

## Try it

Open the app and select **Start guided demo** in the top bar. Pick a scenario. A guide panel next to the stage explains each step and which choice the scenario expects. You can choose differently, and the app follows your choice.

The queue also starts with 12 seeded tickets (`REQ-1042`–`REQ-1053`), one per scenario, so you can work tickets without the guide. **Reset demo** restores them.

## Queue status and the distribution chart

The Queue opens with a **Ticket distribution** panel: two horizontal bar charts in plain SVG (no charting library). One shows tickets by status, in workflow order; the other by request type, largest first. Every bar shows its count and percentage as a label. Selecting a bar, with the mouse or with Enter/Space, filters the queue table. Selecting it again, or removing the filter chip, clears the filter. Each chart has a **Show as table** view.

Queue statuses, used in the chart, the filters and every status pill:

| Status | Meaning |
|---|---|
| Unassigned | Open, and nobody has acted on it yet (still at Intake, type not corrected) |
| In progress | A specialist has started it: Intake correction, Identity checks, Account setup or Finish |
| Waiting on client team | Waiting on a client-team approval or notification (H1, H2, H4, H5) |
| Closed complete / Closed incomplete | Final; read-only |

Only *Waiting on client team* (blue, clock icon) and *Closed incomplete* (red, cross icon) get their own bar colour; every other bar is neutral gray. The colours were checked with a palette validator for contrast and colour-blind separation.

## Run locally

Requires Node 20 or later.

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check and production build to dist/
npm run preview      # serve dist/ on http://localhost:4173
```

## Tests

```bash
npm test             # Vitest: every rule, the guards, the reducer and the pause switch
npx playwright install chromium   # first time only
npm run test:e2e     # Playwright: one test per scenario, keyboard-only runs, axe checks
```

- **Unit** (`tests/unit/`): the distribution counts and percentages (including an empty queue); every rule with pass, fail and edge cases, including hyphenated and multi-part names for R6, and every title in the approval-limit table plus one title that isn't there for R7. Also the guards, every allowed and rejected reducer transition, and the pause switch.
- **End to end** (`tests/e2e/scenarios.spec.ts`): one test per scenario, plus the reject or mismatch branch for scenarios 6, 7 and 10. Each test checks the final status, the posted comments and the activity-log entries.
- **Keyboard only** (`tests/e2e/keyboard.spec.ts`): scenarios 1, 2 and 7, driven only by Tab, Enter, Space and Escape. These tests also check focus moving to each new stage, the live-region announcement, and focus returning after a dialog closes.
- **Accessibility** (`tests/e2e/a11y.spec.ts`): axe (WCAG 2.0, 2.1 and 2.2 A/AA tags) must find zero serious or critical violations on every route and with every dialog open. Also checks: no console errors, and no horizontal scroll at 320 px wide.

## Deploy to Netlify

`netlify.toml` already sets the build command (`npm run build`) and the publish directory (`dist`). In Netlify choose **Add new site → Import an existing project**, pick this GitHub repository and deploy; no other settings are needed. The app uses hash routes (`#/queue`, `#/ticket/REQ-1042`), so no redirect rules are needed, and the site opens straight to the Queue.

## Scenarios and the rules they exercise

| # | Scenario | Seeded ticket | Rules and steps exercised | Outcome |
|---|---|---|---|---|
| 1 | New access, all checks pass | `REQ-1042` | R1, R2, R3, R4, R6, R7, R8, R9, R10, F1, F2 | Closed complete |
| 2 | Manager mismatch | `REQ-1043` | R1, R2, R3 (fails), R4, R5, F1 | Closed incomplete |
| 3 | Manager has no procurement account | `REQ-1044` | R1, R2, R3, R4 (fails), R5, F1 | Closed incomplete |
| 4 | Requester not in HR system | `REQ-1045` | R1, R2 (fails), R5, F1 | Closed incomplete |
| 5 | Update next approver | `REQ-1046` | R1, R2, R3, R4, R11, F1 | Closed complete |
| 6 | Department change requested by user | `REQ-1047` | R1, R2, R3, R4, R10, R12, F1 | Match → Closed complete; mismatch → Closed incomplete |
| 7 | Extra role request | `REQ-1048` | R1–R4, R6–R10, H1, F1, F2 | Approve → Closed complete; reject → Closed incomplete |
| 8 | Reactivation | `REQ-1049` | R1, R2, R3, R4, R6, R7, R8, R9, R10, F1, F2 | Closed complete |
| 9 | Wrong request type selected | `REQ-1050` | R1 (correction), R2–R4, R6–R10, F1, F2 | Closed complete on the corrected path |
| 10 | Update adding a billing group for another entity (PH user asks for the Malaysian entity) | `REQ-1051` | R1–R4, R10, H3, H2, F1 | Approve → Closed complete; reject → Closed incomplete |
| 11 | Mirror-user request | `REQ-1052` | R1–R4, R6–R10, H4, F1, F2 | Approve → Closed complete; reject → Closed incomplete |
| 12 | Department problem found during setup | `REQ-1053` | R1–R4, R6–R10, H5, F1, F2 | Client team fixes it → Closed complete; reject → Closed incomplete |

## How it is built

React 18, Vite and TypeScript. Plain CSS with design tokens (`src/styles/app.css`); no UI kit.

```
src/
  rules/       pure rule functions (R1–R12, H1–H5, F1–F2), definitions, tables, stage process, guards
  state/       reducer + state machine, seed data, store (context + useReducer), guide-panel text
  fixtures/    mock HR system, Procurement system and the 12 scenarios
  components/  layout, dialog, buttons, status pills, ticket-workspace parts
  screens/     Queue, Ticket workspace, Approvals, Activity log, Rules
```

- **One source of truth.** Every rule is a pure function with the signature `(ticket, hrRecord, procurementDirectory) => { result, reason, inputs }`, in `src/rules/rules.ts`. `src/rules/process.ts` decides which decisions belong to each stage and which human actions are available. The UI only renders these results. The "Why?" text and the Rules screen both read `src/rules/definitions.ts`.
- **State machine.** `open → identity_check → account_setup ⇄ awaiting_approval → finishing → closed_complete`. `closed_incomplete` can be reached from `identity_check`, `account_setup` or `awaiting_approval`. Every transition goes through the reducer and writes exactly one log entry. Closed tickets are read-only and cannot be reopened.
- **Guards in the reducer**, not just the UI: no role outside the standard set without an approved H1 item; no group beyond the R10 default without an approved H2 item; the approval limit never exceeds the table value; no `closed_complete` without F1, or without F2 when it applies.
- **Pause processing.** While paused, the reducer rejects every action except unpausing (and Reset demo) and returns the reason. Every action button shows that reason.
- **Persistence.** State lives in memory and is mirrored to `localStorage`. Every storage call is wrapped in try/catch, so the app still works if storage is blocked.

## Where the spec left room, these are the choices made

- **H3** runs on *update access* requests that add roles or groups. It asks why the user needs those companies. A department-only change (scenario 6) has nothing new to justify, so it skips H3.
- **Rejecting an approval item** closes the ticket as incomplete, with the request comment and the client team's reason posted to the user. The reject dialog states this consequence before you confirm.
- **H5** is a client-team item on the Approvals screen. "Approve" means the client team set the department up. R10 then passes with the new group. "Reject" closes the ticket.
- **R7, title not in the table**: the lowest limit (0) applies. That can never exceed a table value, so the guard is never violated.
- **R6** lowercases the name, removes accents, apostrophes and spaces, and keeps hyphens: `Lena Marchetti-Holm → lena.marchetti-holm`, `Grace van der Berg → grace.vanderberg`.
- **F1** is posted by the specialist at Finish. If a ticket closes early, the close action posts F1 automatically, so every path ends with the request comment.
- **Close as complete** also asks for confirmation, because it is terminal like Close as incomplete.
