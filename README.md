# Cold-Chain QA: Excursion Review

A React app that helps a pharmaceutical **Quality Assurance specialist** review temperature
excursions on cold-chain shipments and record a release / quarantine / reject decision.

**Live demo:** https://utrumque.github.io/cold-chain-qa/

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest + Testing Library (48 tests)
npm run build      # type-check + production build
```

Requires Node 22.22+ (React Router and jsdom need it).

**Demo controls** in the page footer can slow the network or make requests fail, so the loading and
error states can be seen.

---

## The problem

Vaccines, insulin and biologics must stay within a labelled temperature range (for example
2–8 °C) from the factory to the pharmacy. Every shipment carries a data logger. When the
logger records a reading outside the range, the shipment has an **excursion**, and under
Good Distribution Practice the stock can't be used until QA has reviewed it and recorded a
**disposition**.

What QA has to work out for each shipment:

- **How bad was it?** Each product has a *stability budget*: the total time out of range
  that the manufacturer's stability data allows. Some limits are *absolute*: one reading
  below 0 °C can ruin a vaccine, however short it was.
- **What do I decide?** Release the stock, quarantine it while asking the manufacturer, or
  reject it (destroy).
- **Can I justify it in an audit?** Each decision needs a written rationale, a name and a
  time.

In practice this work happens across logger PDFs, spreadsheets and email. This app puts the
queue, the evidence and the decision in one place.

## The user

**A QA specialist at a pharmaceutical distributor.** They:

- start the day by asking *"what needs me, and what's most urgent?"*;
- spend most of their time on the evidence for one shipment: the temperature trace;
- must never release a shipment that went beyond its stability data, even by mistake;
- often work through the queue one shipment after another.

The design follows from this:

| User need | How the app handles it |
| --- | --- |
| "What needs me?" | The queue opens on **Needs a decision**, sorted **most urgent first** (severity, then share of stability budget used, then ETA). The summary cards double as one-click filters. |
| Judge severity quickly | Severity is computed from the data (`none`, `minor`, `major`, `critical`), and a budget bar shows how much of the allowance was used. |
| See the evidence | Temperature chart with the allowed band, excursion periods and absolute limits marked, plus an excursion table. |
| No unsafe decisions | Business rules: a **critical** shipment cannot be released, and the option is disabled with the reason shown. Releasing a **major** one needs a longer justification. |
| Audit trail | Every decision needs a note and is appended to the shipment's audit trail. |
| Work through the queue | After saving, a **"Review next: CC-xxxx →"** link goes to the next most urgent shipment. |
| Share a view | Filters and sorting live in the URL, so views can be bookmarked and Back works. |

## Architecture

The code follows [Feature-Sliced Design](https://feature-sliced.design/):

```
src/
├── app/                        Router, layout, providers (query client), global styles
├── pages/
│   ├── shipments/              Review queue
│   └── shipment-detail/        One shipment: evidence + decision
├── widgets/
│   └── shipment-table/         Sortable queue table (cards on phones)
├── features/
│   ├── filter-shipments/       URL-backed search/filter/sort state, FilterBar, QueueSummary presets
│   └── record-disposition/     Release / quarantine / reject: form, panel, mutation
├── entities/
│   └── shipment/
│       ├── model/              Pure TS, no React: types, excursion analysis, disposition rules,
│       │                       filter/sort + URL (de)serialisation, labels
│       ├── api/                Fake backend (seeded mock data, async endpoints) + query hooks
│       ├── ui/                 Badges, budget meter, temperature chart, detail sections
│       ├── testing/            Test fixtures
│       ├── index.ts            Public API
│       └── testing.ts          Public API for tests only
├── shared/
│   ├── ui/                     Button, Badge, StatePanel, Skeleton
│   ├── lib/                    Formatting, seeded PRNG
│   └── api/                    ApiError, network simulation (latency / failures)
└── test/                       Vitest setup, renderApp helper
```

**Imports only go down the layers:** `app → pages → widgets → features → entities → shared`. Slices
on the same layer don't import each other, and other slices import a slice only through its
`index.ts` (`@/entities/shipment`, `@/features/record-disposition`, …). Inside a slice, imports are
relative.

The shipment's business logic (severity, decision rules, filtering) lives in `entities/shipment/model`
as plain functions with no React. The UI and the fake server both use them, and they are tested
directly.

### Data flow

```
URL ?q=…&severity=…  ──parseQuery──►  ShipmentQuery ─┐
                                                     ├─► applyQuery() ─► ShipmentTable
useShipments() ── TanStack Query cache ── list ──────┘

DispositionForm ──onSubmit──► DispositionPanel ──useSubmitDisposition──► API
                                                        │ onSuccess
                         detail cache ◄── setQueryData ─┤
                         list cache   ◄── setQueryData ─┘  (queue + counters update immediately)
