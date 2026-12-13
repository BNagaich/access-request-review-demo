# The Doorman

*Checks the list before anyone gets in.*

The Doorman is a single-page web app that walks **fictional** user-access requests through a fixed review process and records every decision. It runs rule checks on mock data, stops at every step a person owns, and logs what happened.

It is a decision-support demo. It never connects to, imitates or changes a real system. There is no backend, no login, no database and no AI model: every decision is either a **rule** (a pure function) or a **human step** (a button press).

> **All data is fictional.** Everything belongs to one invented client, **Halvorsen Medical**, and its regional legal entities, each with an invented company code, currency and region. People, emails (`@example.com`), employee IDs and request numbers are made up. External systems have generic names: HR system, Procurement system, Ticket system, SSO dashboard.

| Entity | Code | Country | Region | Currency | Access scope (R10) |
|---|---|---|---|---|---|
| Halvorsen Medical Inc. | HM1010 | United States | NA | USD | Chart of accounts |
| Halvorsen Medical Canada Ltd. | HM1020 | Canada | NA | CAD | Chart of accounts |
| Halvorsen Medical GmbH | HM2010 | Germany | EMEA | EUR | Department-based content group |
| Halvorsen Medical Ltd. | HM2020 | United Kingdom | EMEA | GBP | Department-based content group |
| Halvorsen Medical Sdn. Bhd. | HM3010 | Malaysia | APAC | MYR | Country billing security group |
| Halvorsen Medical Philippines Inc. | HM3020 | Philippines | APAC | PHP | Country billing security group |
| Halvorsen Medical México S.A. de C.V. | HM4010 | Mexico | LATAM | MXN | Chart of accounts |

(The source of truth is `src/rules/data/entities.ts`; the in-app Reference screen renders from it.)

## Try it

Open the app. The **Dashboard** says how many tickets are waiting at the door. Select **Start guided demo** and pick a scenario (new here? scenario 1 is marked **Start here**). The picker groups them as *Gets in*, *Turned away* and *Needs the client team*. A guide panel next to the stage explains each step and which choice the scenario expects. You can choose differently, and the app follows your choice.

The store starts with 28 tickets:
- one open ticket per guided scenario (`REQ-1042`–`REQ-1053`), unassigned;
- a two-week history (`REQ-1026`–`REQ-1028`, `REQ-1030`–`REQ-1041`) in every status, with some tickets closed today. Manager mismatch is the most common close reason. These tickets are replayed through the real reducer with backdated timestamps, so their comments, log entries and guards are exactly what the app produces;
- one deliberately broken **Imported record** (`REQ-1029`), so the Assistant's ticket check has something to find.

The top bar's **Demo** menu holds **Start guided demo**, **Pause processing** and **Reset demo**. Reset restores everything above.

## Screens

- **Dashboard** (`#/`, home). A greeting by local time and how many tickets are waiting at the door, with **Work next ticket** (it reads *Resume REQ-1041* or *Pick up REQ-1042*, depending on what it will do) and **Start guided demo**. Below that:
  - Four KPI cards (Unassigned, Waiting on client team, Closed complete today, Closed incomplete today). Each opens the Queue with that filter.
  - The ticket distribution charts, by status and by request type.
  - *Why tickets close incomplete*, as a bar chart (reasons with no tickets are left out).
  - The oldest items waiting on the client team, with how long the oldest has waited.
  - A table of rule checks: per rule, how many tickets it ran on (*Checked*) and how many *Passed*, *Failed* or are *Pending* a person. R5 also has *Fired*: the times it closed a ticket. The columns always add up to *Checked*.

  The charts are plain SVG, with count and percent labels on every bar and a **Show as table** view. Every bar opens the Queue filtered to that bar.
