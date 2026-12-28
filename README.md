# Production Order Dashboard

A dashboard where manufacturing managers can see their production orders, add new ones and move them along. This is my submission for the SuDu AI Senior Full Stack Developer pre-task, built with Vue 3, Express and SQLite.

![The dashboard: a prioritised order table with a time-left bar for each due date, and a form to create orders](docs/dashboard.jpg)

You can sort, filter, search and page through orders, and all of that happens on the server. New orders are validated in the form and again in the API. From there an order goes from Pending to In Progress to Completed, and can go back to Pending if work stops.

I also did two of the optional items: JWT sign-in, and a 0 to 100 priority score that puts the most pressing orders at the top. The layout works from phone to desktop. Everything can be reached by keyboard, and the table, form and status messages have ARIA labels.

## Run it

You'll need Node.js 22.12 or newer. There's no database server to set up.

```bash
npm install
npm run seed     # 12 sample orders
npm run dev
```

Open <http://localhost:5173> and sign in with **manager** / **demo-password**.

| Command | What it does |
| --- | --- |
| `npm test` | Runs all backend and frontend tests |
| `npm run typecheck` | Type-checks both packages |
| `npm run seed -- --reset --count 10000` | Replaces all orders with 10,000 generated ones |
| `npm run build` then `npm start` | Serves the built dashboard and API together on <http://localhost:4000> |

The defaults are fine for local use. To change them, copy `backend/.env.example` to `backend/.env`. With `NODE_ENV=production`, the server refuses to start until `JWT_SECRET` and `MANAGER_PASSWORD` are set to private values.

## API

Every endpoint except sign-in and `/api/health` needs an `Authorization: Bearer <token>` header.

| Endpoint | Purpose | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/auth/login` | Exchange `username` and `password` for a token | 200 | 400, 401, 429 |
| `GET /api/orders` | List orders | 200 | 400, 401 |
| `POST /api/orders` | Create from `productName`, `quantity`, `dueDate` | 201 | 400, 401 |
| `PATCH /api/orders/:id` | Change `status` | 200 | 400, 401, 404, 409 |

`GET /api/orders` accepts `status`, `search`, `sort` (`priority`, `id`, `productName`, `quantity`, `dueDate`), `direction`, `page` and `pageSize` (up to 100).

All errors look like this, which lets the form put each message next to the right field:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Quantity must be greater than zero",
    "details": [{ "field": "quantity", "message": "Quantity must be greater than zero" }]
  }
}
```

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    C[Vue components] --> S[Pinia stores] --> A[API client]
  end
  subgraph Server[Express]
    R[Routes<br/>HTTP and validation] --> V[Service<br/>business rules] --> P[Repository<br/>all SQL]
  end
  A -- JSON over HTTP with JWT --> R
  P --> D[(SQLite)]
```

```
backend/src/
  orders/   order.ts (workflow), priority.ts (scoring), schemas, routes, service, repository
  auth/     sign-in and token checks
  http/     error types, error handler, validation helper
  db/       schema.sql, connection, seed script
frontend/src/
  api/      fetch wrapper and order endpoints
  stores/   auth and orders (Pinia)
  components/
```

All the SQL is in the repository, so swapping out SQLite wouldn't touch the business rules. The workflow is defined once, in `order.ts`. The API sends each order's allowed `nextStatuses`, and the dashboard shows buttons for those instead of keeping its own copy of the rules.

### Technical choices

| Choice | Why |
| --- | --- |
| SQLite (`better-sqlite3`) | You can run the project without installing a database. I'd use PostgreSQL in production, and the constraints and indexes carry over. |
| TypeScript | It catches mismatches between the API and UI code early. The backend runs through `tsx`, so it has no build step. |
| Express 5 | Suggested in the brief, and enough for an API this size. |
| Zod | One schema covers the validation, the error messages and the TypeScript type. |
| Pinia | It's the official Vue store and needs less boilerplate than Vuex. |
| Vitest | Same style as Jest, handles TypeScript, and works for both frontend and backend. |
| Helmet, express-rate-limit | Security headers, and a limit on repeated password guesses. |
| No UI framework | It's one screen. Native elements like `<dialog>` already handle focus and the Escape key. |

### A few decisions to explain

**Two managers updating the same order.** The update only goes through if the order still has the status the server just checked. If someone else got there first, the API returns 409 and the dashboard reloads.

**Whose "today" it is.** Due dates are compared in the factory's time zone (`FACTORY_TIME_ZONE`). It's already the next day in Malaysia while a UTC server is still on yesterday, so using the server's date would let through orders that are a day late.

**Sorting by priority.** The scoring function is registered inside SQLite, so the sort order and the number on screen come from the same code.

**Install scripts are turned off in `.npmrc`.** Without that, npm tries to compile `better-sqlite3` when installing from the lockfile, and fails if you don't have C++ tools. The package already comes with prebuilt binaries.

### Priority score

| Order | Score |
| --- | --- |
| Overdue | 90 to 100, with larger orders first |
| Not yet late | 0 to 90: 70% urgency over the last 30 days, 30% size on a logarithmic scale |
| Completed | None |

70 and up is High, 40 and up is Medium, and anything lower is Low. It's a simple formula, not machine learning. If there were enough order history to train a model, it could replace `scorePriority` and the API would stay the same.

## Scalability

The browser only gets one page of orders at a time. These are median times to fetch a page and the status counts, on a laptop with an in-memory database:

| Sort | 10,000 orders | 100,000 orders |
| --- | --- | --- |
| Due date (indexed) | 0.8 ms | 6 ms |
| Priority (default) | 11 ms | 113 ms |

Sorting by priority is fine for thousands of orders, but it's the first thing that would slow down after that. It scores every matching row on each request, and SQLite blocks the Node.js process while it runs.

What I'd change as it grows, in order:

1. Move to PostgreSQL with a connection pool, so several API instances can run behind a load balancer. The API keeps no sessions, but the sign-in rate limiter would need a shared store like Redis.
2. Store the priority score in an indexed column. Recalculate it when an order changes, and once a day.
3. Cache the status counts in Redis and clear them on each write.
4. Use cursor pagination instead of page numbers, and full-text search for product names.
5. Push live updates with server-sent events, so managers see each other's changes without reloading.

### Splitting it into services

The `orders` module already keeps its rules and data to itself, so it could become an Order Service with its own database:

```mermaid
flowchart LR
  UI[Dashboard] --> G[API gateway<br/>checks tokens]
  G --> O[Order Service] --> OD[(Orders DB)]
  O -- OrderCreated, OrderStatusChanged --> B{{Message broker}}
  B --> I[Inventory]
  B --> M[MES scheduling]
  B --> N[Notifications]
  B --> AI[AI priority scoring]