```

### State management: three kinds of state, three homes

| Kind | Where | Why |
| --- | --- | --- |
| **Server state** (shipments) | TanStack Query | Caching, request deduplication, retries, background refetch, cancellation and loading/error flags. Writing this by hand with `useEffect` is where most bugs come from. |
| **View state** (filters, sort) | The URL | One source of truth that is shareable, survives reloads and works with Back. No duplicate React state that can get out of sync. |
| **Local UI state** (form input, table toggle) | `useState` in the component | It belongs to the component. |

No global store (Redux/Zustand): no state is client-only *and* shared. If that changes
(for example user preferences or a multi-select across pages), a small Zustand store would fit.

## Key technical decisions

- **Domain logic outside React.** `analyzeReadings`, `decisionOptions` and `validateDisposition` are pure
  functions. The form uses them to guide the user *and* the mock server uses them to reject invalid
  requests, so the rules exist once.
- **Pessimistic, not optimistic, update for decisions.** A disposition is a regulated record, so the UI
  shows it as saved only after the server confirms. After that, both caches are updated from the server's
  response (no extra refetch).
- **List endpoint returns summaries, detail returns the trace.** This mirrors a real API: the queue
  doesn't download ~20k readings. Severity is computed on the "server" when data is ingested.
- **Container / presentational split where it helps testing.** `DispositionForm` knows the rules but not
  how saving works (`onSubmit` prop). `DispositionPanel` connects it to the mutation and handles what
  happens after saving (confirmation, focus, "review next").
- **Hand-written SVG chart instead of a chart library.** There is one chart. Doing it directly keeps the
  bundle small and gives full control over accessibility: a text summary in `<desc>`, a legend, and an
  optional table of all readings.
- **Deterministic mock data.** A seeded PRNG (mulberry32), so every load and every demo looks the same.
  Timestamps are relative to "now" so the data always looks current.
- **The fake API acts like a real one.** It is async, has latency and jitter, can fail (503), returns
  copies (`structuredClone`), returns 404 and validates writes (422). It supports `AbortSignal`, so React
  Query cancels requests that are no longer needed.

## Libraries and why

| Library | Why |
| --- | --- |
| **React 19 + TypeScript** (strict, `noUncheckedIndexedAccess`) | Required by the brief. Strict types catch mistakes in the domain model. React 19's `<title>` in components replaces a document-title hook. |
| **Vite** | Fast dev server and build, almost no config. |
| **React Router** | URL-driven views (`/shipments/:id`) and `useSearchParams` for filter state. |
| **TanStack Query** | Server-state caching, retries, cancellation and mutations (see above). The biggest gain per kilobyte here. |
| **CSS Modules + CSS custom properties** | Scoped styles with no runtime cost, and design tokens in one file. No UI kit: the components are small, and a kit would hide the accessibility work this exercise is meant to show. |
| **Vitest + Testing Library + user-event** | Same config as Vite. Tests use the app the way a user does (roles, labels), not implementation details. |

Left out on purpose: a global store, a form library (one form, two fields), a chart library, and a
component library.

## Assumptions and tradeoffs

- **Severity model is simplified.** Real stability budgets can depend on temperature (for example
  "up to 25 °C for 72 h, up to 30 °C for 24 h") and on time already used earlier in the product's life.
  Here a product has one budget and absolute limits. The thresholds (50% = major, over 100% or a limit
  crossed = critical) are assumptions.
- **Duration = number of out-of-range readings × logging interval.** This is how logger vendors count. It
  can overstate short spikes by up to one interval.
- **One reviewer, no sign-in.** Real GDP systems need an electronic signature (21 CFR Part 11) for a
  disposition. Here the "signature" is the note plus a fixed user name.
- **Data is in memory.** Decisions are lost on reload. That's fine for a demo and keeps the fake API simple.
- **Client-side filtering.** Fine for hundreds of shipments. For thousands, filtering, sorting and paging
  would move to the server, and the same `ShipmentQuery` would become the API's query parameters.
- **Reject has no confirm step.** The button turns red and the hint says it can't be undone. A
  confirmation dialog would be the next safety improvement.

## What I'd do next

1. **Confirmation and e-signature for irreversible decisions** (reject, and release of major excursions).
2. **Chart interaction**: a hover/keyboard crosshair showing the exact reading, and zooming in on an excursion.
3. **Server-side paging/filtering** with `useInfiniteQuery` or `placeholderData: keepPreviousData`.
   Possibly virtualise the table.
4. **Use list data as placeholder for the detail query**, so the header shows instantly while the trace loads.
5. **Automated accessibility checks** (axe in tests) and E2E tests (Playwright) for the main flow on mobile
   and desktop.
6. **Product stability profiles** with temperature-dependent budgets, and a "remaining budget" that follows
   the product through later shipments.
7. **Bulk actions** for routine cases (for example release several minor excursions with one note), with
   care, because each decision still needs its own audit record.
8. Dark mode (the colour tokens are already centralised), i18n of labels and dates, ESLint + Prettier in CI.