- **Queue** (`#/queue`). Open work by default (Unassigned, In progress, Waiting on client team), oldest first, with a one-line summary ("28 tickets · 12 unassigned · 2 waiting on client team"). Closed tickets appear through the status filter or **Show closed** ("13 closed tickets hidden — Show"); closed rows say when they closed and where they stopped. An Assignee column and a **Pick up** button assign a ticket to *You (demo specialist)*. Filters live in the URL and show as removable chips. Below 640 px the queue is a list of cards.
- **Ticket workspace** (`#/ticket/REQ-1042`). The core screen:
  - A five-stage stepper: Intake → Identity checks → Account setup → Approvals → Finish. Approvals shows *Not needed* when nothing needs approval. Each stage's label says what is true: *Ready to continue*, *Needs action*, *Waiting on client team*, *Check failed*, *Passed*, or *Stopped here* on a ticket closed incomplete. Below 640 px it shrinks to "Stage 2 of 5 · Identity checks" with a progress bar and an **All stages** disclosure.
  - Each decision with its rule or human tag, inputs and result. A **Why?** disclosure links to the rule and to the exact Reference row it used.
  - The human actions for the stage, one ticket panel (summary, description, type, employee ID and created time, then the ticket compared with the HR record), an account preview where every field names the rule that set it, and the posted comments.
  - The guide panel for scenario tickets, and a **Check with assistant** button.
- **Approvals** (`#/approvals`). Items waiting on the client team, the only approver. In this demo you play the client team: approve, or reject with a reason.
- **Activity log** (`#/log`). Every rule result, decision and state change, grouped by ticket in collapsible groups, the newest activity first, 50 groups a page. It shows the last 7 days by default. Filter by time, ticket, actor, request type and result (pass, fail, human action). **Export CSV** exports exactly the filtered entries.
- **Reference** (`#/reference/rules`). Tabs, each with its own route: Rules, Approval limits, Companies & regions, Roles, Content groups & billing scopes, Comment templates. Every table has a search box, a row count and sortable columns. A link from a ticket opens the exact row, highlighted.
- **Assistant** (`#/assistant/check`, `#/assistant/ask`). See below.

The left navigation collapses to a 64 px icon rail, with tooltips on hover and focus. It starts expanded on desktop and collapsed below 1024 px, and it remembers your choice per browser. Below 640 px it becomes an overlay drawer that closes on Escape and returns focus to the menu button.

## The Assistant is rule-based, not AI, and advisory only

The Assistant is labelled in the app: *"Rules assistant — answers come from the rules and reference tables, not from AI."*

- **Check a ticket.** Pick any ticket, or select **Check with assistant** on a ticket. The checker re-runs every applicable rule function and guard from `src/rules/` and lists:
  - what passes and what fails;
  - what still needs a person;
  - the next correct action;
  - any inconsistencies.

  Inconsistencies are states the app's own guards make impossible: a closed-complete ticket without the request comment, an extra role granted without an approved item, or a reactivation without the group-add request. The seeded *Imported record* shows four: those three, plus an approval limit of 5,000 EUR for a Senior Analyst, whom R7 allows 0. On a closed ticket, these appear only under *Inconsistencies*, never under *Needs a person*. Every line cites a rule ID linked to Reference.
- **Ask about the rules.** Plain keyword and entity matching (region, country or entity, HR title, role, rule ID) over the rule definitions and reference data. An answer is a short sentence plus the matching table rows or rule, with its sources listed. If nothing matches, it says so plainly and links to Reference; it never guesses. Suggested questions appear as chips. The conversation lasts for the browser session, in a `role="log"` region.