```

Other services would react to events and never read the orders database directly. The Order Service would save each event in the same transaction as the order change (the outbox pattern), so nothing gets lost if the broker is down. Events can arrive twice, so consumers have to handle repeats. Trace IDs would let you follow one request across services.

I wouldn't split it until the team or the load needs it. One service is cheaper to run and easier to debug.

## Testing strategy

There are 48 tests, mostly on the backend because that's where a mistake would do the most damage.

| Level | What it covers |
| --- | --- |
| API (Supertest) | Creating, validating, listing and updating orders, plus workflow rules, sign-in and error responses. These run against a real in-memory SQLite database with nothing mocked. |
| Rules | Priority scoring, time zones, conflicting updates and production settings. The clock is passed in, so date tests give the same result on any day. |
| Frontend (Vue Test Utils) | The order list, form validation, server errors, and responses that arrive out of order. |

The full workflow was also checked in a browser, with the layout checked from 360 to 1440 pixels wide. Next I'd add Playwright tests, an accessibility scan and a CI pipeline.

## Assumptions

- The system assigns order IDs, shown as `PO-00001`.
- New orders start as Pending. Completed is final, so the dashboard asks you to confirm.
- Due dates have no time of day. An order can be due today but not in the past.
- Quantity is a whole number of units, up to 1,000,000.
- Everyone who signs in is a manager with the same permissions. The demo has one account in the config. A real deployment would use the company's identity provider.
- Editing other fields and deleting orders weren't in the brief, so they're left out.

`npm audit` shows moderate advisories from a dependency of Vue Test Utils. It's only used in tests, and `npm audit --omit=dev` comes back clean.

## For non-technical stakeholders

When orders are spread across spreadsheets and messages, a production manager has to collect the details, work out what's urgent and tell everyone what changed. This dashboard takes on that routine work. It checks each order as it's entered, keeps progress in one place that everyone can see, and puts the most pressing jobs at the top every day without anyone re-sorting a list. That's a step towards SuDu AI's goal of automating 80% of routine operations. It also builds up reliable order data that later automation will need, such as reserving materials when an order is created or warning a customer before a delivery runs late. Managers still make the decisions, but they spend less time finding out which ones need making.

## AI Usage Log

I used Claude Code in one session on 28 and 29 December 2026. It wrote the source code, the tests and this README from the prompts below.

**Prompt 1:** "Read this brief and list anything unclear or missing. Don't write any code yet"

**Relevant output:** a list of gaps, including the status rules, what "update" covers, due date limits and user roles, and how the project handles each one.

**What I did with it:** I left the rules as they were. The gaps that affect how the app behaves are covered in the Assumptions section.

**Prompt 2:** "Suggest two database options for this project, with the pros and cons of each. I'll choose"

**Relevant output:** a comparison of SQLite and PostgreSQL. It recommended keeping SQLite for this submission.

**What I did with it:** I chose to keep SQLite, as it recommended.

**Prompt 3:** build and create from the important points and main focus selected from SuDu AI instructions.

**Relevant output:** this proposed design, then the code in this repo:

> - **Stack:** TypeScript, with Vue 3, Vite and Pinia in front, and Express, Zod and SQLite behind.
> - **Status rules:** Pending ⇄ In Progress → Completed. Invalid jumps are rejected by the server, not just hidden in the UI.
> - **Extras:** JWT login and an explainable priority score. The list is paged, filtered and sorted on the server so it can handle thousands of orders.

While running its own work, Claude Code also fixed the priority of overdue orders, and the development proxy port.

**Prompt 4:** "What happens if two managers update the same order at the same time? Write a test that proves it"

**Relevant output:** two tests in `backend/tests/concurrent-updates.test.ts`. One fails if the protection against overwriting is removed.

### How I reviewed and changed the output

I ran the app and worked through the ten checks. They covered:

- signing in with a wrong password
- submitting empty and invalid orders
- comparing the priority of a small and a large order with the same due date
- cancelling the confirmation when completing an order
- updating the same order from two tabs
- using the app at phone width
- restarting it to make sure orders were saved
- running the automated tests

Everything worked as expected, so I kept the code as it was. I also asked about the font choice and decided to keep Barlow.