It never changes a ticket and never clicks an action. Its code lives in `src/rules/assistant/` and is covered by unit tests.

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
npm test             # Vitest unit tests
npx playwright install chromium   # first time only
npm run test:e2e     # Playwright end-to-end, keyboard and axe tests
```

**Unit tests (`tests/unit/`):**
- every rule with pass, fail and edge cases (R6 name forms; R7 for every region and title, title prefixes such as "Director, Operations", the Admin Assistant exception, and titles that get 0 such as "Project Manager");
- the guards, every allowed and rejected reducer transition, and the pause switch;
- the seeded history and its outcomes;
- stage labels and statuses (open, waiting, closed incomplete, approvals not needed);
- the queue default, assignee and Work next, the time format, activity-log grouping, filtering and paging, readable names and request-type capitalisation;
- the dashboard metrics (`src/state/metrics.ts`) and distribution counts, including an empty store, and a check that the rule-check columns reconcile with the ticket counts;
- the Assistant matcher (every suggested question, plus unknown questions returning "no match") and the ticket checker (every scenario, plus the imported record);
- a source-of-truth test that fails if the Reference tables and the rules engine read different data.

**End-to-end tests (`tests/e2e/`):**
- one test per scenario, plus the reject or mismatch branches, each checking the final status, the posted comments and the log;
- keyboard-only runs of scenarios 1, 2 and 7, every Reference tab, and the Assistant;
- sidebar collapse and expand by mouse and keyboard, and the mobile drawer;
- the Dashboard cards and bars opening the filtered Queue, card alignment and bar colours;
- the queue default, Show closed, Pick up and Work next; the grouped, filtered and paginated activity log and its CSV export; the scenario picker sections; the Demo menu; readable names; the merged ticket panel;
- stage labels on open, waiting and closed tickets, and the five-stage stepper;
- phone layouts at 390 px: the one-row top bar, queue, Approvals and rule-check cards, and the compact stepper;
- both Assistant modes;
- toasts, including the 5 s auto-dismiss paused on hover and focus.

**Accessibility:** axe (WCAG 2.0, 2.1 and 2.2 A/AA) must find zero serious or critical violations:
- on every route at 1440 px and again at 390 px;
- with the compact stepper, Demo menu, a log group and the imported-record tooltip open at 390 px;
- on every route again with the sidebar collapsed;
- on every route again at phone width with the drawer open;
- with each dialog open, and with chart table views open.

Further checks: no console errors, and no horizontal scroll at 320 px.

## Deploy to Netlify

`netlify.toml` sets the build command (`npm run build`) and the publish directory (`dist`). In Netlify choose **Add new site → Import an existing project** and pick this repository; no other settings are needed. Hash routes (`#/queue`) mean no redirect rules are needed. Once the repository is connected, every push to `main` redeploys.

## Scenarios and the rules they exercise

| # | Scenario | Seeded ticket | Rules and steps exercised | Outcome |
|---|---|---|---|---|
| 1 | New access, all checks pass (UK) | `REQ-1042` | R1, R2, R3, R4, R6, R7, R8, R9, R10, F1, F2 | Closed complete |
| 2 | Manager mismatch (US) | `REQ-1043` | R1, R2, R3 (fails), R4, R5, F1 | Closed incomplete |
| 3 | Manager has no procurement account (DE) | `REQ-1044` | R1, R2, R3, R4 (fails), R5, F1 | Closed incomplete |
| 4 | Requester not in HR system | `REQ-1045` | R1, R2 (fails), R5, F1 | Closed incomplete |
| 5 | Update next approver (MY) | `REQ-1046` | R1, R2, R3, R4, R11, F1 | Closed complete |
| 6 | Department change requested by user (CA) | `REQ-1047` | R1, R2, R3, R4, R10, R12, F1 | Mismatch (as seeded) → Closed incomplete; change to Finance → Closed complete |
| 7 | Extra role request (US) | `REQ-1048` | R1–R4, R6–R10, H1, F1, F2 | Approve → Closed complete; reject → Closed incomplete |
| 8 | Reactivation (MX) | `REQ-1049` | R1, R2, R3, R4, R6, R7, R8, R9, R10, F1, F2 | Closed complete |
| 9 | Wrong request type selected (UK) | `REQ-1050` | R1 (correction), R2–R4, R6–R10, F1, F2 | Closed complete on the corrected path |
| 10 | Update adding a billing group for another entity: a Philippines user asks for the Malaysian entity's group | `REQ-1051` | R1–R4, R10, H3, H2, F1 | Approve → Closed complete; reject → Closed incomplete |
| 11 | Mirror-user request (DE) | `REQ-1052` | R1–R4, R6–R10, H4, F1, F2 | Approve → Closed complete; reject → Closed incomplete |
| 12 | Department problem found during setup (DE, Sustainability) | `REQ-1053` | R1–R4, R6–R10, H5, F1, F2 | Client team fixes it → Closed complete; reject → Closed incomplete |

## How it is built

React 18, Vite and TypeScript. Plain CSS with design tokens (`src/styles/app.css`); no UI kit, no charting library.

```
src/
  rules/        pure rule functions, stage process, guards, close reasons, Reference table model
  rules/data/   entities, approval limits, roles, groups, comment templates (single source of truth)
  rules/assistant/  ticket checker and question matcher (deterministic)
  state/        reducer + state machine, seed replay, metrics, store, guide text
  fixtures/     mock HR and Procurement data, scenarios, history, the imported record
  components/   layout and navigation, dialog, tabs, chart, tables, toasts, ticket-workspace parts
  screens/      Dashboard, Queue, Ticket, Approvals, Activity log, Reference, Assistant
```

- **One source of truth.** Every rule is a pure function `(ticket, hrRecord, procurementDirectory) => { result, reason, inputs, refs }`. The reference data lives only in `src/rules/data/`. The Reference screen, the "Why?" links and the Assistant all read it from there.
- **State machine.** `open → identity_check → account_setup ⇄ awaiting_approval → finishing → closed_complete`. `closed_incomplete` can be reached from identity checks, setup or approval. Every transition goes through the reducer and writes one log entry. Closed tickets are read-only.
- **Guards in the reducer**: no extra role without an approved H1; no extra group without an approved H2; no approval limit above the table value for the region and title; no close-complete without F1, or without F2 when it applies.
- **Nothing changes without a click.** Pause processing makes the reducer reject everything. Toasts confirm only the actions the reducer actually applied.

## Where the brief left room, these are the choices made

- **Approval limits by title prefix.** Only titles that start with a leadership word (Manager, Senior Manager, Director, Senior Director, VP) get a limit. "Director, Operations" counts as Director, "Project Manager" gets 0. The match is case-insensitive, whole-word and picks the longest prefix. The one exception is **Admin Assistant**, an exact title with a small limit per region (500 USD NA, 500 EUR EMEA, 300 USD APAC and LATAM). Every other title gets 0.
- **Halvorsen Medical** was checked against a web search; no well-known company uses the name. A **Mexican entity** was added beyond the six examples, to keep the LATAM chart-of-accounts path.
- **Approval limits are per region and title**, with one policy currency per region (NA USD, EMEA EUR, APAC USD, LATAM USD). The brief asked for "region, title, limit, currency", but entities in one region use different local currencies.
- **One standard role** (`HM_REQUESTER`) for all entities. The extra roles are receiving clerk, catalog editor and invoice viewer.
- **"Unassigned"** means nobody has picked the ticket up. **Pick up** assigns it without moving it; any other specialist action on an unassigned ticket picks it up as well, logged as its own entry, so a ticket you work is always yours. Guided-demo tickets are assigned to you when created. **Work next ticket** resumes your oldest in-progress ticket before picking up a new one.
- **Close reasons** add a sixth bucket, *next approver mismatch* (R11), so no closed ticket goes uncounted. The other five are the ones the brief listed.
- **Rule checks** count each rule only for the stages a ticket has actually reached. On closed tickets, a step nobody did counts as *Failed* ("Not done"), and R5 counts as *Fired*, so nothing on a closed ticket stays *Pending*.
- **Stage labels.** A failed check reads *Check failed*. Finish reads *Ready to close*. On the Approvals stage, **Next stage: Finish** names where the ticket goes once nothing is pending; approving an item returns it to Account setup first, which the disabled reason explains.
- **Readable names.** Codes stay in the data and the log export; the screens show the readable name first, e.g. "Philippines billing group (BSG-HM3020-PH)". Request types are in sentence case everywhere except the posted ticket comment, which keeps the process label ("REQ-1042 — new access").
- **Scenario 6** now starts with the mismatching department (Marketing), so it belongs under *Turned away*. Type *Finance* to see the matching path.
- **Times** use one format: "5 min", "2 h", "3 d". The exact timestamp is in the tooltip, the `title` and the `datetime` attribute.
- **Mobile top bar.** At 390 px the name *The Doorman* is visually hidden (the logo link keeps it as its accessible name) and the badge reads *Fictional data*, so menu, logo, badge and **Demo** fit on one row.
- **The Assistant's ticket check** looks ahead on open tickets: rules from later stages are marked "(later)". On closed tickets it only looks at the stages they went through.
- **H3** runs on update requests that add roles or groups, not on department-only changes.
- **Rejecting any client-team item** closes the ticket incomplete, with the request comment and the reason posted.
- **Toasts** come from the activity log, so a toast can never confirm something that didn't happen. The live region combines messages that arrive together, such as a toast and a stage change, instead of dropping one.
- **The mobile drawer** makes the page behind it inert while open, and Escape closes it from anywhere.
